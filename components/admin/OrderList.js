"use client";

import { useMemo, useState } from "react";
import OrderStatusControl from "../../app/admin/orders/OrderStatusControl";

function amount(value) {
  const number = Number(value);
  return Number.isFinite(number) ? `Rs. ${new Intl.NumberFormat("en-PK", { maximumFractionDigits: 2 }).format(number)}` : "—";
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

const statuses = ["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"];

export default function OrderList({ orders }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const filtered = useMemo(() => {
    const value = query.trim().toLocaleLowerCase();
    return orders.filter((order) => {
      const matchesStatus = status === "All statuses" || order.status === status;
      const matchesQuery = !value || [order.order_number, order.customer_name, order.customer_phone, order.customer_city]
        .some((item) => String(item || "").toLocaleLowerCase().includes(value));
      return matchesStatus && matchesQuery;
    });
  }, [orders, query, status]);

  return (
    <>
      <section className="mb-5 flex flex-col gap-3 border border-[#E7DED0] bg-white p-4 sm:flex-row sm:items-end sm:justify-between">
        <label className="block text-sm font-medium">Search orders<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Order number, name, phone or city" className="mt-1 w-full border border-[#E7DED0] px-3 py-2 font-normal outline-none focus:border-[#C5A46D] sm:w-80" /></label>
        <label className="block text-sm font-medium">Status<select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 w-full border border-[#E7DED0] bg-white px-3 py-2 font-normal sm:w-52">{["All statuses", ...statuses].map((item) => <option key={item}>{item}</option>)}</select></label>
        <p className="text-xs text-[#8B7658]">Showing {filtered.length} of {orders.length}</p>
      </section>
      {filtered.length === 0 ? <section className="border border-[#E7DED0] bg-white p-8"><h2 className="text-lg font-semibold">No matching orders</h2><p className="mt-2 text-sm text-[#8B7658]">Adjust the search or status filter.</p></section> : (
        <div className="space-y-5">{filtered.map((order) => <article id={order.order_number} key={order.id} className="border border-[#E7DED0] bg-white p-5 sm:p-7">
          <div className="flex flex-col gap-5 border-b border-[#E7DED0] pb-5 lg:flex-row lg:items-start lg:justify-between"><div><h2 className="text-xl font-semibold">{order.order_number}</h2><p className="mt-1 text-sm text-[#8B7658]">{dateLabel(order.created_at)}</p></div><OrderStatusControl key={`${order.id}:${order.status}`} orderId={order.id} status={order.status} /></div>
          <div className="grid gap-6 py-5 md:grid-cols-2"><section><h3 className="text-xs font-semibold uppercase tracking-wider text-[#8B7658]">Customer</h3><p className="mt-2 font-medium">{order.customer_name}</p><p className="mt-1 text-sm">{order.customer_phone}</p><p className="mt-2 text-sm">{order.customer_city || "City not provided on this order"}</p><p className="mt-1 whitespace-pre-line text-sm leading-relaxed">{order.delivery_address}</p></section><section><h3 className="text-xs font-semibold uppercase tracking-wider text-[#8B7658]">Payment and total</h3><p className="mt-2 text-sm">{order.payment_method}</p><p className="mt-1 text-sm text-[#655F52]">Subtotal: {amount(order.subtotal)}</p><p className="mt-1 text-sm text-[#655F52]">Delivery: {amount(order.delivery_charge)}</p><p className="mt-1 font-semibold">Total: {amount(order.total)}</p></section></div>
          <section className="border-t border-[#E7DED0] pt-5"><h3 className="text-sm font-semibold">Items</h3><ul className="mt-3 divide-y divide-[#E7DED0]">{(order.order_items || []).map((item) => <li key={item.id} className="flex items-center gap-4 py-3">{item.image_url ? <img src={item.image_url} alt="" className="size-14 shrink-0 bg-[#E7DED0] object-cover" /> : <span aria-hidden="true" className="size-14 shrink-0 bg-[#E7DED0]" />}<div className="min-w-0 flex-1"><p className="font-medium">{item.product_title}</p>{item.variant && <p className="mt-1 text-xs text-[#8B7658]">{item.variant}</p>}<p className="mt-1 text-xs text-[#8B7658]">Quantity: {item.quantity} · Unit: {amount(item.unit_price)}</p></div><p className="text-sm font-medium">{amount(item.line_total)}</p></li>)}</ul></section>
        </article>)}</div>
      )}
    </>
  );
}
