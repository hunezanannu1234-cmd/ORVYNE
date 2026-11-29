import Link from "next/link";
import { requireAdmin } from "../../../../lib/supabase/admin";
import CustomerReviewForm from "../../../../components/admin/CustomerReviewForm";

export default async function NewCustomerReviewPage() {
  await requireAdmin();
  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-4xl"><Link href="/admin/reviews" className="text-sm text-[#8B7658] underline underline-offset-2">Back to customer reviews</Link><h1 className="mb-2 mt-3 text-3xl font-semibold">Add review</h1><p className="mb-8 text-sm text-[#8B7658]">New entries are saved as unpublished drafts.</p><CustomerReviewForm /></div>
    </main>
  );
}
