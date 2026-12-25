import { eq } from "drizzle-orm";
import { db } from "@/db";
import { roomTypes } from "@/db/schema";
import { AdminInputError } from "@/lib/admin-crud";

/** A room always belongs to the same property as its room type. */
export async function withRoomProperty(request: Request) {
  const data = await request.json();
  if (data.roomTypeId === undefined && request.method === "PATCH") {
    delete data.businessId;
  } else {
    const type = await db.query.roomTypes.findFirst({ where: eq(roomTypes.id, Number(data.roomTypeId) || 0) });
    if (!type) throw new AdminInputError("Choose a room type.");
    data.businessId = type.businessId;
  }
  return new Request(request.url, { method: request.method, body: JSON.stringify(data) });
}
