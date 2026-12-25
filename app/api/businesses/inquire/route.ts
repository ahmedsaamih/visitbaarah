import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { businessInquiries, businesses } from "@/db/schema";
import { sendAdminInquiryEmail } from "@/lib/plunk";
import { sendTelegramNotification } from "@/lib/telegram";
import { checkTransactionalRequestLimit } from "@/lib/transactional-rate-limit";

const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Save a message to a place, or a general question when no businessId is given. */
export async function POST(request: Request) {
  try {
    const data = await request.json();
    if (text(data.website, 200)) return NextResponse.json({ success: true }); // hidden field: only bots fill it in

    const name = text(data.name, 100);
    const email = text(data.email, 255);
    const phone = text(data.phone, 30);
    const message = text(data.message, 4000);
    const preferredDate = /^\d{4}-\d{2}-\d{2}$/.test(data.preferredDate) ? data.preferredDate : null;

    if (!name || !message) return bad("Please add your name and a message.");
    if (!email && !phone) return bad("Please add an email address or phone number so we can reply.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("That email address doesn't look right.");

    let place = null;
    if (data.businessId) {
      place = await db.query.businesses.findFirst({ where: and(eq(businesses.id, Number(data.businessId)), eq(businesses.isActive, true)) });
      if (!place) return bad("This place is no longer listed.", 404);
    }

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (!checkTransactionalRequestLimit("inquiry", `${ip}:${email || phone}`, 30 * 1000).allowed) {
      return bad("Please wait half a minute before sending another message.", 429);
    }

    await db.insert(businessInquiries).values({
      businessId: place?.id ?? null, name, email: email || null, phone: phone || null, message, preferredDate,
    });

    // The message is saved; a failed alert must not look like a failed message.
    const about = place?.name ?? "General question";
    const contact = email || phone;
    await Promise.allSettled([
      sendTelegramNotification("inquiry_received", { businessName: about, senderName: name, senderContact: contact, message }),
      sendAdminInquiryEmail({ about, name, contact, message }),
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Inquire API] POST Error:", error);
    return bad("Your message couldn't be sent. Please try again.", 500);
  }
}
