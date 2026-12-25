import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { businessInquiries } from "@/db/schema";
import { errorResponse, requireAdmin } from "@/lib/admin-crud";

export async function GET() {
  try {
    await requireAdmin();
    const items = await db.query.businessInquiries.findMany({
      orderBy: [desc(businessInquiries.createdAt)],
      with: { business: { columns: { id: true, name: true } } },
    });
    return NextResponse.json(items);
  } catch (error) {
    return errorResponse("Inquiries API", error);
  }
}
