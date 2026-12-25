import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";

const PASSWORD_KEY = "admin_password";
export const MIN_PASSWORD_LENGTH = 10;

type StoredPassword = { hash: string; envHash: string };

/**
 * The password set in the admin panel lives in the database. It remembers which
 * ADMIN_PASSWORD_HASH it replaced, so changing that variable in Vercel always
 * wins and stays available as a way back in.
 */
async function currentHash() {
  const envHash = process.env.ADMIN_PASSWORD_HASH || "";
  const row = await db.query.settings.findFirst({ where: eq(settings.key, PASSWORD_KEY) });
  if (row) {
    try {
      const stored = JSON.parse(row.value) as StoredPassword;
      if (stored.hash && stored.envHash === envHash) return stored.hash;
    } catch {
      // Unreadable value: use the environment password.
    }
  }
  return envHash;
}

export async function verifyPassword(password: string) {
  const hash = await currentHash();
  return hash ? bcrypt.compare(password, hash) : false;
}

export async function savePassword(password: string) {
  const stored: StoredPassword = {
    hash: await bcrypt.hash(password, 10),
    envHash: process.env.ADMIN_PASSWORD_HASH || "",
  };
  const value = JSON.stringify(stored);
  await db
    .insert(settings)
    .values({ key: PASSWORD_KEY, value, group: "security" })
    .onConflictDoUpdate({ target: settings.key, set: { value, group: "security", updatedAt: new Date() } });
}
