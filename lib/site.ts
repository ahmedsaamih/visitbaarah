import { unstable_cache } from "next/cache";
import { db } from "@/db";

const configured = process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/+$/, "");

/** Public address used in links, emails and search engines. A leftover *.vercel.app value is ignored. */
export const SITE_URL = configured && !configured.includes(".vercel.app") ? configured : "https://www.visitbaarah.com";

/** Everything the homepage shows. Cached; the admin panel refreshes it through the "homepage" tag. */
export const getHomepageData = unstable_cache(
  async () => {
    const [activities, tours, services, menuItems, gallery, reviews, places, culturalEvents] = await Promise.all([
      db.query.activities.findMany({
        where: (t, { eq }) => eq(t.isActive, true),
        orderBy: (t, { asc, desc }) => [asc(t.sortOrder), desc(t.createdAt)],
        with: { media: { orderBy: (m, { asc }) => [asc(m.sortOrder), asc(m.id)] } },
      }),
      db.query.tours.findMany({
        where: (t, { eq }) => eq(t.isActive, true),
        orderBy: (t, { asc, desc }) => [asc(t.sortOrder), desc(t.createdAt)],
        with: { media: { orderBy: (m, { asc }) => [asc(m.sortOrder), asc(m.id)] } },
      }),
      db.query.services.findMany({
        where: (t, { eq }) => eq(t.isActive, true),
        orderBy: (t, { asc, desc }) => [asc(t.sortOrder), desc(t.createdAt)],
      }),
      db.query.menuItems.findMany({
        where: (t, { eq }) => eq(t.isAvailable, true),
        orderBy: (t, { asc, desc }) => [asc(t.sortOrder), desc(t.createdAt)],
      }),
      db.query.media.findMany({
        where: (t, { eq }) => eq(t.entityType, "gallery"),
        orderBy: (t, { asc, desc }) => [asc(t.sortOrder), desc(t.id)],
        limit: 20,
      }),
      db.query.testimonials.findMany({
        where: (t, { and, eq }) => and(eq(t.isPublished, true), eq(t.reviewStatus, "approved")),
        orderBy: (t, { desc }) => [desc(t.isFeatured), desc(t.createdAt)],
        limit: 6,
        columns: { id: true, guestName: true, guestCountry: true, rating: true, content: true },
      }),
      db.query.businesses.findMany({
        where: (t, { and, eq }) => and(eq(t.isActive, true), eq(t.isFeatured, true)),
        orderBy: (t, { asc }) => [asc(t.sortOrder), asc(t.name)],
        with: { media: { orderBy: (m, { asc }) => [asc(m.sortOrder), asc(m.id)] } },
        limit: 6,
      }),
      db.query.culturalEvents.findMany({
        where: (t, { eq }) => eq(t.isActive, true),
        orderBy: (t, { asc }) => [asc(t.sortOrder)],
        with: { media: { orderBy: (m, { asc }) => [asc(m.sortOrder), asc(m.id)] } },
      }),
    ]);
    return { activities, tours, services, menuItems, gallery, reviews, places, culturalEvents };
  },
  ["homepage-data-v2"],
  { tags: ["homepage"], revalidate: 3600 }
);

/** Photos and social links from the admin's Settings page. */
export const getSiteSettings = unstable_cache(
  async () => {
    const rows = await db.query.settings.findMany({
      where: (t, { like, or }) => or(like(t.key, "%_image_url"), like(t.key, "social_%")),
    });
    const value = (key: string) => rows.find((r) => r.key === key)?.value.trim() || "";
    const link = (key: string) => {
      const url = value(key);
      return !url ? "" : /^https?:\/\//i.test(url) ? url : `https://${url}`;
    };
    return {
      heroImage: value("hero_image_url"),
      aboutImage: value("about_image_url"),
      diningImage: value("dining_image_url"),
      social: [
        { label: "Instagram", href: link("social_instagram_url") },
        { label: "Facebook", href: link("social_facebook_url") },
        { label: "TikTok", href: link("social_tiktok_url") },
      ].filter((s) => s.href),
    };
  },
  ["site-settings"],
  { tags: ["homepage"], revalidate: 3600 }
);
