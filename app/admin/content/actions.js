"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";

function field(formData, name) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function saveWebsiteContentAction(_previousState, formData) {
  await requireAdmin();
  const values = {
    announcement: field(formData, "announcement"),
    story_heading: field(formData, "story_heading"),
    story_text: field(formData, "story_text"),
    design_heading: field(formData, "design_heading"),
    design_supporting_heading: field(formData, "design_supporting_heading"),
    design_description: field(formData, "design_description"),
    specifications_intro: field(formData, "specifications_intro"),
  };

  if (values.announcement.length > 240) return { error: "Announcement must be 240 characters or fewer." };
  if (values.story_heading.length > 180 || values.story_text.length > 3000) return { error: "Our Story content is too long." };
  if (values.design_heading.length > 180 || values.design_supporting_heading.length > 180 || values.design_description.length > 2000) {
    return { error: "Design content is too long." };
  }
  if (values.specifications_intro.length > 2000) return { error: "Specifications content is too long." };

  let faqs;
  try {
    faqs = JSON.parse(field(formData, "faqs_json"));
  } catch {
    return { error: "Review the FAQ entries and try again." };
  }
  if (!Array.isArray(faqs) || faqs.length > 20 || faqs.some((faq) =>
    !faq || typeof faq.question !== "string" || typeof faq.answer !== "string" ||
    faq.question.trim().length < 3 || faq.question.trim().length > 240 ||
    faq.answer.trim().length < 2 || faq.answer.trim().length > 1200
  )) {
    return { error: "Each FAQ needs a question (3–240 characters) and answer (2–1,200 characters). Limit: 20 FAQs." };
  }

  const supabase = await createClient();
  const { error, data: updated } = await supabase.from("store_settings").update({
    ...values,
    faqs: faqs.map(({ question, answer }) => ({ question: question.trim(), answer: answer.trim() })),
    updated_at: new Date().toISOString(),
  }).eq("id", true).select("id").maybeSingle();

  if (error || !updated) return { error: "Website content could not be saved. Apply the ORVYNE store management migration if it has not been applied." };
  revalidatePath("/admin/content");
  revalidatePath("/");
  return { success: true, message: "Website content saved." };
}
