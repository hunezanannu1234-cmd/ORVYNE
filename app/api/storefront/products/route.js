import { NextResponse } from "next/server";
import { normalizeProductImages } from "../../../../lib/product-images";
import { calculateProductPricing } from "../../../../lib/product-pricing";
import { createClient } from "../../../../lib/supabase/server";

export const dynamic = "force-dynamic";

const DEFAULT_DISPLAY_STOCK = 69;
const DEFAULT_SOLD_COUNT = 300;
const fullSelection = "id,title,description,price,compare_at_price,display_stock,sold_count,variants,images";
const legacySelection = "id,title,description,price,compare_at_price,variants,images";

function isMissingDisplayColumnsError(error) {
  return Boolean(
    error && (
      error.code === "42703" ||
      error.code === "PGRST204" ||
      /display_stock|sold_count/i.test(`${error.message || ""} ${error.details || ""}`)
    )
  );
}

function nonNegativeInt(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : fallback;
}

function normalizeVariants(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return value.trim() ? value.split(/\r?\n/).map((label) => label.trim()).filter(Boolean) : [];
    }
  }
  return [];
}

export async function GET() {
  const supabase = await createClient();
  let { data, error } = await supabase
    .from("products")
    .select(fullSelection)
    .eq("is_published", true);

  if (isMissingDisplayColumnsError(error)) {
    ({ data, error } = await supabase
      .from("products")
      .select(legacySelection)
      .eq("is_published", true));
  }

  if (error) {
    return NextResponse.json(
      { error: "Published product information is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const products = (data || []).map((product) => {
    const pricing = calculateProductPricing(product.price, product.compare_at_price);
    return {
      id: product.id,
      title: product.title,
      description: product.description,
      price: product.price,
      compare_at_price: pricing.hasDiscount ? pricing.originalPrice : null,
      discount_percentage: pricing.discountPercentage,
      savings: pricing.savings,
      display_stock: nonNegativeInt(product.display_stock, DEFAULT_DISPLAY_STOCK),
      sold_count: nonNegativeInt(product.sold_count, DEFAULT_SOLD_COUNT),
      variants: normalizeVariants(product.variants),
      images: normalizeProductImages(product.images, supabase),
    };
  });

  return NextResponse.json(
    { products },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
