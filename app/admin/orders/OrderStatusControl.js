"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updateOrderStatusAction } from "./actions";

const initialState = {};
const statuses = ["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"];

export default function OrderStatusControl({ orderId, status }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(updateOrderStatusAction, initialState);

  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state]);

  return (
    <div>
      <form action={formAction} className="flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="order_id" value={orderId} />
        <label className="sr-only" htmlFor={`status-${orderId}`}>Order status</label>
        <select
          id={`status-${orderId}`}
          name="status"
          defaultValue={status}
          disabled={pending || status === "Cancelled"}
          className="min-w-36 border border-[#E7DED0] bg-white px-3 py-2 text-sm text-[#292722] disabled:opacity-60"
        >
          {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <button type="submit" disabled={pending || status === "Cancelled"} className="bg-[#C5A46D] px-4 py-2 text-sm font-medium text-[#292722] hover:bg-[#B8955B] disabled:cursor-not-allowed disabled:opacity-60">
          {pending ? "Saving…" : "Save status"}
        </button>
      </form>
      {state.error && <p role="alert" className="mt-2 text-xs text-red-800">{state.error}</p>}
      {state.success && <p role="status" className="mt-2 text-xs text-[#8B7658]">{state.message}</p>}
    </div>
  );
}
