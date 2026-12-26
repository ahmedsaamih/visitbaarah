import { SPOTS, type Spot, type SpotId } from "./spots";

/** Long flights get more scrolling, so the camera never has to rush: 1 for neighbours, up to 2.2 across the island. */
function flight(from: Spot, to?: Spot) {
  if (!to) return 1;
  const far = Math.hypot(from.look[0] - to.look[0], from.look[2] - to.look[2]), dive = from.look[1] < -5 || to.look[1] < -5 ? 0.45 : 0;
  return Math.min(2.2, 1 + Math.max(0, far - 350) / 1300 + dive);
}

/** One stop of the flight. `told`: no box; the text stands still inside an opening into another mood (OPENINGS in opening.ts). `clear`: scrolls as usual, but without a box. `anchor` is the address used in menus, such as /#history. */
export default function Stop({ at, stops, anchor, children, wide, told, clear }: { at: SpotId; stops: SpotId[]; anchor?: string; children: React.ReactNode; wide?: boolean; told?: boolean; clear?: boolean }) {
  return (
    <section className={`stop${told ? " told" : ""}${clear ? " clear" : ""}`} data-stop={at} id={at} style={{ "--fly": flight(SPOTS[at], SPOTS[stops[stops.indexOf(at) + 1]]).toFixed(2) } as React.CSSProperties}>
      {anchor && <span id={anchor} className="stop-anchor" />}
      <div className={`stop-card ${wide ? "wide" : ""}`}>{children}</div>
    </section>
  );
}
