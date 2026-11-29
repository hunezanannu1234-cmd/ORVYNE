"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveStoreSettingsAction } from "../../app/admin/settings/actions";

export default function StoreSettingsForm({ settings, logoUrl }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveStoreSettingsAction, {});
  const [values, setValues] = useState({
    store_name: settings.store_name || "ORVYNE",
    store_description: settings.store_description || "",
    contact_phone: settings.contact_phone || "",
    contact_email: settings.contact_email || "",
    facebook_url: settings.facebook_url || "",
    instagram_url: settings.instagram_url || "",
    delivery_charge: String(settings.delivery_charge ?? 0),
  });

  function change(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state]);

  return (
    <form action={action} className="space-y-6">
      {state.error && <p role="alert" className="border border-red-200 bg-white px-4 py-3 text-sm text-red-800">{state.error}</p>}
      {state.success && <p role="status" className="border border-[#C5A46D] bg-white px-4 py-3 text-sm">{state.message}</p>}

      <section className="grid gap-5 border border-[#E7DED0] bg-white p-5 sm:grid-cols-2 sm:p-7">
        <div className="sm:col-span-2"><h2 className="text-lg font-semibold">Store profile</h2><p className="mt-1 text-sm text-[#8B7658]">Manage the public ORVYNE identity and optional contact links.</p></div>
        <label className="block text-sm font-medium">Store name<input name="store_name" required maxLength={100} value={values.store_name} onChange={change} className="mt-2 w-full border border-[#E7DED0] bg-white px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
        <label className="block text-sm font-medium">Store description<input name="store_description" maxLength={1000} value={values.store_description} onChange={change} className="mt-2 w-full border border-[#E7DED0] bg-white px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
        <label className="block text-sm font-medium sm:col-span-2">Store logo<input name="logo_file" type="file" accept="image/avif,image/gif,image/jpeg,image/png,image/webp" className="mt-2 block w-full border border-[#E7DED0] px-3 py-3 text-sm file:mr-4 file:border-0 file:bg-[#E7DED0] file:px-3 file:py-2" /><span className="mt-1 block text-xs font-normal text-[#8B7658]">Uploading a new logo replaces the storefront logo. The current logo asset remains unchanged.</span>{logoUrl && <img src={logoUrl} alt="Current ORVYNE store logo" className="mt-4 h-16 max-w-52 object-contain object-left" />}</label>
        <label className="block text-sm font-medium">Contact phone<input name="contact_phone" type="tel" maxLength={40} value={values.contact_phone} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
        <label className="block text-sm font-medium">Contact email<input name="contact_email" type="email" maxLength={254} value={values.contact_email} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
        <label className="block text-sm font-medium">Facebook URL<input name="facebook_url" type="url" placeholder="https://" value={values.facebook_url} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
        <label className="block text-sm font-medium">Instagram URL<input name="instagram_url" type="url" placeholder="https://" value={values.instagram_url} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
      </section>

      <section className="grid gap-5 border border-[#E7DED0] bg-white p-5 sm:grid-cols-2 sm:p-7">
        <div className="sm:col-span-2"><h2 className="text-lg font-semibold">Delivery & checkout</h2><p className="mt-1 text-sm text-[#8B7658]">New orders use the saved delivery charge in the existing COD order RPC.</p></div>
        <label className="block text-sm font-medium">Delivery charge (PKR)<input name="delivery_charge" type="number" min="0" max="10000000" step="0.01" required value={values.delivery_charge} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /><span className="mt-1 block text-xs font-normal text-[#8B7658]">Zero means Free Delivery.</span></label>
        <label className="block text-sm font-medium">Payment method<select name="payment_method" defaultValue="Cash on Delivery" className="mt-2 w-full border border-[#E7DED0] bg-white px-3 py-3 font-normal outline-none focus:border-[#C5A46D]"><option value="Cash on Delivery">Cash on Delivery</option></select></label>
        <label className="block text-sm font-medium">Currency<select name="currency" defaultValue="PKR" className="mt-2 w-full border border-[#E7DED0] bg-white px-3 py-3 font-normal outline-none focus:border-[#C5A46D]"><option value="PKR">PKR — Pakistani Rupee</option></select></label>
        <div className="text-sm"><span className="font-medium">Quantity limit</span><p className="mt-2 text-[#655F52]">1–5 units per product, as enforced by the existing checkout.</p></div>
      </section>

      <div className="flex justify-end"><button type="submit" disabled={pending} className="bg-[#C5A46D] px-6 py-3 text-sm font-semibold text-[#292722] hover:bg-[#B8955B] disabled:cursor-wait disabled:opacity-60">{pending ? "Saving…" : "Save settings"}</button></div>
    </form>
  );
}
