import Link from "next/link";
import { requireAdmin } from "../../../../lib/supabase/admin";
import ProductForm from "../ProductForm";

export default async function NewProductPage() {
  await requireAdmin();

  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Link href="/admin/products" className="text-sm text-[#8B7658] underline underline-offset-2 hover:text-[#292722]">
          Back to Products
        </Link>
        <h1 className="mb-8 mt-3 text-3xl font-semibold">Add Product</h1>
        <ProductForm />
      </div>
    </main>
  );
}
