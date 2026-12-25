import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { businesses } from "@/db/schema";
import PlaceList from "@/components/site/PlaceList";
import SiteShell from "@/components/site/SiteShell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Places to stay and eat on Baarah | Visit Baarah",
  description: "Guesthouses, cafés, boats and shops run by people who live on HA. Baarah, Maldives.",
  alternates: { canonical: "/businesses" },
};

export default async function PlacesPage() {
  const places = await db.query.businesses.findMany({
    where: eq(businesses.isActive, true),
    orderBy: [asc(businesses.sortOrder), asc(businesses.name)],
    columns: { id: true, name: true, slug: true, businessType: true, shortDescription: true, coverPhotoUrl: true },
    with: { media: { columns: { url: true }, orderBy: (m, { asc }) => [asc(m.sortOrder), asc(m.id)], limit: 1 } },
  });
  return (
    <SiteShell>
      <div className="wrap">
        <header className="page-top">
          <h1>Places to stay and eat</h1>
          <p className="lead muted">Guesthouses, cafés, boats and shops, all run by people who live on Baarah.</p>
        </header>
        <div className="page-body">
          {places.length > 0 ? <PlaceList places={places} /> : <p className="lead">No places are listed yet. Send us a message and we&apos;ll help you find a room.</p>}
        </div>
      </div>
    </SiteShell>
  );
}
