import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";
import { fetchAllAdminOrders } from "../../../lib/admin-orders";
import CustomersTable from "../../../components/admin/CustomersTable";

function customerKey(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.startsWith("0092")) digits = digits.slice(4);
  else if (digits.startsWith("92")) digits = digits.slice(2);
  if (digits.startsWith("0")) digits = digits.slice(1);
  return digits || String(phone || "unknown").trim().toLocaleLowerCase();
}

export default async function CustomersPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await fetchAllAdminOrders(
    supabase,
    "id,order_number,customer_name,customer_phone,customer_city,status,total,created_at",
  );

  const byPhone = new Map();
  for (const order of data || []) {
    const key = customerKey(order.customer_phone);
    const existing = byPhone.get(key);
    if (existing) existing.orders.push(order);
    else byPhone.set(key, {
      key,
      name: order.customer_name,
      phone: order.customer_phone,
      city: order.customer_city,
      orders: [order],
    });
  }
  const customers = [...byPhone.values()].sort((a, b) => b.orders.length - a.orders.length);

  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 border-b border-[#E7DED0] pb-6"><p className="text-sm text-[#8B7658]">Admin / Store</p><h1 className="mt-2 text-3xl font-semibold">Customers</h1><p className="mt-2 text-sm text-[#8B7658]">Customer details and order history compiled from existing orders.</p></header>
        {error ? <p role="alert" className="border border-red-200 bg-white p-5 text-sm text-red-800">Could not load customers. Confirm the existing orders migration is applied.</p> : <CustomersTable customers={customers} />}
      </div>
    </main>
  );
}
