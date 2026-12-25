import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { AdminInputError, errorResponse } from "@/lib/admin-crud";
import { MIN_PASSWORD_LENGTH, savePassword } from "@/lib/admin-password";
import { verifyAndConsumeOTP } from "@/lib/otp";

export async function POST(request: Request) {
  try {
    const { email, code, newPassword } = await request.json();
    if (!email || !code || !newPassword) throw new AdminInputError("Fill in the code and a new password.");
    if (String(newPassword).length < MIN_PASSWORD_LENGTH) {
      throw new AdminInputError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const recovery = await db.query.settings.findFirst({ where: eq(settings.key, "admin_recovery_email") });
    const isRecoveryEmail = recovery?.value.trim().toLowerCase() === normalizedEmail;
    if (!isRecoveryEmail || !(await verifyAndConsumeOTP(normalizedEmail, String(code).trim(), "forgot_password"))) {
      throw new AdminInputError("That code is wrong or has expired. Request a new one.");
    }

    await savePassword(String(newPassword));
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse("Reset Password API", error);
  }
}
