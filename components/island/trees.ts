/* Leafy trees for the part of the island near the camera. Each crown is a cloud of leaf cards around a dark core,
   shaded as one rounded mass. Trees further away use the simple crowns in shapes.ts. */
import { BufferAttribute, BufferGeometry, CanvasTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, TextureLoader, Vector3 } from "three";

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const random = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** Left half: a clump of leaves. Right half: one palm frond, tip at the top. Red is brightness, alpha the outline. */
export function leafPicture() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512;
  const g = c.getContext("2d")!, r = random(17);
  const leaf = (x: number, y: number, a: number, long: number, wide: number, tone: number) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = `rgb(${tone},${tone},${tone})`;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(long * 0.45, -wide, long, 0); g.quadraticCurveTo(long * 0.45, wide, 0, 0); g.fill();
    g.strokeStyle = `rgb(${tone + 26},${tone + 26},${tone + 26})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(long * 0.9, 0); g.stroke();
    g.restore();
  };
  for (let i = 0; i < 230; i++) { // from the back to the front: darker to lighter
    const a = r() * 6.283, d = Math.sqrt(r()) * 176 * (0.82 + 0.18 * Math.sin(a * 5 + 1)), front = i / 230;
    leaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + (r() - 0.5) * 1.9, 40 + r() * 30, 9 + r() * 6, Math.round(92 + front * 98 + r() * 34));
  }
  g.strokeStyle = "rgb(190,190,190)"; g.lineWidth = 7; g.beginPath(); g.moveTo(768, 506); g.lineTo(768, 20); g.stroke();
  for (let i = 0; i < 62; i++) { const t = i / 61, y = 492 - t * 470, long = 205 * Math.pow(Math.sin(Math.PI * (0.10 + t * 0.86)), 0.7); for (const s of [-1, 1]) leaf(768, y, s > 0 ? -0.62 - t * 0.35 : Math.PI + 0.62 + t * 0.35, long * (0.84 + r() * 0.2), 5.2, Math.round(104 + r() * 104)); }
  const t = new CanvasTexture(c); t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 4;
  return t;
}

/** aLeaf: which half of the picture (0 clump, 1 frond), 2 for the dark core and 3 for bark. */
class Build {
  p: number[] = []; n: number[] = []; uv: number[] = []; k: number[] = [];
  corner(p: Vector3, n: Vector3, u: number, v: number, kind: number) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.k.push(kind); }
  quad(a: Vector3[], n: Vector3[], uv: number[][], kind: number) { for (const i of [0, 1, 2, 0, 2, 3]) this.corner(a[i], n[i], uv[i][0], uv[i][1], kind); }
  tube(path: Vector3[], radius: number[], sides: number) {
    const ring = (i: number) => Array.from({ length: sides }, (_, s) => { const a = (s / sides) * 6.283; return new Vector3(Math.cos(a), 0, Math.sin(a)); }).map((d) => ({ p: path[i].clone().addScaledVector(d, radius[i]), d }));
    for (let i = 1; i < path.length; i++) { const a = ring(i - 1), b = ring(i); for (let s = 0; s < sides; s++) { const t = (s + 1) % sides; this.quad([a[s].p, a[t].p, b[t].p, b[s].p], [a[s].d, a[t].d, b[t].d, b[s].d], [[s, i - 1], [s + 1, i - 1], [s + 1, i], [s, i]], 3); } }
  }
  done() {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(this.uv), 2)); g.setAttribute("aLeaf", new BufferAttribute(new Float32Array(this.k), 1));
    return g;
  }
}
type Lobe = [x: number, y: number, z: number, wide: number, high: number];
const SHAPES: { trunk: number; lobes: Lobe[] }[] = [
  { trunk: 2.6, lobes: [[0, 5.2, 0, 3.6, 2.5], [2.5, 4.0, 0.7, 2.4, 1.8], [-2.2, 4.1, 1.5, 2.5, 1.8], [-0.7, 3.9, -2.5, 2.5, 1.8]] }, // broad and round
  { trunk: 3, lobes: [[0, 4.6, 0, 3.1, 2.4], [0.5, 7.2, 0.3, 2.3, 2.1], [-1.6, 5.3, -1.1, 2.0, 1.7], [1.7, 5.0, -1.2, 1.9, 1.6]] }, // tall
  { trunk: 3.6, lobes: [[0, 5.7, 0, 4.6, 1.25], [1.4, 4.2, 1.5, 3.4, 0.95], [-0.5, 7.1, -0.4, 2.7, 1.0]] }, // flat tiers, like sea almond
  { trunk: 1.4, lobes: [[1.5, 2.9, 0.8, 2.6, 2.0], [-1.6, 3.2, 0.5, 2.6, 2.2], [0.1, 3.6, -1.7, 2.6, 2.2], [0.1, 2.3, 2.3, 2.0, 1.5]] }, // bushy
];

/** Mangroves: low and wide, with a thicket of roots. Last in the list, so ordinary trees use the ones before it. */
SHAPES.push({ trunk: 1.6, lobes: [[1.7, 2.7, 0.6, 2.9, 1.6], [-1.8, 2.9, 0.4, 2.8, 1.7], [0, 3.3, -1.7, 2.8, 1.6], [0.2, 2.4, 2.2, 2.5, 1.3]] });
export const KINDS = SHAPES.length, MANGROVE = KINDS - 1, PALM = KINDS;

/** `far` builds the light version for the distance: the same outline from a few large clumps. */
export function leafyTree(kind: number, cards: number, far = false) {
  const b = new Build(), r = random(31 + kind * 7), { trunk, lobes } = SHAPES[kind], total = lobes.reduce((s, l) => s + l[3] * l[3], 0), middle = new Vector3(0, trunk + 1.2, 0);
  if (!far) b.tube([new Vector3(0.1, -0.3, 0), new Vector3(0, trunk * 0.6, 0.12), new Vector3(0.1, trunk + 1.2, 0)], [0.42, 0.26, 0.18], 5);
  for (const [x, y, z, w, h] of lobes) {
    const at = new Vector3(x, y, z), n = Math.max(far ? 1 : 5, Math.round((cards * w * w) / total));
    for (let i = 0; i < n; i++) {
      const v = far ? 0.92 - ((i + 0.5) / n) * 1.35 : 1 - ((i + 0.5) / n) * 1.62, a = i * 2.39996 + r() * 0.5, s = Math.sqrt(Math.max(0, 1 - v * v)), out = new Vector3(Math.cos(a) * s, v, Math.sin(a) * s);
      const p = at.clone().add(new Vector3(out.x * w * (far ? 0.68 : 0.8), out.y * h * (far ? 0.70 : 0.8), out.z * w * (far ? 0.68 : 0.8)));
      // Cards lie roughly along the surface, tipped at random so edges stay ragged from every side
      const face = out.clone().add(new Vector3((r() - 0.5) * 1.1, 0.35 + (r() - 0.5) * 0.7, (r() - 0.5) * 1.1)).normalize(), u = new Vector3(0, 1, 0).cross(face).normalize(), up = face.clone().cross(u), spin = r() * 6.283, size = (1.25 + r() * 0.5) * (0.62 + w * 0.16) * (far ? 1.5 : 1);
      const e = u.clone().multiplyScalar(Math.cos(spin)).addScaledVector(up, Math.sin(spin)).multiplyScalar(size), f = u.multiplyScalar(-Math.sin(spin)).addScaledVector(up, Math.cos(spin)).multiplyScalar(size);
      const corners = [p.clone().sub(e).sub(f), p.clone().add(e).sub(f), p.clone().add(e).add(f), p.clone().sub(e).add(f)];
      b.quad(corners, corners.map((q) => q.clone().sub(at).normalize().multiplyScalar(0.75).add(q.clone().sub(middle).normalize().multiplyScalar(0.5)).add(new Vector3(0, 0.12, 0)).normalize()), [[0.02, 0.03], [0.48, 0.03], [0.48, 0.97], [0.02, 0.97]], 0);
    }
    if (far) continue;
    const ring = (v: number) => Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * 6.283, s = Math.sqrt(1 - v * v) * 0.68; return new Vector3(x + Math.cos(a) * w * s, y + v * h * 0.68, z + Math.sin(a) * w * s); }), low = ring(-0.6), high = ring(0.35), top = new Vector3(x, y + h * 0.66, z), nn = (q: Vector3) => q.clone().sub(at).normalize();
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; b.quad([low[i], high[i], high[j], low[j]], [low[i], high[i], high[j], low[j]].map(nn), [[0, 0], [0, 0], [0, 0], [0, 0]], 2); for (const q of [high[i], top, high[j]]) b.corner(q, nn(q), 0, 0, 2); }
  }
  if (far) { // one dark, rounded heart behind the clumps
    const wide = Math.max(...lobes.map((l) => Math.hypot(l[0], l[2]) + l[3])) * 0.60, high = Math.max(...lobes.map((l) => l[1] + l[4])) * 0.80, low = Math.min(...lobes.map((l) => l[1] - l[4])), at = new Vector3(0, (high + low) / 2, 0), ring = (y: number, w: number) => Array.from({ length: 6 }, (_, i) => new Vector3(Math.cos((i / 6) * 6.283) * w, y, Math.sin((i / 6) * 6.283) * w)), a = ring(low, wide * 0.7), c = ring(mix(low, high, 0.55), wide), top = new Vector3(0, high, 0), nn = (q: Vector3) => q.clone().sub(at).normalize();
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; b.quad([a[i], c[i], c[j], a[j]], [a[i], c[i], c[j], a[j]].map(nn), [[0, 0], [0, 0], [0, 0], [0, 0]], 2); for (const q of [c[i], top, c[j]]) b.corner(q, nn(q), 0, 0, 2); }
  } else if (kind === MANGROVE) for (let i = 0; i < 9; i++) { // arching roots
    const a = i * 2.4, l = 2 + (i % 3) * 0.75, x = Math.cos(a), z = Math.sin(a);
    b.tube([new Vector3(x * 0.2, 2 - (i % 3) * 0.3, z * 0.2), new Vector3(x * l * 0.62, 1.35, z * l * 0.62), new Vector3(x * l, -0.6, z * l)], [0.11, 0.09, 0.07], 3);
  }
  return b.done();
}

export function leafyPalm(fronds: number, far = false) {
  const b = new Build(), r = random(77), head = new Vector3(1.5, 9.2, 0.2);
  if (far) b.tube([new Vector3(0, -0.3, 0), head], [0.3, 0.17], 3); else b.tube([new Vector3(0, -0.3, 0), new Vector3(0.12, 1, 0), new Vector3(0.45, 4.2, 0.08), new Vector3(0.95, 7, 0.15), head], [0.42, 0.25, 0.2, 0.17, 0.15], 6);
  for (let i = 0; i < fronds; i++) {
    // Young fronds stand up in the middle, older ones arch out and hang, and the last few are dry
    const a = i * 2.39996, young = 1 - i / fronds, dry = !far && i >= fronds - 2, long = (dry ? 2.3 : 3.8) + r() * 1.1, rise = dry ? -0.4 : 0.12 + young * 1.55 + (r() - 0.5) * 0.24, dir = new Vector3(Math.cos(a), 0, Math.sin(a)), side = new Vector3(-dir.z, 0, dir.x), n = far ? 2 : 3;
    const at = (t: number) => head.clone().addScaledVector(dir, long * t * (1 - 0.16 * t)).add(new Vector3(0, long * (rise * t * 0.62 - (0.60 + 0.30 * (1 - young)) * t * t), 0));
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) { // two halves folded along the stem
      const t0 = k / n, t1 = (k + 1) / n, p0 = at(t0), p1 = at(t1), w = 0.95, edge = (p: Vector3) => p.clone().addScaledVector(side, s * w).add(new Vector3(0, -0.36, 0)), nn = new Vector3(dir.x * 0.25 + side.x * s * 0.45, 1, dir.z * 0.25 + side.z * s * 0.45).normalize();
      b.quad([p0, edge(p0), edge(p1), p1], [nn, nn, nn, nn], [[0.75, 0.01 + t0 * 0.98], [0.75 + s * 0.23, 0.01 + t0 * 0.98], [0.75 + s * 0.23, 0.01 + t1 * 0.98], [0.75, 0.01 + t1 * 0.98]], dry ? 1.3 : 1);
    }
  }
  return b.done();
}

/** The coconut palm: a real model (scripts/island/palm/source.json), detailed and light, with its crown where leafyPalm has it. aLeaf: 1 frond, 2 nut, 2.2 and 2.4 stalks, 3 trunk. */
export async function realPalm(base: string) {
  const [data, picture] = await Promise.all([fetch(`${base}/palm.bin`).then((r) => { if (!r.ok) throw new Error("palm"); return r.arrayBuffer(); }), new TextureLoader().loadAsync(`${base}/palm.webp`)]);
  let at = 0; const next = (bytes: number) => { const from = at; at += Math.ceil(bytes / 4) * 4; return from; };
  const read = () => {
    const [corners, tris] = new Uint32Array(data, next(8), 2), g = new BufferGeometry(), p = new Int16Array(data, next(corners * 8), corners * 4), n = new Int8Array(data, next(corners * 4), corners * 4), uv = new Float32Array(data, next(corners * 8), corners * 2), kind = new Uint8Array(data, next(corners), corners), index = new Uint16Array(data, next(tris * 6), tris * 3);
    g.setAttribute("position", new BufferAttribute(Float32Array.from({ length: corners * 3 }, (_, i) => p[Math.floor(i / 3) * 4 + (i % 3)] / 2000), 3)); g.setAttribute("normal", new BufferAttribute(n, 4, true)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setAttribute("aLeaf", new BufferAttribute(Float32Array.from(kind, (v) => v / 50), 1)); g.setIndex(new BufferAttribute(index, 1)); return g;
  }, shape = read(), far = read();
  picture.flipY = false; picture.wrapS = picture.wrapT = RepeatWrapping; picture.minFilter = LinearMipmapLinearFilter; picture.anisotropy = 4;
  return { shape, far, picture };
}

/** Frangipani, pandanus and banana (scripts/island/plants/): real models in a detailed and a light version. Kinds follow PALM. */
export const PLANTS = ["frangipani", "pandanus", "banana"] as const;
type PlantPart = { name: string; corners: number; tris: number; p: number; n: number; c: number; t: number; i: number };
export async function realPlants(base: string) {
  const [data, picture] = await Promise.all([fetch(`${base}/plants.bin`).then((r) => { if (!r.ok) throw new Error("plants"); return r.arrayBuffer(); }), new TextureLoader().loadAsync(`${base}/banana.webp`)]);
  const head = new DataView(data).getUint32(0, true), start = 4 + head, shapes = new Map<string, BufferGeometry>();
  for (const m of JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, head))) as PlantPart[]) {
    const g = new BufferGeometry(), p = new Int16Array(data, start + m.p, m.corners * 4), c = new Uint8Array(data, start + m.c, m.corners * 4);
    g.setAttribute("position", new BufferAttribute(Float32Array.from({ length: m.corners * 3 }, (_, i) => p[Math.floor(i / 3) * 4 + (i % 3)] / 3000), 3)); g.setAttribute("normal", new BufferAttribute(new Int8Array(data, start + m.n, m.corners * 4), 4, true));
    g.setAttribute("aCol", new BufferAttribute(c, 4, true)); g.setAttribute("aLeaf", new BufferAttribute(Float32Array.from({ length: m.corners }, (_, i) => c[i * 4 + 3] / 50), 1));
    g.setAttribute("uv", m.t < 0 ? new BufferAttribute(new Float32Array(m.corners * 2), 2) : new BufferAttribute(new Uint16Array(data, start + m.t, m.corners * 2), 2, true)); g.setIndex(new BufferAttribute(new Uint16Array(data, start + m.i, m.tris * 3), 1));
    shapes.set(m.name, g);
  }
  picture.flipY = false; picture.minFilter = LinearMipmapLinearFilter; picture.anisotropy = 4;
  return { shapes, picture };
}
