import Link from "next/link";
import { requireAdmin } from "../../lib/supabase/admin";
import { createClient } from "../../lib/supabase/server";

function money(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? `Rs. ${new Intl.NumberFormat("en-PK", { maximumFractionDigits: 2 }).format(amount)}` : "—";
}

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function Metric({ label, value, caption }) {
  return <section className="border border-[#E7DED0] bg-white p-5 sm:p-6"><p className="text-sm text-[#8B7658]">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p><p className="mt-2 text-xs text-[#8B7658]">{caption}</p></section>;
}

export default async function AdminDashboard() {
  const user = await requireAdmin();
  const supabase = await createClient();
  const [{ data: metrics, error: metricsError }, { data: recent, error: recentError }, { data: activity, error: activityError }] = await Promise.all([
    supabase.rpc("get_admin_dashboard_metrics"),
    supabase.from("orders").select("id,order_number,customer_name,total,status,created_at").order("created_at", { ascending: false }).limit(6),
    supabase.from("orders").select("id,order_number,status,updated_at").order("updated_at", { ascending: false }).limit(6),
  ]);
  const stats = metricsError ? null : metrics;

  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-4 border-b border-[#E7DED0] pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-sm text-[#8B7658]">ORVYNE Store management</p><h1 className="mt-2 text-3xl font-semibold">Dashboard overview</h1><p className="mt-2 text-sm text-[#8B7658]">Signed in as {user.email || "admin"}</p></div>
          <div className="flex flex-wrap gap-3"><Link href="/admin/orders" className="border border-[#C5A46D] px-4 py-3 text-sm font-semibold hover:bg-white">View orders</Link><Link href="/admin/products/new" className="bg-[#C5A46D] px-4 py-3 text-sm font-semibold hover:bg-[#B8955B]">Add product</Link></div>
        </header>

        {metricsError && <p role="alert" className="mb-5 border border-red-200 bg-white p-4 text-sm text-red-800">Dashboard figures are unavailable. Apply the ORVYNE store management migration in Supabase, then refresh.</p>}
        <section aria-label="Store metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Total orders" value={stats ? Number(stats.total_orders || 0).toLocaleString("en-US") : "—"} caption="All recorded customer orders" />
          <Metric label="Total sales" value={stats ? money(stats.total_sales) : "—"} caption="Delivered order totals" />
          <Metric label="Pending orders" value={stats ? Number(stats.pending_orders || 0).toLocaleString("en-US") : "—"} caption="Awaiting admin processing" />
          <Metric label="Completed orders" value={stats ? Number(stats.completed_orders || 0).toLocaleString("en-US") : "—"} caption="Delivered orders" />
        </section>

        <div className="mt-7 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          <section className="border border-[#E7DED0] bg-white">
            <div className="flex items-center justify-between border-b border-[#E7DED0] px-5 py-4"><div><h2 className="font-semibold">Recent orders</h2><p className="mt-1 text-xs text-[#8B7658]">Latest orders from Supabase</p></div><Link href="/admin/orders" className="text-sm text-[#8B7658] underline underline-offset-2">All orders</Link></div>
            {recentError ? <p role="alert" className="p-5 text-sm text-red-800">Recent orders could not be loaded.</p> : recent?.length ? <div className="divide-y divide-[#E7DED0]">{recent.map((order) => <Link key={order.id} href={`/admin/orders#${encodeURIComponent(order.order_number)}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-[#F5F0E7]"><div><p className="text-sm font-medium">{order.order_number}</p><p className="mt-1 text-xs text-[#8B7658]">{order.customer_name} · {dateLabel(order.created_at)}</p></div><div className="text-right"><p className="text-sm font-medium">{money(order.total)}</p><p className="mt-1 text-xs text-[#8B7658]">{order.status}</p></div></Link>)}</div> : <p className="p-5 text-sm text-[#8B7658]">No orders recorded yet.</p>}
          </section>

          <section className="border border-[#E7DED0] bg-white">
            <div className="border-b border-[#E7DED0] px-5 py-4"><h2 className="font-semibold">Recent store activity</h2><p className="mt-1 text-xs text-[#8B7658]">Latest order record updates</p></div>
            {activityError ? <p role="alert" className="p-5 text-sm text-red-800">Store activity could not be loaded.</p> : activity?.length ? <ol className="divide-y divide-[#E7DED0]">{activity.map((entry) => <li key={entry.id} className="px-5 py-4"><p className="text-sm"><Link href={`/admin/orders#${encodeURIComponent(entry.order_number)}`} className="font-medium underline underline-offset-2">{entry.order_number}</Link><span className="text-[#655F52]"> · {entry.status}</span></p><p className="mt-1 text-xs text-[#8B7658]">{dateLabel(entry.updated_at)}</p></li>)}</ol> : <p className="p-5 text-sm text-[#8B7658]">No store activity yet.</p>}
          </section>
        </div>

        <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[ ["Products", "/admin/products", "Manage catalog, images and publishing"], ["Customers", "/admin/customers", "Review customer order history"], ["Store settings", "/admin/settings", "Update store identity and checkout"], ["Website content", "/admin/content", "Edit existing homepage copy"], ["Admin profile", "/admin/profile", "Update your account password"] ].map(([label, href, description]) => <Link key={href} href={href} className="border border-[#E7DED0] bg-white p-5 hover:border-[#C5A46D]"><span className="font-semibold">{label}</span><span className="mt-2 block text-sm text-[#8B7658]">{description}</span></Link>)}
        </section>
      </div>
    </main>
  );
}
