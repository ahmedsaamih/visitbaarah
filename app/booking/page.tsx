import type { Metadata } from "next";
import BookingLookup from "@/components/site/BookingLookup";
import SiteShell from "@/components/site/SiteShell";

export const metadata: Metadata = { title: "Find my booking | Visit Baarah", robots: { index: false } };

export default function FindBookingPage() {
  return (
    <SiteShell>
      <div className="wrap page-body"><header className="page-top"><h1>Your booking</h1></header><BookingLookup /></div>
    </SiteShell>
  );
}
