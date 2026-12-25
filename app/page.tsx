import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Gallery from "@/components/site/Gallery";
import Photo from "@/components/site/Photo";
import PlaceCard from "@/components/site/PlaceCard";
import SiteShell from "@/components/site/SiteShell";
import { fmtMoney, unitLabel } from "@/lib/format";
import { getHomepageData, getSiteSettings, SITE_URL } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const { heroImage } = await getSiteSettings();
  return { alternates: { canonical: "/" }, openGraph: heroImage ? { images: [heroImage] } : undefined };
}

const MENU_ORDER = ["breakfast", "lunch", "dinner", "snacks", "desserts", "drinks"];
const priceText = (price: string | null, unit: string) =>
  price === null ? "Ask for price" : Number(price) === 0 ? "Free" : `${fmtMoney(price)} ${unitLabel(unit)}`.trim();

/** With only one or two items, put them beside the heading instead of leaving half the page empty. */
const few = (items: unknown[]) => (items.length > 0 && items.length < 3 ? "split top-align" : "");

export default async function HomePage() {
  const [data, settings] = await Promise.all([getHomepageData(), getSiteSettings()]);
  const { tours, activities, services, menuItems, gallery, reviews, places, culturalEvents } = data;
  const menu = MENU_ORDER.map((category) => ({ category, items: menuItems.filter((i) => i.category === category) })).filter((g) => g.items.length > 0);
  const destination = {
    "@context": "https://schema.org",
    "@type": "TouristDestination",
    name: "HA. Baarah",
    description: "An inhabited island in Haa Alif Atoll, in the far north of the Maldives.",
    url: SITE_URL,
    geo: { "@type": "GeoCoordinates", latitude: 6.814, longitude: 73.212 },
    ...(settings.heroImage && { image: settings.heroImage }),
  };

  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(destination).replace(/</g, "\\u003c") }} />

      <section className={`hero on-dark ${settings.heroImage ? "" : "no-photo"}`}>
        {settings.heroImage && <div className="hero-photo"><Photo src={settings.heroImage} alt="Baarah from above" sizes="100vw" priority /></div>}
        <div className="hero-words">
          <h1>The Maldives, without the resort</h1>
          <p className="lead">Baarah is an everyday island in the far north, with mangrove lagoons on one side and the open reef on the other.</p>
          <div className="btns">
            <Link href="/businesses" className="btn">Find a place to stay</Link>
            <a href="#getting-here" className="btn line">How to get here</a>
          </div>
        </div>
      </section>

      <section className="band">
        <div className={`wrap ${settings.aboutImage ? "split" : ""}`}>
          <div className={settings.aboutImage ? "" : "head"} style={settings.aboutImage ? undefined : { marginBottom: 0 }}>
            <h2>About 1,100 people call Baarah home</h2>
            <p className="lead">They fish, farm and run the shops, cafés and guesthouses you&apos;ll use. You stay in the village, eat what was caught that day, and say good morning to the same people all week.</p>
            <p className="muted">The island is in Haa Alif Atoll, about 294 km north of Malé.</p>
          </div>
          {settings.aboutImage && <div className="photo" style={{ position: "relative" }}><Photo src={settings.aboutImage} alt="Life on Baarah" sizes="(min-width: 900px) 540px, 100vw" /></div>}
        </div>
      </section>

      <section id="nature" className="band leaf on-dark">
        <div className="wrap split top-align">
          <div>
            <h2>What lives around the island</h2>
            <p className="lead muted">The wetland is protected by law, and the reef is a short boat ride from the harbour.</p>
          </div>
          <ul className="wonders">
            <li><h3>The mangrove lagoons</h3><p>Around 39 hectares of mangrove stand in shallow, milky water across ten parts of the island. Young reef fish shelter between the roots.</p></li>
            <li><h3>Baarah Corner</h3><p>A reef that starts at 8 metres and drops to about 25. Divers come for grey reef sharks, turtles, eagle rays and, in season, mantas.</p></li>
            <li><h3>A protected wetland</h3><p>The government declared the mangrove a protected area in December 2018. Keep to the paths and take your litter with you.</p></li>
          </ul>
        </div>
      </section>

      {tours.length > 0 && (
        <section id="tours" className="band">
          <div className="wrap">
            <div className="head"><h2>Things to do</h2></div>
            <ul className="cards">
              {tours.map((t) => (
                <li key={t.id} className="card">
                  {t.media[0] && <div className="pic"><Photo src={t.media[0].url} alt="" sizes="(min-width: 900px) 380px, (min-width: 600px) 50vw, 100vw" /></div>}
                  <h3>{t.name}</h3>
                  {t.duration && <p className="kind">{t.duration}</p>}
                  <p className="body">{t.shortDescription || t.description}</p>
                  <p className="price">{priceText(t.price, t.priceUnit)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section id="history" className="band mist">
        <div className="wrap split ship-side">
          <Image className="ship" src="/images/emblem.webp" alt="A dhoni moored between two mangrove trees at sunset, the Visit Baarah emblem" width={500} height={486} />
          <div>
            <h2>The ship that was hidden in the mangroves</h2>
            <p className="lead">In the 1500s the Portuguese ruled the Maldives from Malé. Muhammad Thakurufaanu and his brothers, from nearby Utheemu, fought them from the sea in a boat called Kalhuohfummi.</p>
            <p>Island tradition says she was built here, out of sight in Baarah&apos;s mangroves. The brothers struck by night and were gone by morning, year after year, until they took Malé back in 1573. The country still marks that victory every year as National Day.</p>
            <ol className="dates">
              <li><strong>1558</strong>Portuguese rule begins</li>
              <li><strong>1573</strong>Thakurufaanu retakes Malé</li>
              <li><strong>2018</strong>The mangroves are protected</li>
            </ol>
          </div>
        </div>
      </section>

      <section id="culture" className="band sun">
        <div className={`wrap ${few(culturalEvents)}`}>
          <div className="head" style={culturalEvents.length ? undefined : { marginBottom: 0 }}>
            <h2>Come for Eid</h2>
            <p className="lead">Bodu beru drums go on into the night, dancers take to the streets in costume, and neighbours cook for each other. Visitors are guests, not an audience.</p>
            <p>Eid falls about 11 days earlier each year and rooms fill up, so <Link href="/contact" className="text-link">ask us for this year&apos;s dates</Link> before you book flights.</p>
          </div>
          {culturalEvents.length > 0 && (
            <ul className="cards">
              {culturalEvents.map((e) => (
                <li key={e.id} className="card">
                  {e.media[0] && <div className="pic"><Photo src={e.media[0].url} alt="" sizes="(min-width: 900px) 380px, (min-width: 600px) 50vw, 100vw" /></div>}
                  <h3>{e.name}</h3>
                  {(e.period || e.category) && <p className="kind">{e.period || e.category}</p>}
                  <p className="body">{e.shortDescription || e.description}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {activities.length > 0 && (
        <section id="events" className="band">
          <div className="wrap">
            <div className="head"><h2>What&apos;s on</h2></div>
            <ul className="cards">
              {activities.map((a) => (
                <li key={a.id} className="card">
                  {a.media[0] && <div className="pic"><Photo src={a.media[0].url} alt="" sizes="(min-width: 900px) 380px, (min-width: 600px) 50vw, 100vw" /></div>}
                  <h3>{a.name}</h3>
                  {a.duration && <p className="kind">{a.duration}</p>}
                  <p className="body">{a.shortDescription || a.description}</p>
                  <p className="price">{priceText(a.price, a.priceUnit)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {places.length > 0 && (
        <section id="places" className="band">
          <div className={`wrap ${few(places)}`}>
            <div className="head"><h2>Stay and eat with islanders</h2><p><Link href="/businesses" className="text-link">See every place on Baarah</Link></p></div>
            <ul className="cards">{places.map((p) => <PlaceCard key={p.id} place={p} />)}</ul>
          </div>
        </section>
      )}

      {menu.length > 0 && (
        <section id="food" className="band mist">
          <div className="wrap">
            <div className="head"><h2>What you&apos;ll eat</h2></div>
            {settings.diningImage && <div className="place-photo" style={{ marginBottom: 44 }}><Photo src={settings.diningImage} alt="Food on Baarah" sizes="(min-width: 1200px) 1090px, 100vw" /></div>}
            <div className="menu">
              {menu.map((g) => (
                <div key={g.category}>
                  <h3>{g.category[0].toUpperCase() + g.category.slice(1)}</h3>
                  <ul className="rows">
                    {g.items.map((i) => (
                      <li key={i.id}><div><strong>{i.name}</strong><span className="muted">{i.description}{i.isVegetarian && `${i.description ? " " : ""}(vegetarian)`}</span></div><span className="price">{fmtMoney(i.price)}</span></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {gallery.length > 0 && (
        <section id="gallery" className="band">
          <div className="wrap"><div className="head"><h2>Baarah in photos</h2></div><Gallery photos={gallery.map(({ id, url }) => ({ id, url }))} label="Baarah" /></div>
        </section>
      )}

      {reviews.length > 0 && (
        <section id="reviews" className="band leaf on-dark">
          <div className="wrap">
            <div className="head"><h2>From people who came</h2></div>
            <div className="quotes">
              {reviews.map((r) => (
                <figure key={r.id}>
                  <p className="stars" role="img" aria-label={`${r.rating} out of 5 stars`}>{"★".repeat(r.rating)}</p>
                  <blockquote>{r.content}</blockquote>
                  <figcaption>{[r.guestName, r.guestCountry].filter(Boolean).join(", ")}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      <section id="getting-here" className="band mist">
        <div className="wrap split top-align">
          <div>
            <h2>Getting to Baarah</h2>
            <p className="lead">It takes two steps from Malé. Tell your guesthouse your flight times and they can arrange the boat.</p>
            <p style={{ marginTop: 24 }}><Link href="/contact" className="btn green">Ask about transfers</Link></p>
          </div>
          <div>
            <ol className="route">
              <li><h3>Fly from Malé to Hanimaadhoo</h3><p className="muted">A domestic flight from Velana International Airport to Hanimaadhoo (HAQ).</p></li>
              <li><h3>Take a speedboat to Baarah</h3><p className="muted">About 45 minutes across the atoll.</p></li>
              <li><h3>Get around the island</h3><p className="muted">You can walk most places. Buggies and taxis cover the rest.</p></li>
            </ol>
            {services.length > 0 && (
              <ul className="rows" style={{ marginTop: 40 }}>
                {services.map((s) => (
                  <li key={s.id}>
                    <div><strong>{s.name}</strong><span className="muted">{s.shortDescription || s.description}</span></div>
                    <span className="price">{s.price === null ? "Ask" : Number(s.price) === 0 ? "Free" : fmtMoney(s.price)}{s.price !== null && Number(s.price) > 0 && <small>{unitLabel(s.priceUnit)}</small>}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
