"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveWebsiteContentAction } from "../../app/admin/content/actions";

export default function WebsiteContentForm({ settings }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveWebsiteContentAction, {});
  const [faqs, setFaqs] = useState(Array.isArray(settings.faqs) ? settings.faqs : []);
  const [values, setValues] = useState({
    announcement: settings.announcement || "",
    story_heading: settings.story_heading || "",
    story_text: settings.story_text || "",
    design_heading: settings.design_heading || "",
    design_supporting_heading: settings.design_supporting_heading || "",
    design_description: settings.design_description || "",
    specifications_intro: settings.specifications_intro || "",
  });

  useEffect(() => {
    if (state.success) router.refresh();
  }, [router, state]);

  function updateFaq(index, key, value) {
    setFaqs((current) => current.map((faq, i) => i === index ? { ...faq, [key]: value } : faq));
  }

  function change(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="faqs_json" value={JSON.stringify(faqs)} />
      {state.error && <p role="alert" className="border border-red-200 bg-white px-4 py-3 text-sm text-red-800">{state.error}</p>}
      {state.success && <p role="status" className="border border-[#C5A46D] bg-white px-4 py-3 text-sm">{state.message}</p>}

      <section className="space-y-5 border border-[#E7DED0] bg-white p-5 sm:p-7">
        <div><h2 className="text-lg font-semibold">Homepage announcement</h2><p className="mt-1 text-sm text-[#8B7658]">Leave blank to keep the announcement strip hidden.</p></div>
        <label className="block text-sm font-medium">Announcement<input name="announcement" maxLength={240} value={values.announcement} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
      </section>

      <section className="grid gap-5 border border-[#E7DED0] bg-white p-5 sm:grid-cols-2 sm:p-7">
        <div className="sm:col-span-2"><h2 className="text-lg font-semibold">Our Story</h2><p className="mt-1 text-sm text-[#8B7658]">Text only. The Thread image and layout stay in place.</p></div>
        <label className="block text-sm font-medium sm:col-span-2">Heading<input name="story_heading" maxLength={180} value={values.story_heading} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
        <label className="block text-sm font-medium sm:col-span-2">Text<textarea name="story_text" rows={5} maxLength={3000} value={values.story_text} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
      </section>

      <section className="grid gap-5 border border-[#E7DED0] bg-white p-5 sm:grid-cols-2 sm:p-7">
        <div className="sm:col-span-2"><h2 className="text-lg font-semibold">The Design</h2><p className="mt-1 text-sm text-[#8B7658]">Edit existing section copy without changing its images or structure.</p></div>
        <label className="block text-sm font-medium">Main heading<input name="design_heading" maxLength={180} value={values.design_heading} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
        <label className="block text-sm font-medium">Supporting heading<input name="design_supporting_heading" maxLength={180} value={values.design_supporting_heading} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
        <label className="block text-sm font-medium sm:col-span-2">Description<textarea name="design_description" rows={4} maxLength={2000} value={values.design_description} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
      </section>

      <section className="space-y-5 border border-[#E7DED0] bg-white p-5 sm:p-7">
        <div><h2 className="text-lg font-semibold">Specifications</h2><p className="mt-1 text-sm text-[#8B7658]">Manage the existing introductory text. Empty specification values remain unchanged.</p></div>
        <label className="block text-sm font-medium">Introduction<textarea name="specifications_intro" rows={4} maxLength={2000} value={values.specifications_intro} onChange={change} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label>
      </section>

      <section className="space-y-5 border border-[#E7DED0] bg-white p-5 sm:p-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-lg font-semibold">Frequently asked questions</h2><p className="mt-1 text-sm text-[#8B7658]">Questions and answers appear in the existing Thread accordion.</p></div><button type="button" onClick={() => setFaqs((current) => [...current, { question: "", answer: "" }])} disabled={faqs.length >= 20} className="border border-[#C5A46D] px-4 py-2 text-sm hover:bg-[#F5F0E7] disabled:opacity-50">Add FAQ</button></div>
        {faqs.length === 0 && <p className="text-sm text-[#8B7658]">No FAQs are configured.</p>}
        {faqs.map((faq, index) => <div key={index} className="grid gap-3 border-t border-[#E7DED0] pt-4 sm:grid-cols-2"><label className="block text-sm font-medium">Question<input value={faq.question || ""} onChange={(event) => updateFaq(index, "question", event.target.value)} maxLength={240} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label><label className="block text-sm font-medium">Answer<textarea value={faq.answer || ""} onChange={(event) => updateFaq(index, "answer", event.target.value)} maxLength={1200} rows={2} className="mt-2 w-full border border-[#E7DED0] px-3 py-3 font-normal outline-none focus:border-[#C5A46D]" /></label><button type="button" onClick={() => setFaqs((current) => current.filter((_, faqIndex) => faqIndex !== index))} className="justify-self-start text-sm text-[#8B7658] underline underline-offset-2 hover:text-[#292722]">Remove FAQ</button></div>)}
      </section>

      <div className="flex justify-end"><button type="submit" disabled={pending} className="bg-[#C5A46D] px-6 py-3 text-sm font-semibold text-[#292722] hover:bg-[#B8955B] disabled:cursor-wait disabled:opacity-60">{pending ? "Saving…" : "Save website content"}</button></div>
    </form>
  );
}
