import { randomInt } from "node:crypto";
import { db } from "@/db";
import { otps, settings } from "@/db/schema";
import { eq, and, gt } from "drizzle-orm";

/**
 * Generate a random 6-digit numeric OTP.
 */
export function generateNumericOTP(): string {
  return randomInt(100000, 1000000).toString();
}

const MAX_ATTEMPTS = 5;
const attemptsKey = (type: string) => `otp_failed_attempts:${type}`;

async function setFailedAttempts(type: string, attempts: number) {
  const value = String(attempts);
  await db
    .insert(settings)
    .values({ key: attemptsKey(type), value, group: "security" })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

/** Count a wrong guess; after a few, throw the code away so it can't be brute-forced. */
async function registerFailedAttempt(email: string, type: "email_change" | "forgot_password") {
  const row = await db.query.settings.findFirst({ where: eq(settings.key, attemptsKey(type)) });
  const attempts = (Number(row?.value) || 0) + 1;
  await setFailedAttempts(type, attempts);
  if (attempts >= MAX_ATTEMPTS) {
    await db.delete(otps).where(and(eq(otps.email, email), eq(otps.type, type)));
  }
}

/**
 * Save OTP to DB with expiration (default 15 mins).
 */
export async function saveOTP(email: string, code: string, type: "email_change" | "forgot_password") {
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 mins
  // Keep one active OTP per email/type to avoid stale-code confusion.
  await db.delete(otps).where(and(eq(otps.email, email), eq(otps.type, type)));

  await db.insert(otps).values({
    email,
    code,
    type,
    expiresAt,
  });
  await setFailedAttempts(type, 0);
}

/**
 * Verify OTP from DB and delete it if valid.
 */
export async function verifyAndConsumeOTP(email: string, code: string, type: "email_change" | "forgot_password"): Promise<boolean> {
  const [existing] = await db
    .select()
    .from(otps)
    .where(
      and(
        eq(otps.email, email),
        eq(otps.code, code),
        eq(otps.type, type),
        gt(otps.expiresAt, new Date())
      )
    )
    .limit(1);

  if (!existing) {
    await registerFailedAttempt(email, type);
    return false;
  }

  // Consume only OTPs for this specific email/type.
  await db.delete(otps).where(and(eq(otps.email, email), eq(otps.type, type)));
  
  return true;
}
