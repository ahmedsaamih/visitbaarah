import { NextResponse } from "next/server";
import { db } from "@/db";
import { roomTypes, rooms, roomAvailability, bookings, media, settings } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { verifySession } from "@/lib/auth";
import { AdminInputError, errorResponse, parseId, readFields, refreshSite, requireAdmin } from "@/lib/admin-crud";
import { revalidateTag } from "next/cache";
import {
  ROOM_TYPE_FIELDS,
  getRoomTypeMaldivianDiscountKey,
  getRoomTypeRatesSettingKey,
  normalizeSeasonalRates,
  saveMaldivianDiscountPercent,
  saveSeasonalRates,
} from "@/lib/room-pricing";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const itemId = parseId((await params).id);
    const data = await request.json();
    const values = readFields(data, ROOM_TYPE_FIELDS, true);

    const [updatedItem] = await db
      .update(roomTypes)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(roomTypes.id, itemId))
      .returning();
    if (!updatedItem) throw new AdminInputError("Not found", 404);

    // Rooms follow their type when it moves to another property.
    if (values.businessId !== undefined) {
      await db.update(rooms).set({ businessId: updatedItem.businessId }).where(eq(rooms.roomTypeId, itemId));
    }
    if (data.seasonalRates !== undefined) {
      await saveSeasonalRates(itemId, normalizeSeasonalRates(data.seasonalRates));
    }
    if (data.maldivianDiscountPercent !== undefined) {
      await saveMaldivianDiscountPercent(itemId, data.maldivianDiscountPercent);
    }
    refreshSite();
    return NextResponse.json(updatedItem);
  } catch (error) {
    return errorResponse("Room Types API", error);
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

  const { id } = await params;
  const itemId = parseInt(id);
  if (!Number.isInteger(itemId)) {
    return NextResponse.json({ error: "Invalid room type id" }, { status: 400 });
  }

  try {
    const deletedItem = await db.transaction(async (tx) => {
      const relatedRooms = await tx.query.rooms.findMany({
        where: eq(rooms.roomTypeId, itemId),
      });
      const relatedRoomIds = relatedRooms.map((room) => room.id);

      if (relatedRoomIds.length > 0) {
        await tx
          .update(bookings)
          .set({ assignedRoomId: null })
          .where(inArray(bookings.assignedRoomId, relatedRoomIds));

        await tx
          .delete(roomAvailability)
          .where(inArray(roomAvailability.roomId, relatedRoomIds));

        await tx.delete(rooms).where(eq(rooms.roomTypeId, itemId));
      }

      await tx
        .delete(media)
        .where(eq(media.roomTypeId, itemId));

      await tx
        .delete(settings)
        .where(eq(settings.key, getRoomTypeRatesSettingKey(itemId)));

      await tx
        .delete(settings)
        .where(eq(settings.key, getRoomTypeMaldivianDiscountKey(itemId)));

      const [deleted] = await tx
        .delete(roomTypes)
        .where(eq(roomTypes.id, itemId))
        .returning();

      return deleted;
    });

    if (!deletedItem) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    revalidateTag("homepage", "max");
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Room Types ID API] DELETE Error:", error);
    const message =
      error instanceof Error && error.message.toLowerCase().includes("violates foreign key")
        ? "This room type has existing bookings and cannot be deleted safely. Archive it instead."
        : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
