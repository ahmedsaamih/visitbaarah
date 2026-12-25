import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import ReviewForm from "@/components/site/ReviewForm";
import SiteShell from "@/components/site/SiteShell";
import { fmtStay } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Review your stay | Visit Baarah", robots: { index: false }, referrer: "no-referrer" };

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const review = await db.query.testimonials.findFirst({
    where: (t, { and, eq, gt }) => and(eq(t.reviewToken, token), eq(t.reviewStatus, "pending"), gt(t.reviewTokenExpiresAt, new Date())),
    with: { booking: { with: { business: true } } },
  });
  return (
    <SiteShell>
      <div className="wrap page-body">
        {review ? (
          <>
            <header className="page-top">
              <h1>How was your stay, {review.guestName.split(" ")[0]}?</h1>
              {review.booking && <p className="lead muted">{[review.booking.business?.name, fmtStay(review.booking.checkIn, review.booking.checkOut)].filter(Boolean).join(", ")}</p>}
            </header>
            <div className="box slim"><ReviewForm token={token} country={review.guestCountry ?? ""} /></div>
          </>
        ) : (
          <header className="page-top">
            <h1>This review link no longer works</h1>
            <p className="lead muted">It may have expired, or the review was already sent.</p>
            <p style={{ marginTop: 26 }}><Link href="/contact" className="btn green">Send us a message instead</Link></p>
          </header>
        )}
      </div>
    </SiteShell>
  );
}
