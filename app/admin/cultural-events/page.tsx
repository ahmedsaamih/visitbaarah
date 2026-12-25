"use client";

import CatalogPage, { ORDER_FIELD, type CatalogConfig } from "@/components/admin/CatalogPage";

const config: CatalogConfig = {
  title: "Cultural events",
  noun: "cultural event",
  icon: "drum",
  endpoint: "/api/admin/cultural-events",
  photos: "cultural_event",
  visibleKey: "isActive",
  meta: (i) => [i.category, i.period].filter(Boolean).join(", "),
  fields: [
    { key: "name", label: "Name", type: "text", required: true, maxLength: 100 },
    { key: "category", label: "Category", type: "text", maxLength: 50, half: true, placeholder: "Music, sport, food" },
    { key: "period", label: "When", type: "text", maxLength: 100, half: true, placeholder: "Eid al-Adha" },
    { key: "shortDescription", label: "Short description", type: "text", maxLength: 255, hint: "Shown on the card." },
    { key: "description", label: "Full description", type: "textarea" },
    ORDER_FIELD,
    { key: "isActive", label: "Show on website", type: "switch" },
  ],
  blank: { name: "", category: "", period: "", shortDescription: "", description: "", sortOrder: 0, isActive: true },
};

export default function AdminCulturalEvents() {
  return <CatalogPage config={config} />;
}
