// Turns the downloaded frangipani, pandanus and banana (sources.json; GLB with 1K textures, sent by the owner on 26 Dec 2026) into
// public/island/plants.bin and banana.webp: a detailed and a light version of each.
// Run in a temp folder holding glb/<model>.glb, with @gltf-transform/core, extensions, meshoptimizer and sharp installed: node bake.mjs <output folder>
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptSimplifier as Simplify } from "meshoptimizer";
import sharp from "sharp";
import fs from "fs";

await Simplify.ready;
const OUT = process.argv[2] || ".", io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const sub = (a, b) => a.map((v, k) => v - b[k]), add = (a, b, t = 1) => a.map((v, k) => v + b[k] * t), len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

async function read(name, place, grid) {
  const root = (await io.read(`glb/${name}.glb`)).getRoot(), out = [];
  for (const n of root.listNodes()) for (const p of n.getMesh()?.listPrimitives() ?? []) {
    const m = p.getMaterial(), tex = m.getExtension("KHR_materials_pbrSpecularGlossiness")?.getDiffuseTexture() ?? m.getBaseColorTexture(), M = n.getWorldMatrix(), A = p.getAttribute("POSITION").getArray(), uv = p.getAttribute("TEXCOORD_0").getArray(), index = p.getIndices().getArray(), N = A.length / 3, pos = [];
    for (let i = 0; i < N; i++) pos.push(place([0, 1, 2].map((k) => M[k] * A[i * 3] + M[4 + k] * A[i * 3 + 1] + M[8 + k] * A[i * 3 + 2] + M[12 + k])));
    const im = tex && (await sharp(Buffer.from(tex.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true })), colour = (u, v) => { if (!im) return [0.5, 0.5, 0.5]; const { width: W, height: H } = im.info, x = Math.floor((((u % 1) + 1) % 1) * (W - 1)), y = Math.floor((((v % 1) + 1) % 1) * (H - 1)); let s = [0, 0, 0], w = 0; for (let b = -6; b <= 6; b += 3) for (let a = -3; a <= 3; a += 3) { const o = (Math.min(H - 1, Math.max(0, y + b)) * W + Math.min(W - 1, Math.max(0, x + a))) * 4, k = im.data[o + 3] / 255; s = s.map((q, i) => q + (im.data[o + i] / 255) * k); w += k; } return s.map((q) => q / (w || 1)); };
    const f = Int32Array.from({ length: N }, (_, i) => i), find = (a) => { while (f[a] !== a) a = f[a] = f[f[a]]; return a; }, seen = new Map(); for (let i = 0; i < N; i++) { const k = pos[i].map((v) => Math.round(v * grid)).join(); if (seen.has(k)) f[find(i)] = find(seen.get(k)); else seen.set(k, i); } for (let t = 0; t < index.length; t += 3) { f[find(index[t])] = find(index[t + 1]); f[find(index[t + 1])] = find(index[t + 2]); }
    const groups = new Map(); for (let t = 0; t < index.length; t += 3) { const r = find(index[t]); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(index[t], index[t + 1], index[t + 2]); }
    out.push({ mesh: n.getName(), name: m.getName(), pos, uv, colour, pieces: [...groups.values()], tex });
  }
  return out;
}

/** Collects triangles: place, direction, colour, picture spot and kind (1 leaf, 1.5 flower or fruit, 3 wood). */
class Tree {
  p = []; n = []; c = []; t = []; k = []; i = [];
  corner(p, n, c, t, k) { this.p.push(...p); this.n.push(...unit(n)); this.c.push(...c); this.t.push(...t); this.k.push(k); return this.k.length - 1; }
  /** A leaf from its stem to its tip through the middle, folded along the rib. */
  blade(a, m, b, w, foot, mid, tip, folds = true) {
    const side = unit(w), up = (d) => { let q = cross(side, d); if (q[1] < 0) q = q.map((v) => -v); return add(unit(q), [0, 0.55, 0]); }, n0 = up(sub(m, a)), n1 = up(sub(b, m)), drop = folds ? len(w) * 0.35 : 0, lift = [0, drop, 0];
    const s = this.corner(a, n0, foot, [0, 0], 1), c = this.corner(m, add(n0, n1), mid.map((v) => v * 0.86), [0, 0], 1), l = this.corner(add(add(m, w, -1), lift), add(add(n0, n1), side, 0.5), mid, [0, 0], 1), r = this.corner(add(add(m, w), lift), add(add(n0, n1), side, -0.5), mid, [0, 0], 1), e = this.corner(b, n1, tip, [0, 0], 1);
    this.i.push(s, l, c, s, c, r, l, e, c, c, e, r);
  }
  /** Slims pieces of the model and keeps their colours; `textured` keeps picture spots too. */
  skin(part, tris, goal, kind, tint = (c) => c, textured = false) {
    const seen = new Map(), pos = [], uv = [], idx = []; for (const i of tris) { const key = part.pos[i].map((v) => Math.round(v * 800)).join() + (textured ? "," + [part.uv[i * 2], part.uv[i * 2 + 1]].map((v) => Math.round(v * 400)).join() : ""); let at = seen.get(key); if (at === undefined) { at = pos.length / 3; seen.set(key, at); pos.push(...part.pos[i]); uv.push(part.uv[i * 2], part.uv[i * 2 + 1]); } idx.push(at); }
    let tri = Uint32Array.from(idx).filter((_, i, a) => { const t = i - (i % 3); return a[t] !== a[t + 1] && a[t + 1] !== a[t + 2] && a[t] !== a[t + 2]; }); const fp = Float32Array.from(pos);
    if (tri.length > goal * 3) { let t; [t] = textured ? Simplify.simplifyWithAttributes(tri, fp, 3, Float32Array.from(uv), 2, [0.5, 0.5], null, goal * 3, 1, ["Permissive"]) : Simplify.simplify(tri, fp, 3, goal * 3, 1, ["Permissive"]); if (t.length > goal * 4.2) [t] = Simplify.simplifySloppy(tri, fp, 3, null, goal * 3, 1); tri = t; }
    const at = (i) => [fp[i * 3], fp[i * 3 + 1], fp[i * 3 + 2]], sum = new Map(), key = (i) => at(i).map((v) => Math.round(v * 800)).join(); for (let t = 0; t < tri.length; t += 3) { const x = cross(sub(at(tri[t + 1]), at(tri[t])), sub(at(tri[t + 2]), at(tri[t]))); for (let k = 0; k < 3; k++) sum.set(key(tri[t + k]), add(sum.get(key(tri[t + k])) ?? [0, 0, 0], kind < 2 && x[1] < 0 ? x.map((v) => -v) : x)); }
    const map = new Map(); for (const i of tri) { if (!map.has(i)) map.set(i, this.corner(at(i), sum.get(key(i)), tint(part.colour(uv[i * 2], uv[i * 2 + 1])), [uv[i * 2], uv[i * 2 + 1]], kind)); this.i.push(map.get(i)); }
  }
  /** Adds a smaller, turned copy of a tree. */
  copy(o, x, z, size, turn) { const from = this.k.length, c = Math.cos(turn), s = Math.sin(turn), spin = ([a, b, d]) => [a * c + d * s, b, d * c - a * s]; for (let i = 0; i < o.k.length; i++) this.corner(add(spin(o.p.slice(i * 3, i * 3 + 3)).map((v) => v * size), [x, 0, z]), spin(o.n.slice(i * 3, i * 3 + 3)), o.c.slice(i * 3, i * 3 + 3), o.t.slice(i * 2, i * 2 + 2), o.k[i]); for (const i of o.i) this.i.push(from + i); }
}
/** Stem, middle, tip and half width of a leaf, from how its picture lies on it. `flip`: the tip is where v is 0. */
function shape(part, tri, flip) {
  const ids = [...new Set(tri)], vs = ids.map((i) => part.uv[i * 2 + 1]), us = ids.map((i) => part.uv[i * 2]), lo = Math.min(...vs), hi = Math.max(...vs), u0 = Math.min(...us), u1 = Math.max(...us); if (hi - lo > 1.3 || hi - lo < 0.05 || u1 - u0 > 1.3) return null;
  const t = (i) => { const v = (part.uv[i * 2 + 1] - lo) / (hi - lo); return flip ? 1 - v : v; }, mean = (test) => { const l = ids.filter(test); return l.length ? [0, 1, 2].map((k) => l.reduce((a, i) => a + part.pos[i][k], 0) / l.length) : null; };
  const a = mean((i) => t(i) < 0.08), b = mean((i) => t(i) > 0.92), m = mean((i) => Math.abs(t(i) - 0.5) < 0.2), l = mean((i) => Math.abs(t(i) - 0.45) < 0.3 && part.uv[i * 2] < (u0 + u1) / 2 - 0.02), r = mean((i) => Math.abs(t(i) - 0.45) < 0.3 && part.uv[i * 2] > (u0 + u1) / 2 + 0.02); if (!a || !b || !m || !l || !r) return null;
  let w = sub(r, l).map((v) => v / 2); const d = unit(sub(b, a)), o = w[0] * d[0] + w[1] * d[1] + w[2] * d[2]; w = add(w, d, -o); return { a, m, b, w, tint: (v) => part.colour((u0 + u1) / 2, lo + (hi - lo) * (flip ? 1 - v : v)) };
}
const out = [], every = (list, n, from = 0) => list.filter((_, i) => (i + from) % n === 0);
const keep = (name, tree) => { out.push({ name, tree }); console.log(name, "tris", tree.i.length / 3, "corners", tree.k.length, "box", [0, 1, 2].map((k) => { const v = tree.p.filter((_, i) => i % 3 === k); return [Math.min(...v), Math.max(...v)].map((x) => x.toFixed(1)).join(".."); }).join("  ")); };

{ // Pandanus: the tall plant only, 6.2 m, standing on its prop roots
  const S = 6.2 / 66.6, parts = (await read("pandanus", (p) => [p[0] * S, (p[1] + 0.9) * S, p[2] * S], 2000)).filter((p) => /Mesh2/.test(p.mesh)), leaves = parts.filter((p) => /Leaves_[1-6]/.test(p.name)).flatMap((p) => p.pieces.map((t) => shape(p, t, false)).filter(Boolean));
  for (const s of leaves) if (Math.hypot(s.a[0], s.a[2]) > 0) { const from = len(sub(s.a, s.m)); if (!from) continue; }
  // From afar: every crown a star of broad straps on a thin branch
  const crowns = []; for (const l of leaves) { let c = crowns.find((q) => len(sub(q.m, l.a)) < 0.62); if (!c) { c = { m: l.a, n: 0, sum: [0, 0, 0] }; crowns.push(c); } c.n++; c.sum = add(c.sum, l.a); c.m = c.sum.map((v) => v / c.n); }
  const big = crowns.filter((c) => c.n > 60), far = new Tree(), stick = (a, b, w0, w1) => { for (const d of [[1, 0, 0], [0, 0, 1]]) { const q = [add(a, d, -w0), add(a, d, w0), add(b, d, w1), add(b, d, -w1)].map((p, i) => far.corner(p, [d[2] * 0.8 + 0.2, 0.4, d[0] * 0.8 + 0.2], [0.36, 0.29, 0.22], [0, 0], 3)); far.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); } };
  stick([0, 0, 0], [0.05, 2.3, 0], 0.13, 0.10); for (const c of big) { stick([0.05, 2.2, 0], add(c.m, [0, 0.1, 0]), 0.08, 0.04); for (let i = 0; i < 9; i++) { const a = i * 2.39996 + c.m[0], up = i < 3 ? 0.9 : 0.25, d = [Math.cos(a), up, Math.sin(a)], w = [-Math.sin(a) * 0.17, 0, Math.cos(a) * 0.17], m = add(c.m, unit(d), 0.62), b = add(add(c.m, unit(d), 1.18), [0, i < 3 ? -0.05 : -0.42, 0]), k = 0.75 + (i % 3) * 0.16, g = [0.235 * k, 0.375 * k, 0.17 * k], n = add(unit(d), [0, 1, 0]); const q = [far.corner(c.m, n, g.map((v) => v * 0.6), [0, 0], 1), far.corner(add(m, w, -1), n, g, [0, 0], 1), far.corner(b, n, g.map((v) => v * 1.15), [0, 0], 1), far.corner(add(m, w), n, g, [0, 0], 1)]; far.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
  console.log("pandanus crowns", crowns.map((c) => c.n).join()); keep("pandanus-far", far);
  for (const [name, step, wide, goal] of [["pandanus", 4, 2.1, 1]]) {
    const t = new Tree(); for (const s of every(leaves, step)) { const own = 0.8 + ((s.a[0] * 37 + s.b[2] * 91) % 1 + 1) % 1 * 0.45, c0 = s.tint(0.5), grey = (c0[0] + c0[1] + c0[2]) / 3, g = c0.map((v, k) => (grey * 0.45 + v * 0.55) * [1.02, 1.12, 0.80][k] * own), long = 1.22, m = add(s.a, sub(s.m, s.a), long), b = add(add(s.a, sub(s.b, s.a), long), [0, -0.12, 0]); // drooping, grey-green straps
      t.blade(s.a, m, b, s.w.map((v) => v * wide), g.map((v) => v * 0.55), g, g.map((v) => v * 1.1), step < 9); }
    for (const p of parts) if (/Trunk|Branches/.test(p.name)) for (const q of goal === 1 ? p.pieces : p.pieces.filter((q, i) => q.length > 900 || i % 9 === 0)) t.skin(p, q, Math.max(3, Math.round((q.length > 900 ? 260 : 7) * goal)), 3, () => [0.36, 0.29, 0.22]); else if (/Roots/.test(p.name) && goal === 1) for (const q of every(p.pieces, 6)) t.skin(p, q, 5, 3, () => [0.40, 0.33, 0.26]);
    if (goal === 1) { const f = parts.find((p) => /Fruit/.test(p.name)); t.skin(f, every(f.pieces, 6).flat(), 260, 1.5, (c) => c.map((v, k) => v * [1.1, 0.95, 0.8][k])); } keep(name, t);
  }
}
{ // Frangipani: 5.4 m, every leaf, and every flower a few petals
  const S = 5.4 / 2.77, parts = await read("frangipani", (p) => [(p[0] - 0.06) * S, p[1] * S, (p[2] + 0.04) * S], 6000), by = (r) => parts.filter((p) => r.test(p.name)), leaves = by(/rub_leaf/).flatMap((p) => p.pieces.map((t) => shape(p, t, true)).filter(Boolean)), petal = by(/petal/)[0], bark = by(/bark|^Material$/);
  const mid = (tri) => [0, 1, 2].map((k) => tri.reduce((a, i) => a + petal.pos[i][k], 0) / tri.length), flowers = []; for (const q of petal.pieces) { const m = mid(q); let f = flowers.find((g) => len(sub(g.m, m)) < 0.16); if (!f) { f = { m, list: [] }; flowers.push(f); } f.list.push(m); }
  console.log("frangipani leaves", leaves.length, "flowers", flowers.length);
  for (const [name, step, wide, size, many] of [["frangipani", 1, 1.15, 0.17, 1]]) {
    const t = new Tree(); for (const s of every(leaves, step)) { const g = s.tint(0.55); t.blade(s.a, s.m, s.b, s.w.map((v) => v * wide), g.map((v) => v * 0.7), g, g.map((v) => v * 1.05), step === 1); }
    for (const f of every(flowers, many)) { const petals = step === 1 ? 5 : 3; for (let i = 0; i < petals; i++) { const a = (i / petals) * 6.283 + f.m[0] * 9, d = [Math.cos(a) * size, size * 0.35, Math.sin(a) * size], w = [-Math.sin(a) * size * 0.42, 0, Math.cos(a) * size * 0.42], q = [0, 1, 0], x = t.corner(f.m, q, [0.98, 0.78, 0.30], [0, 0], 1.5), y = t.corner(add(add(f.m, d, 0.75), w), q, [0.97, 0.90, 0.90], [0, 0], 1.5), z = t.corner(add(add(f.m, d), w, -0.4), q, [0.96, 0.80, 0.84], [0, 0], 1.5); t.i.push(x, y, z); } }
    for (const p of bark) for (const q of p.pieces) t.skin(p, q, step === 1 ? Math.max(6, Math.round(q.length / 3 / 14)) : q.length > 3000 ? 60 : 3, 3, (c) => c.map((v, k) => v * 0.55 + [0.24, 0.225, 0.20][k])); keep(name, t);
  }
}
{ // Banana: three plants of different ages together, as they grow. Its own picture gives the torn leaves
  const S = 3.4 / 3.86, [part] = await read("banana", (p) => [(p[0] + 0.1) * S, (p[1] + 0.06) * S, p[2] * S], 3000);
  for (const [name, share] of [["banana", 0.62], ["banana-far", 0.10]]) { const one = new Tree(); for (const q of part.pieces) { const leaf = Math.max(...q.map((i) => Math.hypot(part.pos[i][0], part.pos[i][2]))) > 0.7; if (share < 0.2 && !leaf && q.length < 300) continue; one.skin(part, q, Math.max(share < 0.2 ? 3 : leaf ? 4 : 6, Math.round((q.length / 3) * share)), leaf ? 1 : 3, (c) => c, true); }
    const t = new Tree(); t.copy(one, 0, 0, 1.08, 0); t.copy(one, 1.5, 0.7, 0.78, 2.2); if (share > 0.2) t.copy(one, -0.9, 1.4, 0.56, 4.1); keep(name, t); }
  await sharp(Buffer.from(part.tex.getImage())).resize(768, 768).webp({ quality: 78, alphaQuality: 85 }).toFile(`${OUT}/banana.webp`);
}
const blobs = [], heads = []; let at = 0; const push = (a) => { const b = Buffer.from(a.buffer), pad = (4 - (b.length % 4)) % 4, from = at; blobs.push(b, Buffer.alloc(pad)); at += b.length + pad; return from; }, four = (l, f) => Array.from({ length: l.length / 3 }, (_, i) => [f(l[i * 3]), f(l[i * 3 + 1]), f(l[i * 3 + 2]), 0]).flat();
for (const { name, tree: t } of out) heads.push({ name, corners: t.k.length, tris: t.i.length / 3, p: push(Int16Array.from(four(t.p, (v) => v * 3000))), n: push(Int8Array.from(four(t.n, (v) => v * 127))), c: push(Uint8Array.from(Array.from({ length: t.k.length }, (_, i) => [...t.c.slice(i * 3, i * 3 + 3).map((v) => Math.min(255, v * 255)), t.k[i] * 50]).flat())), t: name.startsWith("banana") ? push(Uint16Array.from(t.t, (v) => Math.min(1, Math.max(0, v)) * 65535)) : -1, i: push(Uint16Array.from(t.i)) });
const head = Buffer.from(JSON.stringify(heads)), room = Buffer.alloc(4 + Math.ceil(head.length / 4) * 4, " "); room.writeUInt32LE(room.length - 4, 0); head.copy(room, 4); fs.writeFileSync(`${OUT}/plants.bin`, Buffer.concat([room, ...blobs])); console.log("plants.bin", fs.statSync(`${OUT}/plants.bin`).size, "banana.webp", fs.statSync(`${OUT}/banana.webp`).size);
