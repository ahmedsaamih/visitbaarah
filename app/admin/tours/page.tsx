"use client";

import CatalogPage, { ORDER_FIELD, UNIT_OPTIONS, unitLabel, type CatalogConfig } from "@/components/admin/CatalogPage";

const config: CatalogConfig = {
  title: "Nature & tours",
  noun: "tour",
  icon: "compass",
  endpoint: "/api/admin/tours",
  photos: "tour",
  priced: true,
  visibleKey: "isActive",
  meta: (i) => [i.duration, i.price !== null && Number(i.price) > 0 && unitLabel(i.priceUnit)].filter(Boolean).join(", "),
  fields: [
    { key: "name", label: "Name", type: "text", required: true, maxLength: 100 },
    { key: "price", label: "Price", type: "money", required: true, half: true, hint: "Enter 0 for free." },
    { key: "priceUnit", label: "Charged", type: "select", half: true, options: UNIT_OPTIONS },
    { key: "duration", label: "Duration", type: "text", maxLength: 50, placeholder: "2 hours" },
    { key: "shortDescription", label: "Short description", type: "text", maxLength: 255, hint: "Shown on the card." },
    { key: "description", label: "Full description", type: "textarea" },
    ORDER_FIELD,
    { key: "isActive", label: "Show on website", type: "switch" },
  ],
  blank: { name: "", price: "", priceUnit: "per_person", duration: "", shortDescription: "", description: "", sortOrder: 0, isActive: true },
};

export default function AdminTours() {
  return <CatalogPage config={config} />;
}
