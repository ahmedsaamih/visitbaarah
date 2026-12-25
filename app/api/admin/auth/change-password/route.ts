import { NextResponse } from "next/server";
import { AdminInputError, errorResponse, requireAdmin } from "@/lib/admin-crud";
import { MIN_PASSWORD_LENGTH, savePassword, verifyPassword } from "@/lib/admin-password";

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const { currentPassword, newPassword } = await request.json();
    if (!(await verifyPassword(String(currentPassword || "")))) {
      throw new AdminInputError("Your current password isn't right.");
    }
    if (String(newPassword || "").length < MIN_PASSWORD_LENGTH) {
      throw new AdminInputError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    }
    await savePassword(String(newPassword));
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse("Change Password API", error);
  }
}
