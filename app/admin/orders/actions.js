"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";

const allowedStatuses = new Set(["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"]);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function updateOrderStatusAction(_previousState, formData) {
  await requireAdmin();
  const orderId = String(formData.get("order_id") || "").trim();
  const status = String(formData.get("status") || "").trim();
  if (!uuidPattern.test(orderId) || !allowedStatuses.has(status)) {
    return { error: "Choose a valid order status." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_order_status", {
    p_order_id: orderId,
    p_status: status,
  });

  if (error) {
    const message = error.message?.includes("CANCELLED_ORDER_CANNOT_BE_REOPENED")
      ? "Cancelled orders cannot be reopened."
      : "Order status could not be updated.";
    return { error: message };
  }

  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  return { success: true, message: "Order status updated." };
}
