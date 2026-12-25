import { NextResponse } from "next/server";
import { db } from "@/db";
import { testimonials } from "@/db/schema";
import { eq } from "drizzle-orm";
import { AdminInputError, errorResponse, parseId, refreshSite, requireAdmin } from "@/lib/admin-crud";
import { clearFeatured, readReview } from "@/lib/reviews";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    await requireAdmin();
    const id = parseId((await params).id);
    const values = readReview(await request.json(), true);
    if (values.isFeatured) await clearFeatured();
    const [updated] = await db.update(testimonials).set(values).where(eq(testimonials.id, id)).returning();
    if (!updated) throw new AdminInputError("Not found", 404);
    refreshSite();
    return NextResponse.json(updated);
  } catch (error) {
    return errorResponse("Testimonials API", error);
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    await requireAdmin();
    const id = parseId((await params).id);
    const [deleted] = await db.delete(testimonials).where(eq(testimonials.id, id)).returning();
    if (!deleted) throw new AdminInputError("Not found", 404);
    refreshSite();
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse("Testimonials API", error);
  }
}
