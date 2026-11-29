"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { deleteReviewAction, setReviewApprovalAction, setReviewPublishedAction } from "../../app/admin/reviews/actions";

const initial = {};

export default function CustomerReviewRowActions({ review }) {
  const router = useRouter();
  const [approvalState, approvalAction, approvalPending] = useActionState(setReviewApprovalAction, initial);
  const [publishState, publishAction, publishPending] = useActionState(setReviewPublishedAction, initial);
  const [deleteState, deleteAction, deletePending] = useActionState(deleteReviewAction, initial);
  const message = approvalState.error || publishState.error || deleteState.error || approvalState.message || publishState.message || deleteState.message;
  const hasError = Boolean(approvalState.error || publishState.error || deleteState.error);

  useEffect(() => {
    if (approvalState.success || publishState.success || deleteState.success) router.refresh();
  }, [approvalState, deleteState, publishState, router]);

  function confirmDelete(event) {
    if (!window.confirm("Delete this review draft? This cannot be undone.")) event.preventDefault();
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <a href={`/admin/reviews/${encodeURIComponent(review.id)}/edit`} className="text-sm font-medium text-[#8B7658] underline underline-offset-2 hover:text-[#292722]">Edit</a>
      <form action={approvalAction}><input type="hidden" name="review_id" value={review.id} /><input type="hidden" name="approved" value={review.is_approved ? "false" : "true"} /><button type="submit" disabled={approvalPending} className="text-sm font-medium text-[#8B7658] underline underline-offset-2 disabled:opacity-50">{approvalPending ? "Saving…" : review.is_approved ? "Remove approval" : "Approve"}</button></form>
      <form action={publishAction}><input type="hidden" name="review_id" value={review.id} /><input type="hidden" name="published" value={review.is_published ? "false" : "true"} /><button type="submit" disabled={publishPending || (!review.is_approved && !review.is_published)} className="text-sm font-medium text-[#8B7658] underline underline-offset-2 disabled:cursor-not-allowed disabled:opacity-50">{publishPending ? "Saving…" : review.is_published ? "Unpublish" : review.is_approved ? "Publish" : "Approve to publish"}</button></form>
      <form action={deleteAction} onSubmit={confirmDelete}><input type="hidden" name="review_id" value={review.id} /><button type="submit" disabled={deletePending} className="text-sm font-medium text-red-700 underline underline-offset-2 disabled:opacity-50">{deletePending ? "Deleting…" : "Delete"}</button></form>
      {message && <span role={hasError ? "alert" : "status"} className={`w-full text-xs ${hasError ? "text-red-800" : "text-[#8B7658]"}`}>{message}</span>}
    </div>
  );
}
