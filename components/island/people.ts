/* People for the two Eids: small, rounded figures with moving arms and legs, and the long shared meal. */
import { BufferAttribute, BufferGeometry, Vector3 } from "three";

type V = [number, number, number];
/** What a surface is made of: fixed colour, the person's clothes, their skin, or their hair (or headscarf), or leaves tinted per person. */
const FIXED = 0, CLOTH = 1, SKIN = 2, HAIR = 3, LEAF = 4;
/** Which part moves with it. */
const BODY = 0, LEFT = 1, RIGHT = 2, LEG_L = 3, LEG_R = 4;

class Figure {
  p: number[] = []; n: number[] = []; c: number[] = []; k: number[] = [];
  put(p: Vector3, n: Vector3, c: V, stuff: number, part: number) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(...c); this.k.push(stuff, part); }
  /** A soft tube through points of given thickness; ends close to a point when the thickness is near zero. */
  limb(path: V[], thick: number[], c: V, stuff: number, part: number, sides = 7, flat = 1) {
    const at = path.map((q) => new Vector3(...q)), rings = at.map((q, i) => {
      const dir = at[Math.min(i + 1, at.length - 1)].clone().sub(at[Math.max(i - 1, 0)]).normalize(), u = (Math.abs(dir.x) > 0.8 ? new Vector3(0, 0, 1) : new Vector3(1, 0, 0)).cross(dir).normalize(), w = dir.clone().cross(u), grow = (thick[Math.min(i + 1, thick.length - 1)] - thick[Math.max(i - 1, 0)]) * 2.2;
      return Array.from({ length: sides }, (_, s) => { const a = (s / sides) * 6.283, d = u.clone().multiplyScalar(Math.cos(a) * flat).addScaledVector(w, Math.sin(a)); return { p: q.clone().addScaledVector(d, thick[i]), n: d.clone().addScaledVector(dir, -grow).normalize() }; });
    });
    for (let i = 1; i < rings.length; i++) for (let s = 0; s < sides; s++) { const a = rings[i - 1][s], b = rings[i - 1][(s + 1) % sides], d = rings[i][s], e = rings[i][(s + 1) % sides]; for (const q of [a, b, e, a, e, d]) this.put(q.p, q.n, c, stuff, part); }
    return this;
  }
  /** Palm leaf strips hanging or standing in a ring. */
  leaves(count: number, y0: number, r0: number, y1: number, r1: number, wide: number, part = BODY, from = 0, to = 6.283) {
    for (let i = 0; i < count; i++) { const a = from + ((i + 0.5) / count) * (to - from), x = Math.cos(a), z = Math.sin(a), j = Math.sin(i * 7.3) * 0.07, q = (r: number, y: number, w: number) => new Vector3(x * r - z * w, y, z * r + x * w), n = new Vector3(x, 0.45, z).normalize(), c: V = i % 3 === 0 ? [0.74, 0.70, 0.34] : i % 3 === 1 ? [0.44, 0.56, 0.22] : [0.58, 0.65, 0.28], m = (y0 + y1) / 2, mr = r0 * 0.35 + r1 * 0.65;
      const A = q(r0, y0, -wide * 0.4), B = q(r0, y0, wide * 0.4), C = q(mr, m, wide), D = q(mr, m, -wide), E = q(r1, y1 + j, 0);
      for (const v of [A, B, C, A, C, D, D, C, E]) this.put(v, n, c, LEAF, part); }
    return this;
  }
  done() {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute("aCol", new BufferAttribute(new Float32Array(this.c), 3)); g.setAttribute("aKind", new BufferAttribute(new Float32Array(this.k), 2));
    return g;
  }
}
const W: V = [1, 1, 1], HAIR_C: V = [0.09, 0.07, 0.06];

function head(f: Figure, y: number, z = 0) {
  f.limb([[0, y - 0.2, z], [0, y - 0.1, z]], [0.055, 0.055], W, SKIN, BODY, 6);
  f.limb([[0, y - 0.13, z + 0.01], [0, y - 0.09, z + 0.015], [0, y, z + 0.02], [0, y + 0.08, z], [0, y + 0.12, z]], [0.02, 0.075, 0.105, 0.075, 0.01], W, SKIN, BODY, 8);
  f.limb([[0, y - 0.05, z - 0.045], [0, y + 0.02, z - 0.025], [0, y + 0.1, z - 0.01], [0, y + 0.145, z]], [0.07, 0.112, 0.09, 0.01], HAIR_C, HAIR, BODY, 8);
}
export function standing() {
  const f = new Figure();
  for (const [x, part] of [[-0.09, LEG_L], [0.09, LEG_R]] as const) f.limb([[x, 0.02, 0.05], [x, 0.06, 0], [x, 0.45, 0], [x, 0.85, 0]], [0.05, 0.05, 0.06, 0.085], W, SKIN, part, 6);
  f.limb([[0, 0.28, 0], [0, 0.6, 0], [0, 0.92, 0], [0, 1.12, 0], [0, 1.34, 0], [0, 1.43, 0]], [0.21, 0.185, 0.155, 0.15, 0.175, 0.06], W, CLOTH, BODY, 9, 1.18);
  for (const [s, part] of [[-1, LEFT], [1, RIGHT]] as const) f.limb([[s * 0.17, 1.37, 0], [s * 0.25, 1.12, 0.01], [s * 0.26, 0.92, 0.06]], [0.062, 0.05, 0.04], W, CLOTH, part, 6).limb([[s * 0.26, 0.93, 0.06], [s * 0.26, 0.8, 0.1]], [0.036, 0.03], W, SKIN, part, 5);
  head(f, 1.58); return f.done();
}
export type Maali = "leaf" | "dheli" | "masked" | "covered";
/**
 * The Maali of Koadi. "leaf": charcoal with palm leaves at the waist, shoulders and head. "dheli": the black demon, charcoal from
 * head to foot. "masked": a pale carved mask, a wild wig and rags. "covered": leaves from crown to shin.
 */
export function maali(kind: Maali) {
  const f = new Figure(), coal: V = kind === "dheli" ? [0.15, 0.145, 0.145] : [0.17, 0.155, 0.145], bulk = kind === "dheli" ? 1.12 : 1;
  for (const [x, part] of [[-0.13, LEG_L], [0.13, LEG_R]] as const) f.limb([[x * 1.3, 0.02, 0.07], [x * 1.3, 0.06, 0], [x * 1.45, 0.42, 0.09], [x * 0.7, 0.82, 0]], [0.05, 0.05, 0.062 * bulk, 0.09 * bulk], coal, FIXED, part, 6);
  f.limb([[0, 0.76, 0], [0, 0.95, 0], [0, 1.15, 0.01], [0, 1.34, 0], [0, 1.42, 0]], [0.13, 0.135, 0.15 * bulk, 0.175 * bulk, 0.06], coal, FIXED, BODY, 8, 1.2);
  // Each kind holds its arms its own way: up in the air, wide and clawing, one up and one down, or loose
  const reach: Record<Maali, [V, V, V][]> = { leaf: [[[-0.4, 1.5, 0.05], [-0.42, 1.78, 0.12], [-0.4, 1.86, 0.13]], [[0.4, 1.5, 0.05], [0.42, 1.78, 0.12], [0.4, 1.86, 0.13]]], dheli: [[[-0.44, 1.34, 0.12], [-0.56, 1.5, 0.34], [-0.54, 1.5, 0.43]], [[0.44, 1.34, 0.12], [0.56, 1.5, 0.34], [0.54, 1.5, 0.43]]], masked: [[[-0.38, 1.52, 0.08], [-0.36, 1.8, 0.16], [-0.34, 1.88, 0.17]], [[0.36, 1.14, 0.1], [0.46, 1.0, 0.32], [0.47, 0.99, 0.4]]], covered: [[[-0.33, 1.16, 0.08], [-0.46, 1.04, 0.24], [-0.48, 1.02, 0.32]], [[0.33, 1.16, 0.08], [0.46, 1.04, 0.24], [0.48, 1.02, 0.32]]] };
  reach[kind].forEach((path, i) => f.limb([[i ? 0.17 : -0.17, 1.37, 0], ...path], [0.06 * bulk, 0.05 * bulk, 0.037, 0.03], coal, FIXED, i ? RIGHT : LEFT, 6));
  f.limb([[0, 1.38, 0], [0, 1.47, 0]], [0.055, 0.055], coal, FIXED, BODY, 6).limb([[0, 1.45, 0.01], [0, 1.5, 0.015], [0, 1.58, 0.02], [0, 1.67, 0], [0, 1.71, 0]], [0.02, 0.078, 0.11, 0.085, 0.01], coal, FIXED, BODY, 8);
  const eyes = (z: number, y: number, c: V, r = 0.018) => { for (const x of [-0.042, 0.042]) f.limb([[x, y, z - 0.01], [x, y, z], [x, y, z + 0.012]], [r * 0.8, r, 0.002], c, FIXED, BODY, 6); };
  if (kind === "leaf") { f.leaves(15, 0.95, 0.15, 0.38, 0.34, 0.045).leaves(12, 1.42, 0.12, 1.02, 0.3, 0.045).leaves(9, 1.63, 0.1, 1.98, 0.22, 0.032); eyes(0.122, 1.6, [0.62, 0.59, 0.54], 0.012); }
  if (kind === "dheli") { // a dark cloth at the hips and a few rough tufts
    f.limb([[0, 0.55, 0], [0, 0.72, 0], [0, 0.93, 0]], [0.2, 0.18, 0.155], [0.17, 0.15, 0.13], FIXED, BODY, 9, 1.15); eyes(0.122, 1.6, [0.62, 0.59, 0.54], 0.012);
    for (let i = 0; i < 9; i++) { const a = i * 0.7; f.limb([[Math.cos(a) * 0.05, 1.67, Math.sin(a) * 0.05], [Math.cos(a) * 0.12, 1.79, Math.sin(a) * 0.12]], [0.03, 0.002], [0.17, 0.16, 0.155], FIXED, BODY, 4); }
  }
  if (kind === "masked") {
    f.limb([[0, 1.43, 0.115], [0, 1.47, 0.128], [0, 1.59, 0.14], [0, 1.7, 0.128], [0, 1.75, 0.11]], [0.015, 0.075, 0.125, 0.1, 0.01], [0.78, 0.68, 0.50], FIXED, BODY, 9, 0.98); // the mask, standing off the face
    eyes(0.262, 1.62, [0.09, 0.07, 0.06], 0.024); f.limb([[0, 1.6, 0.25], [0, 1.57, 0.3], [0, 1.53, 0.26]], [0.012, 0.028, 0.012], [0.66, 0.54, 0.38], FIXED, BODY, 6).limb([[-0.055, 1.5, 0.22], [0, 1.488, 0.24], [0.055, 1.5, 0.22]], [0.006, 0.02, 0.006], [0.5, 0.13, 0.1], FIXED, BODY, 6);
    for (let i = 0; i < 20; i++) { const a = Math.PI + (i / 19) * Math.PI, u = Math.cos(a), v = Math.sin(a), d = 0.4 + (i % 4) * 0.09; f.limb([[u * 0.06, 1.71, v * 0.05], [u * 0.17, 1.66, v * 0.14], [u * 0.2, 1.66 - d, v * 0.18]], [0.03, 0.028, 0.004], i % 3 ? [0.30, 0.22, 0.15] : [0.42, 0.32, 0.2], FIXED, BODY, 4); } // coir wig
    f.limb([[0, 0.42, 0], [0, 0.66, 0], [0, 0.96, 0], [0, 1.18, 0], [0, 1.36, 0], [0, 1.42, 0]], [0.235, 0.205, 0.165, 0.165, 0.19, 0.07], W, CLOTH, BODY, 8, 1.18); f.leaves(9, 0.98, 0.17, 0.6, 0.31, 0.04);
  }
  if (kind === "covered") { f.leaves(16, 0.72, 0.24, 0.16, 0.36, 0.06).leaves(17, 1.12, 0.2, 0.48, 0.38, 0.06).leaves(15, 1.46, 0.12, 0.88, 0.36, 0.06).leaves(12, 1.76, 0.03, 1.26, 0.25, 0.05).leaves(7, 1.72, 0.05, 2.12, 0.1, 0.03); eyes(0.16, 1.6, [0.9, 0.86, 0.74], 0.016); }
  return f.done();
}
export function drummer() {
  const f = new Figure(), wood: V = [0.36, 0.2, 0.12], skin: V = [0.84, 0.78, 0.64];
  for (const [x, part] of [[-0.11, LEG_L], [0.11, LEG_R]] as const) f.limb([[x, 0.02, 0.05], [x, 0.06, 0], [x, 0.45, 0.02], [x * 0.8, 0.85, 0]], [0.05, 0.05, 0.06, 0.085], W, SKIN, part, 6);
  f.limb([[0, 0.4, 0], [0, 0.65, 0], [0, 0.92, 0], [0, 1.15, 0], [0, 1.34, 0], [0, 1.43, 0]], [0.2, 0.185, 0.155, 0.155, 0.18, 0.06], W, CLOTH, BODY, 9, 1.18);
  f.limb([[-0.36, 0.98, 0.27], [-0.34, 0.98, 0.27], [0, 0.98, 0.29], [0.34, 0.98, 0.27], [0.36, 0.98, 0.27]], [0.01, 0.15, 0.175, 0.13, 0.01], wood, FIXED, BODY, 10);
  for (const x of [-0.365, 0.365]) f.limb([[x - 0.012, 0.98, 0.27], [x, 0.98, 0.27], [x + 0.012, 0.98, 0.27]], [0.01, x < 0 ? 0.145 : 0.125, 0.01], skin, FIXED, BODY, 10);
  for (const [s, part] of [[-1, LEFT], [1, RIGHT]] as const) f.limb([[s * 0.17, 1.37, 0], [s * 0.33, 1.15, 0.06], [s * 0.42, 1.06, 0.2]], [0.06, 0.05, 0.04], W, CLOTH, part, 6).limb([[s * 0.41, 1.07, 0.19], [s * 0.4, 1.03, 0.27]], [0.034, 0.03], W, SKIN, part, 5);
  head(f, 1.58); return f.done();
}
/** Cross-legged on the mat, facing +z. */
export function seated() {
  const f = new Figure();
  for (const s of [-1, 1]) f.limb([[s * 0.1, 0.13, -0.02], [s * 0.38, 0.12, 0.2], [s * 0.1, 0.07, 0.34]], [0.11, 0.085, 0.05], W, CLOTH, BODY, 6);
  f.limb([[0, 0.02, -0.05], [0, 0.14, -0.05], [0, 0.36, -0.03], [0, 0.6, 0.01], [0, 0.69, 0.02]], [0.19, 0.2, 0.155, 0.175, 0.06], W, CLOTH, BODY, 9, 1.18);
  for (const [s, part] of [[-1, LEFT], [1, RIGHT]] as const) f.limb([[s * 0.17, 0.62, 0.01], [s * 0.27, 0.42, 0.1], [s * 0.17, 0.32, 0.32]], [0.06, 0.05, 0.036], W, CLOTH, part, 6).limb([[s * 0.17, 0.32, 0.31], [s * 0.14, 0.29, 0.42]], [0.034, 0.028], W, SKIN, part, 5);
  head(f, 0.85, 0.03); return f.done();
}

/** The long meal along x: mats, banana leaves, trays of rice, curries, fish and water, for `long` metres. */
export function longMeal(long: number) {
  const f = new Figure(), up = new Vector3(0, 1, 0), sets = Math.round(long / 1.25);
  const sheet = (x0: number, x1: number, z: number, y: number, c: V) => { for (const [x, w] of [[x0, -z], [x1, -z], [x1, z], [x0, -z], [x1, z], [x0, z]]) f.put(new Vector3(x, y, w), up, c, FIXED, BODY); };
  const dish = (x: number, z: number, r: number, c: V, food: V, high: number) => f.limb([[x, 0.03, z], [x, 0.07, z], [x, 0.075, z]], [r * 0.75, r, r * 0.9], c, FIXED, BODY, 12).limb([[x, 0.06, z], [x, 0.07 + high * 0.6, z], [x, 0.07 + high, z]], [r * 0.86, r * 0.6, 0.01], food, FIXED, BODY, 10);
  for (let i = 0; i < Math.round(long / 2.4); i++) { const x = i * 2.4 - long / 2, m = i % 3; sheet(x + 0.03, x + 2.37, 1.65, 0.015, m === 0 ? [0.66, 0.55, 0.36] : m === 1 ? [0.60, 0.49, 0.32] : [0.70, 0.60, 0.42]); }
  sheet(-long / 2, long / 2, 0.52, 0.025, [0.90, 0.88, 0.80]);
  for (let i = 0; i < sets; i++) {
    const x = (i + 0.5) * (long / sets) - long / 2, s = i % 2 ? 1 : -1;
    for (const d of [-1, 1]) for (const [a, b, c] of [[[-0.5, 0], [0, 0.17], [0, -0.17]], [[0.5, 0], [0, -0.17], [0, 0.17]]] as const) for (const [u, v] of [a, b, c]) f.put(new Vector3(x + u * 0.8 + d * 0.1, 0.032, d * 0.3 + v), up, [0.26, 0.44, 0.18], FIXED, BODY); // banana leaves
    dish(x, 0, 0.27, [0.72, 0.73, 0.74], [0.95, 0.93, 0.86], 0.15);
    dish(x + 0.4, 0.17 * s, 0.1, [0.85, 0.85, 0.84], [0.74, 0.36, 0.12], 0.035); dish(x + 0.4, -0.15 * s, 0.1, [0.85, 0.85, 0.84], [0.48, 0.24, 0.12], 0.035); dish(x - 0.4, 0.16 * s, 0.09, [0.85, 0.85, 0.84], [0.80, 0.62, 0.20], 0.03);
    f.limb([[x - 0.46, 0.09, -0.24 * s], [x - 0.36, 0.09, -0.2 * s], [x - 0.24, 0.09, -0.16 * s], [x - 0.17, 0.09, -0.13 * s]], [0.01, 0.045, 0.03, 0.045], [0.52, 0.34, 0.22], FIXED, BODY, 6); // grilled fish
    if (i % 3 === 0) f.limb([[x + 0.2, 0.03, 0.4 * s], [x + 0.2, 0.2, 0.4 * s], [x + 0.2, 0.3, 0.4 * s]], [0.07, 0.085, 0.04], [0.55, 0.72, 0.78], FIXED, BODY, 9);
  }
  return f.done();
}
/** Three big pots on stones, behind the meal. */
export function kitchen() {
  const f = new Figure();
  for (const [x, z, r] of [[0, 0, 0.5], [1.7, 0.4, 0.42], [-1.6, 0.5, 0.46]]) {
    for (let i = 0; i < 3; i++) { const a = i * 2.1; f.limb([[x + Math.cos(a) * r * 0.8, 0, z + Math.sin(a) * r * 0.8], [x + Math.cos(a) * r * 0.8, 0.14, z + Math.sin(a) * r * 0.8], [x + Math.cos(a) * r * 0.8, 0.22, z + Math.sin(a) * r * 0.8]], [0.14, 0.15, 0.02], [0.5, 0.48, 0.44], FIXED, BODY, 7); }
    f.limb([[x, 0.2, z], [x, 0.24, z], [x, 0.45, z], [x, 0.7, z], [x, 0.76, z]], [r * 0.6, r * 0.85, r, r * 0.95, r * 1.06], [0.33, 0.33, 0.35], FIXED, BODY, 14).limb([[x, 0.7, z], [x, 0.72, z]], [r * 0.95, 0.01], [0.78, 0.58, 0.28], FIXED, BODY, 14);
  }
  return f.done();
}
