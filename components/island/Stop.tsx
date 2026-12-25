import type { SpotId } from "./spots";

/** One stop of the flight. `anchor` is the address used in menus, such as /#history. */
export default function Stop({ at, anchor, children, wide }: { at: SpotId; anchor?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <section className="stop" data-stop={at} id={at}>
      {anchor && <span id={anchor} className="stop-anchor" />}
      <div className={`stop-card ${wide ? "wide" : ""}`}>{children}</div>
    </section>
  );
}
