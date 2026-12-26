/* The dive at Baarah Corner. Animals and corals are real models and scans (sources: scripts/island/reef/sources.json), kept in reef.bin. */
import { BufferAttribute, BufferGeometry, Color, Matrix4, Quaternion, Vector3, type InstancedMesh, type Texture, type TextureLoader } from "three";

export type Model = BufferGeometry;
type Part = { name: string; level: number; verts: number; tris: number; p: number; n: number; c: number; u: number; i: number };

/** Reads the models: whole-number arrays with a small index in front. Every model is one unit long and faces +z. */
export async function loadModels(base: string, loader: TextureLoader) {
  const [picture, data] = await Promise.all([loader.loadAsync(`${base}/reef.webp`), fetch(`${base}/reef.bin`).then((r) => { if (!r.ok) throw new Error("reef"); return r.arrayBuffer(); })]);
  const head = new DataView(data).getUint32(0, true), parts: Part[] = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, head))), start = 4 + head, models = new Map<string, Model>();
  for (const m of parts) {
    const g = new BufferGeometry(), whole = new Int16Array(data, start + m.p, m.verts * 3);
    g.setAttribute("position", new BufferAttribute(Float32Array.from(whole, (v) => v / 60000), 3)); g.setAttribute("normal", new BufferAttribute(new Int8Array(data, start + m.n, m.verts * 4), 4, true));
    g.setAttribute("aCol", new BufferAttribute(new Uint8Array(data, start + m.c, m.verts * 4), 4, true)); g.setAttribute("uv", new BufferAttribute(new Uint16Array(data, start + m.u, m.verts * 2), 2, true));
    g.setIndex(new BufferAttribute(new Uint16Array(data, start + m.i, m.tris * 3), 1));
    models.set(m.name + m.level, g);
  }
  picture.flipY = false; picture.anisotropy = 4;
  return { models, picture: picture as Texture };
}

const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };

/** How much of the bottom is reef rock (1) rather than sand (0). */
export const rock = (x: number, z: number) => smooth(0.36, 0.56, noise(x / 11 + 3, z / 11 + 8) * 0.65 + noise(x / 4.6, z / 4.6 + 20) * 0.35 + smooth(-44, 10, x) * 0.12 + 0.05);
/** Height of the sea floor around the stop, in metres: a slope up toward the island with coral heads standing on it. */
export function floorAt(x: number, z: number) {
  const t = Math.min(1, Math.max(0, (14 - x) / 60)), r = rock(x, z);
  return -0.6 - 14 * t * t * (3 - 2 * t) + r * (0.7 + 2.6 * noise(x / 6.5 + 40, z / 6.5) + 0.7 * noise(x / 2.1, z / 2.1 + 9)) + (1 - r) * (Math.sin(x * 1.9 + noise(x / 3, z / 3) * 5) * 0.045 + noise(x / 5, z / 5) * 0.3);
}
export function seaFloor(phone: boolean) {
  const n = phone ? 96 : 140, size = 176, pos: number[] = [], nor: number[] = [], col: number[] = [], index: number[] = [], at = (i: number) => { const v = (i / n) * 2 - 1; return Math.sign(v) * (0.45 * Math.abs(v) + 0.55 * v * v) * (size / 2); };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = at(i) - 18, z = at(j), e = 0.25, d = new Vector3(floorAt(x - e, z) - floorAt(x + e, z), 2 * e, floorAt(x, z - e) - floorAt(x, z + e)).normalize(), hollow = floorAt(x, z) - (floorAt(x - 1.4, z) + floorAt(x + 1.4, z) + floorAt(x, z - 1.4) + floorAt(x, z + 1.4)) / 4;
    pos.push(x, floorAt(x, z), z); nor.push(d.x, d.y, d.z); col.push(rock(x, z), Math.min(1, Math.max(0, 0.5 + hollow * 0.6)), 0, 1);
    if (i < n && j < n) { const a = j * (n + 1) + i; index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute("aCol", new BufferAttribute(new Float32Array(col), 4)); g.setAttribute("uv", new BufferAttribute(new Float32Array((n + 1) ** 2 * 2), 2)); g.setIndex(index);
  return g;
}

const CORALS: { name: string; size: [number, number]; sink: number; tints: string[]; likes: (x: number) => number }[] = [
  { name: "branch", size: [1.1, 2.4], sink: 0.30, tints: ["#e8bd84", "#c4cf86", "#8fb0d8", "#f0d3a2", "#d9a0bd"], likes: (x) => 0.6 + smooth(-20, 10, x) },
  { name: "table", size: [1.3, 2.7], sink: 0.24, tints: ["#dcae74", "#c9a566", "#b2c087", "#d3a9c4"], likes: (x) => 0.3 + smooth(-14, 14, x) },
  { name: "finger", size: [0.8, 1.7], sink: 0.24, tints: ["#f0bf84", "#d2ca80", "#bf9be0", "#ee9f88"], likes: () => 0.9 },
  { name: "cauliflower", size: [0.6, 1.3], sink: 0.32, tints: ["#f2a094", "#e6bd84", "#dd8db0", "#d8b870"], likes: () => 1 },
  { name: "brain", size: [0.7, 2], sink: 0.24, tints: ["#b9a463", "#8f9a5c", "#c2a878", "#a08a62"], likes: (x) => 1.1 - 0.5 * smooth(-10, 20, x) },
  { name: "lobed", size: [0.8, 1.6], sink: 0.2, tints: ["#ffffff", "#f3e2c4", "#e8d6b0"], likes: () => 0.8 },
  { name: "leaf", size: [0.9, 1.8], sink: 0.24, tints: ["#a98d6b", "#94a078", "#b58f86"], likes: (x) => 1.2 - smooth(-24, 6, x) },
];

/** Where each coral stands: crowded on the coral heads, in patches of the same kind, detailed ones only near the camera. */
export function plantCorals(density: number, narrow: number, random: () => number, at: Vector3, eye: Vector3) {
  const near = Math.round(185 * density), far = Math.round(430 * density), tiny = Math.round(760 * density), thickets = Math.round(760 * density), sets = new Map<string, { m: Matrix4; c: Color }[]>(), taken: [number, number, number][] = []; let a = 0, b = 0, t = 0, g = 0;
  // Thickets: patches of one kind growing into each other, the way staghorn and table corals cover a healthy reef
  const patches = Array.from({ length: 400 }, () => [eye.x + 7 + random() ** 1.7 * 58, eye.z - 2 + (random() - 0.5) * 66 * narrow] as const).filter(([x, z]) => rock(x, z) > 0.6).slice(0, 58).map(([x, z], i) => ({ x, z, r: 1.7 + random() * 2.4, kind: CORALS[[0, 1, 2, 0, 3, 5, 1, 2][i % 8]], tint: Math.floor(random() * 4), left: 13 + Math.floor(random() * 9) }));
  for (let i = 0; i < 90000 && (a < near || b < far || t < tiny || g < thickets); i++) {
    const turn = i % 4, small = turn === 2, close = turn === 0, patch = turn === 3 ? patches[Math.floor(random() * patches.length)] : undefined; if (turn === 3 && (!patch || patch.left < 1 || g >= thickets)) continue;
    const spin = random() * 6.28, out = Math.sqrt(random()) * (patch?.r ?? 0), x = patch ? patch.x + Math.cos(spin) * out : close ? eye.x + 5 + random() * 20 : small ? eye.x + 5 + random() ** 1.7 * 46 : -30 + random() ** 0.9 * 62, z = patch ? patch.z + Math.sin(spin) * out : eye.z - 1 + (random() - 0.5) * (close ? 36 : small ? 48 : 104) * narrow, d = Math.hypot(x - eye.x, z - eye.z), level = small ? (d < 15 ? 1 : 2) : d < 19 ? 0 : d < 31 ? 1 : 2;
    if (d < 6 || (patch ? rock(x, z) < 0.3 : random() > rock(x, z) * 1.35 - 0.08) || (patch ? false : small ? t >= tiny : level ? b >= far || d < 19 : a >= near)) continue;
    const kind = patch?.kind ?? CORALS.filter((k) => !small || k.name === "cauliflower" || k.name === "lobed" || k.name === "finger" || k.name === "brain").map((k) => ({ k, s: k.likes(x + 14) * (0.2 + noise(x / 5 + k.name.length * 31, z / 5 + k.name.charCodeAt(1) * 1.7) ** 2 * 2.2) * (0.7 + random() * 0.6) })).sort((p, q) => q.s - p.s)[0].k, s = small ? 0.24 + random() * 0.38 : (kind.size[0] + random() ** 1.7 * (kind.size[1] - kind.size[0])) * (patch ? 0.95 : 1.05);
    if (taken.some(([u, v, w]) => Math.hypot(u - x, v - z) < (w + s) * (patch ? 0.17 : small ? 0.24 : 0.28))) continue;
    if (patch) { patch.left--; g++; }
    taken.push([x, z, s]); if (small) t++; else if (!patch) { if (level) b++; else a++; }
    const e = 0.4, up = new Vector3(floorAt(x - e, z) - floorAt(x + e, z), 2 * e, floorAt(x, z - e) - floorAt(x, z + e)).normalize().lerp(new Vector3(0, 1, 0), 0.55).normalize();
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), random() * 6.28)), key = kind.name + level;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key)!.push({ m: new Matrix4().compose(new Vector3(x, floorAt(x, z) + kind.sink * s, z).add(at), q, new Vector3(s, s * (0.85 + random() * 0.35), s)), c: new Color(kind.tints[patch ? patch.tint % kind.tints.length : Math.floor(random() * kind.tints.length)]).convertLinearToSRGB().multiplyScalar(0.92 + random() * 0.32) });
  }
  return sets;
}

export type Swimmer = { mesh: InstancedMesh; size: number; centre: [number, number]; r: [number, number]; high: number; speed: number; phase: number };
const spot = (s: Swimmer, t: number) => { const a = s.phase + t * s.speed, x = s.centre[0] + Math.cos(a) * s.r[0], z = s.centre[1] + Math.sin(a) * s.r[1]; return new Vector3(x, Math.max(s.high + Math.sin(a * 2 + s.phase) * 0.7, floorAt(x, z) + s.size * 0.42), z); };
/** Moves an animal along its loop, nose first, leaning into the turn. */
export function swim(s: Swimmer, time: number, at: Vector3) {
  const p = spot(s, time), step = 0.35 / Math.abs(s.speed) / 12, ahead = spot(s, time + step).sub(p).normalize(), later = spot(s, time + step * 3).sub(spot(s, time + step * 2)).normalize(), turn = ahead.x * later.z - ahead.z * later.x;
  const right = new Vector3(0, 1, 0).cross(ahead).normalize(), up = ahead.clone().cross(right).addScaledVector(right, Math.max(-0.6, Math.min(0.6, turn * -3))).normalize(), side = up.clone().cross(ahead).normalize();
  s.mesh.setMatrixAt(0, new Matrix4().makeBasis(side, up, ahead).scale(new Vector3(s.size, s.size, s.size)).setPosition(p.add(at))); s.mesh.instanceMatrix.needsUpdate = true;
}
