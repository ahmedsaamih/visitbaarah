import { errorResponse, requireAdmin } from "@/lib/admin-crud";
import { roomsCrud } from "@/lib/admin-resources";
import { withRoomProperty } from "@/lib/room-property";

export const { DELETE } = roomsCrud;

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    return await roomsCrud.PATCH(await withRoomProperty(request), context);
  } catch (error) {
    return errorResponse("Rooms API", error);
  }
}
