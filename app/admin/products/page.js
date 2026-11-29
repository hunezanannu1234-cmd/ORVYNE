import Link from "next/link";
import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";
import { formatPrice } from "../../../lib/format-price";
import { calculateProductPricing } from "../../../lib/product-pricing";
import { normalizeProductImages } from "../../../lib/product-images";
import ProductRowActions from "./ProductRowActions";

function noticeFor(code) {
  if (code === "created") return "Product created.";
  if (code === "updated") return "Product updated.";
  return "";
}

function variantsLabel(variants) {
  if (!Array.isArray(variants)) return "—";
  const labels = variants
    .map((variant) => typeof variant === "string" ? variant : variant?.label)
    .filter((label) => typeof label === "string" && label.trim());
  return labels.length ? labels.join(", ") : "—";
}

export default async function ProductsPage({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").select("*");
  const products = (data || []).map((product) => ({
    ...product,
    images: normalizeProductImages(product.images, supabase),
  }));
  const query = String(params?.q || "").trim().toLocaleLowerCase();
  const status = String(params?.status || "all");
  const visibleProducts = products.filter((product) => {
    const matchesQuery = !query || String(product.title || "").toLocaleLowerCase().includes(query) || String(product.slug || "").toLocaleLowerCase().includes(query);
    const matchesStatus = status === "all" || (status === "published" ? Boolean(product.is_published) : !product.is_published);
    return matchesQuery && matchesStatus;
  });

  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 border-b border-[#E7DED0] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link href="/admin" className="text-sm text-[#8B7658] underline underline-offset-2 hover:text-[#292722]">
              Admin Dashboard
            </Link>
            <h1 className="mt-3 text-3xl font-semibold">Products</h1>
            <p className="mt-2 text-sm text-[#8B7658]">Manage product details, images, stock, and publishing.</p>
          </div>
          <Link
            href="/admin/products/new"
            className="inline-flex items-center justify-center bg-[#C5A46D] px-5 py-3 text-sm font-semibold text-[#292722] hover:bg-[#B8955B]"
          >
            Add Product
          </Link>
        </header>

        {noticeFor(params?.notice) && (
          <p role="status" className="mb-5 border border-[#C5A46D] bg-white px-4 py-3 text-sm">
            {noticeFor(params.notice)}
          </p>
        )}

        <form method="get" className="mb-5 flex flex-col gap-3 border border-[#E7DED0] bg-white p-4 sm:flex-row sm:items-end">
          <label className="block flex-1 text-sm font-medium">Search products<input name="q" type="search" defaultValue={params?.q || ""} placeholder="Product title or URL slug" className="mt-1 w-full border border-[#E7DED0] px-3 py-2 font-normal outline-none focus:border-[#C5A46D]" /></label>
          <label className="block text-sm font-medium">Publishing status<select name="status" defaultValue={status} className="mt-1 w-full border border-[#E7DED0] bg-white px-3 py-2 font-normal sm:w-48"><option value="all">All products</option><option value="published">Published</option><option value="draft">Draft</option></select></label>
          <button className="bg-[#292722] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#4A473F]">Filter</button>
        </form>

        {error ? (
          <section role="alert" className="border border-red-200 bg-white p-6 text-sm text-red-800">
            Could not load products: {error.message}
          </section>
        ) : visibleProducts.length === 0 ? (
          <section className="border border-[#E7DED0] bg-white p-8">
            <h2 className="text-lg font-semibold">{products.length ? "No matching products" : "No products yet"}</h2>
            <p className="mt-2 text-sm text-[#8B7658]">{products.length ? "Adjust the search or publishing filter." : "Add a product to begin managing your catalog."}</p>
          </section>
        ) : (
          <div className="overflow-x-auto border border-[#E7DED0] bg-white">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-[#E7DED0] text-[#292722]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Product</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Price</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Stock</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Variants</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleProducts.map((product) => {
                  const isPublished = Boolean(product.is_published);
                  const firstImage = product.images[0];
                  const pricing = calculateProductPricing(product.price, product.compare_at_price);
                  const displayStock = product.display_stock ?? 69;
                  const soldCount = product.sold_count ?? 300;
                  return (
                    <tr key={product.id} className="border-t border-[#E7DED0] align-middle">
                      <td className="px-4 py-4">
                        <div className="flex min-w-64 items-center gap-3">
                          {firstImage ? (
                            <img src={firstImage.url} alt={firstImage.alt || ""} className="size-14 shrink-0 bg-[#E7DED0] object-cover" />
                          ) : (
                            <span aria-hidden="true" className="size-14 shrink-0 bg-[#E7DED0]" />
                          )}
                          <div>
                            <p className="font-medium">{product.title}</p>
                            <p className="mt-1 text-xs text-[#8B7658]">{product.images.length} image{product.images.length === 1 ? "" : "s"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium">{formatPrice(product.price)}</p>
                        {pricing.hasDiscount && (
                          <p className="mt-1 text-xs text-[#8B7658]">
                            <span className="line-through">{formatPrice(pricing.originalPrice)}</span>
                            {pricing.discountPercentage > 0 ? ` · ${pricing.discountPercentage}% OFF` : ""}
                            {` · Save ${formatPrice(pricing.savings)}`}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <p>{product.stock ?? "—"}</p>
                        <p className="mt-1 text-xs text-[#8B7658]">
                          Display: {displayStock} · Sold: {soldCount}
                        </p>
                      </td>
                      <td className="max-w-56 px-4 py-4 text-[#8B7658]">{variantsLabel(product.variants)}</td>
                      <td className="px-4 py-4">
                        <span className={`inline-flex border px-2.5 py-1 text-xs ${isPublished ? "border-[#C5A46D] text-[#292722]" : "border-[#E7DED0] text-[#8B7658]"}`}>
                          {isPublished ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <ProductRowActions productId={product.id} isPublished={isPublished} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
