import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "../../../../../lib/supabase/admin";
import { createClient } from "../../../../../lib/supabase/server";
import CustomerReviewForm from "../../../../../components/admin/CustomerReviewForm";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function EditCustomerReviewPage({ params }) {
  await requireAdmin();
  const { id } = await params;
  if (!uuidPattern.test(id)) notFound();
  const supabase = await createClient();
  const { data: review, error } = await supabase.from("customer_reviews").select("*").eq("id", id).maybeSingle();
  if (error || !review) notFound();

  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-4xl"><Link href="/admin/reviews" className="text-sm text-[#8B7658] underline underline-offset-2">Back to customer reviews</Link><h1 className="mb-8 mt-3 text-3xl font-semibold">Edit review</h1><CustomerReviewForm review={review} /></div>
    </main>
  );
}
