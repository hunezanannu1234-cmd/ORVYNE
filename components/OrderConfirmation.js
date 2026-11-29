"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CommerceFooter, CommerceHeader } from "./CommerceChrome";
import { formatPrice } from "../lib/format-price";

function amount(value) {
  return formatPrice(value);
}

export default function OrderConfirmation({ orderNumber }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/orders/${encodeURIComponent(orderNumber)}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Order confirmation is unavailable.");
        setOrder(data);
      })
      .catch((fetchError) => setError(fetchError.message || "Order confirmation is unavailable."))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  return (
    <>
      <CommerceHeader />
      <main className="min-h-[65vh] bg-[var(--paper)] text-[var(--ink)]">
        <section className="section">
          <div className="wrap wrap-narrow">
            <span className="eyebrow">ORVYNE</span>
            {loading ? (
              <p className="mt-8">Loading order confirmation…</p>
            ) : error ? (
              <div className="mt-8 border-t border-[var(--line)] pt-6" role="alert">
                <h1 className="text-3xl" style={{ fontFamily: "var(--ff-display)" }}>Order confirmation unavailable</h1>
                <p className="mt-3 text-[var(--mute)]">{error}</p>
              </div>
            ) : order ? (
              <div className="mt-8 border-t border-[var(--line)] pt-6">
                <h1 className="text-4xl sm:text-5xl" style={{ fontFamily: "var(--ff-display)" }}>Thank you for your order.</h1>
                <p className="mt-3 text-[var(--mute)]">Your Cash on Delivery order has been received.</p>
                <dl className="mt-8 grid gap-4 border-y border-[var(--line)] py-5 sm:grid-cols-2">
                  <div><dt className="text-xs uppercase tracking-wider text-[var(--mute)]">Order number</dt><dd className="mt-1 font-medium">{order.order_number}</dd></div>
                  <div><dt className="text-xs uppercase tracking-wider text-[var(--mute)]">Status</dt><dd className="mt-1">{order.status}</dd></div>
                  <div><dt className="text-xs uppercase tracking-wider text-[var(--mute)]">Payment</dt><dd className="mt-1">{order.payment_method}</dd></div>
                  <div><dt className="text-xs uppercase tracking-wider text-[var(--mute)]">Total</dt><dd className="mt-1">{amount(order.total)}</dd></div>
                </dl>
                {Array.isArray(order.items) && order.items.length > 0 && (
                  <ul className="divide-y divide-[var(--line)]">
                    {order.items.map((item, index) => (
                      <li key={`${item.product_title}:${index}`} className="flex justify-between gap-4 py-4 text-sm">
                        <span>{item.product_title}{item.variant ? ` · ${item.variant}` : ""} × {item.quantity}</span>
                        <span>{amount(item.line_total)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
            <Link href="/" className="btn-t btn-lg mt-8">Return to ORVYNE</Link>
          </div>
        </section>
      </main>
      <CommerceFooter />
    </>
  );
}
