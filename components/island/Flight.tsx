"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/admin/icons";
import { SPOTS, type SpotId } from "./spots";
import type { World } from "./world";

/** Auto scroll: seconds spent at a stop (by the length of its text) and on the flight to the next one (by its distance). The whole page takes about a minute and a half. */
const readTime = (words: number) => Math.min(6, Math.max(2.9, words / 12));
const flyTime = (fly: number) => 3 + (fly - 1) * 1.5;
/** Speed `u` of the way (0 to 1) along a flight: leaves at the last text's pace, arrives at the next one's, so no reading time is lost to slowing down. */
const pace = (u: number, out: number, into: number, top: number) => { const ramp = (v: number) => { const t = clamp(v / 0.24); return t * t * (3 - 2 * t); }; return u < 0.5 ? out + (top - out) * ramp(u) : into + (top - into) * ramp(1 - u); };
/** The top speed with which a flight of `long` pixels takes `seconds`. */
const topSpeed = (long: number, seconds: number, out: number, into: number) => { let top = long / seconds; for (let k = 0; k < 12; k++) { let time = 0; for (let i = 0; i < 40; i++) time += long / 40 / pace((i + 0.5) / 40, out, into, top); top *= time / seconds; } return Math.min(top, long); };
/** However fast someone scrolls, the journey keeps its own pace: a stop takes at least 1 / PACE seconds, a flight 1 / SPEED, and an opening always plays and stays HOLD seconds. */
const PACE = 1, SPEED = 0.42, HOLD = 1.1, PUSH = 0.7; // PUSH: how quickly it gathers speed
const START = 3000, RESUME = 4000; // milliseconds without a touch before it starts, and before it goes on after someone scrolled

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
    let world: World | null = null, frame = 0, gone = false, last = 0, clock = 12, at = -1, stop = -1, seen = -1, size = "", marks: { hold: number; leave: number; read: number; fly: number; top: number }[] = [], end = 0;
    let wake = Infinity, auto = -1, trail = 0, speed = 0, beat = 1 / 60; // when auto scroll may go on; where it has got to (-1: off); where it was about a second ago

    // A stop is reached when its text comes up the screen and left when the text has mostly gone
    const widths = new Map<SpotId, number>(); // reading sizes from the page every frame is slow
    const measure = () => {
      const vh = box.clientHeight, narrow = innerWidth < 900;
      marks = stops.map((id, i) => {
        const text = document.querySelector<HTMLElement>(`[data-stop="${id}"] .stop-card`)!, card = text.getBoundingClientRect(), top = card.top + scrollY, bottom = card.bottom + scrollY;
        const section = text.parentElement!;
        if (section.classList.contains("told")) { // text that stands still: the section's height is the time to read it
          const from = section.getBoundingClientRect().top + scrollY, words = text.innerText.split(/\s+/).length;
          return { hold: from - vh * 0.25, leave: from + section.offsetHeight - vh * 0.15, read: Math.max(4, words / 10), fly: flyTime(Number(section.style.getPropertyValue("--fly")) || 1), top: 0 };
        }
        return { hold: i === 0 ? 0 : top - vh * (narrow ? 0.62 : 0.6), leave: i === 0 ? vh * 0.12 : Math.max(top - vh * 0.2, bottom - vh * (narrow ? 0.5 : 0.62)), read: readTime(text.innerText.split(/\s+/).length), fly: flyTime(Number(text.parentElement!.style.getPropertyValue("--fly")) || 1), top: 0 };
      });
      for (let i = 1; i < marks.length; i++) marks[i].hold = Math.max(marks[i].hold, marks[i - 1].leave + 40);
      // The tour ends with the last text and its buttons in full view, above the footer
      const last = document.querySelector<HTMLElement>(`[data-stop="${stops[stops.length - 1]}"] .stop-card`)!.getBoundingClientRect();
      end = Math.min(document.documentElement.scrollHeight - innerHeight, scrollY + Math.min(last.bottom - innerHeight + 20, last.top - 96));
      const slow = marks.map((m, i) => Math.max(20, ((i === marks.length - 1 ? Math.max(m.hold + 60, end) : m.leave) - m.hold) / m.read));
      marks.forEach((m, i) => { m.read = slow[i]; if (marks[i + 1]) m.top = topSpeed(marks[i + 1].hold - m.leave, m.fly, slow[i], slow[i + 1]); }); // from here on, read is a speed
      widths.clear();
      const next = `${box.clientWidth}x${vh}`;
      if (world && next !== size) { size = next; world.resize(box.clientWidth, vh, devicePixelRatio); }
    };
    /** Even numbers are arrivals: 2 to 3 is reading stop one, 3 to 4 is flying on to stop two. */
    const progress = () => {
      const y = auto < 0 ? scrollY : auto;
      for (let i = marks.length - 1; i >= 0; i--) if (y >= marks[i].hold) return y <= marks[i].leave || i === marks.length - 1 ? i * 2 + clamp((y - marks[i].hold) / Math.max(1, marks[i].leave - marks[i].hold)) : i * 2 + 1 + clamp((y - marks[i].leave) / (marks[i + 1].hold - marks[i].leave));
      return 0;
    };
    /** Left alone, the page scrolls itself to the end. Any scroll, touch or key takes over at once; later it goes on from there. */
    const drift = (now: number, real: number) => {
      const busy = now < wake || calm.matches || driving || Math.abs(progress() - at) > 0.6 || paused.current || world!.flying || (auto < 0 ? scrollY : auto) >= end - 1
        || document.querySelector(".burger[aria-expanded=true]") || document.activeElement?.matches("a:focus-visible, button:focus-visible, summary:focus-visible") || getSelection()?.type === "Range";
      if (busy) { auto = -1; speed = 0; beat = 1 / 60; return; }
      if (auto < 0) auto = trail = scrollY;
      beat += (real - beat) * 0.12; const dt = beat; // a slow frame is made up for over the next few, not in one jump
      let i = marks.length - 1; while (i > 0 && auto < marks[i].hold) i--;
      const m = marks[i], next = marks[i + 1], reading = auto <= m.leave || !next, goal = reading ? m.read : pace((auto - m.leave) / (next.hold - m.leave), m.read, next.read, m.top);
      speed += (goal - speed) * (1 - Math.exp(-dt * 6));
      auto = Math.min(end, auto + speed * dt); trail = Math.max(trail + (auto - trail) * Math.min(1, dt), auto - 900); scrollTo({ top: auto, behavior: "instant" });
    };
    const touched = () => { auto = -1; wake = world ? performance.now() + RESUME : Infinity; };
    // Finger, wheel, mouse and keys say when a person takes over. The page's own position can't: iPhones report it a moment late, so it is
    // only believed when it is nowhere near the last second of the tour (a tap on the status bar, a jump by the browser)
    const finger = () => { auto = -1; wake = world ? performance.now() + 8000 : Infinity; };
    const scrolled = () => { if (auto < 0 || scrollY > auto + 60 || scrollY < trail - 60) { if (!driving) touched(); else if (Math.abs(scrollY - y) > 90) { driving = false; touched(); } } };
    // Swipes and the wheel drive the page through here, so that it never runs ahead of the camera: text and picture stay together.
    // Keys, links, the scroll bar and screen readers scroll the page as usual, and the camera follows
    let y = 0, aim = 0, held = false, grip = 0, flick = 0, gripTime = 0, driving = false;
    const yOf = (p: number) => { const i = clamp(Math.floor(p / 2), 0, marks.length - 1), m = marks[i], next = marks[i + 1], f = p - i * 2; return f <= 1 || !next ? m.hold + (m.leave - m.hold) * clamp(f) : m.leave + (next.hold - m.leave) * (f - 1); };
    const LEAD = 0.5; // how far the page may be ahead of the camera, in stops or flights
    const steer = (seconds: number) => {
      if (!driving || auto >= 0 || world!.flying) return; const bottom = document.documentElement.scrollHeight - innerHeight, last = marks.length * 2 - 1;
      const high = at + LEAD >= last ? bottom : yOf(at + LEAD), low = at - LEAD <= 0 ? 0 : yOf(at - LEAD);
      aim = clamp(aim, at - 1.4 <= 0 ? 0 : yOf(at - 1.4), at + 1.4 >= last ? bottom : yOf(at + 1.4)); // a hard swipe carries on for a place or so, not to the end
      const to = clamp(aim, Math.min(low, y), Math.max(high, y)); y += (to - y) * (1 - Math.exp(-seconds * (held ? 22 : 7)));
      if (Math.abs(aim - y) < 0.5 && !held) driving = false; scrollTo({ top: y, behavior: "instant" });
    };
    const take = () => { if (!driving) { y = aim = scrollY; driving = true; } };
    const free = (e: Event) => !world || calm.matches || (e.target as Element).closest?.("dialog, input, textarea, select") || document.querySelector(".burger[aria-expanded=true]");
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
    // Told stops: the text stands still inside an opening that grows from an object in the scene. It plays by itself on arrival and never closes:
    // flying on, the text and the mood fade back into daylight. The last view turns to night
    const told = new Map([...document.querySelectorAll<HTMLElement>(".stop.told")].map((e) => [e.id as SpotId, e.querySelector<HTMLElement>(".stop-card")!])); let opens = false, shown = 0; // shown: seconds the present opening has been fully open
    const open = (at: number, seconds: number) => {
      const w = world!, hole = w.opening, where = (id: SpotId) => at - stops.indexOf(id) * 2, here = w.flying ? undefined : [...told.keys()].find((id) => where(id) > -0.06 && where(id) < 1.05);
      if (here && !w.openAt) { shown = 0; w.openAt = here; hole.fade = calm.matches ? 1 : 0.001; hole.open = where(here) > 0.8 || calm.matches ? 1 : 0; } // coming back from below, it is already open
      const before = `${hole.open} ${hole.fade} ${hole.night}`;
      if (w.openAt) {
        const stay = w.openAt === here; if (stay) hole.open = Math.min(1, hole.open + seconds * 0.72);
        hole.fade = calm.matches ? Number(stay) : clamp(hole.fade + seconds * (stay ? (hole.open >= 1 ? 2 : 8) : -1.9)); if (hole.fade <= 0) { hole.open = 0; w.openAt = null; }
      }
      const dark = clamp((at - (stops.length - 1) * 2 + 0.8) / 0.65); hole.night = calm.matches ? Math.round(dark) : hole.night + clamp(dark - hole.night, -seconds * 1.4, seconds * 1.4);
      if (hole.open >= 1) shown += seconds;
      opens = before !== `${hole.open} ${hole.fade} ${hole.night}`;
      main.classList.toggle("dusk", hole.fade > 0.4 && hole.open > 0.35);
    };
    let still0 = 0, going = 0, lastY = -1; // how long the page itself has been at rest
    const follow = (at: number, goal: number, seconds: number) => {
      still0 = scrollY === lastY ? still0 + seconds : 0; lastY = scrollY;
      // Someone who went far, to the end or back to the start, flies straight there instead of sitting through everything in between
      if (Math.abs(goal - at) > (goal < 0.3 || goal >= (stops.length - 1) * 2 ? 5 : 9.5)) { if (still0 < 0.4) return at; world!.flyTo(clamp(Math.floor(goal / 2 + 0.25), 0, stops.length - 1), performance.now() / 1000); main.classList.add("flying"); return goal; }
      // a little quicker when far behind
      const step = (Math.floor(at) % 2 ? SPEED * (1 + clamp((Math.abs(goal - at) - 2.5) / 4) * 0.6) : PACE) * seconds;
      const want = clamp((goal - at) * (1 - Math.exp(-seconds * 6)), -step, step) / Math.max(seconds, 0.001);
      going = Math.abs(want) < Math.abs(going) || want * going < 0 ? want : going + clamp(want - going, -PUSH * seconds, PUSH * seconds); let next = at + going * seconds; // slows down at once, speeds up gently
      const s = clamp(Math.floor(at / 2 + 0.03), 0, stops.length - 1), wait = s * 2 + 0.92;
      if (told.has(stops[s]) && at <= wait && next > wait && (world!.openAt !== stops[s] || shown < HOLD)) { next = Math.max(at, wait); going = 0; }
      return next;
    };
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!world) return;
      const previous = last, real = Math.min(0.3, (now - last) / 1000), dt = Math.min(0.1, (now - last) / 1000); drift(now, Math.min(0.4, (now - last) / 1000)); steer(real); // real time, so a slow device takes as long as a fast one
      const goal = progress(), quiet = calm.matches || paused.current; last = now;
      const before = at;
      at = at < 0 ? goal : calm.matches ? Math.round(goal / 2 - 0.2) * 2 + 0.5 : world.flying || Math.abs(goal - at) < 0.0004 ? goal : follow(at, goal, real);
      main.classList.toggle("behind", !calm.matches && Math.abs(goal - at) > 0.6); // boxes of places the camera hasn't reached yet stay hidden
      if (quiet && at === before && !world.flying && scrollY === seen && !opens && (calm.matches || Math.abs(goal - at) < 0.001)) return;
      seen = scrollY; // nothing moves, nothing to draw
      if (!quiet) clock += dt;
      const from = clamp(Math.floor(at / 2), 0, stops.length - 1), part = at - from * 2, t = from === stops.length - 1 ? 0 : clamp(part - 1);
      if (dt > 0.001 && dt < 0.1) world.measure(now - previous, now); // before drawing: a new size clears the picture
      open(calm.matches ? goal : at, real);
      world.render({ from, t, stay: clamp(part) }, clock, now / 1000, quiet ? undefined : pointer);
      if (!world.flying) main.classList.remove("flying");
      place(from, t);
      for (const [id, text] of told) world.opening.cut(text, text.offsetLeft, text.offsetTop, now / 1000, id === world.openAt);
    };
    // A click flies straight there while the page itself moves in one step. Scrolling keeps following the story.
    const main = document.getElementById("main")!, pointer = { x: 0, y: 0 };
    const jump = (target: HTMLElement, hash: string) => {
      const section = target.closest<HTMLElement>("[data-stop]")!, to = stops.indexOf(section.dataset.stop as SpotId);
      if (!calm.matches && to !== stop) { world!.flyTo(to, performance.now() / 1000); main.classList.add("flying"); }
      history.pushState(null, "", hash);
      auto = -1; driving = false; section.scrollIntoView({ behavior: "instant" });
      at = progress();
      const title = section.querySelector<HTMLElement>("h1, h2")!; title.tabIndex = -1; title.focus({ preventScroll: true });
    };
    go.current = (to) => { const id = stops[to]; if (world && id) jump(document.getElementById(id)!, to ? `#${id}` : location.pathname); };
    /** Back to the opening view behind a short fade: no scrolling back, no flight in reverse. */
    const restart = () => {
      const top = () => { if (gone) return; auto = -1; driving = false; history.replaceState(null, "", location.pathname); scrollTo({ top: 0, behavior: "instant" }); at = -1; seen = -1; const title = headline.querySelector<HTMLElement>("h1")!; title.tabIndex = -1; title.focus({ preventScroll: true }); wake = world ? performance.now() + START : Infinity; };
      if (calm.matches) return top();
      main.classList.add("cut"); setTimeout(() => { top(); setTimeout(() => main.classList.remove("cut"), 120); }, 300);
    };
    const click = (e: MouseEvent) => {
      if ((e.target as Element).closest?.("[data-top]")) { e.preventDefault(); return restart(); }
      const link = (e.target as Element).closest?.("a"), target = link?.hash && link.pathname === location.pathname && document.getElementById(link.hash.slice(1));
      if (!world || !target || !target.closest("[data-stop]") || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault(); jump(target, link.hash);
    };
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; } };
    const visible = () => { cancelAnimationFrame(frame); if (!document.hidden && world) { last = performance.now(); frame = requestAnimationFrame(draw); } };
    const lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(frame); main.classList.remove("live", "dusk"); setState("failed"); };

    (async () => {
      try {
        const { World } = await import("./world");
        if (gone) return;
        const made = new World(el, stops, innerWidth < 900 || matchMedia("(pointer: coarse)").matches);
        try { await made.load(); } catch (err) { made.dispose(); throw err; }
        if (gone) { made.dispose(); return; }
        world = made; main.classList.add("live"); measure(); last = performance.now(); wake = last + START; frame = requestAnimationFrame(draw);
        if (process.env.NEXT_PUBLIC_ISLAND_TEST) Object.assign(window, { island: { world: made, at: () => at, goal: progress } });
        setState("ready");
        setTimeout(() => { if (!gone) void made.loadReef().then(() => { seen = -1; }).catch(() => {}); }, 1200); // the dive can wait until the island is up
      } catch { if (!gone) setState("failed"); } // the still picture and all the text stay
    })();
    const watch = new ResizeObserver(measure);
    watch.observe(box); watch.observe(document.getElementById("main")!);
    dim(); addEventListener("scroll", dim, { passive: true }); document.addEventListener("click", click, true); addEventListener("pointermove", move, { passive: true });
    const keys = (e: KeyboardEvent) => { if (!["Shift", "Control", "Alt", "Meta"].includes(e.key)) touched(); }, signal = new AbortController(), on = { passive: true, signal: signal.signal };
    const steered = { passive: false, signal: signal.signal };
    addEventListener("wheel", (e) => { touched(); if (free(e) || e.ctrlKey) return; e.preventDefault(); take(); aim += e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? innerHeight : 1); }, steered);
    addEventListener("touchstart", (e) => { if (free(e) || e.touches.length > 1) { held = false; return; } grip = e.touches[0].clientY; gripTime = e.timeStamp; flick = 0; if (driving) aim = y; }, on);
    addEventListener("touchmove", (e) => {
      if (free(e) || e.touches.length > 1 || !e.cancelable) return; const now = e.touches[0].clientY, moved = grip - now; if (!held && Math.abs(moved) < 5) return;
      if (!held && scrollY <= 0 && moved < 0) return; // pulling down at the top still refreshes the page
      e.preventDefault(); take(); held = true; aim += moved; const pace = moved / Math.max(8, e.timeStamp - gripTime); flick = flick * 0.6 + pace * 0.4; grip = now; gripTime = e.timeStamp;
    }, steered);
    for (const name of ["touchend", "touchcancel"]) addEventListener(name, (e) => { if (held && e.timeStamp - gripTime < 90) aim += flick * 420; held = false; }, on); // it glides on after the finger lets go
    addEventListener("scroll", scrolled, on); addEventListener("keydown", keys, on);
    for (const name of ["touchstart", "touchmove"]) addEventListener(name, finger, on);
    addEventListener("mousedown", touched, on);
    for (const name of ["touchend", "touchcancel"]) addEventListener(name, touched, on);
    document.addEventListener("visibilitychange", visible); el.addEventListener("webglcontextlost", lost);
    return () => { gone = true; signal.abort(); cancelAnimationFrame(frame); watch.disconnect(); main.classList.remove("flying", "live", "dusk", "behind"); removeEventListener("scroll", dim); document.removeEventListener("click", click, true); removeEventListener("pointermove", move); document.removeEventListener("visibilitychange", visible); el.removeEventListener("webglcontextlost", lost); world?.dispose(); };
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
