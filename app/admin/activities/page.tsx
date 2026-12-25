"use client";

import CatalogPage, { ORDER_FIELD, UNIT_OPTIONS, unitLabel, type CatalogConfig } from "@/components/admin/CatalogPage";

const config: CatalogConfig = {
  title: "Events",
  noun: "event",
  icon: "flag",
  endpoint: "/api/admin/activities",
  photos: "activity",
  priced: true,
  visibleKey: "isActive",
  meta: (i) => [i.duration, i.price !== null && Number(i.price) > 0 && unitLabel(i.priceUnit)].filter(Boolean).join(", "),
  fields: [
    { key: "name", label: "Name", type: "text", required: true, maxLength: 100 },
    { key: "price", label: "Price", type: "money", required: true, half: true, hint: "Enter 0 for free." },
    { key: "priceUnit", label: "Charged", type: "select", half: true, options: UNIT_OPTIONS },
    { key: "duration", label: "When or how long", type: "text", maxLength: 50, placeholder: "Every Friday, 7am to noon" },
    { key: "shortDescription", label: "Short description", type: "text", maxLength: 255, hint: "Shown on the card." },
    { key: "description", label: "Full description", type: "textarea" },
    ORDER_FIELD,
    { key: "isActive", label: "Show on website", type: "switch" },
  ],
  blank: { name: "", price: "", priceUnit: "per_person", duration: "", shortDescription: "", description: "", sortOrder: 0, isActive: true },
};

export default function AdminActivities() {
  return <CatalogPage config={config} />;
}
