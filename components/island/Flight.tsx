"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/admin/icons";
import { SPOTS, type SpotId } from "./spots";
import type { World } from "./world";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/**
 * The island behind the homepage. The page scrolls normally; this reads where each [data-stop] section is
 * and flies the camera to match, so going back up, jumping by link and reloading all land in the right place.
 */
export default function Flight({ stops }: { stops: SpotId[] }) {
  const canvas = useRef<HTMLCanvasElement>(null), pins = useRef<HTMLDivElement>(null), dot = useRef<HTMLSpanElement>(null), map = useRef<HTMLDivElement>(null), shade = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [still, setStill] = useState(false);
  const paused = useRef(false), go = useRef<(to: number) => void>(() => {});
  const [here, setHere] = useState(0);

  useEffect(() => {
    const el = canvas.current!, box = el.parentElement!, calm = matchMedia("(prefers-reduced-motion: reduce)");
    let world: World | null = null, frame = 0, gone = false, last = 0, clock = 12, at = -1, stop = -1, seen = -1, size = "", marks: { hold: number; leave: number }[] = [];

    // A stop is reached when its text comes up the screen and left when the text has mostly gone
    const widths = new Map<SpotId, number>(); // reading sizes from the page every frame is slow
    const measure = () => {
      const vh = box.clientHeight, narrow = innerWidth < 900;
      marks = stops.map((id, i) => {
        const card = document.querySelector<HTMLElement>(`[data-stop="${id}"] .stop-card`)!.getBoundingClientRect(), top = card.top + scrollY, bottom = card.bottom + scrollY;
        return { hold: i === 0 ? 0 : top - vh * (narrow ? 0.62 : 0.6), leave: i === 0 ? vh * 0.12 : Math.max(top - vh * 0.2, bottom - vh * (narrow ? 0.5 : 0.62)) };
      });
      for (let i = 1; i < marks.length; i++) marks[i].hold = Math.max(marks[i].hold, marks[i - 1].leave + 40);
      widths.clear();
      const next = `${box.clientWidth}x${vh}`;
      if (world && next !== size) { size = next; world.resize(box.clientWidth, vh, devicePixelRatio); }
    };
    /** Even numbers are arrivals: 2 to 3 is reading stop one, 3 to 4 is flying on to stop two. */
    const progress = () => {
      const y = scrollY;
      for (let i = marks.length - 1; i >= 0; i--) if (y >= marks[i].hold) return y <= marks[i].leave || i === marks.length - 1 ? i * 2 + clamp((y - marks[i].hold) / Math.max(1, marks[i].leave - marks[i].hold)) : i * 2 + 1 + clamp((y - marks[i].leave) / (marks[i + 1].hold - marks[i].leave));
      return 0;
    };
    // The dark ground behind the headline fades as the headline leaves
    const headline = document.querySelector<HTMLElement>(`[data-stop="${stops[0]}"] .stop-card`)!;
    const dim = () => { shade.current!.style.opacity = clamp(1.25 - scrollY / (box.clientHeight * 0.62)).toFixed(3); headline.style.opacity = innerWidth < 900 ? clamp(1.2 - scrollY / (box.clientHeight * 0.3)).toFixed(3) : ""; };
    const place = (from: number, t: number) => {
      const w = world!, overview = !w.flying && ((from === 0 && t < 0.5) || (from >= stops.length - 2 && (from === stops.length - 1 || t > 0.75)));
      const now = t > 0.5 ? from + 1 : from;
      if (now !== stop) { stop = now; setHere(now); }
      // Names stay off the words: beside them on wide screens, above them on phones
      const wide = innerWidth >= 900, text = document.querySelector(`[data-stop="${stops[now]}"] .stop-card`)!.getBoundingClientRect();
      const clear = { left: wide && text.bottom > 0 && text.top < innerHeight ? text.right + 24 : 8, bottom: !wide && text.bottom > 0 && text.top < innerHeight ? Math.min(innerHeight, text.top) - 24 : box.clientHeight - 20 };
      // The place being visited gets its name first. A name that would cover another one shrinks to its dot
      const taken: [number, number, number, number][] = [], free = (a: number, b: number, c: number, d: number) => a > 4 && c < box.clientWidth - 4 && taken.every(([e, f, g, h]) => c < e || a > g || d < f || b > h);
      const all = [...(pins.current!.children as HTMLCollectionOf<HTMLElement>)].sort((a, b) => Number(b.dataset.pin === stops[now]) - Number(a.dataset.pin === stops[now]));
      // Nothing over the view of the whole island. Closer in, only the three nearest places
      const eye = w.target, near = overview || w.flying || eye.height > 1500 ? [] : all.map((pin) => { const [x, z] = SPOTS[pin.dataset.pin as SpotId].pin; return { pin, d: Math.hypot(x - eye.x, z - eye.z) - (pin.dataset.pin === stops[now] ? 1e4 : 0) }; }).sort((a, b) => a.d - b.d).slice(0, 3).filter((n) => n.d < 900).map((n) => n.pin);
      const spots = all.map((pin) => { const id = pin.dataset.pin as SpotId, p = near.includes(pin) ? w.project(id) : null; return { pin, id, p, on: !!p && p.x > clear.left && p.x < box.clientWidth - 8 && p.y > (wide ? 84 : 146) && p.y < clear.bottom }; });
      for (const { p, on } of spots) if (p && on) taken.push([p.x - 9, p.y - 9, p.x + 9, p.y + 9]);
      for (const { pin, id, p, on } of spots) {
        pin.tabIndex = -1;
        if (!p) { pin.className = ""; continue; }
        const long = widths.get(id) ?? widths.set(id, (pin.firstElementChild as HTMLElement).offsetWidth).get(id)!, first = (SPOTS[id] as { side?: string }).side === "left" ? "left" : "right";
        const area = (side: string): [number, number, number, number] => side === "left" ? [p.x - 14 - long, p.y - 15, p.x - 12, p.y + 15] : [p.x + 12, p.y - 15, p.x + 14 + long, p.y + 15];
        const side = on ? [first, first === "left" ? "right" : "left"].find((q) => free(...area(q)) && area(q)[0] > clear.left - 12) : undefined;
        if (side) taken.push(area(side));
        pin.className = `${on ? "on" : ""} ${side ?? `${first} dot`}`;
        pin.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      }
      map.current!.classList.toggle("on", !overview);
      const { x, z } = w.target; dot.current!.style.transform = `translate(${(clamp(x / 3600 + 0.5) * 100).toFixed(1)}cqw, ${(clamp(z / 3600 + 0.5) * 100).toFixed(1)}cqw)`;
    };
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!world) return;
      const previous = last, dt = Math.min(0.1, (now - last) / 1000), goal = progress(), quiet = calm.matches || paused.current; last = now;
      const before = at;
      at = at < 0 ? goal : calm.matches ? Math.round(goal / 2 - 0.2) * 2 + 0.5 : Math.abs(goal - at) < 0.0004 ? goal : at + (goal - at) * (1 - Math.exp(-dt * 6));
      if (quiet && at === before && !world.flying && scrollY === seen) return;
      seen = scrollY; // nothing moves, nothing to draw
      if (!quiet) clock += dt;
      const from = clamp(Math.floor(at / 2), 0, stops.length - 1), part = at - from * 2, t = from === stops.length - 1 ? 0 : clamp(part - 1);
      if (dt > 0.001 && dt < 0.1) world.measure(now - previous, now); // before drawing: a new size clears the picture
      world.render({ from, t, stay: clamp(part) }, clock, now / 1000, quiet ? undefined : pointer);
      if (!world.flying) main.classList.remove("flying");
      place(from, t);
    };
    // A click flies straight there while the page itself moves in one step. Scrolling keeps following the story.
    const main = document.getElementById("main")!, pointer = { x: 0, y: 0 };
    const jump = (target: HTMLElement, hash: string) => {
      const section = target.closest<HTMLElement>("[data-stop]")!, to = stops.indexOf(section.dataset.stop as SpotId);
      if (!calm.matches && to !== stop) { world!.flyTo(to, performance.now() / 1000); main.classList.add("flying"); }
      history.pushState(null, "", hash);
      section.scrollIntoView({ behavior: "instant" });
      at = progress();
      const title = section.querySelector<HTMLElement>("h1, h2")!; title.tabIndex = -1; title.focus({ preventScroll: true });
    };
    go.current = (to) => { const id = stops[to]; if (world && id) jump(document.getElementById(id)!, to ? `#${id}` : location.pathname); };
    const click = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.("a"), target = link?.hash && link.pathname === location.pathname && document.getElementById(link.hash.slice(1));
      if (!world || !target || !target.closest("[data-stop]") || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); jump(target, link.hash);
    };
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; } };
    const visible = () => { cancelAnimationFrame(frame); if (!document.hidden && world) { last = performance.now(); frame = requestAnimationFrame(draw); } };
    const lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(frame); setState("failed"); };

    (async () => {
      try {
        const { World } = await import("./world");
        if (gone) return;
        const made = new World(el, stops, innerWidth < 900 || matchMedia("(pointer: coarse)").matches);
        try { await made.load(); } catch (err) { made.dispose(); throw err; }
        if (gone) { made.dispose(); return; }
        world = made; measure(); last = performance.now(); frame = requestAnimationFrame(draw);
        if (process.env.NEXT_PUBLIC_ISLAND_TEST) Object.assign(window, { island: { world: made, at: () => at, goal: progress } });
        setState("ready");
        setTimeout(() => { if (!gone) void made.loadReef().then(() => { seen = -1; }).catch(() => {}); }, 1200); // the dive can wait until the island is up
      } catch { if (!gone) setState("failed"); } // the still picture and all the text stay
    })();
    const watch = new ResizeObserver(measure);
    watch.observe(box); watch.observe(document.getElementById("main")!);
    dim(); addEventListener("scroll", dim, { passive: true }); document.addEventListener("click", click, true); addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", visible); el.addEventListener("webglcontextlost", lost);
    return () => { gone = true; cancelAnimationFrame(frame); watch.disconnect(); main.classList.remove("flying"); removeEventListener("scroll", dim); document.removeEventListener("click", click, true); removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", visible); el.removeEventListener("webglcontextlost", lost); world?.dispose(); };
  }, [stops]);

  return (
    <div className={`flight ${state}`}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="shade" ref={shade} />
      <div className="pins" ref={pins} aria-hidden="true">
        {stops.filter((id) => "side" in SPOTS[id]).map((id) => { const s = SPOTS[id] as { side: string; label: string }; return <a key={id} href={`#${id}`} data-pin={id} tabIndex={-1} className={s.side}><span>{s.label}</span></a>; })}
      </div>
      <div className="minimap" ref={map} aria-hidden="true"><span ref={dot} /></div>
      {state === "ready" && (
        <div className="controls">
          <button type="button" aria-label="Previous place" disabled={here === 0} onClick={() => go.current(here - 1)}><Icon name="up" size={20} /></button>
          <button type="button" aria-label="Next place" disabled={here === stops.length - 1} onClick={() => go.current(here + 1)}><Icon name="down" size={20} /></button>
          <button type="button" className="motion" aria-label="Pause motion" aria-pressed={still} onClick={() => { paused.current = !still; setStill(!still); }}><span className="bars" /></button>
        </div>
      )}
    </div>
  );
}
