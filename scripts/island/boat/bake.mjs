// Turns the downloaded sport fishing boat (source.json) into public/island/boat.bin.
// Run in a temp folder holding glb/scout.glb, with @gltf-transform/core, extensions, meshoptimizer and sharp installed:
// node bake.mjs <output folder>
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptSimplifier as Simplify } from "meshoptimizer";
import sharp from "sharp";
import fs from "fs";

await Simplify.ready;
const root = (await new NodeIO().registerExtensions(ALL_EXTENSIONS).read("glb/scout.glb")).getRoot(), GOAL = 7000;
const seen = new Map(), P = [], C = [], N = [], X = [], images = new Map();
for (const node of root.listNodes()) for (const prim of node.getMesh()?.listPrimitives() ?? []) {
  const m = prim.getMaterial(); if (/Trailer|Glass|Fire/.test(m.getName())) continue;
  const t = m.getBaseColorTexture(); if (!images.has(t)) images.set(t, await sharp(Buffer.from(t.getImage())).removeAlpha().raw().toBuffer({ resolveWithObject: true }));
  const { data, info } = images.get(t), A = prim.getAttribute("POSITION"), U = prim.getAttribute("TEXCOORD_0"), M = node.getWorldMatrix(), I = prim.getIndices()?.getArray() ?? Array.from({ length: A.getCount() }, (_, i) => i), v = [0, 0, 0], w = [0, 0];
  for (const i of I) {
    A.getElement(i, v); U.getElement(i, w); const q = [0, 1, 2].map((k) => M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k]), key = q.map((c) => Math.round(c * 1500)).join();
    let at = seen.get(key); if (at === undefined) { at = P.length / 3; seen.set(key, at); P.push(...q); C.push(0, 0, 0); N.push(0); }
    const x = Math.floor((((w[0] % 1) + 1) % 1) * (info.width - 1)), y = Math.floor((((w[1] % 1) + 1) % 1) * (info.height - 1)), o = (y * info.width + x) * info.channels; for (let k = 0; k < 3; k++) C[at * 3 + k] += data[o + k]; N[at]++; X.push(at);
  }
}
const pos = Float32Array.from(P), index = Uint32Array.from(X).filter((_, i, a) => { const t = i - (i % 3); return a[t] !== a[t + 1] && a[t + 1] !== a[t + 2] && a[t] !== a[t + 2]; });
const colours = Float32Array.from(C, (c, i) => c / N[Math.floor(i / 3)] / 255);
let [tri, error] = Simplify.simplifyWithAttributes(index, pos, 3, colours, 3, [0.25, 0.25, 0.25], null, GOAL * 3, 1, ["Prune"]);
if (tri.length > GOAL * 4) [tri, error] = Simplify.simplifySloppy(index, pos, 3, null, GOAL * 3, 1);
// Cut the skin along the waterline and the top of the blue band, so that the paint has clean edges
const cut = (tris, height) => { const out = [], mid = new Map(); const between = (a, b, t) => { const key = a < b ? `${a},${b}` : `${b},${a}`; if (!mid.has(key)) { mid.set(key, P2.length / 3); for (let k = 0; k < 3; k++) { P2.push(P2[a * 3 + k] + (P2[b * 3 + k] - P2[a * 3 + k]) * t); C2.push(C2[a * 3 + k] + (C2[b * 3 + k] - C2[a * 3 + k]) * t); } } return mid.get(key); };
  for (let t = 0; t < tris.length; t += 3) { const ids = [tris[t], tris[t + 1], tris[t + 2]], h = ids.map((i) => P2[i * 3 + 1] - height(P2[i * 3 + 2])), up = h.map((v) => v > 0), one = up.findIndex((u) => up.filter((w) => w === u).length === 1);
    if (up.every((u) => u === up[0])) { out.push(...ids); continue; } const [a, b, c] = [0, 1, 2].map((k) => ids[(one + k) % 3]), [x, y, z] = [0, 1, 2].map((k) => h[(one + k) % 3]), ab = between(a, b, x / (x - y)), ac = between(a, c, x / (x - z)); out.push(a, ab, ac, ab, b, c, ab, c, ac); }
  return out; };
const P2 = [...pos], C2 = [...colours], band = (z) => 0.52 + 0.012 * Math.max(0, z + 1) ** 2; tri = cut(cut([...tri], () => 0), band);
const face = [], around = new Map(); for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((q) => P2[tri[t + k] * 3 + q])), e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]); face.push([e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]); for (let k = 0; k < 3; k++) { const i = tri[t + k]; if (!around.has(i)) around.set(i, []); around.get(i).push(t / 3); } }
// How wide the hull is along its length: the blue goes only on the outside
const wide = new Float32Array(140); for (let i = 0; i < P2.length; i += 3) if (P2[i + 1] > 0 && P2[i + 1] < 0.7) { const at = Math.floor((P2[i + 2] + 3.4) * 20); for (let k = Math.max(0, at - 5); k <= Math.min(139, at + 5); k++) wide[k] = Math.max(wide[k], Math.abs(P2[i])); }
const unit = (n) => { const l = Math.hypot(...n) || 1; return n.map((v) => v / l); }, verts = new Map(), p = [], n = [], c = [], idx = [];
for (let t = 0; t < tri.length; t++) { // a corner is shared only by triangles that face nearly the same way and wear the same paint
  const first = t - (t % 3), i = tri[t], own = unit(face[first / 3]), sum = [0, 0, 0], [mx, my, mz] = [0, 1, 2].map((k) => (P2[tri[first] * 3 + k] + P2[tri[first + 1] * 3 + k] + P2[tri[first + 2] * 3 + k]) / 3);
  const outer = Math.abs(own[0]) > 0.3 && Math.sign(own[0]) === Math.sign(mx) && Math.abs(mx) > wide[Math.floor((mz + 3.4) * 20)] * 0.72 && mz > -2.95, paint = my < 0 ? 1 : outer && my < band(mz) ? 2 : 0;
  for (const f of around.get(i)) { const u = unit(face[f]); if (u[0] * own[0] + u[1] * own[1] + u[2] * own[2] > 0.72) for (let k = 0; k < 3; k++) sum[k] += face[f][k]; }
  const nn = unit(sum).map((v) => Math.round(v * 127)), key = `${i},${paint},${nn.map((v) => Math.round(v / 6))}`; let at = verts.get(key);
  if (at === undefined) {
    at = verts.size; verts.set(key, at); p.push(...[P2[i * 3], P2[i * 3 + 1] - 0.02, P2[i * 3 + 2], 1].map((v) => Math.round(v * 8000))); n.push(...nn, 0);
    let col = [0, 1, 2].map((k) => C2[i * 3 + k]); const bright = Math.max(...col), grey = bright - Math.min(...col) < 0.14;
    if (paint) col = paint === 1 ? [0.16, 0.10, 0.10] : [0.06, 0.15, 0.27]; else if (grey && bright > 0.42) col = [0.64, 0.67, 0.67].map((v) => v * Math.min(1, 0.62 + bright * 0.42)); // whites a little grey, so they sit in the scene
    c.push(...col.map((v) => Math.round(Math.min(1, v) * 255)), 255);
  }
  idx.push(at);
}
if (verts.size > 65535) throw new Error("too many corners");
fs.writeFileSync(`${process.argv[2] || "."}/boat.bin`, Buffer.concat([Uint32Array.of(verts.size, idx.length / 3), Int16Array.from(p), Int8Array.from(n), Uint8Array.from(c), Uint16Array.from(idx)].map((a) => Buffer.from(a.buffer))));
console.log("tris", idx.length / 3, "corners", verts.size, "error", error, "bytes", fs.statSync(`${process.argv[2] || "."}/boat.bin`).size);
