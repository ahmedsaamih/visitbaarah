import { NextResponse } from "next/server";
import { errorResponse, requireAdmin } from "@/lib/admin-crud";
import { getPendingCounts } from "@/lib/admin-summary";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json(await getPendingCounts());
  } catch (error) {
    return errorResponse("Summary API", error);
  }
}
