import { errorResponse, requireAdmin } from "@/lib/admin-crud";
import { roomsCrud } from "@/lib/admin-resources";
import { withRoomProperty } from "@/lib/room-property";

export const { GET } = roomsCrud;

export async function POST(request: Request) {
  try {
    await requireAdmin();
    return await roomsCrud.POST(await withRoomProperty(request));
  } catch (error) {
    return errorResponse("Rooms API", error);
  }
}
