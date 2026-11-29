import Link from "next/link";
import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";
import { normalizeProductImages } from "../../../lib/product-images";
import { fetchAllAdminOrders } from "../../../lib/admin-orders";
import OrderList from "../../../components/admin/OrderList";

const withDeliveryColumn = "id,order_number,customer_name,customer_phone,customer_city,delivery_address,payment_method,status,subtotal,delivery_charge,total,created_at,order_items(id,product_title,image_path,variant,unit_price,quantity,line_total)";
const legacySelect = "id,order_number,customer_name,customer_phone,customer_city,delivery_address,payment_method,status,subtotal,total,created_at,order_items(id,product_title,image_path,variant,unit_price,quantity,line_total)";

export default async function AdminOrdersPage() {
  await requireAdmin();
  const supabase = await createClient();
  let result = await fetchAllAdminOrders(supabase, withDeliveryColumn);
  if (result.error && /delivery_charge/i.test(result.error.message || "")) {
    result = await fetchAllAdminOrders(supabase, legacySelect);
  }
  const { data, error } = result;
  const orders = (data || []).map((order) => ({
    ...order,
    delivery_charge: Number(order.delivery_charge || 0),
    order_items: (order.order_items || []).map((item) => ({
      ...item,
      image_url: item.image_path ? normalizeProductImages([item.image_path], supabase)[0]?.url || "" : "",
    })),
  }));

  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-4 border-b border-[#E7DED0] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-sm text-[#8B7658]">Admin / Store</p><h1 className="mt-2 text-3xl font-semibold">Orders</h1><p className="mt-2 text-sm text-[#8B7658]">Review complete customer details and update order status.</p></div>
          <Link href="/admin/products" className="inline-flex justify-center border border-[#C5A46D] px-5 py-3 text-sm font-medium hover:bg-white">Manage products</Link>
        </header>
        {error ? <section role="alert" className="border border-red-200 bg-white p-6 text-sm text-red-800">Could not load orders. Confirm the existing ORVYNE orders migration is applied, then refresh.</section> : !orders.length ? <section className="border border-[#E7DED0] bg-white p-8"><h2 className="text-lg font-semibold">No orders yet</h2><p className="mt-2 text-sm text-[#8B7658]">Orders will appear here after customers place them.</p></section> : <OrderList orders={orders} />}
      </div>
    </main>
  );
}
