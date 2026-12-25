"use client";

import CatalogPage, { ORDER_FIELD, type CatalogConfig } from "@/components/admin/CatalogPage";

const CATEGORIES = ["Breakfast", "Lunch", "Dinner", "Drinks", "Desserts", "Snacks"].map((label) => ({ value: label.toLowerCase(), label }));

const config: CatalogConfig = {
  title: "Food menu",
  noun: "dish",
  icon: "food",
  endpoint: "/api/admin/menu",
  priced: true,
  visibleKey: "isAvailable",
  hiddenLabel: "Sold out",
  groupBy: { key: "category", label: "Category", options: CATEGORIES },
  meta: (i) => [CATEGORIES.find((c) => c.value === i.category)?.label, i.isVegetarian && "vegetarian"].filter(Boolean).join(", "),
  fields: [
    { key: "name", label: "Name", type: "text", required: true, maxLength: 100 },
    { key: "price", label: "Price", type: "money", required: true, half: true },
    { key: "category", label: "Category", type: "select", half: true, options: CATEGORIES },
    { key: "description", label: "Description", type: "textarea" },
    ORDER_FIELD,
    { key: "isVegetarian", label: "Vegetarian", type: "switch" },
    { key: "isAvailable", label: "Available", type: "switch", hint: "Turn off to hide it from the website." },
  ],
  blank: { name: "", price: "", category: "breakfast", description: "", sortOrder: 0, isVegetarian: false, isAvailable: true },
};

export default function AdminMenu() {
  return <CatalogPage config={config} />;
}
