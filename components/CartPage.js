"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CommerceFooter, CommerceHeader } from "./CommerceChrome";
import { formatPrice } from "../lib/format-price";

const CART_KEY = "orvyne-cart";
const MAX_ITEM_QUANTITY = 5;

function readCart() {
  try {
    const value = JSON.parse(window.localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(value)
      ? value.filter((item) => item && typeof item.product_id === "string").map((item) => ({
        ...item,
        quantity: Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.floor(Number(item.quantity) || 1))),
      }))
      : [];
  } catch {
    return [];
  }
}

function writeCart(items) {
  window.localStorage.setItem(CART_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event("orvyne:cart-updated"));
}

function amount(value) {
  return formatPrice(value);
}

export default function CartPage() {
  const [cart, setCart] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [addedConfirmation, setAddedConfirmation] = useState(false);

  useEffect(() => {
    setCart(readCart());
    if (new URLSearchParams(window.location.search).get("added") === "1") {
      setAddedConfirmation(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
    fetch("/api/storefront/products", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Product information is unavailable.");
        setProducts(Array.isArray(payload.products) ? payload.products : []);
      })
      .catch((error) => setLoadError(error.message || "Product information is unavailable."))
      .finally(() => setLoading(false));
  }, []);

  const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const rows = cart.map((item) => ({ item, product: productById.get(item.product_id) || null }));
  const subtotal = rows.reduce((total, { item, product }) => {
    if (!product) return total;
    return total + Math.round(Number(product.price) * 100) * Number(item.quantity);
  }, 0) / 100;
  const hasUnavailableItems = rows.some(({ product }) => !product);

  function persist(nextCart) {
    setCart(nextCart);
    writeCart(nextCart);
  }

  function removeItem(item) {
    persist(cart.filter((entry) => !(entry.product_id === item.product_id && (entry.variant || null) === (item.variant || null))));
  }

  function changeQuantity(item, requested) {
    const product = productById.get(item.product_id);
    if (!product) return;
    const quantity = Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.floor(Number(requested) || 1)));
    persist(cart.map((entry) => entry.product_id === item.product_id && (entry.variant || null) === (item.variant || null)
      ? { ...entry, quantity }
      : entry));
  }

  return (
    <>
      <CommerceHeader />
      <main className="min-h-[65vh] bg-[var(--paper)] text-[var(--ink)]">
        <section className="section">
          <div className="wrap">
            <span className="eyebrow">Your bag</span>
            <h1 className="mt-2 text-4xl sm:text-5xl" style={{ fontFamily: "var(--ff-display)" }}>Shopping cart</h1>
            {addedConfirmation && <p role="status" className="mt-6 border border-[var(--line)] bg-white px-4 py-3 text-sm">Added to your shopping cart.</p>}

            {loading ? (
              <p className="mt-10 border-t border-[var(--line)] py-6 text-[var(--mute)]">Loading your cart…</p>
            ) : loadError ? (
              <div className="mt-10 border-t border-[var(--line)] py-6" role="alert">
                <p>{loadError}</p>
                <Link href="/" className="mt-4 inline-block underline underline-offset-4">Return to the store</Link>
              </div>
            ) : rows.length === 0 ? (
              <div className="mt-10 border-t border-[var(--line)] py-8">
                <p>Your cart is empty.</p>
                <Link href="/" className="btn-t btn-lg mt-6">Continue shopping</Link>
              </div>
            ) : (
              <div className="mt-8 grid gap-10 border-t border-[var(--line)] pt-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="divide-y divide-[var(--line)]">
                  {rows.map(({ item, product }) => {
                    const unavailable = !product;
                    const image = product?.images?.[0]?.url;
                    return (
                      <article key={`${item.product_id}:${item.variant || ""}`} className="grid grid-cols-[84px_minmax(0,1fr)] gap-4 py-6 sm:grid-cols-[112px_minmax(0,1fr)_auto] sm:gap-6">
                        {image ? (
                          <img src={image} alt={product.title || "Product"} className="aspect-[4/5] w-full bg-[var(--stone)] object-cover" />
                        ) : (
                          <div aria-hidden="true" className="aspect-[4/5] w-full bg-[var(--stone)]" />
                        )}
                        <div className="min-w-0">
                          <h2 className="text-lg font-medium" style={{ fontFamily: "var(--ff-display)" }}>{product?.title || "Item unavailable"}</h2>
                          {item.variant && <p className="mt-1 text-sm text-[var(--mute)]">{item.variant}</p>}
                          <p className="mt-2 text-sm">{product ? amount(product.price) : "—"}</p>
                          {unavailable && <p className="mt-2 text-sm text-[var(--orvyne-bronze)]" role="status">This item is no longer available.</p>}
                          <div className="mt-4 flex flex-wrap items-center gap-4">
                            <div className="inline-flex items-center border border-[var(--line)]" aria-label="Quantity controls">
                              <button type="button" className="px-3 py-2 disabled:opacity-50" disabled={!product || Number(item.quantity) <= 1} onClick={() => changeQuantity(item, Number(item.quantity) - 1)} aria-label="Decrease quantity">−</button>
                              <input type="number" min="1" max={MAX_ITEM_QUANTITY} aria-label="Quantity" inputMode="numeric" pattern="[0-9]*" className="w-12 border-x border-[var(--line)] bg-transparent py-2 text-center" value={item.quantity} onChange={(event) => changeQuantity(item, event.target.value)} />
                              <button type="button" className="px-3 py-2 disabled:opacity-50" disabled={!product || Number(item.quantity) >= MAX_ITEM_QUANTITY} onClick={() => changeQuantity(item, Number(item.quantity) + 1)} aria-label="Increase quantity">+</button>
                            </div>
                            <button type="button" onClick={() => removeItem(item)} className="text-sm text-[var(--mute)] underline underline-offset-4 hover:text-[var(--ink)]">Remove</button>
                          </div>
                        </div>
                        <p className="col-start-2 text-right text-sm sm:col-start-3 sm:row-start-1">{product && !unavailable ? amount(Number(product.price) * Number(item.quantity)) : "—"}</p>
                      </article>
                    );
                  })}
                </div>

                <aside className="h-fit border-t border-[var(--line)] pt-5 lg:sticky lg:top-28">
                  <h2 className="text-xl" style={{ fontFamily: "var(--ff-display)" }}>Order summary</h2>
                  <div className="mt-5 flex justify-between border-b border-[var(--line)] pb-4 text-sm">
                    <span>Subtotal</span><span>{amount(subtotal)}</span>
                  </div>
                  <div className="flex justify-between py-4 font-semibold">
                    <span>Total</span><span>{amount(subtotal)}</span>
                  </div>
                  <Link aria-disabled={hasUnavailableItems || rows.length === 0} onClick={(event) => { if (hasUnavailableItems || rows.length === 0) event.preventDefault(); }} className={`btn-t btn-lg mt-5 w-full${hasUnavailableItems ? " pointer-events-none opacity-50" : ""}`} href={hasUnavailableItems ? "/cart" : "/checkout"}>Continue to checkout</Link>
                  <Link href="/" className="mt-4 block text-center text-sm underline underline-offset-4">Continue shopping</Link>
                </aside>
              </div>
            )}
          </div>
        </section>
      </main>
      <CommerceFooter />
    </>
  );
}
