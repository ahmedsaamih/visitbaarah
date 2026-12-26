import type { Metadata } from "next";
import Link from "next/link";
import Flight from "@/components/island/Flight";
import Stop from "@/components/island/Stop";
import type { SpotId } from "@/components/island/spots";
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

type Item = { id: number; name: string; shortDescription: string | null; description: string | null; media: { url: string }[] };
/** Tours, events and activities added in the admin. */
function Items({ items, detail }: { items: Item[]; detail: (index: number) => { kind?: string | null; price?: string } }) {
  return (
    <ul className="cards">
      {items.map((item, i) => {
        const { kind, price } = detail(i);
        return (
          <li key={item.id} className="card">
            {item.media[0] && <div className="pic"><Photo src={item.media[0].url} alt="" sizes="(min-width: 600px) 440px, 100vw" /></div>}
            <h3>{item.name}</h3>
            {kind && <p className="kind">{kind}</p>}
            {(item.shortDescription || item.description) && <p className="body">{item.shortDescription || item.description}</p>}
            {price && <p className="price">{price}</p>}
          </li>
        );
      })}
    </ul>
  );
}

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
  // There are two Eids, and each has its own stop; an Eid entry from the admin must not appear as a third event
  const events = culturalEvents.filter((e) => !/\beid\b/i.test(`${e.name} ${e.period ?? ""} ${e.category ?? ""}`));
  const beach = tours.length > 0 || events.length > 0 || menu.length > 0 || gallery.length > 0 || reviews.length > 0;
  const stops: SpotId[] = ["sky", "harbour", "village", "kamanaa", "mosque", "ship", "mangroves", "wetland", "reef", "baiypen", "koadi", ...(beach ? ["beach" as const] : []), "leaving"];

  return (
    <SiteShell askInFooter={false} toTop>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(destination).replace(/</g, "\\u003c") }} />
      <Flight stops={stops} />

      <section className="stop first" data-stop="sky" id="sky">
        <div className="stop-card">
          <h1>The Maldives, without the resort</h1>
          <p className="lead">Baarah is an everyday island in the far north, with mangrove lagoons on one side and the open reef on the other.</p>
          <div className="btns">
            <a href="#getting-here" className="btn">Fly in</a>
            <Link href="/businesses" className="btn line">Find a place to stay</Link>
          </div>
        </div>
      </section>

      <Stop at="harbour" stops={stops} anchor="getting-here">
        <h2>Getting to Baarah</h2>
        <ol className="route">
          <li><h3>Fly from Malé to Hanimaadhoo</h3><p className="muted">A domestic flight from Velana International Airport to Hanimaadhoo (HAQ).</p></li>
          <li><h3>Take a speedboat to Baarah</h3><p className="muted">It&apos;s 4.5 nautical miles, about 10 minutes. The boat comes in through a channel in the reef.</p></li>
          <li><h3>Get around the island</h3><p className="muted">You can walk most places. Buggies and taxis cover the rest.</p></li>
        </ol>
        {services.length > 0 && (
          <ul className="rows">
            {services.map((s) => (
              <li key={s.id}>
                <div><strong>{s.name}</strong><span className="muted">{s.shortDescription || s.description}</span></div>
                <span className="price">{s.price === null ? "Ask" : Number(s.price) === 0 ? "Free" : fmtMoney(s.price)}{s.price !== null && Number(s.price) > 0 && <small>{unitLabel(s.priceUnit)}</small>}</span>
              </li>
            ))}
          </ul>
        )}
        <p><Link href="/contact" className="btn green">Ask about transfers</Link></p>
      </Stop>

      <Stop at="village" stops={stops} anchor="places">
        <h2>About 1,100 people call Baarah home</h2>
        <p>They fish, farm and run the shops, cafés and guesthouses you&apos;ll use. You stay in the village, eat what was caught that day, and say good morning to the same people all week.</p>
        {settings.aboutImage && <div className="card"><div className="pic"><Photo src={settings.aboutImage} alt="Life on Baarah" sizes="(min-width: 600px) 440px, 100vw" /></div></div>}
        {places.length > 0 && <ul className="cards">{places.map((p) => <PlaceCard key={p.id} place={p} />)}</ul>}
        <p><Link href="/businesses" className="text-link">See every place on Baarah</Link></p>
      </Stop>

      <Stop at="kamanaa" stops={stops}>
        <h2>Kamanaa Magu</h2>
        <p>This road is part of Baarah&apos;s heritage. It runs straight across the island, from the village to the beach on the ocean side. Islanders hold it as a place of significance.</p>
      </Stop>

      <Stop at="mosque" stops={stops} told>
        <h2>The old Friday mosque</h2>
        <p>Baarashu Hukuru Miskiy stands on a white coral-stone base, with timber lattice walls and its own small minaret.</p>
        <p>It is said to date from the 1690s, in the reign of Sultan Muhammad IV. It was repaired in 2002.</p>
        <p className="muted">Dress modestly, and ask before you go in.</p>
      </Stop>

      <Stop at="ship" stops={stops} anchor="history" told>
        <h2>Where Kalhuohfummi was built</h2>
        <p>In the 1500s the Portuguese ruled the Maldives from Malé. Muhammad Thakurufaanu and his brothers, from nearby Utheemu, fought them from the sea in a boat called Kalhuohfummi.</p>
        <p>Islanders say she was built on this spot, out of sight among the mangroves. The brothers struck by night and were gone by morning, year after year, until they took Malé back in 1573. The country still marks that victory every year as National Day.</p>
      </Stop>

      <Stop at="mangroves" stops={stops} anchor="nature" told>
        <h2>Lagoons that ring the island</h2>
        <p>Around 39 hectares of mangrove stand in shallow, milky water across ten parts of the island. Young reef fish shelter between the roots.</p>
      </Stop>

      <Stop at="wetland" stops={stops}>
        <h2>Protected by law</h2>
        <p>The government declared the mangrove a protected area in December 2018. Keep to the paths and take your litter with you.</p>
      </Stop>

      <Stop at="reef" stops={stops}>
        <h2>Under the surface at Baarah Corner</h2>
        <p>The reef starts at 8 metres and drops to about 25. Divers come for grey reef sharks, turtles, eagle rays and, in season, mantas.</p>
      </Stop>

      <Stop at="baiypen" stops={stops} anchor="culture">
        <h2>Eid al-Adha: Dhigu Baiypen</h2>
        <p>Islanders gather on the beach by the old jetty and sit down together to one long, shared meal.</p>
        <p>Eid falls about 11 days earlier each year and rooms fill up, so <Link href="/contact" className="text-link">ask us for this year&apos;s dates</Link> before you book flights.</p>
      </Stop>

      <Stop at="koadi" stops={stops}>
        <h2>Eid: Koadi Kendun and Bodu Beru</h2>
        <p>Koadi Kendun brings the island together on the beach by the new jetty, with Maali and bodu beru drums. About nine in ten islanders take part.</p>
        <p>Visitors are guests, not an audience.</p>
        {activities.length > 0 && <><h3>What&apos;s on</h3><Items items={activities} detail={(i) => ({ kind: activities[i].duration, price: priceText(activities[i].price, activities[i].priceUnit) })} /></>}
      </Stop>

      {beach && (
        <Stop at="beach" stops={stops} wide>
          {events.length > 0 && <div><h2>Island events</h2><Items items={events} detail={(i) => ({ kind: events[i].period || events[i].category })} /></div>}
          {tours.length > 0 && <div><h2>Things to do</h2><Items items={tours} detail={(i) => ({ kind: tours[i].duration, price: priceText(tours[i].price, tours[i].priceUnit) })} /></div>}
          {menu.length > 0 && (
            <div>
              <h2>What you&apos;ll eat</h2>
              {settings.diningImage && <div className="card"><div className="pic"><Photo src={settings.diningImage} alt="Food on Baarah" sizes="(min-width: 600px) 560px, 100vw" /></div></div>}
              {menu.map((g) => (
                <div key={g.category} className="menu-group">
                  <h3>{g.category[0].toUpperCase() + g.category.slice(1)}</h3>
                  <ul className="rows">
                    {g.items.map((i) => (
                      <li key={i.id}><div><strong>{i.name}</strong><span className="muted">{i.description}{i.isVegetarian && `${i.description ? " " : ""}(vegetarian)`}</span></div><span className="price">{fmtMoney(i.price)}</span></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          {gallery.length > 0 && <div><h2>Baarah in photos</h2><Gallery photos={gallery.map(({ id, url }) => ({ id, url }))} label="Baarah" /></div>}
          {reviews.length > 0 && (
            <div>
              <h2>From people who came</h2>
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
          )}
        </Stop>
      )}

      <Stop at="leaving" stops={stops} clear>
        <h2>Now come and see it</h2>
        <p>Tell us when you&apos;d like to come. We&apos;ll help with rooms, boats and dates.</p>
        <div className="btns">
          <Link href="/contact" className="btn">Send a message</Link>
          <Link href="/businesses" className="btn line">Find a place to stay</Link>
          <a href="#sky" className="btn line" data-top>Back to top</a>
        </div>
        <p className="credit">Island model based on Copernicus Sentinel data (2023&ndash;2026) and <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">&copy; OpenStreetMap contributors</a>, with house outlines from <a href="https://sites.research.google/gr/open-buildings/" target="_blank" rel="noopener noreferrer">Google Open Buildings</a> (CC BY 4.0). Trees, boats and the look of each house are illustrations.</p>
        <details className="credit">
          <summary>Sea life, tree and boat credits</summary>
          <p>
            <a href="https://sketchfab.com/3d-models/none-7321bcd170d64cc9bf3a824ccb1383ac" target="_blank" rel="noopener noreferrer">Reef shark</a> by JuanyIgual,
            <a href="https://sketchfab.com/3d-models/none-7632eca548744f7f8cdc38f3c399f9c8" target="_blank" rel="noopener noreferrer">manta</a> by Dirk.z,
            <a href="https://sketchfab.com/3d-models/none-bd6c9327fd52469782f055a182659bd2" target="_blank" rel="noopener noreferrer">hawksbill turtle</a> by Bindestrek,
            <a href="https://sketchfab.com/3d-models/none-fcd035d681c74e1ea597cefb5caec202" target="_blank" rel="noopener noreferrer">blacktail snapper</a> by ffish.asia,
            <a href="https://sketchfab.com/3d-models/none-f96d04dc6ccb4fe4861622ea24fae361" target="_blank" rel="noopener noreferrer">butterflyfish</a> by Dsanchez13,
            <a href="https://sketchfab.com/3d-models/none-5d3bbc2aa3174b5b8f6753989b122d82" target="_blank" rel="noopener noreferrer">surgeonfish</a> by mRiot,
            <a href="https://sketchfab.com/3d-models/none-3bacf518167b46d78fef48ef9e0b7019" target="_blank" rel="noopener noreferrer">lobed coral</a> by thehydrous,
            <a href="https://sketchfab.com/3d-models/none-185e7c1dbf254b57b42b1979c45e4117" target="_blank" rel="noopener noreferrer">sport fishing boat</a> by BoatUS Foundation,
            <a href="https://sketchfab.com/3d-models/red-mangrove-tree-e806105d83bc440499495e62bb010f7a" target="_blank" rel="noopener noreferrer">mangrove tree</a> by SAVIA_Colombia,
            <a href="https://sketchfab.com/3d-models/coconut-palm-26e787f2ff2e4c0fb004c3b0210805a3" target="_blank" rel="noopener noreferrer">coconut palm</a> by evolveduk,
            <a href="https://sketchfab.com/3d-models/realistic-hd-frangipani-tree-1350-6afe1892d9fb419993cdfe54721110e9" target="_blank" rel="noopener noreferrer">frangipani</a> by PlantCatalog,
            <a href="https://sketchfab.com/3d-models/pandanus-bb595d7191994384b77067732706999a" target="_blank" rel="noopener noreferrer">pandanus</a> by tendo1111,
            <a href="https://sketchfab.com/3d-models/small-banana-tree-63c7b826b3cd4d74a48e645e0d3e90fc" target="_blank" rel="noopener noreferrer">banana</a> by The_Structure_World, all <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> and simplified or recoloured for this page.
            Other corals: scans by The Smithsonian Institution (CC0).
          </p>
        </details>
      </Stop>
    </SiteShell>
  );
}
