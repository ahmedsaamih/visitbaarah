import { eq } from "drizzle-orm";
import { db } from "@/db";
import { testimonials } from "@/db/schema";
import { AdminInputError, readFields } from "@/lib/admin-crud";

const REVIEW_FIELDS = {
  guestName: "requiredText",
  guestCountry: "text",
  rating: "int",
  content: "raw",
  reviewStatus: "raw",
  isPublished: "bool",
  isFeatured: "bool",
  stayDate: "date",
} as const;

/** Read a review, keeping its flags consistent: only approved reviews can be live, only live ones featured. */
export function readReview(data: unknown, partial: boolean) {
  const values = readFields(data, REVIEW_FIELDS, partial);
  if (values.rating !== undefined) values.rating = Math.min(5, Math.max(1, Number(values.rating)));
  if (values.reviewStatus !== undefined) {
    if (!["pending", "submitted", "approved", "rejected"].includes(String(values.reviewStatus))) {
      throw new AdminInputError("Unknown review status.");
    }
    if (values.reviewStatus !== "approved") values.isPublished = false;
  }
  if (values.isPublished === false) values.isFeatured = false;
  return values;
}

/** Only one review is featured at a time. */
export async function clearFeatured() {
  await db.update(testimonials).set({ isFeatured: false }).where(eq(testimonials.isFeatured, true));
}
