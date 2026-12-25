/** Names and groups for business types, shared by the directory, cards and place pages. */
export const PLACE_TYPES: Record<string, { label: string; group: PlaceGroup }> = {
  guesthouse: { label: "Guesthouse", group: "stay" },
  restaurant: { label: "Restaurant", group: "eat" },
  cafe: { label: "Café", group: "eat" },
  transport: { label: "Transport", group: "transport" },
  tour_guide: { label: "Tour guide", group: "explore" },
  dive_shop: { label: "Dive shop", group: "explore" },
  grocery: { label: "Grocery", group: "other" },
  spa: { label: "Spa", group: "other" },
  other: { label: "Local business", group: "other" },
};
export type PlaceGroup = "stay" | "eat" | "transport" | "explore" | "other";
export const PLACE_GROUPS: { key: PlaceGroup; label: string }[] = [
  { key: "stay", label: "Stay" },
  { key: "eat", label: "Eat and drink" },
  { key: "transport", label: "Transport" },
  { key: "explore", label: "Tours and diving" },
  { key: "other", label: "Shops and services" },
];
export const placeType = (type: string) => PLACE_TYPES[type] ?? PLACE_TYPES.other;
