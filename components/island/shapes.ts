/* Small hand-built shapes. Everything here is plain triangles with a colour per corner. */
import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from "three";

type V = [number, number, number];
export class Shape {
  p: number[] = []; c: number[] = [];
  tri(a: V, b: V, d: V, colour: V) { this.p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) this.c.push(...colour); return this; }
  quad(a: V, b: V, d: V, e: V, colour: V) { return this.tri(a, b, d, colour).tri(a, d, e, colour); }
  /** Rings of points joined into a skin. */
  loft(rings: V[][], colour: (ring: number, side: number) => V, close = true) {
    for (let r = 1; r < rings.length; r++) { const n = rings[r].length; for (let i = 0; i < (close ? n : n - 1); i++) { const j = (i + 1) % n; this.quad(rings[r - 1][i], rings[r - 1][j], rings[r][j], rings[r][i], colour(r, i)); } }
    return this;
  }
  tube(a: V, b: V, r0: number, r1: number, colour: V, sides = 5) {
    const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new Vector3(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0).cross(dir).normalize(), w = dir.clone().cross(u);
    const ring = (at: V, r: number): V[] => Array.from({ length: sides }, (_, i) => { const t = (i / sides) * Math.PI * 2, x = Math.cos(t) * r, y = Math.sin(t) * r; return [at[0] + u.x * x + w.x * y, at[1] + u.y * x + w.y * y, at[2] + u.z * x + w.z * y]; });
    return this.loft([ring(a, r0), ring(b, r1)], () => colour);
  }
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, colour: V) {
    return this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], colour).quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], colour)
      .quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], colour).quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], colour).quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], colour);
  }
  build(matrix?: Matrix4) {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute("aCol", new BufferAttribute(new Float32Array(this.c), 3));
    if (matrix) g.applyMatrix4(matrix);
    g.computeBoundingSphere();
    return g;
  }
}

/** Rounded crown, open underneath. Roots are added for mangroves. */
export function crown(sides: number, roots: boolean) {
  const rows: [number, number][] = [[4.3, 1.2], [5.1, 3.1], [3.7, 5.3]], pos: number[] = [], nor: number[] = [], index: number[] = [];
  rows.forEach(([r, y], k) => { for (let i = 0; i < sides; i++) { const t = ((i + k * 0.5) / sides) * Math.PI * 2, wob = 1 + Math.sin(i * 2.4 + k * 1.7) * 0.13, x = Math.cos(t) * r * wob, z = Math.sin(t) * r * wob, n = new Vector3(x, (y - 1.6) * 1.5, z).normalize(); pos.push(x, y + Math.cos(i * 1.9 + k) * 0.35, z); nor.push(n.x, n.y, n.z); } });
  pos.push(0, 6.4, 0); nor.push(0, 1, 0);
  for (let k = 0; k < 2; k++) for (let i = 0; i < sides; i++) { const a = k * sides + i, b = k * sides + ((i + 1) % sides), c = a + sides, d = b + sides; index.push(a, c, b, b, c, d); }
  for (let i = 0; i < sides; i++) index.push(2 * sides + i, 3 * sides, 2 * sides + ((i + 1) % sides));
  if (roots) for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2 + 0.3, k = pos.length / 3, x = Math.cos(t), z = Math.sin(t); pos.push(x * 1.1, 2.4, z * 1.1, x * 4.4 - z * 0.22, -0.6, z * 4.4 + x * 0.22, x * 4.4 + z * 0.22, -0.6, z * 4.4 - x * 0.22); for (let q = 0; q < 3; q++) nor.push(x, 0.3, z); index.push(k, k + 1, k + 2, k, k + 2, k + 1); }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(index);
  return g;
}

export function palm() {
  const s = new Shape(), bark: V = [0.55, 0.47, 0.37];
  s.tube([0, 0, 0], [1.5, 9, 0.2], 0.3, 0.15, bark, 3);
  for (let i = 0; i < 7; i++) { const t = (i / 7) * Math.PI * 2 + 0.2, x = Math.cos(t), z = Math.sin(t), lift = i % 2 ? 1.1 : 0.4, g: V = i % 3 ? [0.30, 0.38, 0.18] : [0.36, 0.42, 0.2], at = (r: number, y: number, w: number): [V, V] => [[1.5 + x * r - z * w, 9 + y, 0.2 + z * r + x * w], [1.5 + x * r + z * w, 9 + y, 0.2 + z * r - x * w]];
    const a = at(0.1, 0, 0.15), b = at(2, lift, 0.62), c = at(4.2, lift - 1.5, 0.1); s.quad(a[0], a[1], b[1], b[0], g).quad(b[0], b[1], c[1], c[0], g); }
  return s.build();
}

/** One metre box under a low tin gable, ridge along x; stretched for each house. aWall.x runs along the wall or ridge. */
export function house() {
  const pos: number[] = [], roof: number[] = [], wall: number[] = [];
  const add = (pts: V[], isRoof: number, w: [number, number][]) => pts.forEach((p, i) => { pos.push(...p); roof.push(isRoof); wall.push(...w[i]); });
  const side = (a: [number, number], b: [number, number], along: number) => add([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 1, b[1]], [a[0], 0, a[1]], [b[0], 1, b[1]], [a[0], 1, a[1]]], 0, [[0, along], [1, along], [1, along], [0, along], [1, along], [0, along]]);
  side([-0.48, 0.47], [0.48, 0.47], 0); side([0.48, -0.47], [-0.48, -0.47], 0); side([0.48, 0.47], [0.48, -0.47], 1); side([-0.48, -0.47], [-0.48, 0.47], 1);
  const top = 1.4, eave = 0.95, e = 0.52;
  for (const s of [-1, 1]) { // the two slopes, each with a thin edge, then the gable end
    add([[-0.52, eave, s * e], [0.52, eave, s * e], [0.52, top, 0], [-0.52, eave, s * e], [0.52, top, 0], [-0.52, top, 0]], 1, [[0, 0], [1, 0], [1, 0], [0, 0], [1, 0], [0, 0]]);
    add([[-0.52, eave - 0.05, s * e], [0.52, eave - 0.05, s * e], [0.52, eave, s * e], [-0.52, eave - 0.05, s * e], [0.52, eave, s * e], [-0.52, eave, s * e]], 1, [[0, 0], [1, 0], [1, 0], [0, 0], [1, 0], [0, 0]]);
    add([[s * 0.48, 1, 0.47], [s * 0.48, 1, -0.47], [s * 0.48, top - 0.02, 0]], 0, [[0.02, 1], [0.02, 1], [0.02, 1]]);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aRoof", new BufferAttribute(new Float32Array(roof), 1)); g.setAttribute("aWall", new BufferAttribute(new Float32Array(wall), 2));
  return g;
}

/** The two jetties of Baarah: concrete decks on posts, after aerial photos. World metres, x east and z south. */
export function jetties() {
  const s = new Shape(), shade: [number, number, number, number][] = [], top = 1.75, stone: V = [0.55, 0.54, 0.51], side: V = [0.42, 0.41, 0.39], post: V = [0.40, 0.39, 0.37];
  /** A deck from a to b, built from slabs of slightly different grey, with pairs of posts under it. */
  const deck = (a: [number, number], b: [number, number], wide: number, colour: V, gap = 6.5, rough = 0.05, y = top, thick = 0.42, posts = true) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, n = Math.max(1, Math.round(l / gap)), h = wide / 2, at = (t: number, o: number, up: number): V => [a[0] + ux * t - uz * o, up, a[1] + uz * t + ux * o];
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * l, t1 = ((i + 1) / n) * l, m = 1 - rough / 2 + (Math.sin(i * 12.9 + a[0]) * 0.5 + 0.5) * rough, c: V = [colour[0] * m, colour[1] * m, colour[2] * m];
      s.quad(at(t0, h, y), at(t1, h, y), at(t1, -h, y), at(t0, -h, y), c);
      for (const o of [h, -h]) s.quad(at(t0, o, y - thick), at(t1, o, y - thick), at(t1, o, y), at(t0, o, y), side);
      if (posts) for (const o of wide > 8 ? [h - 0.6, 0, 0.6 - h] : [h - 0.45, 0.45 - h]) s.tube(at(t0 + 0.6, o, -1.5), at(t0 + 0.6, o, y - thick), 0.24, 0.24, post, 5);
    }
    for (const t of [0, l]) s.quad(at(t, h, y - thick), at(t, -h, y - thick), at(t, -h, y), at(t, h, y), side);
    shade.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l, wide], [Math.atan2(-uz, ux), 0, 0, 0]);
  };
  deck([229, -116.5], [137, -139.5], 3.6, stone);
  deck([131.5, -142], [116.5, -81], 13, stone, 7.5);
  deck([140, -139], [149, -173], 5, stone);
  deck([187, -128], [213.5, -224], 4.2, stone);
  for (let i = 0; i < 6; i++) { const t = 0.36 + i * 0.105, x = 187 + 26.5 * t, z = -128 - 96 * t; deck([x - 2, z - 0.6], [x - 13.5, z - 3.8], 0.9, [0.45, 0.44, 0.41], 3.4, 0.05, 1.3, 0.25); }
  deck([170, 36], [105, 1.5], 2.9, [0.49, 0.46, 0.41], 3.2, 0.24, 1.35, 0.3);
  deck([107, 4.5], [100.5, -2.5], 6, [0.47, 0.44, 0.39], 3, 0.3, 1.3, 0.3);
  for (const [x, z] of [[134, -128], [130, -112], [126, -96], [176, -132.6], [206, -124.6]]) { s.tube([x, top, z], [x, 9, z], 0.11, 0.07, [0.74, 0.76, 0.77], 5).tube([x, 9, z], [x - 1.5, 9.25, z], 0.07, 0.05, [0.74, 0.76, 0.77], 4).box(x - 2, 9.15, z - 0.14, x - 1.3, 9.3, z + 0.14, [0.92, 0.93, 0.92]); }
  s.box(140, top, -136.5, 141.4, 2.9, -135.4, [0.55, 0.42, 0.36]).box(128, top, -120, 129.6, 2.6, -118.6, [0.36, 0.44, 0.48]); // cargo
  return { deck: s.build(), shade };
}
/** Small open fibreglass boat, bow at +z. */
export function skiff(trim: V) {
  const s = new Shape();
  hull(s, 7.4, 1.05, 0.85, 0.45, [0.93, 0.94, 0.94], trim, [0.78, 0.80, 0.79]);
  s.box(-0.35, 0.3, -4, 0.35, 1.35, -3.6, [0.2, 0.22, 0.24]).box(-0.85, 0.6, -0.9, 0.85, 0.78, -0.5, [0.86, 0.87, 0.86]).box(-0.75, 0.6, 1, 0.75, 0.78, 1.35, [0.86, 0.87, 0.86]);
  return s.build();
}

/** Hull along z, bow at +z. */
function hull(s: Shape, long: number, wide: number, high: number, rise: number, outer: V, stripe: V, deck: V) {
  const rings: V[][] = [], n = 11;
  for (let i = 0; i <= n; i++) { const t = i / n, w = wide * Math.pow(Math.sin(Math.PI * Math.min(0.98, 0.16 + t * 0.84)), 0.62) * (t > 0.99 ? 0.05 : 1), z = (t - 0.5) * long, top = high + rise * Math.pow(Math.max(0, t - 0.55) / 0.45, 2.2) + rise * 0.35 * Math.pow(Math.max(0, 0.3 - t) / 0.3, 2); rings.push([[-w, top, z + (t > 0.9 ? rise * 0.4 : 0)], [-w * 0.93, high * 0.5, z], [-w * 0.55, -0.5, z], [w * 0.55, -0.5, z], [w * 0.93, high * 0.5, z], [w, top, z + (t > 0.9 ? rise * 0.4 : 0)]]); }
  s.loft(rings, (_, i) => (i === 0 || i === 4 ? stripe : outer), false);
  for (let i = 1; i < n; i++) s.quad([-Math.abs(rings[i - 1][0][0]) * 0.94, high * 0.7, rings[i - 1][0][2]], [Math.abs(rings[i - 1][0][0]) * 0.94, high * 0.7, rings[i - 1][0][2]], [Math.abs(rings[i][0][0]) * 0.94, high * 0.7, rings[i][0][2]], [-Math.abs(rings[i][0][0]) * 0.94, high * 0.7, rings[i][0][2]], deck);
  s.quad(rings[0][0], rings[0][5], rings[0][3], rings[0][2], outer);
}
export function dhoni(stripe: V) {
  const s = new Shape();
  hull(s, 17, 2.4, 1.5, 2.2, [0.95, 0.95, 0.92], stripe, [0.72, 0.58, 0.42]);
  s.box(-1.7, 1, -6, 1.7, 3.1, -1.2, [0.93, 0.94, 0.92]).box(-1.75, 2, -5.6, 1.75, 2.6, -1.6, [0.2, 0.32, 0.38]).box(-2.1, 3.3, -6.6, 2.1, 3.45, 3.4, stripe);
  for (const x of [-1.9, 1.9]) s.tube([x, 1.2, 3], [x, 3.3, 3], 0.06, 0.06, [0.9, 0.9, 0.9], 4);
  return s.build();
}
export function speedboat() {
  const s = new Shape();
  hull(s, 12, 1.8, 1.25, 0.7, [0.97, 0.97, 0.97], [0.95, 0.6, 0.2], [0.88, 0.88, 0.86]);
  s.box(-1.35, 0.9, -3.6, 1.35, 2.3, 1.4, [0.97, 0.97, 0.97]).box(-1.4, 1.5, -3.2, 1.4, 2.05, 1.45, [0.14, 0.24, 0.3]).box(-1.6, 2.4, -4, 1.6, 2.52, 1.8, [0.95, 0.6, 0.2]).box(-0.9, 0.3, -6.6, 0.9, 1.7, -6, [0.16, 0.18, 0.2]);
  return s.build();
}
/** The sixteenth-century sailing boat of the Thakurufaanu story. */
export function sailingShip() {
  const s = new Shape(), wood: V = [0.42, 0.27, 0.16], dark: V = [0.31, 0.19, 0.11], cloth: V = [0.96, 0.92, 0.82], rope: V = [0.62, 0.53, 0.4];
  hull(s, 23, 3.1, 2.1, 4.2, wood, dark, [0.6, 0.45, 0.29]);
  s.tube([0, 1, 1], [0, 17, 1.6], 0.24, 0.13, dark, 6).tube([0, 5.2, 9.8], [0, 19.5, -5.6], 0.12, 0.09, dark, 5);
  const n = 7, at = (u: number, v: number): V => { const top: V = [0, 5.4 + 14 * u, 9.6 - 15 * u], foot: V = [0, 3.4 + u * 1.4, 9.2 - 17.5 * u], bulge = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * 2.7; return [bulge, top[1] * (1 - v) + foot[1] * v, top[2] * (1 - v) + foot[2] * v]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c: V = j % 3 === 2 ? [0.9, 0.84, 0.71] : cloth; s.quad(at(i / n, j / n), at((i + 1) / n, j / n), at((i + 1) / n, (j + 1) / n), at(i / n, (j + 1) / n), c); }
  s.tube([0, 16.6, 1.6], [0, 5.6, 12.4], 0.035, 0.035, rope, 3).tube([0, 16.6, 1.6], [2.4, 2.4, -7], 0.035, 0.035, rope, 3).tube([0, 16.6, 1.6], [-2.4, 2.4, -7], 0.035, 0.035, rope, 3);
  s.box(-1.9, 1.4, -10, 1.9, 3.2, -6.4, wood).tube([-1.4, 1.8, 6], [1.4, 1.8, 6], 0.18, 0.18, dark, 4);
  return s.build();
}
/** Kalhuohfummi on the beach, half built: hull on timbers, bare ribs, no mast yet. An illustration, not a record. */
export function shipyard() {
  const s = new Shape(), wood: V = [0.52, 0.36, 0.22], dark: V = [0.36, 0.24, 0.15], fresh: V = [0.70, 0.55, 0.36];
  hull(s, 23, 3.1, 1.5, 3.4, wood, dark, [0.60, 0.46, 0.30]);
  for (let i = 0; i < 11; i++) { const t = 0.12 + i * 0.075, z = (t - 0.5) * 23, w = 3.1 * Math.pow(Math.sin(Math.PI * (0.16 + t * 0.84)), 0.62); for (const x of [-1, 1]) s.tube([x * w * 0.95, 1.1, z], [x * w * 1.04, 3 + Math.max(0, t - 0.6) * 5, z], 0.11, 0.08, fresh, 4); } // ribs waiting for planks
  for (const z of [-7.5, -3, 1.5, 6]) { s.box(-2.6, -1.3, z - 0.22, 2.6, -0.55, z + 0.22, dark); for (const x of [-1, 1]) s.tube([x * 4.6, -1.3, z], [x * 2.7, 1.3, z], 0.12, 0.1, fresh, 4); } // keel blocks and props
  for (let i = 0; i < 9; i++) s.box(6.4 + (i % 3) * 0.5, -1.3 + Math.floor(i / 3) * 0.26, -4.5 + (i % 2) * 0.4, 6.8 + (i % 3) * 0.5, -1.08 + Math.floor(i / 3) * 0.26, 3.4 + (i % 2) * 0.5, i % 2 ? fresh : wood); // planks
  s.tube([-7.5, -1.05, -3], [-6.2, -1.05, 4], 0.32, 0.26, dark, 6).tube([-8.3, -1.05, -2], [-7.2, -1.05, 4.6], 0.28, 0.24, wood, 6); // logs
  return s.build();
}
/** Baarashu Hukuru Miskiy, after photographs: white coral-stone base, timber lattice walls, two-tier tiled roof, minaret and well. */
export function oldMosque() {
  const s = new Shape(), stone: V = [0.88, 0.86, 0.80], worn: V = [0.70, 0.68, 0.63], beam: V = [0.24, 0.14, 0.09], back: V = [0.13, 0.08, 0.06], lath: V = [0.50, 0.32, 0.22], tile: V = [0.50, 0.19, 0.14], ridge: V = [0.40, 0.14, 0.11];
  const X = 4.1, Z = 5;
  s.box(-X - 0.45, 0, -Z - 0.45, X + 0.45, 0.35, Z + 0.45, worn).box(-X - 0.2, 0.35, -Z - 0.2, X + 0.2, 0.95, Z + 0.2, stone).box(-X - 0.3, 0.95, -Z - 0.3, X + 0.3, 1.12, Z + 0.3, stone);
  s.box(-X, 1.12, -Z, X, 3.35, Z, back);
  const wall = (along: number, at: (u: number, y: number, out: number) => V) => { // posts, rails and crossed laths
    const n = Math.round(along / 0.92), w = along / n;
    const bar = (u0: number, y0: number, u1: number, y1: number, t: number, out: number, c: V) => { const l = Math.hypot(u1 - u0, y1 - y0), nx = (-(y1 - y0) / l) * t, ny = ((u1 - u0) / l) * t; s.quad(at(u0 - nx, y0 - ny, out), at(u1 - nx, y1 - ny, out), at(u1 + nx, y1 + ny, out), at(u0 + nx, y0 + ny, out), c); };
    for (let i = 0; i <= n; i++) bar(i * w - along / 2, 1.12, i * w - along / 2, 3.35, 0.075, 0.07, beam);
    for (const y of [1.18, 2.62, 3.3]) bar(-along / 2, y, along / 2, y, 0.07, 0.08, beam);
    for (let i = 0; i < n; i++) { const u = i * w - along / 2, door = i === Math.floor(n / 2); for (const [y0, y1, k] of [[1.25, 2.55, 3], [2.69, 3.23, 2]] as const) { if (door && y0 < 2) continue; const h = y1 - y0; for (let q = 1 - k; q < k; q++) for (const d of [-1, 1]) { const a = Math.max(0, q / k), b = Math.min(1, (q + k) / k); if (b - a < 0.05) continue; const p = (t: number): [number, number] => { const uu = u + 0.08 + (w - 0.16) * (d > 0 ? t : 1 - t); return [uu, y0 + h * Math.min(1, Math.max(0, t - q / k))]; }; const A = p(a), B = p(b); bar(A[0], A[1], B[0], B[1], 0.024, 0.04, lath); } } }
  };
  wall(2 * X, (u, y, o) => [u, y, Z + o]); wall(2 * X, (u, y, o) => [-u, y, -Z - o]); wall(2 * Z, (u, y, o) => [X + o, y, -u]); wall(2 * Z, (u, y, o) => [-X - o, y, u]);
  const slope = (x0: number, z0: number, y0: number, x1: number, z1: number, y1: number) => { // hipped tier in tile courses
    const rows = 7, ring = (t: number): V[] => { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = y0 + (y1 - y0) * t; return [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]]; };
    for (let r = 0; r < rows; r++) { const a = ring(r / rows), b = ring((r + 1) / rows), m = r % 2 ? 0.96 : 1.03; for (let i = 0; i < 4; i++) s.quad(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i], [tile[0] * m, tile[1] * m, tile[2] * m]); }
    const a = ring(0), b = ring(1); for (let i = 0; i < 4; i++) s.tube(a[i], b[i], 0.1, 0.1, ridge, 4);
  };
  slope(X + 1, Z + 1, 3.2, X - 0.7, Z - 0.7, 4.35); s.box(-X + 0.8, 4.2, -Z + 0.8, X - 0.8, 4.75, Z - 0.8, back); slope(X - 0.1, Z - 0.1, 4.6, 0.12, 1.1, 6.6); s.tube([0, 6.62, 1.1], [0, 6.62, -1.1], 0.13, 0.13, ridge, 5);
  s.box(-1, 0, Z + 0.4, 1, 0.35, Z + 1.7, worn).box(-1, 0.35, Z + 0.4, 1, 0.7, Z + 1.1, stone); // steps
  s.box(8, 0, -3.4, 11.8, 0.3, 0.4, worn).box(8.3, 0.3, -3.1, 11.5, 1.7, 0.1, stone).box(8.15, 1.7, -3.25, 11.65, 1.88, 0.25, worn).box(8.3, 1.88, -3.1, 11.5, 4.3, 0.1, stone).box(8.1, 4.3, -3.3, 11.7, 4.55, 0.3, worn); // minaret
  s.tube([-8.6, 0, 6], [-8.6, 1.15, 6], 1.25, 1.25, [0.55, 0.55, 0.53], 14).tube([-8.6, 1.15, 6], [-8.6, 1.32, 6], 1.36, 0.05, tile, 14); // well
  s.box(5.2, 0, 7.6, 7.2, 0.8, 9, stone).box(5.05, 0.8, 7.45, 7.35, 0.95, 9.15, tile);
  return s.build();
}
export function person() {
  const s = new Shape(), skin: V = [0.45, 0.3, 0.2], white: V = [1, 1, 1];
  s.tube([0, 0, 0], [0, 1.25, 0], 0.27, 0.2, white, 5).tube([0, 1.25, 0], [0, 1.7, 0], 0.13, 0.1, skin, 5).tube([-0.22, 1.15, 0], [-0.5, 1.65, 0.1], 0.06, 0.05, skin, 3).tube([0.22, 1.15, 0], [0.5, 1.65, 0.1], 0.06, 0.05, skin, 3);
  return s.build();
}

/** Bodies swim toward +z. */
function body(s: Shape, rows: [z: number, wide: number, up: number, down: number][], back: V, belly: V) {
  const ring = ([z, w, u, d]: [number, number, number, number]): V[] => Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * Math.PI * 2, y = Math.sin(t); return [Math.cos(t) * w, y > 0 ? y * u : y * d, z]; });
  s.loft(rows.map(ring), (_, i) => (i >= 4 ? belly : back));
}
export function shark() {
  const s = new Shape(), grey: V = [0.50, 0.55, 0.59], pale: V = [0.9, 0.92, 0.92], tip: V = [0.24, 0.27, 0.3];
  body(s, [[2.1, 0.02, 0.02, 0.02], [1.7, 0.2, 0.15, 0.13], [0.9, 0.34, 0.32, 0.3], [0, 0.32, 0.34, 0.3], [-1.1, 0.17, 0.2, 0.17], [-1.9, 0.06, 0.08, 0.07]], grey, pale);
  s.tri([0, 0.3, 0.45], [0, 0.98, -0.2], [0, 0.3, -0.3], grey).tri([0, 0, -1.8], [0, 0.92, -2.65], [0, 0.05, -2.1], tip).tri([0, 0.05, -1.8], [0, -0.42, -2.3], [0, 0, -2.05], grey);
  for (const x of [-1, 1]) s.tri([x * 0.28, -0.1, 0.8], [x * 1.2, -0.34, -0.05], [x * 0.28, -0.12, 0.2], grey);
  return s.build();
}
export function manta() {
  const s = new Shape(), top: V = [0.13, 0.17, 0.22], mark: V = [0.62, 0.68, 0.72];
  const row: [number, number, number, number][] = [[0, 1.3, -1.2, 0.26], [0.8, 1.15, -1.0, 0.16], [1.7, 0.55, -0.55, 0.06], [2.7, -0.35, -0.6, 0]];
  for (const x of [-1, 1]) for (let i = 1; i < row.length; i++) { const [a, f, b, h] = row[i - 1], [c, g, d, k] = row[i], m = (f + b) / 2, n = (g + d) / 2, col = i === 2 ? top : i === 1 ? top : mark; s.quad([x * a, 0, f], [x * c, 0, g], [x * c, k, n], [x * a, h, m], col).quad([x * a, h, m], [x * c, k, n], [x * c, 0, d], [x * a, 0, b], top).quad([x * a, 0, f], [x * c, 0, g], [x * c, -k * 0.7, d], [x * a, -h * 0.7, b], [0.92, 0.94, 0.94]); }
  for (const x of [-1, 1]) s.tri([x * 0.32, 0, 1.25], [x * 0.5, -0.05, 1.8], [x * 0.55, 0, 1.15], top);
  s.tube([0, 0, -1.1], [0, 0, -3.1], 0.05, 0.01, top, 3);
  return s.build();
}
export function turtle() {
  const s = new Shape(), shell: V = [0.42, 0.35, 0.2], skin: V = [0.52, 0.55, 0.36];
  body(s, [[0.62, 0.05, 0.04, 0.03], [0.4, 0.34, 0.2, 0.08], [0, 0.46, 0.28, 0.1], [-0.45, 0.28, 0.16, 0.06], [-0.68, 0.04, 0.03, 0.02]], shell, [0.86, 0.8, 0.58]);
  s.tube([0, 0.02, 0.58], [0, 0.08, 0.95], 0.11, 0.09, skin, 5);
  for (const x of [-1, 1]) s.tri([x * 0.32, 0, 0.42], [x * 1.05, -0.05, 0.02], [x * 0.38, 0, 0.14], skin).tri([x * 0.24, 0, -0.38], [x * 0.55, 0, -0.75], [x * 0.14, 0, -0.55], skin);
  return s.build();
}
export function fish() {
  const s = new Shape(), a: V = [1, 1, 1], n: V = [0, 0, 0.5], u: V = [0, 0.2, 0.05], d: V = [0, -0.2, 0.05], e: V = [0, 0, -0.35];
  for (const x of [-0.08, 0.08]) { const m: V = [x, 0, 0.08]; s.tri(n, u, m, a).tri(n, d, m, a).tri(u, e, m, a).tri(d, e, m, a); }
  return s.tri(e, [0, 0.17, -0.6], [0, -0.17, -0.6], a).build();
}
export function coral(kind: number) {
  const s = new Shape(), white: V = [1, 1, 1], shade: V = [0.72, 0.72, 0.72];
  if (kind === 0) for (let i = 0; i < 11; i++) { const t = i * 2.4, l = 0.5 + (i % 4) * 0.2, r = 0.25 + (i % 3) * 0.28, e: V = [Math.cos(t) * r * 1.7, l * 1.1, Math.sin(t) * r * 1.7]; s.tube([Math.cos(t) * 0.15, 0, Math.sin(t) * 0.15], e, 0.1, 0.045, i % 2 ? white : shade, 4); }
  else if (kind === 1) { const rows = [[0.95, -0.1], [1, 0.3], [0.72, 0.68], [0.28, 0.88], [0.01, 0.9]]; s.loft(rows.map(([r, y], k) => Array.from({ length: 8 }, (_, i): V => { const t = (i / 8) * Math.PI * 2; return [Math.cos(t) * r * (1 + Math.sin(i * 2.3 + k) * 0.09), y, Math.sin(t) * r]; })), (r, i) => ((r + i) % 2 ? white : shade)); }
  else { const n = 9; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, r = 1.15 + Math.sin(i * 2.1) * 0.15, q = 1.15 + Math.sin((i + 1) * 2.1) * 0.15; s.tri([0, 0.52, 0], [Math.cos(b) * q, 0.72, Math.sin(b) * q], [Math.cos(a) * r, 0.72, Math.sin(a) * r], i % 2 ? white : shade); } s.tube([0, 0, 0], [0, 0.55, 0], 0.14, 0.24, shade, 5); }
  return s.build();
}
