"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CommerceFooter, CommerceHeader } from "./CommerceChrome";
import { formatPrice } from "../lib/format-price";

const CART_KEY = "orvyne-cart";
const BUY_NOW_KEY = "orvyne-buy-now";
const MAX_ITEM_QUANTITY = 5;

const customerFieldNames = ["customer_name", "customer_phone", "customer_city", "delivery_address"];

function isPakistaniMobile(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("0092")) digits = digits.slice(4);
  else if (digits.startsWith("92")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return /^3\d{9}$/.test(digits);
}

function validateCustomerField(name, value) {
  const text = String(value || "").trim();
  if (!text) {
    return {
      customer_name: "Enter your full name.",
      customer_phone: "Enter your mobile number.",
      customer_city: "Enter your city.",
      delivery_address: "Enter your complete delivery address.",
    }[name] || "Complete this field.";
  }
  if (name === "customer_name" && (text.length < 2 || text.length > 180)) return "Enter a name between 2 and 180 characters.";
  if (name === "customer_phone" && !isPakistaniMobile(text)) return "Enter a valid Pakistani mobile number, e.g. 03XXXXXXXXX or +923XXXXXXXXX.";
  if (name === "customer_city" && (text.length < 2 || text.length > 120)) return "Enter a city between 2 and 120 characters.";
  if (name === "delivery_address" && (text.length < 8 || text.length > 1200)) return "Enter a complete address between 8 and 1200 characters.";
  return "";
}

function optionLabel(option) {
  return typeof option === "string" ? option : option && typeof option.label === "string" ? option.label : "";
}

function productVariant(item, product) {
  const options = Array.isArray(product?.variants) ? product.variants : [];
  if (!options.length) return item.variant || null;
  if (item.variant) return item.variant;
  const selected = options.find((option) => option && typeof option === "object" && option.selected && option.available !== false);
  const available = selected || options.find((option) => !(option && typeof option === "object" && option.available === false));
  return optionLabel(available) || null;
}

function isVariantAvailable(product, variant) {
  const options = Array.isArray(product?.variants) ? product.variants : [];
  if (!options.length) return !variant;
  return options.some((option) => optionLabel(option) === variant && !(option && typeof option === "object" && option.available === false));
}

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

function CheckoutField({ id, label, name, type = "text", value, error, placeholder, autoComplete, maxLength, minLength, inputMode, onChange, onBlur, multiline = false }) {
  const sharedProps = {
    id,
    name,
    value,
    required: true,
    placeholder,
    autoComplete,
    maxLength,
    minLength,
    inputMode,
    "aria-invalid": Boolean(error),
    "aria-describedby": `${id}-error`,
    onChange: (event) => onChange(name, event.target.value),
    onBlur: () => onBlur(name),
  };

  return (
    <label className={`place-order-field${multiline ? " place-order-field--wide" : ""}`} htmlFor={id}>
      <span className="field-label">{label}</span>
      {multiline ? <textarea {...sharedProps} rows={4} /> : <input {...sharedProps} type={type} />}
      <span id={`${id}-error`} className="place-order-error" role="alert" hidden={!error}>{error || ""}</span>
    </label>
  );
}

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsError, setSettingsError] = useState("");
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [buyNowMode, setBuyNowMode] = useState(false);
  const [customer, setCustomer] = useState({
    customer_name: "",
    customer_phone: "",
    customer_city: "",
    delivery_address: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const submitLock = useRef(false);

  useEffect(() => {
    try {
      const isBuyNow = new URLSearchParams(window.location.search).get("buyNow") === "1";
      setBuyNowMode(isBuyNow);
      if (isBuyNow) {
        const savedItem = JSON.parse(window.sessionStorage.getItem(BUY_NOW_KEY) || "null");
        const quantity = Number(savedItem?.quantity);
        setCart(savedItem && typeof savedItem.product_id === "string" && Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_ITEM_QUANTITY
          ? [{ ...savedItem, quantity }]
          : []);
      } else {
        window.sessionStorage.removeItem(BUY_NOW_KEY);
        setCart(readCart());
      }
    } catch {
      setCart([]);
    }
    fetch("/api/storefront/products", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Product information is unavailable.");
        setProducts(Array.isArray(payload.products) ? payload.products : []);
      })
      .catch((error) => setLoadError(error.message || "Product information is unavailable."))
      .finally(() => setLoading(false));
    fetch("/api/storefront/settings", { cache: "no-store" })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok || !payload?.settings) throw new Error(payload.error || "Checkout settings are unavailable.");
        const amount = Number(payload.settings.delivery_charge);
        if (!Number.isFinite(amount) || amount < 0 || payload.settings.payment_method !== "Cash on Delivery" || payload.settings.currency !== "PKR") {
          throw new Error("Checkout settings need admin review before an order can be placed.");
        }
        setDeliveryCharge(Math.round(amount * 100) / 100);
      })
      .catch((error) => setSettingsError(error.message || "Checkout settings are unavailable. Please try again later."))
      .finally(() => setSettingsLoading(false));
  }, []);

  const productById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const rows = cart.map((item) => {
    const product = productById.get(item.product_id) || null;
    const variant = product ? productVariant(item, product) : item.variant || null;
    return { item, product, variant };
  });
  const subtotalCents = rows.reduce((sum, { item, product }) => {
    if (!product || !Number.isFinite(Number(product.price)) || Number(product.price) < 0) return sum;
    return sum + Math.round(Number(product.price) * 100) * Number(item.quantity);
  }, 0);
  const subtotal = subtotalCents / 100;
  const total = subtotal + deliveryCharge;
  const canPlaceOrder = !settingsLoading && !settingsError && rows.length > 0 && rows.every(({ item, product, variant }) => (
    product && Number.isFinite(Number(product.price)) && Number(product.price) >= 0 &&
    Number.isInteger(Number(item.quantity)) && Number(item.quantity) >= 1 && Number(item.quantity) <= MAX_ITEM_QUANTITY &&
    isVariantAvailable(product, variant)
  ));

  function changeCustomerField(name, value) {
    setCustomer((current) => ({ ...current, [name]: value }));
    if (fieldErrors[name]) setFieldErrors((current) => ({ ...current, [name]: validateCustomerField(name, value) }));
  }

  function validateBlurredField(name) {
    setFieldErrors((current) => ({ ...current, [name]: validateCustomerField(name, customer[name]) }));
  }

  async function placeOrder(event) {
    event.preventDefault();
    if (submitLock.current) return;
    setSubmitError("");
    const nextFieldErrors = Object.fromEntries(customerFieldNames
      .map((name) => [name, validateCustomerField(name, customer[name])])
      .filter(([, message]) => Boolean(message)));
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length) {
      const firstInvalid = document.getElementById({
        customer_name: "checkout-customer-name",
        customer_phone: "checkout-customer-phone",
        customer_city: "checkout-customer-city",
        delivery_address: "checkout-delivery-address",
      }[Object.keys(nextFieldErrors)[0]]);
      firstInvalid?.focus();
      return;
    }
    if (!canPlaceOrder) {
      setSubmitError("Review your cart. One or more items are no longer available.");
      return;
    }

    const body = {
      customer_name: customer.customer_name.trim(),
      customer_phone: customer.customer_phone.trim(),
      customer_city: customer.customer_city.trim(),
      delivery_address: customer.delivery_address.trim(),
      items: rows.map(({ item, variant }) => ({ product_id: item.product_id, quantity: item.quantity, variant })),
    };

    submitLock.current = true;
    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Your order could not be placed.");
      if (Number.isFinite(Number(result.delivery_charge))) setDeliveryCharge(Number(result.delivery_charge));
      if (buyNowMode) {
        window.sessionStorage.removeItem(BUY_NOW_KEY);
      } else {
        window.localStorage.removeItem(CART_KEY);
        window.dispatchEvent(new Event("orvyne:cart-updated"));
      }
      router.push(`/order-confirmation/${encodeURIComponent(result.order_number)}`);
    } catch (error) {
      submitLock.current = false;
      setSubmitError(error.message || "Your order could not be placed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <CommerceHeader />
      <main id="orvyne-checkout" className="min-h-[65vh] bg-[var(--paper)] text-[var(--ink)]">
        <section id="place-order" className="section section--stone" aria-labelledby="place-order-title">
          <div className="wrap">
            <div className="place-order-heading">
              <span className="eyebrow">Checkout</span>
              <h1 id="place-order-title">Complete Your Order</h1>
              <p>Enter your delivery details below to place your order.</p>
            </div>

            {loading || settingsLoading ? (
              <p className="place-order-status" role="status">Loading your order…</p>
            ) : settingsError ? (
              <p className="place-order-status" role="alert">{settingsError}</p>
            ) : loadError ? (
              <div role="alert" className="place-order-status">
                <p>{loadError}</p><Link href="/cart" className="mt-4 inline-block underline underline-offset-4">Return to cart</Link>
              </div>
            ) : rows.length === 0 ? (
              <div className="place-order-status">
                <p>Your cart is empty.</p><Link href="/" className="btn-t btn-lg mt-6">Continue shopping</Link>
              </div>
            ) : (
              <div className="place-order-layout">
                <form className="place-order-form" onSubmit={placeOrder} noValidate>
                  <div className="place-order-customer">
                    <h3>Customer Information</h3>
                    <div className="place-order-fields">
                      <CheckoutField
                        id="checkout-customer-name"
                        name="customer_name"
                        label="Full Name"
                        value={customer.customer_name}
                        error={fieldErrors.customer_name}
                        placeholder="Enter your full name"
                        autoComplete="name"
                        minLength={2}
                        maxLength={180}
                        onChange={changeCustomerField}
                        onBlur={validateBlurredField}
                      />
                      <CheckoutField
                        id="checkout-customer-phone"
                        name="customer_phone"
                        label="Mobile Number"
                        type="tel"
                        value={customer.customer_phone}
                        error={fieldErrors.customer_phone}
                        placeholder="03XXXXXXXXX or +923XXXXXXXXX"
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={24}
                        onChange={changeCustomerField}
                        onBlur={validateBlurredField}
                      />
                      <CheckoutField
                        id="checkout-customer-city"
                        name="customer_city"
                        label="City"
                        value={customer.customer_city}
                        error={fieldErrors.customer_city}
                        placeholder="Enter your city"
                        autoComplete="address-level2"
                        minLength={2}
                        maxLength={120}
                        onChange={changeCustomerField}
                        onBlur={validateBlurredField}
                      />
                      <CheckoutField
                        id="checkout-delivery-address"
                        name="delivery_address"
                        label="Complete Delivery Address"
                        value={customer.delivery_address}
                        error={fieldErrors.delivery_address}
                        placeholder="House number, street, area and nearby landmark"
                        autoComplete="street-address"
                        minLength={8}
                        maxLength={1200}
                        multiline
                        onChange={changeCustomerField}
                        onBlur={validateBlurredField}
                      />
                    </div>

                    <fieldset className="place-order-payment">
                      <legend className="field-label">Payment Method</legend>
                      <label><input type="radio" name="payment_method" value="Cash on Delivery" checked readOnly /> <span>Cash on Delivery</span><span className="place-order-selected">Selected</span></label>
                    </fieldset>

                    {submitError && <p role="alert" className="place-order-status place-order-error-banner">{submitError}</p>}
                    {!canPlaceOrder && <p role="alert" className="place-order-status">One or more items are no longer available. Review your <Link href="/cart" className="underline underline-offset-2">cart</Link>.</p>}
                    <button type="submit" id="placeOrderButton" disabled={submitting || submitLock.current || !canPlaceOrder} className="btn-t btn-lg btn-block">
                      <span>{submitting ? "Placing Order…" : "Confirm Order"}</span><span id="placeOrderButtonAmount">{formatPrice(total)}</span>
                    </button>
                  </div>
                </form>

                <aside className="place-order-summary" aria-labelledby="placeOrderSummaryTitle">
                  <div className="place-order-summary-heading">
                    <h3 id="placeOrderSummaryTitle">Order Summary</h3>
                    <span className="place-order-free-tag">{deliveryCharge === 0 ? "FREE DELIVERY" : "DELIVERY"}</span>
                  </div>
                  <ul className="place-order-summary-items">
                    {rows.map(({ item, product, variant }) => {
                      const image = product?.images?.find((entry) => entry && typeof entry.url === "string" && entry.url.trim());
                      const lineTotal = product ? Math.round(Number(product.price) * 100) * Number(item.quantity) / 100 : null;
                      return (
                        <li key={`${item.product_id}:${variant || ""}`} className="place-order-product checkout-summary-item">
                          {product ? (
                            <img src={image?.url || "/img/MZ1967200021JRCS-media-1.webp"} alt={image?.alt || product.title} loading="lazy" />
                          ) : (
                            <span className="checkout-summary-image-placeholder" aria-hidden="true" />
                          )}
                          <div className="place-order-product-copy">
                            <p>{product?.title || "Item unavailable"}</p>
                            <p className="place-order-variant"><span>Variant</span><span>{variant || "—"}</span></p>
                            <p className="place-order-variant"><span>Quantity</span><span>{item.quantity}</span></p>
                            <p className="place-order-variant"><span>Unit price</span><span>{product ? formatPrice(product.price) : "—"}</span></p>
                            <p className="checkout-summary-line-total">{lineTotal === null ? "—" : formatPrice(lineTotal)}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <dl className="place-order-totals">
                    <div><dt>Subtotal</dt><dd>{formatPrice(subtotal)}</dd></div>
                    <div><dt>Delivery Charges</dt><dd className={deliveryCharge === 0 ? "place-order-free-value" : ""}>{deliveryCharge === 0 ? "FREE" : formatPrice(deliveryCharge)}</dd></div>
                    <div className="place-order-grand-total"><dt>Final Total</dt><dd>{formatPrice(total)}</dd></div>
                  </dl>
                  <Link href="/cart" className="mt-5 block text-sm underline underline-offset-4">Return to cart</Link>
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
