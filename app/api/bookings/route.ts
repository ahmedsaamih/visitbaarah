import { NextResponse } from "next/server";
import { db } from "@/db";
import { bookings, roomTypes, rooms, businesses } from "@/db/schema";
import { generateReferenceId } from "@/lib/reference";
import { sendBookingReceivedEmail, sendAdminNewBookingEmail } from "@/lib/plunk";
import { todayInMaldives } from "@/lib/format";
import { checkTransactionalRequestLimit } from "@/lib/transactional-rate-limit";
import { sendTelegramNotification } from "@/lib/telegram";
import { and, asc, eq } from "drizzle-orm";
import {
  calculateRoomPricing,
  getMaldivianDiscountMap,
  getSeasonalRatesMap,
  isMaldivianNationality,
} from "@/lib/room-pricing";
import { findAvailableRoomId } from "@/lib/room-assignment";

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const {
      guestName,
      guestEmail,
      guestPhone,
      guestCountry,
      nationality,
      roomTypeId,
      businessId,
      checkIn,
      checkOut,
      numGuests,
      numRooms,
      specialRequests,
    } = data;

    if (!guestName || !checkIn || !checkOut) {
      return NextResponse.json({ error: "Missing required booking details" }, { status: 400 });
    }
    if (!guestEmail || typeof guestEmail !== "string" || !guestEmail.trim()) {
      return NextResponse.json({ error: "Email address is required" }, { status: 400 });
    }
    if (!roomTypeId && !businessId) {
      return NextResponse.json({ error: "A room type or business is required" }, { status: 400 });
    }
    const normalizedGuestEmail = guestEmail.trim().toLowerCase();

    const isDay = (value: unknown) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
    if (!isDay(checkIn) || !isDay(checkOut) || checkIn >= checkOut) {
      return NextResponse.json({ error: "Check-out must be after check-in." }, { status: 400 });
    }
    if (checkIn < todayInMaldives()) {
      return NextResponse.json({ error: "Check-in can't be in the past." }, { status: 400 });
    }

    let roomTotal = "0.00";
    let totalAmount = "0.00";
    let roomType: Awaited<ReturnType<typeof db.query.roomTypes.findFirst>> | null = null;
    let resolvedRoomTypeId: number | null = roomTypeId ? Number(roomTypeId) : null;
    let assignedRoomId: number | null = null;
    const parsedBusinessId = businessId ? Number(businessId) : null;
    const effectiveNationality = typeof nationality === "string" ? nationality : guestCountry;

    // If only businessId provided, try to auto-assign from the business's room types
    if (!resolvedRoomTypeId && parsedBusinessId) {
      const biz = await db.query.businesses.findFirst({ where: eq(businesses.id, parsedBusinessId) });
      if (biz?.businessType === "guesthouse") {
        const bizRoomTypes = await db.query.roomTypes.findMany({
          where: and(eq(roomTypes.businessId, parsedBusinessId), eq(roomTypes.isActive, true)),
          orderBy: [asc(roomTypes.sortOrder)],
        });
        for (const rt of bizRoomTypes) {
          const roomId = await findAvailableRoomId({
            excludeBookingId: -1,
            roomTypeId: rt.id,
            checkIn,
            checkOut,
          });
          if (roomId !== null) {
            resolvedRoomTypeId = rt.id;
            assignedRoomId = roomId;
            break;
          }
        }
        if (!resolvedRoomTypeId && bizRoomTypes.length > 0) {
          return NextResponse.json({ error: "Choose a room type." }, { status: 400 });
        }
      }
    }

    if (resolvedRoomTypeId) {
      roomType = await db.query.roomTypes.findFirst({ where: eq(roomTypes.id, resolvedRoomTypeId) }) ?? null;
      if (!roomType) {
        return NextResponse.json({ error: "Room type not found" }, { status: 404 });
      }
      // Assign a room if not already found above
      if (!assignedRoomId) {
        assignedRoomId = await findAvailableRoomId({
          excludeBookingId: -1,
          roomTypeId: resolvedRoomTypeId,
          checkIn,
          checkOut,
        });
      }
      const rateMap = await getSeasonalRatesMap([resolvedRoomTypeId]);
      const discountMap = await getMaldivianDiscountMap([resolvedRoomTypeId]);
      const pricing = calculateRoomPricing(
        roomType.basePrice,
        checkIn,
        checkOut,
        rateMap.get(resolvedRoomTypeId) || [],
        {
          applyMaldivianDiscount: isMaldivianNationality(effectiveNationality),
          maldivianDiscountPercent: discountMap.get(resolvedRoomTypeId) || "0.00",
        }
      );
      roomTotal = pricing.roomTotal;
      totalAmount = roomTotal;
    }

    // Rooms exist but none is free. A type without rooms yet can still be requested.
    if (resolvedRoomTypeId && !assignedRoomId) {
      const anyRoom = await db.query.rooms.findFirst({ where: eq(rooms.roomTypeId, resolvedRoomTypeId) });
      if (anyRoom) return NextResponse.json({ error: "No rooms are free on those dates." }, { status: 400 });
    }
    if (roomType && (parseInt(numGuests) || 1) > roomType.maxGuests) {
      return NextResponse.json({ error: `This room sleeps up to ${roomType.maxGuests}.` }, { status: 400 });
    }

    // Checked last, so a corrected mistake isn't locked out.
    const limit = checkTransactionalRequestLimit("booking_request", `${normalizedGuestEmail}:${checkIn}`, 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json({ error: "You just sent this request. Please wait a minute before trying again." }, { status: 429 });
    }

    const referenceId = await generateReferenceId();

    const booking = await db.transaction(async (tx) => {
      const [newBooking] = await tx
        .insert(bookings)
        .values({
          referenceId,
          guestName,
          guestEmail: normalizedGuestEmail,
          guestPhone,
          guestCountry:
            typeof guestCountry === "string" && guestCountry.trim()
              ? guestCountry
              : typeof nationality === "string"
              ? nationality
              : guestCountry,
          roomTypeId: resolvedRoomTypeId,
          assignedRoomId,
          businessId: parsedBusinessId,
          checkIn,
          checkOut,
          numGuests: parseInt(numGuests) || 1,
          numRooms: parseInt(numRooms) || 1,
          roomTotal,
          addonsTotal: "0.00",
          totalAmount,
          specialRequests,
          status: "pending",
        })
        .returning();

      return newBooking;
    });

    // Resolve display name for emails
    let bookingDisplayName = roomType?.name || "Booking";
    if (!roomType && parsedBusinessId) {
      const biz = await db.query.businesses.findFirst({ where: eq(businesses.id, parsedBusinessId) });
      if (biz) bookingDisplayName = biz.name;
    }

    try {
      const guestEmailSent = await sendBookingReceivedEmail(normalizedGuestEmail, {
        guestName,
        referenceId,
        roomType: bookingDisplayName,
        checkIn,
        checkOut,
        totalAmount: totalAmount !== "0.00" ? `$${totalAmount}` : "TBD",
      });

      const adminEmailSent = await sendAdminNewBookingEmail({
        guestName,
        guestEmail: normalizedGuestEmail,
        referenceId,
        roomType: bookingDisplayName,
        checkIn,
        checkOut,
        totalAmount: totalAmount !== "0.00" ? `$${totalAmount}` : "TBD",
      });

      if (!guestEmailSent || !adminEmailSent) {
        console.error("[Booking API] One or more emails failed.", { referenceId, guestEmailSent, adminEmailSent });
      }
    } catch (emailError) {
      console.error("[Booking API] Email sending failed:", emailError);
    }

    await sendTelegramNotification("booking_request_received", {
      referenceId,
      guestName,
      guestEmail: normalizedGuestEmail,
      roomType: bookingDisplayName,
      checkIn,
      checkOut,
    });

    return NextResponse.json({ success: true, referenceId, totalAmount: booking.totalAmount });
  } catch (error) {
    console.error("[Booking API] POST Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
