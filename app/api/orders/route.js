import { NextResponse } from "next/server";
import { createClient } from "../../../lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_ITEM_QUANTITY = 5;

function isPakistaniMobile(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("0092")) digits = digits.slice(4);
  else if (digits.startsWith("92")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return /^3\d{9}$/.test(digits);
}

function cleanItems(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 25) return null;
  const items = [];
  const quantityByItem = new Map();

  for (const entry of value) {
    if (!entry || typeof entry !== "object" || !uuidPattern.test(String(entry.product_id || ""))) return null;
    const quantity = Number(entry.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) return null;
    const variant = entry.variant == null ? null : String(entry.variant).trim();
    if (variant && variant.length > 180) return null;
    const key = `${entry.product_id}:${variant || ""}`;
    const totalQuantity = (quantityByItem.get(key) || 0) + quantity;
    if (totalQuantity > MAX_ITEM_QUANTITY) return null;
    quantityByItem.set(key, totalQuantity);
    items.push({ product_id: entry.product_id, quantity, variant: variant || null });
  }

  return items;
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter valid checkout details." }, { status: 400 });
  }

  const customerName = typeof body?.customer_name === "string" ? body.customer_name.trim() : "";
  const customerPhone = typeof body?.customer_phone === "string" ? body.customer_phone.trim() : "";
  const customerCity = typeof body?.customer_city === "string" ? body.customer_city.trim() : "";
  const deliveryAddress = typeof body?.delivery_address === "string" ? body.delivery_address.trim() : "";
  const items = cleanItems(body?.items);

  if (customerName.length < 2 || customerName.length > 180) {
    return NextResponse.json({ error: "Enter your name (2–180 characters)." }, { status: 400 });
  }
  if (customerPhone.length > 24 || !isPakistaniMobile(customerPhone)) {
    return NextResponse.json({ error: "Enter a valid Pakistani mobile number, e.g. 03XXXXXXXXX or +923XXXXXXXXX." }, { status: 400 });
  }
  if (customerCity.length < 2 || customerCity.length > 120) {
    return NextResponse.json({ error: "Enter your city." }, { status: 400 });
  }
  if (deliveryAddress.length < 8 || deliveryAddress.length > 1200) {
    return NextResponse.json({ error: "Enter a complete delivery address." }, { status: 400 });
  }
  if (!items) {
    return NextResponse.json({ error: "Your cart could not be validated. Review the items and try again." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("place_cod_order", {
    p_customer_name: customerName,
    p_customer_phone: customerPhone,
    p_customer_city: customerCity,
    p_delivery_address: deliveryAddress,
    p_items: items,
  });

  if (error) {
    const knownErrors = {
      INVALID_CITY: "Enter your city.",
      PRODUCT_UNAVAILABLE: "An item is no longer available. Refresh your cart and try again.",
      PRODUCT_PRICE_UNAVAILABLE: "An item cannot currently be purchased. Please try again later.",
      INVALID_VARIANT: "A selected option is no longer available. Refresh your cart and try again.",
      INVALID_CART: "Your cart is empty or could not be validated.",
      INVALID_CART_ITEM: "A cart item could not be validated. Review your cart and try again.",
    };
    const message = Object.entries(knownErrors).find(([code]) => error.message?.includes(code))?.[1]
      || "We could not place your order. Please try again.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!data?.order_number) {
    return NextResponse.json({ error: "We could not confirm the order. Please contact the store before retrying." }, { status: 500 });
  }

  return NextResponse.json({
    order_number: data.order_number,
    subtotal: data.subtotal,
    delivery_charge: data.delivery_charge,
    total: data.total,
    payment_method: data.payment_method,
  }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
