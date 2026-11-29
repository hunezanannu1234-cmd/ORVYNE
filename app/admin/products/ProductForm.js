"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatPrice } from "../../../lib/format-price";
import { calculateProductPricing } from "../../../lib/product-pricing";
import { saveProductAction } from "./actions";

const initialActionState = { error: "", success: false };

function variantText(variants) {
  if (Array.isArray(variants)) {
    return variants
      .map((variant) => typeof variant === "string" ? variant : variant?.label || "")
      .filter(Boolean)
      .join("\n");
  }
  return typeof variants === "string" ? variants : "";
}

function formatWholeCount(value) {
  const count = Number(value);
  return Number.isInteger(count) && count >= 0
    ? new Intl.NumberFormat("en-IN").format(count)
    : "—";
}

export default function ProductForm({ product = null }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(saveProductAction, initialActionState);
  const [existingImages, setExistingImages] = useState(product?.images || []);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [sellingPrice, setSellingPrice] = useState(
    product?.price !== null && product?.price !== undefined ? String(product.price) : "",
  );
  const [originalPrice, setOriginalPrice] = useState(
    product?.compare_at_price !== null && product?.compare_at_price !== undefined
      ? String(product.compare_at_price)
      : "",
  );
  const [displayStock, setDisplayStock] = useState(
    product?.display_stock !== null && product?.display_stock !== undefined
      ? String(product.display_stock)
      : "69",
  );
  const [soldCount, setSoldCount] = useState(
    product?.sold_count !== null && product?.sold_count !== undefined
      ? String(product.sold_count)
      : "300",
  );

  const pricing = calculateProductPricing(sellingPrice, originalPrice);
  const originalNotGreater = originalPrice.trim() !== ""
    && pricing.sellingPrice !== null
    && pricing.originalPrice !== null
    && pricing.originalPrice <= pricing.sellingPrice;

  useEffect(() => {
    if (!state.success) return;
    const notice = product?.id ? "updated" : "created";
    router.replace(`/admin/products?notice=${notice}`);
    router.refresh();
  }, [product?.id, router, state]);

  function handleFilesChange(event) {
    setSelectedFiles(Array.from(event.target.files || []));
  }

  function removeExistingImage(index) {
    setExistingImages((images) => images.filter((_, imageIndex) => imageIndex !== index));
  }

  return (
    <form action={formAction} className="space-y-8">
      {product?.id && <input type="hidden" name="productId" value={product.id} />}
      <input
        type="hidden"
        name="retainedImages"
        value={JSON.stringify(existingImages.map(({ path, url, alt }) => ({ path, url, alt })))}
      />

      {state.error && (
        <p role="alert" className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}

      <section className="grid gap-6 border border-[#E7DED0] bg-white p-6 md:grid-cols-2">
        <label className="block md:col-span-2">
          <span className="mb-2 block text-sm font-medium text-[#292722]">Product title</span>
          <input
            name="title"
            type="text"
            required
            maxLength={180}
            defaultValue={product?.title || ""}
            className="w-full border border-[#E7DED0] bg-white px-3 py-3 text-[#292722] outline-none focus:border-[#C5A46D]"
          />
        </label>

        <label className="block md:col-span-2">
          <span className="mb-2 block text-sm font-medium text-[#292722]">Description</span>
          <textarea
            name="description"
            rows={5}
            maxLength={10000}
            defaultValue={product?.description || ""}
            className="w-full resize-y border border-[#E7DED0] bg-white px-3 py-3 text-[#292722] outline-none focus:border-[#C5A46D]"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#292722]">Selling price (PKR)</span>
          <input
            name="price"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            required
            value={sellingPrice}
            onChange={(event) => setSellingPrice(event.target.value)}
            className="w-full border border-[#E7DED0] bg-white px-3 py-3 text-[#292722] outline-none focus:border-[#C5A46D]"
          />
          <span className="mt-1.5 block text-xs text-[#8B7658]">
            Charged in cart, Buy Now, and checkout.
          </span>
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#292722]">Original price (PKR)</span>
          <input
            name="compare_at_price"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={originalPrice}
            onChange={(event) => setOriginalPrice(event.target.value)}
            className="w-full border border-[#E7DED0] bg-white px-3 py-3 text-[#292722] outline-none focus:border-[#C5A46D]"
          />
          <span className="mt-1.5 block text-xs text-[#8B7658]">
            Optional crossed-out price used to calculate discount and savings.
          </span>
        </label>

        <div className="border border-[#E7DED0] bg-[#F5F0E7] p-4 md:col-span-2" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#8B7658]">
            Automatic storefront pricing &amp; display preview
          </p>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-2">
            <span className="text-2xl font-semibold text-[#292722]">
              {pricing.sellingPrice !== null ? formatPrice(pricing.sellingPrice) : "—"}
            </span>
            {pricing.hasDiscount && (
              <>
                <span className="text-sm text-[#8B7658] line-through">
                  {formatPrice(pricing.originalPrice)}
                </span>
                {pricing.discountPercentage > 0 && (
                  <span className="bg-[#E7DED0] px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-[#292722]">
                    {pricing.discountPercentage}% OFF
                  </span>
                )}
                <span className="text-xs font-semibold text-[#8B7658]">
                  Save {formatPrice(pricing.savings)}
                </span>
              </>
            )}
          </div>
          {originalNotGreater && (
            <p className="mt-2 text-xs text-red-700">
              Original price must be greater than selling price to save or show a discount.
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#E7DED0] pt-3 text-sm">
            <span className="font-semibold text-[#b42318]">
              {/^\d+$/.test(displayStock.trim()) ? `${formatWholeCount(displayStock)} In Stock` : "— In Stock"}
            </span>
            <span className="text-[#8B7658]">
              {/^\d+$/.test(soldCount.trim()) ? `${formatWholeCount(soldCount)} Sold` : "— Sold"}
            </span>
          </div>
        </div>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#292722]">Storefront display stock count</span>
          <input
            name="display_stock"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            required
            value={displayStock}
            onChange={(event) => setDisplayStock(event.target.value)}
            className="w-full border border-[#E7DED0] bg-white px-3 py-3 text-[#292722] outline-none focus:border-[#C5A46D]"
          />
          <span className="mt-1.5 block text-xs text-[#8B7658]">
            Displayed on the product page (e.g. 69 In Stock). Separate from inventory stock.
          </span>
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#292722]">Sold count</span>
          <input
            name="sold_count"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            required
            value={soldCount}
            onChange={(event) => setSoldCount(event.target.value)}
            className="w-full border border-[#E7DED0] bg-white px-3 py-3 text-[#292722] outline-none focus:border-[#C5A46D]"
          />
          <span className="mt-1.5 block text-xs text-[#8B7658]">
            Displayed on the product page (e.g. 300 Sold).
          </span>
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#292722]">Inventory stock</span>
          <input
            name="stock"
            type="number"
            inputMode="numeric"
            min="0"
            step="1"
            required
            defaultValue={product?.stock ?? ""}
            className="w-full border border-[#E7DED0] bg-white px-3 py-3 text-[#292722] outline-none focus:border-[#C5A46D]"
          />
          <span className="mt-1.5 block text-xs text-[#8B7658]">
            Internal inventory record.
          </span>
        </label>

        <label className="block md:col-span-2">
          <span className="mb-2 block text-sm font-medium text-[#292722]">Variants</span>
          <textarea
            name="variants"
            rows={3}
            defaultValue={variantText(product?.variants)}
            aria-describedby="variant-help"
            className="w-full resize-y border border-[#E7DED0] bg-white px-3 py-3 text-[#292722] outline-none focus:border-[#C5A46D]"
          />
          <span id="variant-help" className="mt-2 block text-xs text-[#8B7658]">
            Enter one variant per line.
          </span>
        </label>
      </section>

      <section className="space-y-5 border border-[#E7DED0] bg-white p-6">
        <div>
          <h2 className="text-lg font-semibold text-[#292722]">Product images</h2>
          <p className="mt-1 text-sm text-[#8B7658]">Upload one or more image files.</p>
        </div>

        {existingImages.length > 0 && (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {existingImages.map((image, index) => (
              <li key={`${image.path || image.url}-${index}`} className="border border-[#E7DED0] p-2">
                <img
                  src={image.url}
                  alt={image.alt || `Product image ${index + 1}`}
                  className="aspect-square w-full bg-[#E7DED0] object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeExistingImage(index)}
                  className="mt-2 text-sm text-[#8B7658] underline underline-offset-2 hover:text-[#292722]"
                >
                  Remove image
                </button>
              </li>
            ))}
          </ul>
        )}

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[#292722]">Add image files</span>
          <input
            name="imageFiles"
            type="file"
            accept="image/avif,image/gif,image/jpeg,image/png,image/webp"
            multiple
            onChange={handleFilesChange}
            className="block w-full text-sm text-[#292722] file:mr-4 file:border-0 file:bg-[#E7DED0] file:px-4 file:py-2 file:text-[#292722]"
          />
        </label>

        {selectedFiles.length > 0 && (
          <ul className="space-y-1 text-sm text-[#8B7658]" aria-label="Selected image files">
            {selectedFiles.map((file, index) => <li key={`${file.name}-${index}`}>{file.name}</li>)}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-5 border border-[#E7DED0] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
        <label className="inline-flex items-center gap-3 text-sm font-medium text-[#292722]">
          <input
            name="is_published"
            type="checkbox"
            defaultChecked={Boolean(product?.is_published)}
            className="size-4 accent-[#C5A46D]"
          />
          Published
        </label>

        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Link
            href="/admin/products"
            className="border border-[#C5A46D] px-5 py-3 text-center text-sm font-medium text-[#292722] hover:bg-[#F5F0E7]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={pending}
            className="bg-[#C5A46D] px-5 py-3 text-sm font-semibold text-[#292722] hover:bg-[#B8955B] disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? "Saving…" : "Save product"}
          </button>
        </div>
      </section>
    </form>
  );
}
