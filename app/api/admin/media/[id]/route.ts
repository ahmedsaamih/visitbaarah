import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { db } from "@/db";
import { media } from "@/db/schema";
import { verifySession } from "@/lib/auth";
import { and, eq, min } from "drizzle-orm";
import { AdminInputError, errorResponse, parseId, refreshSite, requireAdmin } from "@/lib/admin-crud";
import { del } from "@vercel/blob";

/** Move a photo to the front, which makes it the cover. */
export async function PATCH(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const id = parseId((await params).id);
    const item = await db.query.media.findFirst({ where: eq(media.id, id) });
    if (!item) throw new AdminInputError("Photo not found", 404);
    const sameSet = item.entityType === "gallery"
      ? eq(media.entityType, "gallery")
      : and(eq(media.entityType, item.entityType), eq(media.entityId, item.entityId));
    const [{ first }] = await db.select({ first: min(media.sortOrder) }).from(media).where(sameSet);
    await db.update(media).set({ sortOrder: (first ?? 0) - 1 }).where(eq(media.id, id));
    refreshSite();
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse("Media API", error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const isAdmin = await verifySession();
  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: paramId } = await params;
    const id = parseInt(paramId);
    
    // 1. Get the record to find the blob URL
    const [item] = await db.select().from(media).where(eq(media.id, id));
    
    if (!item) {
      return NextResponse.json({ error: "Media not found" }, { status: 404 });
    }

    // 2. Delete from Vercel Blob
    if (item.url.includes("public.blob.vercel-storage.com")) {
      try {
        await del(item.url);
      } catch (blobError) {
        console.error("[Media Delete] Failed to delete blob:", blobError);
        // Continue to delete from DB even if blob is already gone
      }
    }

    // 3. Delete from DB
    await db.delete(media).where(eq(media.id, id));

    revalidateTag("homepage", "max");
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Media Delete API] Error:", error);
    return NextResponse.json({ error: "Failed to delete media" }, { status: 500 });
  }
}
