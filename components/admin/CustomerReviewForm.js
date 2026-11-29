"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveReviewAction } from "../../app/admin/reviews/actions";

export default function CustomerReviewForm({ review = null }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveReviewAction, {});
  const [values, setValues] = useState({
    customer_name: review?.customer_name || "",
    city: review?.city || "",
    rating: review?.rating ? String(review.rating) : "",
    review_text: review?.review_text || "",
  });

  useEffect(() => {
    if (state.success) {
      router.push(`/admin/reviews?notice=${review?.id ? "updated" : "created"}`);
      router.refresh();
    }
  }, [review?.id, router, state]);

  function change(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  return (
    <form action={action} className="space-y-6">
      {review?.id && <input type="hidden" name="review_id" value={review.id} />}
      {state.error && <p role="alert" className="border border-red-200 bg-white px-4 py-3 text-sm text-red-800">{state.error}</p>}
      <section className="grid gap-5 border border-[#E7DED0] bg-white p-5 sm:grid-cols-2 sm:p-7">
        {review?.is_sample && <p className="border border-[#C5A46D] bg-[#F5F0E7] px-4 py-3 text-sm sm:col-span-2">This is a supplied sample draft. It is not publicly visible. Add verified customer details before approving or publishing.</p>}
        <label className="block text-sm font-medium">Customer name<input name="customer_name" maxLength={120} value={values.customer_name} onChange={change} placeholder="Enter the customer's name" className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /><span className="mt-1 block text-xs font-normal text-[#8B7658]">Required before approval.</span></label>
        <label className="block text-sm font-medium">City<input name="city" required minLength={2} maxLength={120} value={values.city} onChange={change} placeholder="Enter city" className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
        <label className="block text-sm font-medium">Rating<select name="rating" value={values.rating} onChange={change} className="mt-2 w-full border border-[#E7DED0] bg-white px-3 py-3 font-normal outline-none focus:border-[#C5A46D]"><option value="">Not set</option>{[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}</select><span className="mt-1 block text-xs font-normal text-[#8B7658]">Required before approval.</span></label>
        <label className="block text-sm font-medium sm:col-span-2">Review text<textarea name="review_text" required minLength={2} maxLength={3000} rows={5} value={values.review_text} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
      </section>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={() => router.push("/admin/reviews")} className="border border-[#C5A46D] px-5 py-3 text-sm font-medium hover:bg-white">Cancel</button>
        <button type="submit" disabled={pending} className="bg-[#C5A46D] px-5 py-3 text-sm font-semibold hover:bg-[#B8955B] disabled:cursor-wait disabled:opacity-60">{pending ? "Saving…" : "Save draft"}</button>
      </div>
    </form>
  );
}
