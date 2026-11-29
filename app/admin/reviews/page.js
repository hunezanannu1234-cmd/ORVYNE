import Link from "next/link";
import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";
import CustomerReviewRowActions from "../../../components/admin/CustomerReviewRowActions";

function noticeFor(code) {
  if (code === "created") return "Review saved as a draft.";
  if (code === "updated") return "Review updated.";
  return "";
}

function ratingLabel(rating) {
  return Number.isInteger(Number(rating)) && Number(rating) >= 1 && Number(rating) <= 5 ? `${rating} / 5` : "Not set";
}

export default async function AdminReviewsPage({ searchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.from("customer_reviews")
    .select("id,customer_name,city,rating,review_text,is_approved,is_published,is_sample,created_at")
    .order("created_at", { ascending: false });

  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-4 border-b border-[#E7DED0] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-sm text-[#8B7658]">Admin / Store</p><h1 className="mt-2 text-3xl font-semibold">Customer reviews</h1><p className="mt-2 text-sm text-[#8B7658]">Review drafts stay private until they are complete, approved and published.</p></div>
          <Link href="/admin/reviews/new" className="inline-flex justify-center bg-[#C5A46D] px-5 py-3 text-sm font-semibold hover:bg-[#B8955B]">Add review</Link>
        </header>

        {noticeFor(params?.notice) && <p role="status" className="mb-5 border border-[#C5A46D] bg-white px-4 py-3 text-sm">{noticeFor(params.notice)}</p>}
        {error ? (
          <section role="alert" className="border border-red-200 bg-white p-6 text-sm text-red-800">Reviews are not available. Apply `202611290002_customer_reviews.sql` in the Supabase SQL Editor, then refresh.</section>
        ) : !data?.length ? (
          <section className="border border-[#E7DED0] bg-white p-8"><h2 className="text-lg font-semibold">No review drafts yet</h2><p className="mt-2 text-sm text-[#8B7658]">Add a review to begin managing customer feedback.</p></section>
        ) : (
          <div className="overflow-x-auto border border-[#E7DED0] bg-white">
            <table className="w-full min-w-[940px] border-collapse text-left text-sm">
              <thead className="bg-[#E7DED0]"><tr><th className="px-4 py-3">Review</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Rating</th><th className="px-4 py-3">Approval</th><th className="px-4 py-3">Publication</th><th className="px-4 py-3">Actions</th></tr></thead>
              <tbody>{data.map((review) => <tr key={review.id} className="border-t border-[#E7DED0] align-top">
                <td className="max-w-sm px-4 py-4"><p className="whitespace-pre-line leading-relaxed">{review.review_text}</p>{review.is_sample && <span className="mt-2 inline-flex border border-[#C5A46D] px-2 py-1 text-[11px] font-medium text-[#655F52]">Sample draft · not published</span>}</td>
                <td className="px-4 py-4"><p className="font-medium">{review.customer_name || "Name not provided"}</p><p className="mt-1 text-xs text-[#8B7658]">{review.city}</p></td>
                <td className="px-4 py-4">{ratingLabel(review.rating)}</td>
                <td className="px-4 py-4">{review.is_approved ? "Approved" : "Draft"}</td>
                <td className="px-4 py-4">{review.is_published ? "Published" : "Unpublished"}</td>
                <td className="min-w-56 px-4 py-4"><CustomerReviewRowActions review={review} /></td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
