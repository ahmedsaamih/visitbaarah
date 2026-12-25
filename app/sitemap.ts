import type { MetadataRoute } from "next";
import { db } from "@/db";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const places = await db.query.businesses.findMany({
    where: (b, { eq }) => eq(b.isActive, true),
    columns: { slug: true, updatedAt: true },
  });
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/businesses`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/contact`, changeFrequency: "yearly", priority: 0.5 },
    ...places.map((p) => ({ url: `${SITE_URL}/businesses/${p.slug}`, lastModified: p.updatedAt, priority: 0.7 })),
  ];
}
