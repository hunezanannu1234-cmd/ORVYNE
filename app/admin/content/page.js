import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";
import WebsiteContentForm from "../../../components/admin/WebsiteContentForm";

export default async function WebsiteContentPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.from("store_settings").select("announcement,story_heading,story_text,design_heading,design_supporting_heading,design_description,specifications_intro,faqs").eq("id", true).maybeSingle();
  const settings = data || {
    announcement: "",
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

  return (
    <main className="min-h-screen bg-[#F5F0E7] px-4 py-8 text-[#292722] sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 border-b border-[#E7DED0] pb-6">
          <p className="text-sm text-[#8B7658]">Admin / Website</p>
          <h1 className="mt-2 text-3xl font-semibold">Website content</h1>
          <p className="mt-2 text-sm text-[#8B7658]">Edit approved homepage copy while keeping the Thread layout and imagery intact.</p>
        </header>
        {error && <p role="alert" className="mb-5 border border-red-200 bg-white p-4 text-sm text-red-800">Content storage is not available. Apply `202611290001_admin_store_management.sql` in Supabase, then refresh.</p>}
        <WebsiteContentForm settings={settings} />
      </div>
    </main>
  );
}
