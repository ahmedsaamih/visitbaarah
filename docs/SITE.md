# The rest of the site: admin, database, deployment

Open this only when working on something other than the island. The to-do list is in `../HANDOFF.md`.

## What this is

A public-facing island guide for visitors and locals, driven by a private admin panel. The site promotes Baarah through island history, events/activities, nature attractions (tours), dining, transport, and a photo gallery. It includes a booking system for guesthouses.

---

## Running locally

```bash
cd visitbaarah
cp .env.example .env.local   # fill in values (see Environment Variables below)
npm install
npm run dev                  # starts on :3000 (or next available port)
```

The build script auto-pushes the Drizzle schema before building:
```bash
npm run build   # runs: npx drizzle-kit push && next build
```

---

## Environment variables

All of these must be set in `.env.local` (local) or Vercel project settings (production).

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `ADMIN_PASSWORD_HASH` | bcrypt hash of the starting admin password. Changing it overrides a password set in the admin panel, so it is also the way back in. Generate with Node: `require('bcryptjs').hash('yourpassword', 10)` |
| `ADMIN_SESSION_SECRET` | Any long random string — used to HMAC-sign session cookies |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob token — for image uploads from the admin panel |
| `PLUNK_API_KEY` | Plunk transactional email API key (booking confirmations, review requests) |
| `TELEGRAM_BOT_TOKEN` | Telegram bot token for admin booking notifications |
| `TELEGRAM_CHAT_ID` | Telegram chat/channel ID for those notifications |
| `NEXT_PUBLIC_BASE_URL` | Full production URL e.g. `https://www.visitbaarah.com` (used for sitemaps, OG URLs) |

---

## Directory structure

```
visitbaarah/
├── app/
│   ├── page.tsx              ← Public homepage (the main editorial page)
│   ├── layout.tsx            ← Root layout (fonts, meta tags)
│   ├── globals.css           ← All public styles
│   ├── admin/                ← Admin panel pages (protected by middleware)
│   └── api/                  ← REST API routes (admin CRUD + public booking)
├── components/
│   ├── island/               ← The 3D homepage (see docs/ISLAND.md)
│   ├── site/                 ← Public site: layout, forms, cards, gallery
│   └── admin/                ← Admin shell, shared UI, photo manager
├── db/
│   ├── schema.ts             ← Complete Drizzle schema
│   └── index.ts              ← Neon DB client
├── lib/
│   ├── auth.ts               ← Session creation/verification (HMAC cookies)
│   ├── blob.ts               ← Vercel Blob helpers
│   ├── plunk.ts              ← Email sending
│   └── telegram.ts           ← Telegram notification helpers
├── public/island/            ← Baked files for the 3D island
├── scripts/island/           ← Data download, baking, sources and checks
├── public/images/
│   └── emblem.webp           ← Logo emblem, transparent (icons are in app/)
└── drizzle/                  ← SQL migration files
```

---

## Design system

Tokens are at the top of `.site` in `app/globals.css`: mangrove green (`--leaf`), pale water (`--mist`), sun orange (`--sun`), taken from the logo and the lagoon. There are no scroll animations: content is visible without JavaScript.

---

## Homepage sections

The homepage (`app/page.tsx`) is a server component. It fetches all data in a single `Promise.all` call, cached for 1 hour with the `homepage` tag (invalidate with `revalidateTag("homepage")`).

The page is a list of stops (`<Stop>`), each tied to a place in `components/island/spots.ts`. If the browser can't show 3D, a still picture stays behind the same text.

| Stop | Shows when | Text and data |
|---|---|---|
| Sky (opening) | Always | Fixed text |
| Harbour, "Getting to Baarah" (`#getting-here`) | Always | Fixed text + `services` |
| The people (`#places`) | Always | Fixed text + `settings.about_image_url` + featured `businesses` |
| Kamanaa Magu, old mosque, Kalhuohfummi (`#history`) | Always | Fixed text |
| Mangrove lagoons (`#nature`), wetland, reef | Always | Fixed text |
| Dhigu Baiypen (`#culture`) | Always | Fixed text |
| Koadi and Bodu Beru | Always | Fixed text + `activities` ("What's on") |
| North beach | When any of these has content | `tours`, `cultural_events` without the Eids, `menu_items`, gallery `media`, `testimonials` |
| Leaving | Always | Fixed text, data and model credits (required by the licences) |

`settings.hero_image_url` is now used only as the picture for shared links.

---

## Database schema (key tables)

| Table | Purpose |
|---|---|
| `tours` | Nature attractions / explore cards (island tours, snorkelling spots, etc.) |
| `activities` | Events — shown as full-bleed alternating strips |
| `services` | Transport options (buggy hire, taxi, boat trips) |
| `menu_items` | Restaurant/dining menu |
| `media` | All uploaded images. `entity_type = 'gallery'` for the gallery section |
| `settings` | Key-value store for site config (hero image, about image, social URLs, etc.) |
| `room_types` + `rooms` | Accommodation (originally hotel, now guesthouses) |
| `bookings` | Guest bookings with reference IDs |
| `testimonials` | Reviews — tied to bookings but can be standalone |

---

## Admin panel

Access at `/admin/login`. Session expires after 24 hours.

**Seeding the first admin account:**  
There is no sign-up flow. Set `ADMIN_PASSWORD_HASH` to a bcrypt hash of your chosen password. Generate it:
```js
node -e "const b=require('bcryptjs'); b.hash('yourpassword',10).then(console.log)"
```

**Changing the password:** Settings > Login. It is stored (hashed) in the `settings` table under `admin_password`. "Forgot password" on the login page emails a code to the recovery email, which needs `PLUNK_API_KEY`.

**Pages:**

| URL | What it manages |
|---|---|
| `/admin/dashboard` | Today's guests, items waiting, next stays |
| `/admin/bookings` | Bookings: confirm, decline, check in/out, cancel, create, export |
| `/admin/cancellations` | Guest cancellation requests |
| `/admin/availability` | Calendar: all rooms, or block nights for one room |
| `/admin/inquiries` | Messages sent from business pages |
| `/admin/businesses` | Business listings and photos |
| `/admin/room-types`, `/admin/rooms` | Rooms, prices, seasonal rates |
| `/admin/tours` | "Nature & Attractions" cards |
| `/admin/activities` | "Events" strips |
| `/admin/cultural-events` | Festivals section |
| `/admin/services` | Transport cards |
| `/admin/menu` | Food menu |
| `/admin/gallery` | Homepage gallery (first 20 photos) |
| `/admin/testimonials` | Reviews |
| `/admin/settings` | Homepage photos, social links, Telegram, login |

**Admin code layout:**
- `app/admin/admin.css`: all styles, scoped under `.adm`. `globals.css` also loads here, so avoid its class names (`.section`, `.container`, `.primary`...).
- `components/admin/ui.tsx`: shared parts (Sheet, Field, Chips, toasts, confirmations). `client.ts`: API calls, photo compression, dates and money.
- Test changes in WebKit too, not just Chromium: sheets once collapsed to 0 height in Safari only.
- `components/admin/CatalogPage.tsx`: list and edit form for tours, events, culture, transport and menu; each page is only a config.
- `lib/admin-crud.ts` + `lib/admin-resources.ts`: the matching API handlers with whitelisted fields.

**Public site layout** (rebuilt December 2026):
- `app/globals.css`: all public styles, scoped under `.site`. Heading font Sansita, body Outfit, both self-hosted by `next/font`.
- `components/site/SiteShell.tsx`: header, footer and skip link around every page. Menu links are in `components/site/links.ts`.
- `lib/site.ts`: cached homepage data, site settings and `SITE_URL` (a `*.vercel.app` base URL is ignored in favour of www.visitbaarah.com).
- Pages: `/`, `/businesses`, `/businesses/[slug]`, `/contact`, `/booking`, `/booking/[ref]`, `/review/[token]`, 404 and error.
- Sections with no content are hidden. Never fill gaps with a stock photo: places without a photo show an icon.
- Messages from `/contact` are stored in `business_inquiries` with an empty `business_id` and show in the admin as "General question".
- Island facts were checked in December 2026 (39 ha mangrove, protected 30 Dec 2018, 1,141 residents in the 2022 census). "Largest mangrove" could not be confirmed, so it is not claimed.

---

## Logo

`public/images/emblem.webp` was cut from `archive/brand/logo-visitbaarah.png`. The name next to it is live text. A vector original from the designer would be sharper.

---

## Deployment (Vercel)

1. Push to GitHub.
2. Import the repo in Vercel — framework auto-detects as Next.js.
3. Set all environment variables listed above in the Vercel project settings.
4. The build command is `npx drizzle-kit push && next build` (already in `package.json`).
5. Domain: `visitbaarah.com` (DNS at Vercel). `visitbaarah.mv` did not resolve in December 2026, so no address on it is used.

---

## What's done

- Public site with homepage, directory, place pages, contact form and booking lookup
- Admin panel with CRUD for all content types
- Vercel Blob image upload in admin
- Booking flow (room availability check, booking creation, email confirmation)
- Review/testimonial workflow (token-based review link sent post-stay)
- Telegram notifications for new bookings
- OTP-based admin password reset via email
- SEO: sitemap, robots.txt, Open Graph meta, canonical URLs

## Current state (26 Dec 2026)

- **Live on `main`**: admin redesign, public site rebuild (both 25 Dec) and the 3D island homepage (26 Dec).
- **To publish**: with the owner's yes, push to `main`; Vercel deploys it, and the build applies schema changes to the live database through `drizzle-kit push`.
- **For the owner**: add `PLUNK_API_KEY` and `TELEGRAM_BOT_TOKEN` in Vercel (until then new bookings and messages show only in the admin); set Kaaminee Stay's type to Guesthouse; confirm the rights to the hero photo; test a photo upload from a phone; read the waiting inquiry.

## End-to-end test

Files in `scripts/e2e/`. Never point them at the live database: without `LIVE=1` the test creates bookings, messages and reviews.

1. In a temp folder, `npm i @electric-sql/pglite @electric-sql/pglite-socket playwright@1.56.1`, copy the files there and run `db.mjs` (port 55432, one connection at a time: stop `review-token.mjs` while building).
2. Set `DATABASE_URL` to it, plus `ADMIN_SESSION_SECRET`, `ADMIN_PASSWORD_HASH` (password `local-test-pass`) and `NEXT_PUBLIC_BASE_URL=http://localhost:3111`. Run `drizzle-kit push --force`, `test-data.mjs live`, the seed, `test-data.mjs full`, `next build`, then `next start -p 3111`.
3. Run `tls.mjs` (https on 3443, needs `k.pem` and `c.pem`; Secure cookies fail on http in WebKit) and `review-token.mjs` (3999).
4. `node public-site.mjs /w/ webkit` inside the `mcr.microsoft.com/playwright:v1.56.1-noble` container (`--network host`), and again with `chromium`.

Known false alarm: "small target" on `/businesses` card names; the whole card is tappable.
WebKit "access control checks" page errors are link preloads cut off when the test changes page; they do not occur when pages finish loading.

Live check, read-only: `LIVE=1 BASE=https://www.visitbaarah.com PLACE=/businesses/kaaminee-stay`.

## What's next / known gaps

- **Content**: tours, events, transport, food menu, gallery and reviews stay hidden until added in the admin
- **Email and Telegram**: need `PLUNK_API_KEY` and `TELEGRAM_BOT_TOKEN` in Vercel
