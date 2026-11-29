import Link from "next/link";
import { notFound } from "next/navigation";
import ProductForm from "../../ProductForm";
import { normalizeProductImages } from "../../../../../lib/product-images";
import { requireAdmin } from "../../../../../lib/supabase/admin";
import { createClient } from "../../../../../lib/supabase/server";

export default async function EditProductPage({ params }) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();
  const { data: product, error } = await supabase
    .from("products")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !product) notFound();

  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Link href="/admin/products" className="text-sm text-[#8B7658] underline underline-offset-2 hover:text-[#292722]">
          Back to Products
        </Link>
        <h1 className="mb-8 mt-3 text-3xl font-semibold">Edit Product</h1>
        <ProductForm
          product={{
            ...product,
            images: normalizeProductImages(product.images, supabase),
          }}
        />
      </div>
    </main>
  );
}
