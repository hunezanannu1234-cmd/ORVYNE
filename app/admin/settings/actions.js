"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";
import { PRODUCT_IMAGE_BUCKET } from "../../../lib/product-images";

const allowedImageTypes = new Set(["image/avif", "image/gif", "image/jpeg", "image/png", "image/webp"]);
const maxImageSize = 10 * 1024 * 1024;

function text(formData, name) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function optionalUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function saveStoreSettingsAction(_previousState, formData) {
  await requireAdmin();
  const storeName = text(formData, "store_name");
  const description = text(formData, "store_description");
  const email = text(formData, "contact_email");
  const phone = text(formData, "contact_phone");
  const facebook = text(formData, "facebook_url");
  const instagram = text(formData, "instagram_url");
  const deliveryText = text(formData, "delivery_charge");
  const paymentMethod = text(formData, "payment_method");
  const currency = text(formData, "currency");
  const logoFile = formData.get("logo_file");

  if (!storeName || storeName.length > 100) return { error: "Enter a store name of 1 to 100 characters." };
  if (description.length > 1000) return { error: "Store description must be 1,000 characters or fewer." };
  if (phone.length > 40) return { error: "Contact phone must be 40 characters or fewer." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid contact email address." };
  if (!optionalUrl(facebook) || !optionalUrl(instagram)) return { error: "Social links must be complete HTTPS URLs." };
  if (!/^\d+(?:\.\d{1,2})?$/.test(deliveryText) || Number(deliveryText) > 10000000) {
    return { error: "Enter a delivery charge of zero or more with up to two decimal places." };
  }
  if (paymentMethod !== "Cash on Delivery") return { error: "Cash on Delivery is the only supported payment method." };
  if (currency !== "PKR") return { error: "PKR is the supported store currency." };

  const hasUpload = logoFile && typeof logoFile === "object" && typeof logoFile.arrayBuffer === "function" && logoFile.size > 0;
  if (hasUpload && (!allowedImageTypes.has(logoFile.type) || logoFile.size > maxImageSize)) {
    return { error: "Use a JPG, PNG, WebP, AVIF, or GIF logo up to 10 MB." };
  }

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("store_settings")
    .select("logo_path")
    .eq("id", true)
    .maybeSingle();
  if (readError) return { error: "Store settings are not available. Apply the ORVYNE store management migration, then try again." };

  let logoPath = existing?.logo_path || null;
  let uploadedPath = "";
  if (hasUpload) {
    const safeName = String(logoFile.name || "logo")
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(-100) || "logo";
    uploadedPath = `products/store-brand/${randomUUID()}-${safeName}`;
    const { error } = await supabase.storage.from(PRODUCT_IMAGE_BUCKET).upload(uploadedPath, logoFile, {
      cacheControl: "3600",
      contentType: logoFile.type,
      upsert: false,
    });
    if (error) return { error: `Logo upload failed: ${error.message}` };
    logoPath = uploadedPath;
  }

  const { error, data: updated } = await supabase.from("store_settings").update({
    store_name: storeName,
    logo_path: logoPath,
    store_description: description,
    contact_phone: phone || null,
    contact_email: email || null,
    facebook_url: facebook || null,
    instagram_url: instagram || null,
    delivery_charge: Number(deliveryText),
    payment_method: paymentMethod,
    currency,
    updated_at: new Date().toISOString(),
  }).eq("id", true).select("id").maybeSingle();

  if (error || !updated) {
    if (uploadedPath) await supabase.storage.from(PRODUCT_IMAGE_BUCKET).remove([uploadedPath]);
    return { error: "Store settings could not be saved. Please try again." };
  }

  revalidatePath("/admin/settings");
  revalidatePath("/");
  revalidatePath("/checkout");
  return { success: true, message: "Store settings saved." };
}
