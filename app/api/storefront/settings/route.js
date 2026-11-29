import { NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";
import { normalizeProductImages } from "../../../../lib/product-images";

export const dynamic = "force-dynamic";

const defaults = {
  store_name: "ORVYNE",
  logo_path: null,
  store_description: "Jewellery by ORVYNE.",
  contact_phone: null,
  contact_email: null,
  facebook_url: null,
  instagram_url: null,
  delivery_charge: 0,
  payment_method: "Cash on Delivery",
  currency: "PKR",
  announcement: null,
  story_heading: "Timeless elegance, simply.",
  story_text: "At ORVYNE, we believe jewellery can be both quietly simple and enduring in style. Our point of view is guided by timeless elegance, thoughtful restraint, and an appreciation for details that speak softly. It is a way of seeing adornment as personal expression, shaped by clarity rather than excess.",
  design_heading: "Elegance in Every Detail",
  design_supporting_heading: "A Timeless Touch",
  design_description: "Thoughtfully presented jewellery that brings simplicity and elegance together. Discover a design that complements your personal style.",
  specifications_intro: "A four-leaf clover-inspired design with delicate heart details, available in golden and silver finishes.",
  faqs: [
    { question: "Is the necklace available in silver?", answer: "Yes, the necklace is currently available in Silver." },
    { question: "Is this necklace suitable for everyday wear?", answer: "Its elegant and simple design can complement both everyday outfits and special occasions." },
    { question: "How do I place an order?", answer: "Choose your preferred quantity, add the necklace to your cart and complete the checkout process with your details." },
  ],
};

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_storefront_settings");
  const settingsRpcNotInstalled = error && (
    error.code === "PGRST202" ||
    error.code === "42883" ||
    /function .*get_storefront_settings.*(not found|does not exist)/i.test(error.message || "")
  );
  if (settingsRpcNotInstalled) {
    return NextResponse.json({ settings: { ...defaults, logo_url: "" } }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  }
  if (error || !data) {
    return NextResponse.json({ error: "Store settings are not available." }, { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } });
  }
  const settings = { ...defaults, ...data };
  const logoUrl = settings.logo_path
    ? normalizeProductImages([settings.logo_path], supabase)[0]?.url || ""
    : "";

  return NextResponse.json(
    { settings: { ...settings, logo_url: logoUrl } },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
