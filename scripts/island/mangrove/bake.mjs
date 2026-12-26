// Turns the downloaded mangrove (source.json) into public/island/mangrove.bin and mangrove.webp.
// Run in a temp folder holding glb/mangrove.glb, with @gltf-transform/core, extensions, meshoptimizer and sharp installed:
// node bake.mjs <output folder>
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptSimplifier as Simplify } from "meshoptimizer";
import sharp from "sharp";
import fs from "fs";

await Simplify.ready;
const OUT = process.argv[2] || ".", KEEP = 4, GROW = 1.62, TRIS = { Bark: 30000, Pod: 7000 };
const root = (await new NodeIO().registerExtensions(ALL_EXTENSIONS).read("glb/mangrove.glb")).getRoot();
// Metres-like units: 10 high, standing on y = 0, trunk in the middle
const LOW = -720, HIGH = 2868, S = 10 / (HIGH - LOW), place = (x, y, z) => [x * S, (y - LOW) * S, z * S];
const parts = root.listNodes().flatMap((n) => (n.getMesh()?.listPrimitives() ?? []).map((p) => { const M = n.getWorldMatrix(), A = p.getAttribute("POSITION").getArray(), pos = new Float32Array(A.length); for (let i = 0; i < A.length; i += 3) pos.set(place(...[0, 1, 2].map((k) => M[k] * A[i] + M[4 + k] * A[i + 1] + M[8 + k] * A[i + 2] + M[12 + k])), i); return { name: p.getMaterial().getName(), pos, uv: p.getAttribute("TEXCOORD_0").getArray(), index: Uint32Array.from(p.getIndices().getArray()) }; }));
/** Separate pieces of a mesh, as lists of triangles. */
const pieces = ({ pos, index }) => { const n = pos.length / 3, f = Int32Array.from({ length: n }, (_, i) => i), find = (a) => { while (f[a] !== a) a = f[a] = f[f[a]]; return a; }, seen = new Map(); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((q) => Math.round(pos[i * 3 + q] * 20000)).join(); if (seen.has(k)) f[find(i)] = find(seen.get(k)); else seen.set(k, i); } for (let t = 0; t < index.length; t += 3) { f[find(index[t])] = find(index[t + 1]); f[find(index[t + 1])] = find(index[t + 2]); } const out = new Map(); for (let t = 0; t < index.length; t += 3) { const r = find(index[t]); if (!out.has(r)) out.set(r, []); out.get(r).push(index[t], index[t + 1], index[t + 2]); } return [...out.values()]; };

// Leaves: each is one small card. Kept as middle, long half and wide half, plus which of the four leaf pictures it wears
const U = [[497, 580], [592, 673], [699, 772], [795, 868]].map((r) => r.map((v) => v / 1024)), V = [318 / 512, 500 / 512], leaves = []; let count = 0;
for (const part of parts.filter((p) => /Leaf/.test(p.name))) for (const tri of pieces(part)) {
  if (count++ % KEEP) continue; const ids = [...new Set(tri)], n = ids.length, mean = [0, 0, 0, 0, 0]; for (const i of ids) { for (let k = 0; k < 3; k++) mean[k] += part.pos[i * 3 + k] / n; mean[3] += part.uv[i * 2] / n; mean[4] += part.uv[i * 2 + 1] / n; }
  let uu = 0, uv = 0, vv = 0; const pu = [0, 0, 0], pv = [0, 0, 0]; for (const i of ids) { const u = part.uv[i * 2] - mean[3], v = part.uv[i * 2 + 1] - mean[4]; uu += u * u; uv += u * v; vv += v * v; for (let k = 0; k < 3; k++) { const d = part.pos[i * 3 + k] - mean[k]; pu[k] += u * d; pv[k] += v * d; } }
  const det = uu * vv - uv * uv; if (det < 1e-12) continue; const du = [0, 1, 2].map((k) => (pu[k] * vv - pv[k] * uv) / det), dv = [0, 1, 2].map((k) => (pv[k] * uu - pu[k] * uv) / det);
  const kind = U.reduce((b, r, k) => (Math.abs((r[0] + r[1]) / 2 - mean[3]) < Math.abs((U[b][0] + U[b][1]) / 2 - mean[3]) ? k : b), 0), wide = (U[kind][1] - U[kind][0]) / 2, long = (V[1] - V[0]) / 2, stem = [0, 1, 2].map((k) => mean[k] + dv[k] * (V[0] - mean[4]) + du[k] * ((U[kind][0] + U[kind][1]) / 2 - mean[3]));
  const l = dv.map((d) => d * long * GROW), w = du.map((d) => d * wide * GROW); leaves.push([...stem.map((s, k) => s + l[k]), ...l, ...w, kind]); // grown from the stem outward
}
// Wood, twigs and pods: one skin each, slimmed
const P = [], N = [], T = [], I = [];
const add = (part, goal) => {
  const seen = new Map(), pos = [], uv = [], idx = []; for (const i of part.index) { const k = [0, 1, 2].map((q) => Math.round(part.pos[i * 3 + q] * 4000)).join() + "," + [0, 1].map((q) => Math.round(part.uv[i * 2 + q] * 800)).join(); let at = seen.get(k); if (at === undefined) { at = pos.length / 3; seen.set(k, at); pos.push(part.pos[i * 3], part.pos[i * 3 + 1], part.pos[i * 3 + 2]); uv.push(part.uv[i * 2], part.uv[i * 2 + 1]); } idx.push(at); }
  let tri = Uint32Array.from(idx).filter((_, i, a) => { const t = i - (i % 3); return a[t] !== a[t + 1] && a[t + 1] !== a[t + 2] && a[t] !== a[t + 2]; }); const fp = Float32Array.from(pos); let error = 0;
  if (tri.length > goal * 3) { [tri, error] = Simplify.simplifyWithAttributes(tri, fp, 3, Float32Array.from(uv), 2, [0.12, 0.12], null, goal * 3, 1, ["Permissive"]); if (tri.length > goal * 3.6) [tri, error] = Simplify.simplifySloppy(tri, fp, 3, null, goal * 3, 1); }
  // Smooth shading across seams: corners at the same place share a direction
  const sum = new Map(), key = (i) => [0, 1, 2].map((q) => Math.round(fp[i * 3 + q] * 4000)).join(); for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((q) => fp[tri[t + k] * 3 + q])), e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; for (let k = 0; k < 3; k++) { const q = key(tri[t + k]), s = sum.get(q) ?? [0, 0, 0]; sum.set(q, s.map((v, m) => v + n[m])); } }
  const map = new Map(); for (const i of tri) { if (!map.has(i)) { map.set(i, P.length / 3); P.push(fp[i * 3], fp[i * 3 + 1], fp[i * 3 + 2]); T.push(uv[i * 2], uv[i * 2 + 1]); const s = sum.get(key(i)), l = Math.hypot(...s) || 1; N.push(...s.map((v) => v / l)); } I.push(map.get(i)); }
  console.log(part.name, "tris", part.index.length / 3, "->", tri.length / 3, "error", error.toFixed(4));
};
const join = (list) => list.reduce((a, p) => { const n = a.pos.length / 3; for (const v of p.pos) a.pos.push(v); for (const v of p.uv) a.uv.push(v); for (const i of p.index) a.index.push(i + n); return a; }, { name: list[0].name, pos: [], uv: [], index: [] });
add(join(parts.filter((p) => /Bark/.test(p.name))), TRIS.Bark);
const twig = parts.find((p) => /Branch/.test(p.name)); add({ ...twig, index: pieces(twig).filter((t) => twig.pos[t[0] * 3 + 1] > 4.6).flat() }, 2400); // the ones on the roots look like frost
const pod = parts.find((p) => /Pod/.test(p.name)); add({ ...pod, index: pieces(pod).filter((_, i) => i % 2 === 0).flat() }, TRIS.Pod);
if (P.length / 3 > 65535) throw new Error("too many corners " + P.length / 3);
const four = (list, n, f) => Array.from({ length: list.length / n }, (_, i) => [...Array.from({ length: n }, (_, k) => f(list[i * n + k])), ...(n === 3 ? [0] : [])]).flat();
const data = [Uint32Array.of(leaves.length, P.length / 3, I.length / 3), Int16Array.from(leaves.flatMap((l) => l.map((v, k) => (k < 3 ? v * 2500 : k < 9 ? v * 20000 : v)))), Int16Array.from(four(P, 3, (v) => v * 2500)), Int8Array.from(four(N, 3, (v) => v * 127)), Uint16Array.from(T.map((v) => Math.min(1, Math.max(0, v)) * 65535)), Uint16Array.from(I)].map((a) => { const b = Buffer.from(a.buffer); return Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]); });
fs.writeFileSync(`${OUT}/mangrove.bin`, Buffer.concat(data)); await sharp(Buffer.from(root.listMaterials()[0].getBaseColorTexture().getImage())).webp({ quality: 84, alphaQuality: 90 }).toFile(`${OUT}/mangrove.webp`);
console.log("leaves", leaves.length, "corners", P.length / 3, "bin", fs.statSync(`${OUT}/mangrove.bin`).size, "webp", fs.statSync(`${OUT}/mangrove.webp`).size);
