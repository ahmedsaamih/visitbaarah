import { NextResponse } from "next/server";
import { db } from "@/db";
import { bookings, rooms } from "@/db/schema";
import { todayInMaldives } from "@/lib/format";
import { findAvailableRoomId } from "@/lib/room-assignment";
import { calculateRoomPricing, getMaldivianDiscountMap, getSeasonalRatesMap, isMaldivianNationality } from "@/lib/room-pricing";
import { eq } from "drizzle-orm";
import { sendAdminNewBookingEmail } from "@/lib/plunk";
import { checkTransactionalRequestLimit } from "@/lib/transactional-rate-limit";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ referenceId: string }> }
) {
  try {
    const { referenceId } = await params;
    const { searchParams } = new URL(request.url);
    const email = searchParams.get("email");

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }
    const normalizedEmail = email.trim().toLowerCase();

    const booking = await db.query.bookings.findFirst({
      where: eq(bookings.referenceId, referenceId.trim().toUpperCase()),
      with: {
        roomType: true,
        business: true,
        cancellationRequests: true,
      },
    });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    if (booking.guestEmail.toLowerCase() !== normalizedEmail) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    // Only what the guest needs: no admin notes or internal ids.
    return NextResponse.json({
      referenceId: booking.referenceId,
      guestName: booking.guestName,
      status: booking.status,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      numGuests: booking.numGuests,
      totalAmount: booking.totalAmount,
      specialRequests: booking.specialRequests,
      rejectionReason: booking.status === "rejected" ? booking.rejectionReason : null,
      place: booking.business?.name ?? null,
      roomType: booking.roomType ? { name: booking.roomType.name, maxGuests: booking.roomType.maxGuests } : null,
      cancellationPending: booking.cancellationRequests.some((r) => r.status === "pending"),
    });
  } catch (error) {
    console.error("[Booking Lookup API] GET Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ referenceId: string }> }
) {
  try {
    const { referenceId } = await params;
    const body = await request.json();
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const nextCheckIn = typeof body?.checkIn === "string" ? body.checkIn : undefined;
    const nextCheckOut = typeof body?.checkOut === "string" ? body.checkOut : undefined;
    const nextGuests = body?.numGuests;
    const nextRooms = body?.numRooms;
    const nextRequests = typeof body?.specialRequests === "string" ? body.specialRequests : undefined;

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const booking = await db.query.bookings.findFirst({
      where: eq(bookings.referenceId, referenceId.trim().toUpperCase()),
      with: { roomType: true },
    });
    if (!booking || booking.guestEmail.toLowerCase() !== email) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    if (booking.status === "cancelled" || booking.status === "rejected" || booking.status === "checked_out" || booking.status === "checked_in") {
      return NextResponse.json({ error: "This booking can no longer be edited" }, { status: 400 });
    }

    const checkIn = nextCheckIn ?? booking.checkIn;
    const checkOut = nextCheckOut ?? booking.checkOut;
    if (checkIn >= checkOut) {
      return NextResponse.json({ error: "Check-out must be after check-in." }, { status: 400 });
    }

    const numGuests = nextGuests !== undefined ? Number(nextGuests) : booking.numGuests;
    const numRooms = nextRooms !== undefined ? Number(nextRooms) : booking.numRooms;
    if (!Number.isInteger(numGuests) || numGuests < 1 || !Number.isInteger(numRooms) || numRooms < 1) {
      return NextResponse.json({ error: "Invalid guest/room counts" }, { status: 400 });
    }

    if (checkIn < todayInMaldives()) {
      return NextResponse.json({ error: "Check-in can't be in the past." }, { status: 400 });
    }
    if (booking.roomType && numGuests > booking.roomType.maxGuests * numRooms) {
      return NextResponse.json({ error: `This room sleeps up to ${booking.roomType.maxGuests}.` }, { status: 400 });
    }

    // New dates need a free room and a new price.
    let price: { roomTotal: string; totalAmount: string } | null = null;
    if (booking.roomType && (checkIn !== booking.checkIn || checkOut !== booking.checkOut)) {
      const typeId = booking.roomType.id;
      const [free, anyRoom] = await Promise.all([
        findAvailableRoomId({ excludeBookingId: booking.id, roomTypeId: typeId, checkIn, checkOut }),
        db.query.rooms.findFirst({ where: eq(rooms.roomTypeId, typeId) }),
      ]);
      if (anyRoom && !free) return NextResponse.json({ error: "No rooms are free on those dates." }, { status: 400 });
      const [rates, discounts] = await Promise.all([getSeasonalRatesMap([typeId]), getMaldivianDiscountMap([typeId])]);
      const { roomTotal } = calculateRoomPricing(booking.roomType.basePrice, checkIn, checkOut, rates.get(typeId) || [], {
        applyMaldivianDiscount: isMaldivianNationality(booking.guestCountry),
        maldivianDiscountPercent: discounts.get(typeId) || "0.00",
      });
      const total = Number(roomTotal) * numRooms;
      price = { roomTotal: total.toFixed(2), totalAmount: (total + Number(booking.addonsTotal)).toFixed(2) };
    }

    const limit = checkTransactionalRequestLimit("booking_edit_request", `${booking.referenceId}`, 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json({ error: "Please wait a minute before changing this booking again." }, { status: 429 });
    }

    // Any guest edit requires admin re-approval, including already confirmed bookings.
    const [updated] = await db
      .update(bookings)
      .set({
        checkIn,
        checkOut,
        numGuests,
        numRooms,
        specialRequests: nextRequests ?? booking.specialRequests,
        status: "pending",
        assignedRoomId: null,
        ...price,
        updatedAt: new Date(),
      })
      .where(eq(bookings.id, booking.id))
      .returning();

    // Notify admin that a booking was edited and needs review.
    const totalAmountString = typeof updated.totalAmount === "string" ? updated.totalAmount : String(updated.totalAmount);
    const sent = await sendAdminNewBookingEmail({
      guestName: updated.guestName,
      guestEmail: updated.guestEmail,
      referenceId: updated.referenceId,
      roomType: booking.roomType?.name ?? "Room",
      checkIn: updated.checkIn,
      checkOut: updated.checkOut,
      totalAmount: `$${totalAmountString}`,
    });
    if (!sent) {
      console.error("[Booking Lookup API] Failed to send booking-edit admin notification.", { referenceId });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Booking Lookup API] PATCH Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
