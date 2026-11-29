import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";
import { normalizeProductImages } from "../../../lib/product-images";
import StoreSettingsForm from "../../../components/admin/StoreSettingsForm";

export default async function StoreSettingsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.from("store_settings").select("*").eq("id", true).maybeSingle();
  const settings = data || {
    store_name: "ORVYNE",
    store_description: "Jewellery by ORVYNE.",
    delivery_charge: 0,
    payment_method: "Cash on Delivery",
    currency: "PKR",
  };
  const logoUrl = settings.logo_path ? normalizeProductImages([settings.logo_path], supabase)[0]?.url : "";

  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 border-b border-[#E7DED0] pb-6">
          <p className="text-sm text-[#8B7658]">Admin / Settings</p>
          <h1 className="mt-2 text-3xl font-semibold">Store settings</h1>
          <p className="mt-2 text-sm text-[#8B7658]">Store identity, contact details, and customer checkout settings.</p>
        </header>
        {error && <p role="alert" className="mb-5 border border-red-200 bg-white p-4 text-sm text-red-800">Store settings are not available. Apply `202611290001_admin_store_management.sql` in the Supabase SQL Editor, then refresh this page.</p>}
        <StoreSettingsForm settings={settings} logoUrl={logoUrl || ""} />
      </div>
    </main>
  );
}
