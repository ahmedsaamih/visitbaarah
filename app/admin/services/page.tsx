"use client";

import CatalogPage, { ORDER_FIELD, UNIT_OPTIONS, unitLabel, type CatalogConfig } from "@/components/admin/CatalogPage";

const config: CatalogConfig = {
  title: "Transport",
  noun: "transport option",
  icon: "boat",
  endpoint: "/api/admin/services",
  priced: true,
  visibleKey: "isActive",
  meta: (i) => [i.price !== null && Number(i.price) > 0 && unitLabel(i.priceUnit), i.shortDescription].filter(Boolean).join(", "),
  fields: [
    { key: "name", label: "Name", type: "text", required: true, maxLength: 100 },
    { key: "price", label: "Price", type: "money", half: true },
    { key: "priceUnit", label: "Charged", type: "select", half: true, options: UNIT_OPTIONS },
    { key: "shortDescription", label: "Short description", type: "text", maxLength: 255, hint: "Shown on the card." },
    { key: "description", label: "Full description", type: "textarea" },
    ORDER_FIELD,
    { key: "isActive", label: "Show on website", type: "switch" },
  ],
  blank: { name: "", price: "", priceUnit: "per_session", shortDescription: "", description: "", sortOrder: 0, isActive: true },
};

export default function AdminServices() {
  return <CatalogPage config={config} />;
}
