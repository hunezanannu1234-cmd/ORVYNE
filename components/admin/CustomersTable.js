"use client";

import { useMemo, useState } from "react";

function money(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `Rs. ${new Intl.NumberFormat("en-PK", { maximumFractionDigits: 2 }).format(amount)}` : "—";
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
}

export default function CustomersTable({ customers }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const value = query.trim().toLocaleLowerCase();
    if (!value) return customers;
    return customers.filter((customer) => [customer.name, customer.phone, customer.city, ...customer.orders.map((order) => order.order_number)]
      .some((item) => String(item || "").toLocaleLowerCase().includes(value)));
  }, [customers, query]);

  return (
    <section className="border border-[#E7DED0] bg-white">
      <div className="flex flex-col gap-3 border-b border-[#E7DED0] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div><h2 className="font-semibold">Customer records</h2><p className="mt-1 text-xs text-[#8B7658]">Customers are grouped from existing order phone numbers; no separate customer rows are created.</p></div>
        <label className="text-sm">Search customers<input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Name, phone, city or order" className="mt-1 block w-full border border-[#E7DED0] px-3 py-2 outline-none focus:border-[#C5A46D] sm:w-72" /></label>
      </div>
      {filtered.length === 0 ? <p className="p-6 text-sm text-[#8B7658]">{customers.length ? "No customers match this search." : "No customer orders yet."}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead className="bg-[#E7DED0]"><tr><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Mobile</th><th className="px-4 py-3">City</th><th className="px-4 py-3">Orders</th><th className="px-4 py-3">Previous order history</th></tr></thead>
            <tbody>{filtered.map((customer) => <tr key={customer.key} className="border-t border-[#E7DED0] align-top"><td className="px-4 py-4 font-medium">{customer.name || "Name unavailable"}</td><td className="whitespace-nowrap px-4 py-4">{customer.phone || "Phone unavailable"}</td><td className="px-4 py-4">{customer.city || "—"}</td><td className="px-4 py-4">{customer.orders.length}</td><td className="px-4 py-4"><details><summary className="cursor-pointer text-[#8B7658] underline underline-offset-2">View history</summary><ul className="mt-3 min-w-56 space-y-2">{customer.orders.map((order) => <li key={order.id} className="border-l-2 border-[#C5A46D] pl-3"><a className="font-medium text-[#292722] underline underline-offset-2" href={`/admin/orders#${encodeURIComponent(order.order_number)}`}>{order.order_number}</a><p className="mt-1 text-xs text-[#655F52]">{dateLabel(order.created_at)} · {order.status} · {money(order.total)}</p></li>)}</ul></details></td></tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
