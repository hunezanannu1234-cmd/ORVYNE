import { NextResponse } from "next/server";
import { createClient } from "../../../../lib/supabase/server";

const orderNumberPattern = /^ORV-[A-F0-9]{32}$/;

export async function GET(_request, { params }) {
  const { orderNumber } = await params;
  if (!orderNumberPattern.test(orderNumber || "")) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_order_confirmation", {
    p_order_number: orderNumber,
  });

  if (error) {
    return NextResponse.json({ error: "Order confirmation is temporarily unavailable." }, { status: 503 });
  }
  if (!data) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
