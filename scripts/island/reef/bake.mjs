// Turns the downloaded sea animals and corals (sources.json) into public/island/reef.bin and reef.webp.
// Run in a temp folder holding glb/<id>.glb, with @gltf-transform/core, extensions, meshoptimizer and sharp installed:
// node bake.mjs <output folder>
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptSimplifier as Simplify } from "meshoptimizer";
import sharp from "sharp";
import fs from "fs";

await Simplify.ready;
const OUT = process.argv[2] || ".", io = new NodeIO().registerExtensions(ALL_EXTENSIONS), TILE = 512;
/** turn: how the source axes map to right, up and forward. tile: place in the texture; without one, colours are kept per corner. */
const MODELS = {
  shark: { id: "7321bcd1", tris: [3600], turn: (x, y, z) => [x, y, z], tile: 0, all: true },
  manta: { id: "7632eca5", tris: [3600], turn: (x, y, z) => [-x, -z, -y] },
  turtle: { id: "bd6c9327", tris: [6500], turn: (x, y, z) => [x, y, z], tile: 1, all: true },
  snapper: { id: "fcd035d6", tris: [800, 220], turn: (x, y, z) => [z, y, -x], tile: 2, side: true },
  butterfly: { id: "f96d04dc", tris: [900], turn: (x, y, z) => [z, y, -x], tile: 3 },
  surgeon: { id: "5d3bbc2a", tris: [600], turn: (x, y, z) => { const c = Math.cos(0.36), s = Math.sin(0.36); return [z, x * s + y * c, -(x * c - y * s)]; }, tile: 4 },
  branch: { id: "a45268ba", tris: [5000, 900, 260], turn: (x, y, z) => [x, y, z] },
  cauliflower: { id: "ec6c9d4d", tris: [3200, 560, 170], turn: (x, y, z) => [x, y, z] },
  brain: { id: "526ede8a", tris: [2400, 360, 110], turn: (x, y, z) => [x, y, z] },
  leaf: { id: "fcb22179", tris: [2400, 480, 170], turn: (x, y, z) => [x, y, z] },
  lobed: { id: "3bacf518", tris: [3200, 580, 180], turn: (x, y, z) => [x, y, z], all: true },
  finger: { id: "3b0705ef", tris: [4200, 800, 230], turn: (x, y, z) => [x, y, z], above: -0.24 },
  table: { id: "5e8f3939", tris: [5000, 900, 260], turn: (x, y, z) => [x, y, z], above: -0.2 },
};
const pictures = [], records = [], blobs = [];
let offset = 0;
const push = (typed) => { const b = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), pad = (4 - (b.length % 4)) % 4, at = offset; blobs.push(b, Buffer.alloc(pad)); offset += b.length + pad; return at; };

for (const [name, m] of Object.entries(MODELS)) {
  const root = (await io.read(`glb/${m.id}.glb`)).getRoot(), parts = [];
  for (const node of root.listNodes()) for (const prim of node.getMesh()?.listPrimitives() ?? []) {
    if (prim.getMode() !== 4) continue;
    const P = prim.getAttribute("POSITION"), U = prim.getAttribute("TEXCOORD_0"), I = prim.getIndices(), M = node.getWorldMatrix(), pos = [], uv = [], v = [0, 0, 0], w = [0, 0];
    for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); pos.push(m.turn(...[0, 1, 2].map((k) => M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k]))); if (U) U.getElement(i, w); uv.push([w[0], w[1]]); }
    parts.push({ material: prim.getMaterial(), pos, uv, index: I ? [...I.getArray()] : pos.map((_, i) => i) });
  }
  // Museum stands, labels and colour cards are separate materials: keep the biggest one, or everything textured
  const weight = new Map(); for (const p of parts) weight.set(p.material, (weight.get(p.material) ?? 0) + p.index.length);
  const main = [...weight].sort((a, b) => b[1] - a[1])[0][0], used = parts.filter((p) => (m.all ? p.material?.getBaseColorTexture() : p.material === main) && p.index.length > 60);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of used) for (const i of p.index) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p.pos[i][k]); hi[k] = Math.max(hi[k], p.pos[i][k]); }
  const size = Math.max(...hi.map((h, k) => h - lo[k])), norm = (q) => q.map((c, k) => (c - (lo[k] + hi[k]) / 2) / size);
  const images = new Map(); for (const p of used) { const t = p.material?.getBaseColorTexture(); if (t && !images.has(t)) images.set(t, await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true })); }
  const colourAt = (p, uv) => { const im = images.get(p.material?.getBaseColorTexture()); if (!im) return [255, 255, 255]; const { width: W, height: H, channels: C } = im.info, x = Math.floor((((uv[0] % 1) + 1) % 1) * (W - 1)), y = Math.floor((((uv[1] % 1) + 1) % 1) * (H - 1)), o = (y * W + x) * C; return [im.data[o], im.data[o + 1], im.data[o + 2]]; };

  if (m.side) { // photograph the detailed fish from the side; the light version wears that picture
    const w = TILE, img = new Float32Array(w * w * 3), depth = new Float32Array(w * w).fill(-9), px = (q) => [(q[2] * 0.96 + 0.5) * w, (0.5 - q[1] * 0.96) * w];
    for (const p of used) for (let t = 0; t < p.index.length; t += 3) { const id = [p.index[t], p.index[t + 1], p.index[t + 2]], q = id.map((i) => norm(p.pos[i])), s = q.map(px), area = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (s[1][1] - s[0][1]); if (!area) continue;
      for (let y = Math.max(0, Math.floor(Math.min(...s.map((a) => a[1])))); y <= Math.min(w - 1, Math.max(...s.map((a) => a[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(...s.map((a) => a[0])))); x <= Math.min(w - 1, Math.max(...s.map((a) => a[0]))); x++) { const cx = x + 0.5, cy = y + 0.5, b = ((cx - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (cy - s[0][1])) / area, c = ((s[1][0] - s[0][0]) * (cy - s[0][1]) - (cx - s[0][0]) * (s[1][1] - s[0][1])) / area, a = 1 - b - c; if (a < -0.02 || b < -0.02 || c < -0.02) continue; const z = a * q[0][0] + b * q[1][0] + c * q[2][0], o = y * w + x; if (z <= depth[o]) continue; depth[o] = z; const col = colourAt(p, [0, 1].map((k) => a * p.uv[id[0]][k] + b * p.uv[id[1]][k] + c * p.uv[id[2]][k])); for (let k = 0; k < 3; k++) img[o * 3 + k] = col[k]; } }
    let filled = depth.map((d) => (d > -9 ? 1 : 0)); for (let pass = 0; pass < 40; pass++) { const next = filled.slice(); for (let y = 1; y < w - 1; y++) for (let x = 1; x < w - 1; x++) { const o = y * w + x; if (filled[o]) continue; for (const d of [-1, 1, -w, w]) if (filled[o + d]) { for (let k = 0; k < 3; k++) img[o * 3 + k] = img[(o + d) * 3 + k]; next[o] = 1; break; } } filled = next; }
    pictures.push({ tile: m.tile, data: await sharp(Buffer.from(img.map((v) => Math.min(255, v * 1.12))), { raw: { width: w, height: w, channels: 3 } }).png().toBuffer() });
  } else if (m.tile !== undefined) { const t = main.getBaseColorTexture(); const raw = await sharp(Buffer.from(t.getImage())).resize(TILE, TILE, { fit: "fill" }).removeAlpha().raw().toBuffer();
    // The model is an orange copperband, which doesn't live here. Yellow, white and black is how most Maldivian butterflyfish look
    if (name === "butterfly") for (let o = 0; o < raw.length; o += 3) { const [r, g, bl] = [raw[o], raw[o + 1], raw[o + 2]]; if (r > 120 && r - bl > 70) { raw[o] = Math.min(255, r * 1.02); raw[o + 1] = Math.max(g, r * 0.84); raw[o + 2] = bl * 0.6; } }
    pictures.push({ tile: m.tile, data: await sharp(raw, { raw: { width: TILE, height: TILE, channels: 3 } }).png().toBuffer() }); }

  // One skin: corners at the same place are joined (and, for textured models, the same spot in the picture)
  const seen = new Map(), P = [], U = [], C = [], N = [], X = [], keepUv = m.tile !== undefined && !m.side;
  for (const p of used) for (const i of p.index) { const q = norm(p.pos[i]), key = q.map((v) => Math.round(v * 6000)).join() + (keepUv ? `,${p.uv[i].map((v) => Math.round(v * 2000))}` : ""); let at = seen.get(key); if (at === undefined) { at = P.length / 3; seen.set(key, at); P.push(...q); U.push(...p.uv[i]); C.push(0, 0, 0); N.push(0); } const c = colourAt(p, p.uv[i]); for (let k = 0; k < 3; k++) C[at * 3 + k] += c[k]; N[at]++; X.push(at); }
  let index = Uint32Array.from(X); const pos = Float32Array.from(P);
  if (m.above) index = index.filter((_, i) => { const t = i - (i % 3); return [0, 1, 2].every((k) => pos[X[t + k] * 3 + 1] > m.above); });
  index = index.filter((_, i, a) => { const t = i - (i % 3); return a[t] !== a[t + 1] && a[t + 1] !== a[t + 2] && a[t] !== a[t + 2]; });
  m.tris.forEach((goal, level) => {
    let tri = index;
    if (index.length > goal * 3) { [tri] = keepUv ? Simplify.simplifyWithAttributes(index, pos, 3, Float32Array.from(U), 2, [0.6, 0.6], null, goal * 3, 1, []) : Simplify.simplify(index, pos, 3, goal * 3, 1, []); if (tri.length > goal * 3.9) [tri] = Simplify.simplifySloppy(index, pos, 3, null, goal * 3, 1); }
    const map = new Map(), order = []; const idx = Uint16Array.from(tri, (i) => { if (!map.has(i)) { map.set(i, order.length); order.push(i); } return map.get(i); });
    const n = new Float32Array(order.length * 3); for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [tri[t], tri[t + 1], tri[t + 2]].map((i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]), e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) n[idx[t + q] * 3 + k] += x[k]; }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; for (let k = 0; k < 3; k++) n[i + k] /= l; }
    const T = m.tile ?? 5, tx = T % 3, ty = Math.floor(T / 3), inTile = (u, v) => [(tx + 0.008 + u * 0.984) / 3, (ty + 0.008 + v * 0.984) / 2], wrap = (v) => { const f = v - Math.floor(v); return f === 0 && v > 0 ? 1 : f; };
    records.push({ name, level, verts: order.length, tris: tri.length / 3,
      p: push(Int16Array.from(order.flatMap((i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]].map((v) => Math.round(v * 60000))))),
      n: push(Int8Array.from(order.flatMap((_, i) => [n[i * 3], n[i * 3 + 1], n[i * 3 + 2], 0].map((v) => Math.round(v * 127))))),
      c: push(Uint8Array.from(order.flatMap((i) => (m.tile !== undefined || !images.size ? [255, 255, 255, 255] : [...[0, 1, 2].map((k) => Math.round(C[i * 3 + k] / N[i])), 255])))),
      u: push(Uint16Array.from(order.flatMap((i) => (m.side ? inTile(pos[i * 3 + 2] * 0.96 + 0.5, 0.5 - pos[i * 3 + 1] * 0.96) : m.tile !== undefined ? inTile(wrap(U[i * 2]), wrap(U[i * 2 + 1])) : inTile(0.5, 0.5)).map((v) => Math.round(v * 65535))))),
      i: push(idx) });
    console.log(name, level, "tris", tri.length / 3, "corners", order.length);
  });
}
const head = Buffer.from(JSON.stringify(records)), room = Buffer.alloc(4 + Math.ceil(head.length / 4) * 4, " "); room.writeUInt32LE(room.length - 4, 0); head.copy(room, 4);
fs.writeFileSync(`${OUT}/reef.bin`, Buffer.concat([room, ...blobs]));
await sharp({ create: { width: TILE * 3, height: TILE * 2, channels: 3, background: "#fff" } }).composite(pictures.map(({ tile, data }) => ({ input: data, left: (tile % 3) * TILE, top: Math.floor(tile / 3) * TILE }))).webp({ quality: 82 }).toFile(`${OUT}/reef.webp`);
