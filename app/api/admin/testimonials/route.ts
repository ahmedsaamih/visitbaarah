import { NextResponse } from "next/server";
import { db } from "@/db";
import { testimonials } from "@/db/schema";
import { desc } from "drizzle-orm";
import { errorResponse, refreshSite, requireAdmin } from "@/lib/admin-crud";
import { clearFeatured, readReview } from "@/lib/reviews";

export async function GET() {
  try {
    await requireAdmin();
    const items = await db.query.testimonials.findMany({
      orderBy: [desc(testimonials.createdAt)],
      with: { booking: { columns: { id: true, referenceId: true } } },
      columns: { reviewToken: false },
    });
    return NextResponse.json(items);
  } catch (error) {
    return errorResponse("Testimonials API", error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const values = readReview(await request.json(), false);
    if (values.isFeatured) await clearFeatured();
    const [created] = await db.insert(testimonials).values(values as never).returning();
    refreshSite();
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return errorResponse("Testimonials API", error);
  }
}
