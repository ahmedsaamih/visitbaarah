// Turns the downloaded coconut palm (source.json) into public/island/palm.bin and palm.webp.
// Run in a temp folder holding glb/palm.glb, with @gltf-transform/core, extensions, meshoptimizer and sharp installed:
// node bake.mjs <output folder>
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptSimplifier as Simplify } from "meshoptimizer";
import sharp from "sharp";
import fs from "fs";

await Simplify.ready;
const OUT = process.argv[2] || ".", root = (await new NodeIO().registerExtensions(ALL_EXTENSIONS).read("glb/palm.glb")).getRoot(), HEAD = [1.5, 9.2, 0.2]; // the crown of the simple palms in trees.ts
const parts = root.listNodes().flatMap((n) => (n.getMesh()?.listPrimitives() ?? []).map((p) => { const M = n.getWorldMatrix(), A = p.getAttribute("POSITION").getArray(), pos = []; for (let i = 0; i < A.length; i += 3) pos.push(...[0, 1, 2].map((k) => M[k] * A[i] + M[4 + k] * A[i + 1] + M[8 + k] * A[i + 2] + M[12 + k])); return { name: p.getMaterial().getName(), pos, uv: [...p.getAttribute("TEXCOORD_0").getArray()], index: [...p.getIndices().getArray()] }; }));
const pieces = ({ pos, index }) => { const n = pos.length / 3, f = Array.from({ length: n }, (_, i) => i), find = (a) => { while (f[a] !== a) a = f[a] = f[f[a]]; return a; }, seen = new Map(); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((q) => Math.round(pos[i * 3 + q] * 5000)).join(); if (seen.has(k)) f[find(i)] = find(seen.get(k)); else seen.set(k, i); } for (let t = 0; t < index.length; t += 3) { f[find(index[t])] = find(index[t + 1]); f[find(index[t + 1])] = find(index[t + 2]); } const out = new Map(); for (let t = 0; t < index.length; t += 3) { const r = find(index[t]); if (!out.has(r)) out.set(r, []); out.get(r).push(index[t], index[t + 1], index[t + 2]); } return [...out.values()]; };
const middle = (part, tri) => { const s = [0, 0, 0]; for (const i of tri) for (let k = 0; k < 3; k++) s[k] += part.pos[i * 3 + k] / tri.length; return s; };
const trunkPart = parts[0], trunks = pieces(trunkPart).map((tri) => { const ys = tri.map((i) => trunkPart.pos[i * 3 + 1]), hi = Math.max(...ys), lo = Math.min(...ys), end = (test) => { const list = [...new Set(tri)].filter((i) => test(trunkPart.pos[i * 3 + 1])); return [0, 1, 2].map((k) => list.reduce((a, i) => a + trunkPart.pos[i * 3 + k], 0) / list.length); }; return { tri, foot: end((y) => y < lo + 0.12), head: end((y) => y > hi - 0.12) }; });
console.log("trunks", trunks.map((t) => [t.foot, t.head].map((v) => v.map((x) => x.toFixed(2)).join()).join(" -> ")));
const pick = Number(process.env.PALM ?? 0), own = (part, tri) => { const m = middle(part, tri), d = trunks.map((t) => Math.hypot(m[0] - t.head[0], m[1] - t.head[1], m[2] - t.head[2])); return d.indexOf(Math.min(...d)) === pick; };
// Stand it on the ground and turn and stretch it so that its crown sits where the simple palm's crown is
const { foot, head } = trunks[pick], tall = HEAD[1] / (head[1] - foot[1]), dx = head[0] - foot[0], dz = head[2] - foot[2], turn = Math.atan2(HEAD[2], HEAD[0]) - Math.atan2(dz, dx), lean = Math.hypot(HEAD[0], HEAD[2]) / (Math.hypot(dx, dz) * tall || 1), W = 0.94 * tall;
const place = (p) => { const y = p[1] - foot[1], t = Math.min(1, Math.max(0, y / (head[1] - foot[1]))), cx = foot[0] + dx * t, cz = foot[2] + dz * t, ax = dx * t * lean * tall, az = dz * t * lean * tall, x = ax + (p[0] - cx) * W, z = az + (p[2] - cz) * W; return [x * Math.cos(turn) - z * Math.sin(turn), y * tall, x * Math.sin(turn) + z * Math.cos(turn)]; };
const P = [], N = [], T = [], K = [], I = [];
const add = (part, tris, goal, kind, flat = false) => {
  const seen = new Map(), pos = [], uv = [], idx = [], shift = kind === 1 ? Math.floor(Math.min(...tris.map((i) => part.uv[i * 2 + 1])) + 0.02) : 0;
  for (const i of tris) { const q = place([part.pos[i * 3], part.pos[i * 3 + 1], part.pos[i * 3 + 2]]), u = [part.uv[i * 2], part.uv[i * 2 + 1] - shift], k = [...q.map((v) => Math.round(v * 500)), ...(kind === 1 ? u.map((v) => Math.round(v * 200)) : [])].join(); let at = seen.get(k); if (at === undefined) { at = pos.length / 3; seen.set(k, at); pos.push(...q); uv.push(...u); } idx.push(at); }
  let tri = Uint32Array.from(idx).filter((_, i, a) => { const t = i - (i % 3); return a[t] !== a[t + 1] && a[t + 1] !== a[t + 2] && a[t] !== a[t + 2]; }); const fp = Float32Array.from(pos);
  if (tri.length > goal * 3) { let t; [t] = kind === 1 ? Simplify.simplifyWithAttributes(tri, fp, 3, Float32Array.from(uv), 2, [0.6, 0.6], null, goal * 3, 1, ["Permissive"]) : Simplify.simplify(tri, fp, 3, goal * 3, 1, []); if (t.length > goal * 3.9) [t] = Simplify.simplifySloppy(tri, fp, 3, null, goal * 3, 1); tri = t; }
  const n = new Float32Array(pos.length); for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((q) => fp[tri[t + k] * 3 + q])), e = b.map((v, k) => v - a[k]), f = c.map((v, k) => v - a[k]); let x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (kind === 1 && x[1] < 0) x = x.map((v) => -v); for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) n[tri[t + k] * 3 + q] += x[q]; }
  const map = new Map(); for (const i of tri) { if (!map.has(i)) { map.set(i, P.length / 3); P.push(fp[i * 3], fp[i * 3 + 1], fp[i * 3 + 2]); T.push(uv[i * 2], uv[i * 2 + 1]); const l = Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) || 1, u = [0, 1, 2].map((k) => n[i * 3 + k] / l); if (flat) u[1] += 0.5; const m = Math.hypot(...u); N.push(...u.map((v) => v / m)); K.push(kind); } I.push(map.get(i)); }
  return tri.length / 3;
};
const report = {}; const count = (name, v) => { report[name] = (report[name] ?? 0) + v; };
count("trunk", add(trunkPart, trunks[pick].tri, 84, 3));
for (const part of parts) { if (part === trunkPart) continue; for (const tri of pieces(part)) { if (!own(part, tri)) continue; if (/2Mat/.test(part.name)) count("fronds", add(part, tri, 18, 1, true)); else if (/4Mat/.test(part.name)) count("nuts", add(part, tri, 6, 2)); else if (/3Mat/.test(part.name)) count("stalks", add(part, tri, 3, 2.2)); else count("collar", add(part, tri, 12, 2.4)); } }
const four = (list) => Array.from({ length: list.length / 3 }, (_, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2], 0]).flat();
const data = [Uint32Array.of(P.length / 3, I.length / 3), Int16Array.from(four(P), (v) => v * 2000), Int8Array.from(four(N), (v) => v * 127), Float32Array.from(T), Uint8Array.from(K, (v) => v * 50), Uint16Array.from(I)].map((a) => { const b = Buffer.from(a.buffer); return Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]); });
fs.writeFileSync(`${OUT}/palm.bin`, Buffer.concat(data)); const frond = root.listMaterials().find((m) => /2Mat/.test(m.getName())).getBaseColorTexture();
await sharp(Buffer.from(frond.getImage())).resize(512, 512).webp({ quality: 82, alphaQuality: 90 }).toFile(`${OUT}/palm.webp`);
const box = [0, 1, 2].map((k) => { const v = P.filter((_, i) => i % 3 === k); return [Math.min(...v), Math.max(...v)].map((x) => x.toFixed(1)).join(".."); });
console.log(report, "tris", I.length / 3, "corners", P.length / 3, "box", box.join("  "), "bytes", fs.statSync(`${OUT}/palm.bin`).size, fs.statSync(`${OUT}/palm.webp`).size, "uv", [0, 1].map((k) => { const v = T.filter((_, i) => i % 2 === k && K[i >> 1] === 1); return [Math.min(...v), Math.max(...v)].map((x) => x.toFixed(2)).join(".."); }).join(" "));
