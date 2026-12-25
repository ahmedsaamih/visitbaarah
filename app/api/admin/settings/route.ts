import { NextResponse } from "next/server";
import { ne } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { AdminInputError, errorResponse, refreshSite, requireAdmin } from "@/lib/admin-crud";

export async function GET() {
  try {
    await requireAdmin();
    const items = await db.query.settings.findMany({ where: ne(settings.group, "pricing") });
    // Security rows (password hash, code counters) never leave the server, except the recovery email.
    return NextResponse.json(items.filter((s) => s.group !== "security" || s.key === "admin_recovery_email"));
  } catch (error) {
    return errorResponse("Settings API", error);
  }
}

/** Save several settings at once: { values: { key: value }, group } */
export async function POST(request: Request) {
  try {
    await requireAdmin();
    const { values, group } = await request.json();
    const entries = Object.entries((values ?? {}) as Record<string, unknown>);
    if (entries.length === 0) throw new AdminInputError("Nothing to save.");
    for (const [key] of entries) {
      if (!/^(hero|about|dining)_image_url$|^social_[a-z]+_url$|^telegram_[a-z_]+$/.test(key)) {
        throw new AdminInputError("That setting can't be changed here.");
      }
    }
    await db.transaction(async (tx) => {
      for (const [key, raw] of entries) {
        const value = String(raw ?? "").trim();
        await tx
          .insert(settings)
          .values({ key, value, group: String(group || "general") })
          .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
      }
    });
    refreshSite();
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse("Settings API", error);
  }
}
