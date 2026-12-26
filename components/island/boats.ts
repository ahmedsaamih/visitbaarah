/* Boats of the harbour, blue and a soft white. The dhonis and the speedboat are built here after photos of Maldivian boats;
   the sport fishing boat is a real model kept in boat.bin (source: scripts/island/boat/source.json). Metres, bow at +z, waterline at y = 0. */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from "three";

type V = [number, number, number];
type Paint = V | ((v: number, y: number, t: number) => V);
const WHITE: V = [0.64, 0.67, 0.67], SHADE: V = [0.52, 0.56, 0.57], NAVY: V = [0.06, 0.15, 0.27], BLUE: V = [0.10, 0.30, 0.47], GLASS: V = [0.07, 0.11, 0.14], DECK: V = [0.50, 0.50, 0.46], WOOD: V = [0.42, 0.31, 0.21], STEEL: V = [0.56, 0.59, 0.60], DARK: V = [0.12, 0.14, 0.16], BELOW: V = [0.16, 0.10, 0.10];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ease = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

class Yard {
  private p: number[] = []; private n: number[] = []; private c: number[] = [];
  private corner(p: V, n: V, c: V) { this.p.push(...p); this.n.push(...n); this.c.push(...c); }
  private normal(a: V, b: V, d: V): V { const u = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])); if (u.lengthSq() < 1e-12) return [0, 0, 0]; u.normalize(); return [u.x, u.y, u.z]; }
  quad(a: V, b: V, d: V, e: V, c: V) { const n = this.normal(a, b, d).some(Boolean) ? this.normal(a, b, d) : this.normal(a, d, e); for (const q of [a, b, d, a, d, e]) this.corner(q, n, c); return this; }
  /** A curved skin through rows of points, shaded smoothly. */
  skin(rows: V[][], colour: (row: number, col: number) => V) {
    const soft = rows.map((row, i) => row.map((_, j) => { const a = rows[Math.max(0, i - 1)][j], b = rows[Math.min(rows.length - 1, i + 1)][j], d = row[Math.max(0, j - 1)], e = row[Math.min(row.length - 1, j + 1)], n = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new Vector3(e[0] - d[0], e[1] - d[1], e[2] - d[2])); if (n.lengthSq() < 1e-12) n.set(0, 1, 0); n.normalize(); return [n.x, n.y, n.z] as V; }));
    for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[i].length; j++) { const c = colour(i - 1, j - 1); for (const [k, l] of [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j - 1], [i, j], [i - 1, j]]) this.corner(rows[k][l], soft[k][l], c); }
    return this;
  }
  tube(points: V[], r: number | ((t: number) => number), c: V, sides = 5) {
    const at = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), w = d.clone().cross(u), size = typeof r === "number" ? r : r(i / (points.length - 1)); return Array.from({ length: sides + 1 }, (_, k): V => { const t = (k / sides) * Math.PI * 2, x = Math.cos(t) * size, y = Math.sin(t) * size; return [p[0] + u.x * x + w.x * y, p[1] + u.y * x + w.y * y, p[2] + u.z * x + w.z * y]; }); });
    return this.skin(at, () => c);
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: V) { return this.room({ foot: [z0, z1], head: [z0, z1], wide: [(x1 - x0) / 2, (x1 - x0) / 2], y: [y0, y1], x: (x0 + x1) / 2, wall: c, roof: c }); }
  /** A cabin whose ends and sides may lean. `nose` narrows the front. Panes are given along the side or front (0 to 1) and up it. */
  room(o: { foot: [number, number]; head: [number, number]; wide: [number, number]; y: [number, number]; x?: number; nose?: number; wall: V; roof: V; sides?: number[][]; front?: number[][]; back?: number[][] }) {
    const x = o.x ?? 0, at = (s: number, end: 0 | 1, up: 0 | 1): V => [x + s * o.wide[up] * (end ? o.nose ?? 1 : 1), o.y[up], (up ? o.head : o.foot)[end]];
    const wall = (a: V, b: V, d: V, e: V, panes: number[][] = []) => { // a and b at the foot, d above b, e above a
      this.quad(a, b, d, e, o.wall); const n = this.normal(a, b, d), on = (u: number, v: number): V => { const q = between(between(a, b, u), between(e, d, u), v); return [q[0] + n[0] * 0.025, q[1] + n[1] * 0.025, q[2] + n[2] * 0.025]; };
      for (const [u0, u1, v0, v1] of panes) this.quad(on(u0, v0), on(u1, v0), on(u1, v1), on(u0, v1), GLASS);
    };
    wall(at(1, 1, 0), at(1, 0, 0), at(1, 0, 1), at(1, 1, 1), o.sides?.map(([a, b, c, d]) => [1 - b, 1 - a, c, d])); wall(at(-1, 0, 0), at(-1, 1, 0), at(-1, 1, 1), at(-1, 0, 1), o.sides);
    wall(at(-1, 1, 0), at(1, 1, 0), at(1, 1, 1), at(-1, 1, 1), o.front); wall(at(1, 0, 0), at(-1, 0, 0), at(-1, 0, 1), at(1, 0, 1), o.back);
    return this.quad(at(-1, 0, 1), at(-1, 1, 1), at(1, 1, 1), at(1, 0, 1), o.roof);
  }
  /** Hull from stern (t = 0) to stem (t = 1), with a rail, bulwarks and a deck inside. */
  hull(o: { long: number; wide: number; full: number; stern: number; keel: number; sheer: (t: number) => number; deck: (t: number) => number; rake: number; round: [number, number]; paint: Paint; rail: V; floor: V }) {
    const n = 26, m = 12, half = (t: number) => (o.wide / 2) * (t > o.full ? Math.max(0.012, 1 - ((t - o.full) / (1 - o.full)) ** 2.1) : 1 - (1 - o.stern) * ((o.full - t) / o.full) ** 2);
    const at = (t: number, v: number, side: number): V => { const top = o.sheer(t), low = -o.keel * (1 - 0.35 * ease(0.75, 1, t)); return [side * half(t) * Math.pow(Math.max(v, 1e-4), lerp(o.round[0], o.round[1], t * t)), lerp(low, top, v), (t - 0.5) * o.long - o.rake * (1 - v) * t ** 5]; };
    /** A point on the inner face of the hull at a given height, so that nothing inside shows through the planks. */
    const inside = (t: number, y: number, side: number): V => { const low = at(t, 0, 1)[1], q = at(t, Math.min(1, (y - low) / (o.sheer(t) - low)), side); return [side * Math.max(0, Math.abs(q[0]) - 0.13), y, q[2] - (t > 0.97 ? 0.15 : 0)]; };
    const stations = Array.from({ length: n + 1 }, (_, i) => 1 - (1 - i / n) ** 1.25);
    for (const side of [-1, 1]) {
      this.skin(stations.map((t) => Array.from({ length: m + 1 }, (_, j) => at(t, j / m, side))), (i, j) => { const t = stations[i], v = (j + 0.5) / m, y = at(t, v, side)[1]; return y < 0.02 ? BELOW : typeof o.paint === "function" ? o.paint(v, y, t) : o.paint; });
      const inner = (t: number, y: number) => inside(t, y, side);
      this.skin(stations.map((t) => [at(t, 1, side), inner(t, o.sheer(t) + 0.02)]), () => o.rail); this.skin(stations.map((t) => [inner(t, o.sheer(t) + 0.02), inner(t, o.deck(t))]), () => SHADE);
    }
    this.skin(stations.map((t) => { const l = inside(t, o.deck(t), -1), r = inside(t, o.deck(t), 1); return [l, [0, l[1], l[2]] as V, r]; }), () => o.floor);
    for (let j = 0; j < m; j++) { const v = (j + 0.5) / m, y = at(0, v, 1)[1]; this.quad(at(0, j / m, 1), at(0, j / m, -1), at(0, (j + 1) / m, -1), at(0, (j + 1) / m, 1), y < 0.02 ? BELOW : typeof o.paint === "function" ? o.paint(v, y, 0) : o.paint); }
    return at;
  }
  /** A thin curved roof on posts. */
  canopy(z0: number, z1: number, half: number, y: number, top: V, edge: V, posts: number[], foot: (z: number) => number) {
    const row = (z: number, lift: number) => Array.from({ length: 7 }, (_, i): V => { const s = i / 3 - 1; return [s * half, y + lift - s * s * 0.13, z]; }), zs = [z0, lerp(z0, z1, 0.5), z1];
    this.skin(zs.map((z) => row(z, 0.07)), () => top).skin(zs.map((z) => row(z, 0)), () => SHADE);
    for (const s of [0, 6]) this.quad(row(z0, 0)[s], row(z1, 0)[s], row(z1, 0.09)[s], row(z0, 0.09)[s], edge);
    for (const z of [z0, z1]) for (let i = 0; i < 6; i++) this.quad(row(z, 0)[i], row(z, 0)[i + 1], row(z, 0.09)[i + 1], row(z, 0.09)[i], edge);
    for (const z of posts) for (const s of [-1, 1]) this.tube([[s * (half - 0.12), foot(z), z], [s * (half - 0.12), y - 0.08, z]], 0.045, WHITE, 5);
    return this;
  }
  engine(x: number, y: number, z: number) { return this.room({ x, foot: [z - 0.55, z + 0.1], head: [z - 0.42, z + 0.06], wide: [0.21, 0.17], y: [y, y + 0.62], wall: DARK, roof: DARK }).box(x - 0.09, -0.7, z - 0.32, x + 0.09, y, z - 0.08, DARK); }
  build() {
    const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute("aCol", new BufferAttribute(new Float32Array(this.c), 3));
    g.computeBoundingSphere(); return g;
  }
}
const panes = (n: number, from: number, to: number, low: number, high: number, gap = 0.16) => Array.from({ length: n }, (_, i) => { const w = (to - from) / n; return [from + w * (i + gap / 2), from + w * (i + 1 - gap / 2), low, high]; });

/** Fishing dhoni: long, low stern, high raking bow, wheelhouse forward with an open deck on its roof. */
export function fishingDhoni() {
  const y = new Yard(), sheer = (t: number) => 0.95 + 0.75 * ease(0.40, 0.47, t) + 1.35 * Math.max(0, (t - 0.47) / 0.53) ** 1.5, deck = (t: number) => Math.min(sheer(t) - 0.32, 0.62 + 1.75 * ease(0.52, 1, t));
  const at = y.hull({ long: 22, wide: 5.4, full: 0.5, stern: 0.84, keel: 1, sheer, deck, rake: 3.6, round: [0.26, 0.95], paint: (v) => (v > 0.90 ? WHITE : NAVY), rail: WHITE, floor: DECK });
  y.room({ nose: 0.7, foot: [0.6, 6.2], head: [0.8, 5.4], wide: [1.95, 1.75], y: [1.6, 3.75], wall: WHITE, roof: SHADE, sides: panes(6, 0.07, 0.92, 0.48, 0.82), front: panes(4, 0.04, 0.96, 0.48, 0.86) }).room({ foot: [0.55, 2.2], head: [0.55, 3], wide: [1.6, 1.94], y: [0.6, 1.65], wall: WHITE, roof: WHITE }).box(-0.42, 0.64, 0.5, 0.42, 2.7, 0.7, DARK);
  y.room({ nose: 0.8, foot: [0.6, 6.12], head: [0.6, 6.02], wide: [1.9, 1.88], y: [2.24, 2.4], wall: BLUE, roof: BLUE }).room({ nose: 0.8, foot: [0.3, 5.7], head: [0.3, 5.7], wide: [1.98, 1.98], y: [3.75, 3.87], wall: WHITE, roof: SHADE });
  y.canopy(0.7, 5.1, 1.75, 5.75, WHITE, BLUE, [0.9, 2.9, 4.9], () => 3.87).room({ foot: [4.1, 4.75], head: [4.2, 4.6], wide: [0.8, 0.7], y: [3.87, 4.75], wall: WHITE, roof: DARK });
  for (const s of [-1, 1]) y.tube([[s * 1.85, 4.55, 0.5], [s * 1.85, 4.55, 3], [s * 1.85, 4.5, 5.7]], 0.03, STEEL, 4);
  y.tube([[-1.85, 4.5, 5.7], [1.85, 4.5, 5.7]], 0.03, STEEL, 4);
  for (const s of [-1, 1]) { const line = [0.72, 0.8, 0.88, 0.95, 0.99].map((t): V => { const q = at(t, 1, s); return [q[0] * 0.92, q[1] + 0.72, q[2] - 0.12]; }); y.tube(line, 0.03, STEEL, 4); for (const q of line) y.tube([[q[0], q[1] - 0.75, q[2]], q], 0.025, STEEL, 4); }
  y.box(-1.3, 0.6, -3.6, 1.3, 1.15, -1.2, WHITE).box(-1.1, 1.15, -3.3, 1.1, 1.2, -1.5, BLUE).box(-0.7, 0.6, -7.4, 0.7, 0.98, -5.2, WHITE).tube([[0, 5.8, 1.6], [0, 8.2, 1.4]], 0.035, STEEL, 4).tube([[1.2, 5.8, 1.6], [1.2, 7.4, 1.2]], 0.02, STEEL, 3);
  y.canopy(-3.7, -1.1, 1.4, 2.55, WHITE, BLUE, [-3.5, -1.3], () => 0.6);
  return y.build();
}

/** Passenger dhoni: pale hull, blue top strake, and the tall curved stem that everyone knows. */
export function dhoni() {
  const y = new Yard(), sheer = (t: number) => 0.95 + 0.22 * (1 - t) ** 3 + 1.0 * Math.max(0, (t - 0.55) / 0.45) ** 2.2, deck = (t: number) => Math.min(sheer(t) - 0.3, 0.5 + 0.75 * ease(0.7, 1, t));
  y.hull({ long: 14, wide: 3.5, full: 0.44, stern: 0.5, keel: 0.7, sheer, deck, rake: 1.7, round: [0.36, 0.85], paint: (v) => (v > 0.74 ? BLUE : WHITE), rail: NAVY, floor: WOOD });
  const bend: V[] = [[0, 0.1, 5.7], [0, 1.0, 6.45], [0, 1.95, 6.95], [0, 2.9, 7.2], [0, 3.75, 7.12], [0, 4.4, 6.78], [0, 4.78, 6.3]], deep = (t: number) => 0.15 + 0.16 * Math.sin(Math.PI * Math.min(1, t * 1.25)) + 0.16 * ease(0.84, 1, t);
  const stem = new CatmullRomCurve3(bend.map((q) => new Vector3(...q))).getPoints(26);
  y.skin(stem.map((q, i) => { const a = stem[Math.max(0, i - 1)], b = stem[Math.min(26, i + 1)], l = Math.hypot(b.y - a.y, b.z - a.z), ny = -(b.z - a.z) / l, nz = (b.y - a.y) / l; return ([[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const).map(([s, o]): V => [s * 0.08, q.y + ny * o * deep(i / 26), q.z + nz * o * deep(i / 26)]); }), () => BLUE);
  y.canopy(-5.2, 2.6, 1.55, 3.0, WHITE, BLUE, [-5, -3.1, -1.2, 0.7, 2.4], () => 0.9);
  for (const s of [-1, 1]) y.box(s * 0.98 - 0.22, 0.5, -3.9, s * 0.98 + 0.22, 0.92, 1.5, WOOD).tube([[s * 1.45, 1.55, -5], [s * 1.45, 1.55, 2.4]], 0.03, WHITE, 4);
  y.box(-0.55, 0.5, -4.2, 0.55, 1.05, -2.6, WHITE).box(-0.45, 0.5, 3.1, 0.45, 0.95, 3.8, WOOD).tube([[0, 0.7, -6.3], [0, 1.65, -6.9]], 0.05, WOOD, 5);
  return y.build();
}

/** The speedboat that links the islands: closed cabin, dark windows all round, three outboards. */
export function speedboat() {
  const y = new Yard(), sheer = (t: number) => 1.0 + 0.5 * ease(0.2, 1, t), deck = (t: number) => sheer(t) - (t < 0.2 ? 0.42 : 0.1);
  const at = y.hull({ long: 13, wide: 3.3, full: 0.45, stern: 0.93, keel: 0.55, sheer, deck, rake: 2.3, round: [0.24, 0.85], paint: (v) => (v > 0.88 ? WHITE : v > 0.80 ? BLUE : NAVY), rail: WHITE, floor: WHITE });
  y.room({ nose: 0.62, foot: [-3.9, 3.4], head: [-3.7, 1.5], wide: [1.36, 1.14], y: [1.2, 2.62], wall: WHITE, roof: WHITE, sides: panes(5, 0.05, 0.88, 0.36, 0.82, 0.1), front: panes(3, 0.04, 0.96, 0.2, 0.92, 0.07), back: [[0.34, 0.66, 0.02, 0.86]] }).room({ foot: [-3.88, 0.2], head: [-3.88, 1.4], wide: [1.2, 1.35], y: [0.85, 1.25], wall: WHITE, roof: WHITE });
  y.canopy(-5.1, 1.75, 1.3, 2.78, WHITE, BLUE, [-4.9], () => 0.95).room({ foot: [-2.6, -0.4], head: [-2.5, -0.7], wide: [0.7, 0.6], y: [2.8, 2.98], wall: SHADE, roof: SHADE });
  y.tube([[-0.9, 2.8, -3.2], [-0.8, 3.5, -3.4], [0.8, 3.5, -3.4], [0.9, 2.8, -3.2]], 0.045, WHITE, 5).tube([[0.4, 3.5, -3.4], [0.4, 4.9, -3.7]], 0.02, STEEL, 3).box(-0.2, 3.5, -3.55, 0.2, 3.65, -3.25, WHITE);
  for (const s of [-1, 1]) { const line = [0.72, 0.82, 0.91, 0.97].map((t): V => { const q = at(t, 1, s); return [q[0] * 0.9, q[1] + 0.5, q[2] - 0.1]; }); y.tube(line, 0.026, STEEL, 4); for (const q of line) y.tube([[q[0], q[1] - 0.52, q[2]], q], 0.02, STEEL, 4); }
  for (const x of [-0.75, 0, 0.75]) y.engine(x, 0.85, -6.6);
  return y.box(-1.2, 0.58, -5.9, 1.2, 1.0, -5.4, BLUE).build();
}

/** The sport fishing boat, stored as whole numbers with a small index in front. */
export async function sportBoat(base: string) {
  const answer = await fetch(`${base}/boat.bin`); if (!answer.ok) throw new Error("boat");
  const data = await answer.arrayBuffer(), [verts, tris] = new Uint32Array(data, 0, 2), g = new BufferGeometry(); let at = 8;
  g.setAttribute("position", new BufferAttribute(Float32Array.from(new Int16Array(data, at, verts * 4), (v) => v / 8000), 4)); at += verts * 8;
  g.setAttribute("normal", new BufferAttribute(new Int8Array(data, at, verts * 4), 4, true)); at += verts * 4;
  g.setAttribute("aCol", new BufferAttribute(new Uint8Array(data, at, verts * 4), 4, true)); at += verts * 4;
  g.setIndex(new BufferAttribute(new Uint16Array(data, at, tris * 3), 1)); g.computeBoundingSphere();
  return g;
}
