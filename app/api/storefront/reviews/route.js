import { NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customer_reviews")
    .select("id,customer_name,city,rating,review_text,created_at")
    .eq("is_approved", true)
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .limit(12);

  if (error) {
    return NextResponse.json({ reviews: [] }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  }

  return NextResponse.json({ reviews: data || [] }, { headers: { "Cache-Control": "no-store, max-age=0" } });
}
