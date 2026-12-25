import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import Icon from "@/components/admin/icons";
import BookingForm from "@/components/site/BookingForm";
import Gallery from "@/components/site/Gallery";
import MessageForm from "@/components/site/MessageForm";
import Photo from "@/components/site/Photo";
import SiteShell from "@/components/site/SiteShell";
import { fmtMoney, whatsappLink } from "@/lib/format";
import { placeType } from "@/lib/places";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

const getPlace = cache((slug: string) =>
  db.query.businesses.findFirst({
    where: (b, { and, eq }) => and(eq(b.slug, slug), eq(b.isActive, true)),
    with: {
      media: { orderBy: (m, { asc }) => [asc(m.sortOrder), asc(m.id)] },
      roomTypes: {
        where: (r, { eq }) => eq(r.isActive, true),
        orderBy: (r, { asc }) => [asc(r.sortOrder), asc(r.basePrice)],
        with: { media: { orderBy: (m, { asc }) => [asc(m.sortOrder), asc(m.id)], limit: 1 } },
      },
    },
  })
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const place = await getPlace((await params).slug);
  if (!place) return { title: "Page not found | Visit Baarah" };
  const photo = place.coverPhotoUrl || place.media[0]?.url;
  return {
    title: `${place.name}, ${placeType(place.businessType).label.toLowerCase()} on Baarah | Visit Baarah`,
    description: place.shortDescription || place.description?.slice(0, 160) || `${place.name} on HA. Baarah, Maldives.`,
    alternates: { canonical: `/businesses/${place.slug}` },
    openGraph: photo ? { images: [photo] } : undefined,
  };
}

const externalUrl = (value: string) => (/^https?:\/\//i.test(value) ? value : `https://${value}`);
const CONTACT: Record<string, { label: string; href: (v: string) => string }> = {
  whatsapp: { label: "WhatsApp", href: whatsappLink },
  phone: { label: "Call", href: (v) => `tel:${v.replace(/[^\d+]/g, "")}` },
  viber: { label: "Viber", href: (v) => `viber://chat?number=${encodeURIComponent(v.replace(/[^\d+]/g, ""))}` },
  instagram: { label: "Instagram", href: (v) => (/^https?:\/\//i.test(v) ? v : `https://instagram.com/${v.replace(/^@/, "")}`) },
  website: { label: "Website", href: externalUrl },
};

export default async function PlacePage({ params }: Props) {
  const place = await getPlace((await params).slug);
  if (!place) notFound();

  const { label } = placeType(place.businessType);
  const cover = place.coverPhotoUrl || place.media[0]?.url;
  const more = place.media.filter((m) => m.url !== cover);
  const links = (place.connectLinks ?? []).filter((l) => l.value.trim() && CONTACT[l.type]);
  const bookable = place.businessType === "guesthouse";
  const intro = place.shortDescription && place.shortDescription.toLowerCase() !== label.toLowerCase() ? place.shortDescription : "";
  const schema = {
    "@context": "https://schema.org",
    "@type": bookable ? "LodgingBusiness" : place.businessType === "restaurant" ? "Restaurant" : place.businessType === "cafe" ? "CafeOrCoffeeShop" : "LocalBusiness",
    name: place.name,
    url: `${SITE_URL}/businesses/${place.slug}`,
    description: place.shortDescription || place.description || undefined,
    image: cover || undefined,
    telephone: place.contactPhone || undefined,
    address: { "@type": "PostalAddress", streetAddress: place.address || undefined, addressLocality: "HA. Baarah", addressCountry: "MV" },
  };

  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
      <div className="wrap page-body">
        <header className="page-top" style={{ paddingTop: 24 }}>
          <Link href="/businesses" className="back"><Icon name="left" size={20} />All places</Link>
          <h1 style={{ marginTop: 14 }}>{place.name}</h1>
          <p className="lead muted">{label}{place.address && `, ${place.address}`}</p>
          <p style={{ marginTop: 22 }}><a href="#ask" className="btn">{bookable ? "Request a booking" : "Send a message"}</a></p>
        </header>
        {cover && <div className="place-photo"><Photo src={cover} alt={place.name} sizes="(min-width: 1200px) 1090px, 100vw" priority /></div>}

        <div className="place">
          <div>
            {(intro || place.description) && (
              <section>
                <h2>About</h2>
                {intro && <p className="lead">{intro}</p>}
                {place.description && <p className="prose" style={{ marginTop: intro ? 14 : 0 }}>{place.description}</p>}
              </section>
            )}
            {place.roomTypes.length > 0 && (
              <section>
                <h2>Rooms</h2>
                {place.roomTypes.map((r) => (
                  <div key={r.id} className="room">
                    {r.media[0] && <div className="pic"><Photo src={r.media[0].url} alt={r.name} sizes="(min-width: 600px) 200px, 100vw" /></div>}
                    <div>
                      <h3>{r.name}</h3>
                      <p><strong>From {fmtMoney(r.basePrice)}</strong> a night</p>
                      <p className="muted">{[`Sleeps ${r.maxGuests}`, r.bedType && `${r.bedType} bed`.replace(/bed bed$/i, "bed"), r.size].filter(Boolean).join(", ")}</p>
                      {(r.shortDescription || r.description) && <p className="muted">{r.shortDescription || r.description}</p>}
                      {!!r.amenities?.length && <p className="muted">{r.amenities.join(", ")}</p>}
                    </div>
                  </div>
                ))}
              </section>
            )}
            {more.length > 0 && <section><h2>Photos</h2><Gallery photos={more.map(({ id, url }) => ({ id, url }))} label={place.name} /></section>}
          </div>

          <div className="aside">
            {(place.contactPhone || place.contactEmail || links.length > 0) && (
              <div className="box">
                <h2>Contact</h2>
                <dl className="contact-list">
                  {place.contactPhone && <div><dt>Phone</dt><dd><a href={CONTACT.phone.href(place.contactPhone)}>{place.contactPhone}</a></dd></div>}
                  {place.contactEmail && <div><dt>Email</dt><dd><a href={`mailto:${place.contactEmail}`}>{place.contactEmail}</a></dd></div>}
                </dl>
                {links.length > 0 && <div className="btns">{links.map((l, i) => <a key={i} className="btn line" href={CONTACT[l.type].href(l.value.trim())} target="_blank" rel="noopener noreferrer">{CONTACT[l.type].label}</a>)}</div>}
              </div>
            )}
            <div className="box" id="ask">
              <h2>{bookable ? "Request a booking" : "Send a message"}</h2>
              {bookable
                ? <BookingForm businessId={place.id} placeName={place.name} rooms={place.roomTypes.map(({ id, name, basePrice, maxGuests }) => ({ id, name, basePrice, maxGuests }))} />
                : <MessageForm place={{ id: place.id, name: place.name }} />}
            </div>
          </div>
        </div>
      </div>
    </SiteShell>
  );
}
