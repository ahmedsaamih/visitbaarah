import type { Metadata } from "next";
import BookingLookup from "@/components/site/BookingLookup";
import SiteShell from "@/components/site/SiteShell";

export const metadata: Metadata = { title: "Your booking | Visit Baarah", robots: { index: false } };

export default async function BookingPage({ params }: { params: Promise<{ referenceId: string }> }) {
  const { referenceId } = await params;
  return (
    <SiteShell>
      <div className="wrap page-body"><header className="page-top"><h1>Your booking</h1></header><BookingLookup reference={decodeURIComponent(referenceId).slice(0, 20).toUpperCase()} /></div>
    </SiteShell>
  );
}
