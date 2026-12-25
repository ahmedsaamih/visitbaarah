import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { businessInquiries, inquiryStatusEnum } from "@/db/schema";
import { AdminInputError, errorResponse, parseId, requireAdmin } from "@/lib/admin-crud";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  try {
    await requireAdmin();
    const id = parseId((await params).id);
    const { status } = await request.json();
    if (!inquiryStatusEnum.enumValues.includes(status)) throw new AdminInputError("Unknown status.");
    const [updated] = await db.update(businessInquiries).set({ status }).where(eq(businessInquiries.id, id)).returning();
    if (!updated) throw new AdminInputError("Not found", 404);
    return NextResponse.json(updated);
  } catch (error) {
    return errorResponse("Inquiries API", error);
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  try {
    await requireAdmin();
    const id = parseId((await params).id);
    await db.delete(businessInquiries).where(eq(businessInquiries.id, id));
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse("Inquiries API", error);
  }
}
