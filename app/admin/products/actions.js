"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";
import {
  normalizeProductImages,
  PRODUCT_IMAGE_BUCKET,
  productImageStorageValue,
} from "../../../lib/product-images";

const allowedImageTypes = new Set([
  "image/avif",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const maxImageSize = 10 * 1024 * 1024;

function readText(formData, name) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function slugFromTitle(title) {
  const slug = String(title || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return slug || "product";
}

async function findAvailableSlug(supabase, title, excludeProductId = null, startSuffix = 1) {
  const base = slugFromTitle(title);

  for (let suffix = startSuffix; suffix < startSuffix + 10000; suffix += 1) {
    const candidate = suffix === 1 ? base : `${base}-${suffix}`;
    let query = supabase.from("products").select("id").eq("slug", candidate);
    if (excludeProductId) query = query.neq("id", excludeProductId);

    const { data, error } = await query.limit(1).maybeSingle();
    if (error) return { error: "Could not validate the product URL. Please try again." };
    if (!data) return { slug: candidate, nextSuffix: suffix + 1 };
  }

  return { error: "Could not generate a unique product URL. Change the product title and try again." };
}

function isSlugConflict(error) {
  return error?.code === "23505" && /slug/i.test(
    `${error.message || ""} ${error.details || ""} ${error.hint || ""}`,
  );
}

function parseRetainedImages(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((image) => image && typeof image === "object");
  } catch {
    return null;
  }
}

function safeFileName(fileName) {
  const safe = fileName
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(-100);
  return safe || "product-image";
}

function validateFiles(files) {
  for (const file of files) {
    if (!allowedImageTypes.has(file.type)) {
      return "Use JPG, PNG, WebP, AVIF, or GIF images.";
    }
    if (file.size > maxImageSize) {
      return "Each image must be 10 MB or smaller.";
    }
  }
  return "";
}

async function removeUploadedFiles(supabase, paths) {
  if (!paths.length) return;
  await supabase.storage.from(PRODUCT_IMAGE_BUCKET).remove(paths);
}

async function uploadImages(supabase, productId, files) {
  const paths = [];
  for (const file of files) {
    const path = `products/${productId}/${randomUUID()}-${safeFileName(file.name)}`;
    const { error } = await supabase.storage
      .from(PRODUCT_IMAGE_BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      await removeUploadedFiles(supabase, paths);
      throw new Error(`Image upload failed: ${error.message}`);
    }
    paths.push(path);
  }
  return paths;
}

function isMissingDisplayColumnsError(error) {
  return Boolean(
    error && (
      error.code === "42703" ||
      error.code === "PGRST204" ||
      /display_stock|sold_count/i.test(`${error.message || ""} ${error.details || ""}`)
    )
  );
}

function validatedProduct(formData) {
  const title = readText(formData, "title");
  const description = readText(formData, "description");
  const priceText = readText(formData, "price");
  const compareAtText = readText(formData, "compare_at_price");
  const stockText = readText(formData, "stock");
  const displayStockText = readText(formData, "display_stock");
  const soldCountText = readText(formData, "sold_count");
  const variantsText = readText(formData, "variants");

  if (!title) return { error: "Enter a product title." };
  if (!/^\d+(?:\.\d{1,2})?$/.test(priceText)) {
    return { error: "Enter a valid selling price with up to two decimal places." };
  }
  if (compareAtText && !/^\d+(?:\.\d{1,2})?$/.test(compareAtText)) {
    return { error: "Enter a valid original price or leave it empty." };
  }
  if (!/^\d+$/.test(stockText)) {
    return { error: "Inventory stock must be a whole number of zero or more." };
  }
  if (!/^\d+$/.test(displayStockText)) {
    return { error: "Storefront display stock count must be a whole number of zero or more." };
  }
  if (!/^\d+$/.test(soldCountText)) {
    return { error: "Sold count must be a whole number of zero or more." };
  }

  const price = Number(priceText);
  const compareAtPrice = compareAtText ? Number(compareAtText) : null;
  if (compareAtPrice !== null && compareAtPrice <= price) {
    return { error: "Original price must be greater than selling price." };
  }

  const variants = variantsText
    .split(/\r?\n/)
    .map((variant) => variant.trim())
    .filter(Boolean);

  return {
    values: {
      title,
      description: description || null,
      price,
      compare_at_price: compareAtPrice,
      stock: Number(stockText),
      display_stock: Number(displayStockText),
      sold_count: Number(soldCountText),
      variants,
      is_published: formData.get("is_published") === "on",
    },
  };
}

export async function saveProductAction(_previousState, formData) {
  await requireAdmin();
  const supabase = await createClient();
  const productId = readText(formData, "productId");
  const productValidation = validatedProduct(formData);
  if (productValidation.error) return { error: productValidation.error };

  const slugResult = await findAvailableSlug(
    supabase,
    productValidation.values.title,
    productId || null,
  );
  if (slugResult.error) return { error: slugResult.error };
  let productValues = { ...productValidation.values, slug: slugResult.slug };
  let nextSlugSuffix = slugResult.nextSuffix;

  const files = formData.getAll("imageFiles").filter((file) =>
    file && typeof file === "object" && typeof file.arrayBuffer === "function" && file.size > 0
  );
  const fileError = validateFiles(files);
  if (fileError) return { error: fileError };

  const submittedImages = parseRetainedImages(readText(formData, "retainedImages"));
  if (!submittedImages) return { error: "The image selection could not be read. Refresh and try again." };

  let currentImages = [];
  if (productId) {
    const { data: existingProduct, error } = await supabase
      .from("products")
      .select("images")
      .eq("id", productId)
      .maybeSingle();
    if (error) return { error: `Could not load this product: ${error.message}` };
    if (!existingProduct) return { error: "This product no longer exists. Refresh the list." };

    currentImages = normalizeProductImages(existingProduct.images, supabase);
    const currentValues = new Set(currentImages.map(productImageStorageValue));
    const requestedValues = submittedImages.map((image) => image.path || image.url).filter(Boolean);
    if (requestedValues.some((value) => !currentValues.has(value))) {
      return { error: "The existing image selection is invalid. Refresh and try again." };
    }
  } else if (submittedImages.length) {
    return { error: "Refresh the form before adding a new product." };
  }

  const retainedValues = submittedImages.map((image) => image.path || image.url).filter(Boolean);
  const removedPaths = currentImages
    .filter((image) => !retainedValues.includes(productImageStorageValue(image)))
    .map((image) => image.path)
    .filter(Boolean);

  let savedId = productId;
  let inserted = false;
  if (!productId) {
    let createdProduct = null;
    let createError = null;

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const result = await supabase
        .from("products")
        .insert({ ...productValues, images: [], is_published: false })
        .select("id")
        .single();

      if (!result.error) {
        createdProduct = result.data;
        break;
      }

      createError = result.error;
      if (!isSlugConflict(createError) || attempt === 4) break;

      const nextSlug = await findAvailableSlug(
        supabase,
        productValidation.values.title,
        null,
        nextSlugSuffix,
      );
      if (nextSlug.error) return { error: nextSlug.error };
      productValues = { ...productValues, slug: nextSlug.slug };
      nextSlugSuffix = nextSlug.nextSuffix;
    }

    if (!createdProduct) {
      if (isSlugConflict(createError)) {
        return { error: "A product with this URL already exists. Please try saving again." };
      }
      if (isMissingDisplayColumnsError(createError)) {
        return { error: "Product display fields are not installed in the database yet. Apply `202611290003_product_pricing_display.sql` in Supabase, then try again." };
      }
      return { error: `Could not create product: ${createError?.message || "Unknown error."}` };
    }

    savedId = createdProduct.id;
    inserted = true;
  }

  let uploadedPaths = [];
  try {
    uploadedPaths = await uploadImages(supabase, savedId, files);
  } catch (error) {
    if (inserted) await supabase.from("products").delete().eq("id", savedId);
    return { error: error.message || "Image upload failed." };
  }

  const finalImages = [...retainedValues, ...uploadedPaths];
  let updatedProduct = null;
  let updateError = null;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const result = await supabase
      .from("products")
      .update({ ...productValues, images: finalImages })
      .eq("id", savedId)
      .select("id")
      .maybeSingle();

    if (!result.error && result.data) {
      updatedProduct = result.data;
      break;
    }

    updateError = result.error;
    if (!isSlugConflict(updateError) || attempt === 4) break;

    const nextSlug = await findAvailableSlug(
      supabase,
      productValidation.values.title,
      productId,
      nextSlugSuffix,
    );
    if (nextSlug.error) {
      updateError = { message: nextSlug.error };
      break;
    }
    productValues = { ...productValues, slug: nextSlug.slug };
    nextSlugSuffix = nextSlug.nextSuffix;
  }

  if (updateError || !updatedProduct) {
    await removeUploadedFiles(supabase, uploadedPaths);
    if (inserted) await supabase.from("products").delete().eq("id", savedId);
    if (isMissingDisplayColumnsError(updateError)) {
      return { error: "Product display fields are not installed in the database yet. Apply `202611290003_product_pricing_display.sql` in Supabase, then try again." };
    }
    return {
      error: isSlugConflict(updateError)
        ? "A product with this URL already exists. Please try saving again."
        : `Could not save product: ${updateError?.message || "No product was updated."}`,
    };
  }

  let cleanupWarning = "";
  if (removedPaths.length) {
    const { error } = await supabase.storage.from(PRODUCT_IMAGE_BUCKET).remove(removedPaths);
    if (error) cleanupWarning = " Product saved, but some removed images could not be deleted from storage.";
  }

  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/");
  return {
    success: true,
    message: `${productId ? "Product updated." : "Product created."}${cleanupWarning}`,
  };
}

export async function setProductPublishedAction(_previousState, formData) {
  await requireAdmin();
  const productId = readText(formData, "productId");
  const isPublished = readText(formData, "is_published") === "true";
  if (!productId) return { error: "Product ID is missing." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .update({ is_published: isPublished })
    .eq("id", productId)
    .select("id")
    .maybeSingle();
  if (error) return { error: `Could not update publish status: ${error.message}` };
  if (!data) return { error: "This product no longer exists. Refresh the list." };

  revalidatePath("/admin/products");
  revalidatePath("/");
  return { success: true, message: isPublished ? "Product published." : "Product unpublished." };
}

export async function deleteProductAction(_previousState, formData) {
  await requireAdmin();
  const productId = readText(formData, "productId");
  if (!productId) return { error: "Product ID is missing." };

  const supabase = await createClient();
  const { data: product, error: readError } = await supabase
    .from("products")
    .select("images")
    .eq("id", productId)
    .maybeSingle();
  if (readError) return { error: `Could not load this product: ${readError.message}` };
  if (!product) return { error: "This product no longer exists. Refresh the list." };

  const { data: deletedProduct, error: deleteError } = await supabase
    .from("products")
    .delete()
    .eq("id", productId)
    .select("id")
    .maybeSingle();
  if (deleteError) return { error: `Could not delete product: ${deleteError.message}` };
  if (!deletedProduct) return { error: "This product could not be deleted." };

  const imagePaths = normalizeProductImages(product.images, supabase)
    .map((image) => image.path)
    .filter(Boolean);
  let message = "Product deleted.";
  if (imagePaths.length) {
    const { error } = await supabase.storage.from(PRODUCT_IMAGE_BUCKET).remove(imagePaths);
    if (error) message += " Some images could not be removed from storage.";
  }

  revalidatePath("/admin/products");
  revalidatePath("/");
  return { success: true, message };
}
