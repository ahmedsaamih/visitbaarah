import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { bookings, businessInquiries, cancellationRequests, testimonials } from "@/db/schema";

/** How many items are waiting for the admin in each section. */
export async function getPendingCounts() {
  const [[b], [c], [i], [r]] = await Promise.all([
    db.select({ n: count() }).from(bookings).where(eq(bookings.status, "pending")),
    db.select({ n: count() }).from(cancellationRequests).where(eq(cancellationRequests.status, "pending")),
    db.select({ n: count() }).from(businessInquiries).where(eq(businessInquiries.status, "new")),
    db.select({ n: count() }).from(testimonials).where(eq(testimonials.reviewStatus, "submitted")),
  ]);
  return { bookings: b.n, cancellations: c.n, inquiries: i.n, reviews: r.n };
}
