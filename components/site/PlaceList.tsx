"use client";

import { useState } from "react";
import { PLACE_GROUPS, placeType, type PlaceGroup } from "@/lib/places";
import PlaceCard, { type Place } from "./PlaceCard";

export default function PlaceList({ places }: { places: Place[] }) {
  const [group, setGroup] = useState<PlaceGroup | "all">("all");
  const groups = PLACE_GROUPS.filter((g) => places.some((p) => placeType(p.businessType).group === g.key));
  const shown = places.filter((p) => group === "all" || placeType(p.businessType).group === group);
  return (
    <>
      {groups.length > 1 && (
        <div className="filters" role="group" aria-label="Show">
          <button aria-pressed={group === "all"} onClick={() => setGroup("all")}>Everything</button>
          {groups.map((g) => <button key={g.key} aria-pressed={group === g.key} onClick={() => setGroup(g.key)}>{g.label}</button>)}
        </div>
      )}
      <ul className="cards">{shown.map((p) => <PlaceCard key={p.id} place={p} heading="h2" />)}</ul>
    </>
  );
}
