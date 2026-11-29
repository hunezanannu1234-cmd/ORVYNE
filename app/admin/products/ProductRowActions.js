"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { deleteProductAction, setProductPublishedAction } from "./actions";

const initialActionState = { error: "", success: false, message: "" };

export default function ProductRowActions({ productId, isPublished }) {
  const router = useRouter();
  const [publishState, publishAction, publishPending] = useActionState(
    setProductPublishedAction,
    initialActionState,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteProductAction,
    initialActionState,
  );

  useEffect(() => {
    if (publishState.success || deleteState.success) router.refresh();
  }, [deleteState, publishState, router]);

  function confirmDelete(event) {
    if (!window.confirm("Delete this product and its stored images? This cannot be undone.")) {
      event.preventDefault();
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <form action={publishAction}>
        <input type="hidden" name="productId" value={productId} />
        <input type="hidden" name="is_published" value={isPublished ? "false" : "true"} />
        <button
          type="submit"
          disabled={publishPending}
          className="text-sm font-medium text-[#8B7658] underline underline-offset-2 hover:text-[#292722] disabled:opacity-50"
        >
          {publishPending ? "Saving…" : isPublished ? "Unpublish" : "Publish"}
        </button>
      </form>

      <a
        href={`/admin/products/${encodeURIComponent(productId)}/edit`}
        className="text-sm font-medium text-[#8B7658] underline underline-offset-2 hover:text-[#292722]"
      >
        Edit
      </a>

      <form action={deleteAction} onSubmit={confirmDelete}>
        <input type="hidden" name="productId" value={productId} />
        <button
          type="submit"
          disabled={deletePending}
          className="text-sm font-medium text-red-700 underline underline-offset-2 hover:text-red-900 disabled:opacity-50"
        >
          {deletePending ? "Deleting…" : "Delete"}
        </button>
      </form>

      {(publishState.error || deleteState.error || deleteState.message) && (
        <span role={publishState.error || deleteState.error ? "alert" : "status"} className="w-full text-xs text-[#8B7658]">
          {publishState.error || deleteState.error || deleteState.message}
        </span>
      )}
    </div>
  );
}
