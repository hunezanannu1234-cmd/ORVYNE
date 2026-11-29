"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../../../lib/supabase/admin";
import { createClient } from "../../../lib/supabase/server";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function field(formData, name) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function reviewFields(formData) {
  const customerName = field(formData, "customer_name");
  const city = field(formData, "city");
  const ratingText = field(formData, "rating");
  const reviewText = field(formData, "review_text");
  const rating = ratingText ? Number(ratingText) : null;

  if (customerName.length > 120) return { error: "Customer name must be 120 characters or fewer." };
  if (city.length < 2 || city.length > 120) return { error: "Enter a city between 2 and 120 characters." };
  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) return { error: "Choose a rating from 1 to 5, or leave it unset." };
  if (reviewText.length < 2 || reviewText.length > 3000) return { error: "Review text must be between 2 and 3,000 characters." };

  return { values: { customer_name: customerName || null, city, rating, review_text: reviewText } };
}

function isPublishReady(review) {
  return Boolean(
    typeof review?.customer_name === "string" && review.customer_name.trim() &&
    typeof review?.city === "string" && review.city.trim() &&
    Number.isInteger(Number(review?.rating)) && Number(review.rating) >= 1 && Number(review.rating) <= 5 &&
    typeof review?.review_text === "string" && review.review_text.trim()
  );
}

export async function saveReviewAction(_previousState, formData) {
  await requireAdmin();
  const reviewId = field(formData, "review_id");
  if (reviewId && !uuidPattern.test(reviewId)) return { error: "This review could not be identified." };
  const validation = reviewFields(formData);
  if (validation.error) return { error: validation.error };

  const supabase = await createClient();
  if (reviewId) {
    const { data, error } = await supabase.from("customer_reviews")
      .update({ ...validation.values, updated_at: new Date().toISOString() })
      .eq("id", reviewId)
      .select("id")
      .maybeSingle();
    if (error || !data) return { error: "Review could not be updated. Apply the customer reviews migration if it has not been applied." };
  } else {
    const { error } = await supabase.from("customer_reviews")
      .insert({ ...validation.values, is_approved: false, is_published: false, is_sample: false });
    if (error) return { error: "Review could not be added. Apply the customer reviews migration if it has not been applied." };
  }

  revalidatePath("/admin/reviews");
  revalidatePath("/");
  return { success: true, message: reviewId ? "Review updated." : "Review saved as a draft." };
}

export async function setReviewApprovalAction(_previousState, formData) {
  await requireAdmin();
  const reviewId = field(formData, "review_id");
  const approved = field(formData, "approved") === "true";
  if (!uuidPattern.test(reviewId)) return { error: "This review could not be identified." };
  const supabase = await createClient();

  if (approved) {
    const { data: review, error: readError } = await supabase.from("customer_reviews")
      .select("customer_name,city,rating,review_text")
      .eq("id", reviewId)
      .maybeSingle();
    if (readError || !review) return { error: "Review could not be loaded." };
    if (!isPublishReady(review)) return { error: "Add a customer name and rating before approving this review." };
  }

  const changes = approved
    ? { is_approved: true, updated_at: new Date().toISOString() }
    : { is_approved: false, is_published: false, updated_at: new Date().toISOString() };
  const { data, error } = await supabase.from("customer_reviews").update(changes).eq("id", reviewId).select("id").maybeSingle();
  if (error || !data) return { error: "Review approval status could not be updated." };
  revalidatePath("/admin/reviews");
  revalidatePath("/");
  return { success: true, message: approved ? "Review approved." : "Review approval removed and the review unpublished." };
}

export async function setReviewPublishedAction(_previousState, formData) {
  await requireAdmin();
  const reviewId = field(formData, "review_id");
  const published = field(formData, "published") === "true";
  if (!uuidPattern.test(reviewId)) return { error: "This review could not be identified." };
  const supabase = await createClient();

  if (published) {
    const { data: review, error: readError } = await supabase.from("customer_reviews")
      .select("customer_name,city,rating,review_text,is_approved")
      .eq("id", reviewId)
      .maybeSingle();
    if (readError || !review) return { error: "Review could not be loaded." };
    if (!review.is_approved) return { error: "Approve this review before publishing it." };
    if (!isPublishReady(review)) return { error: "Add a customer name and rating before publishing this review." };
  }

  const { data, error } = await supabase.from("customer_reviews")
    .update({ is_published: published, updated_at: new Date().toISOString() })
    .eq("id", reviewId)
    .select("id")
    .maybeSingle();
  if (error || !data) return { error: "Review publication status could not be updated." };
  revalidatePath("/admin/reviews");
  revalidatePath("/");
  return { success: true, message: published ? "Review published." : "Review unpublished." };
}

export async function deleteReviewAction(_previousState, formData) {
  await requireAdmin();
  const reviewId = field(formData, "review_id");
  if (!uuidPattern.test(reviewId)) return { error: "This review could not be identified." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("customer_reviews").delete().eq("id", reviewId).select("id").maybeSingle();
  if (error || !data) return { error: "Review could not be deleted." };
  revalidatePath("/admin/reviews");
  revalidatePath("/");
  return { success: true, message: "Review deleted." };
}
