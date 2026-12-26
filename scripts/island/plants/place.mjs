// Turns some of the trees in public/island/placements.bin into frangipani (3), pandanus (5) and banana (6). Their places, and the shadows painted
// under them, stay the same. Run after bake.mjs of the island: node scripts/island/plants/place.mjs <folder with outlines.json>
import fs from "fs";
const file = "public/island/placements.bin", data = fs.readFileSync(file), { lagoons } = JSON.parse(fs.readFileSync(`${process.argv[2]}/outlines.json`)), houses = data.readUInt32LE(0), all = data.readUInt32LE(4), first = 12 + houses * 12;
const HIDDEN = 0; // the lagoon that lies alone in the western arm; the others are the mangrove lagoons
const FRANGIPANI = [[470, 66, 16, 40, 10]]; // around a mosque: x, z, nearest, furthest, how many. The other mosques' places are not known yet
const random = ((seed) => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)(77);
const line = (x, z, pts) => { let best = 1e9; for (let i = 0; i < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[(i + 1) % pts.length], l = (c - a) ** 2 + (d - b) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a) * (c - a) + (z - b) * (d - b)) / l)); best = Math.min(best, Math.hypot(x - a - (c - a) * t, z - b - (d - b) * t)); } return best; };
const trees = Array.from({ length: all }, (_, i) => { const o = first + i * 10, kind = data[o + 4]; return { o, i, x: data.readInt16LE(o) / 10, z: data.readInt16LE(o + 2) / 10, kind: kind > 2 ? data[o + 9] || 0 : kind, now: kind > 2 ? -1 : kind }; });
if (trees.some((t) => t.now < 0)) throw new Error("already placed: bake the island again first");
const set = (t, kind, size) => { t.now = kind; data[t.o + 4] = kind; if (size) data[t.o + 5] = Math.round(size * 100); }, count = {};
const village = (t) => { for (let i = 0; i < houses; i++) { const o = 12 + i * 12; if (Math.hypot(data.readInt16LE(o) / 10 - t.x, data.readInt16LE(o + 2) / 10 - t.z) < 26) return true; } return false; };
for (const [x, z, near, far, n] of FRANGIPANI) trees.filter((t) => { const d = Math.hypot(t.x - x, t.z - z); return d > near && d < far && t.kind !== 2; }).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).filter((_, i) => i % 3 !== 2).slice(0, n).forEach((t) => set(t, 3, 0.95 + random() * 0.3));
// Pandanus: plenty on both banks of the mangrove lagoons, thickest at the edge; a few at the hidden lagoon
let hidden = 0; for (const t of trees) { if (t.now === 3 || t.kind === 2 && random() < 0.6) continue; const d = lagoons.map((l) => line(t.x, t.z, l)), m = Math.min(...d), which = d.indexOf(m); if (m > 34) continue; if (which === HIDDEN) { if (m < 24 && hidden < 9 && random() < 0.10) { set(t, 5, 0.78 + random() * 0.4); hidden++; } } else if (random() < (m < 12 ? 0.42 : m < 22 ? 0.34 : 0.16)) set(t, 5, 0.75 + random() * 0.5); }
// Bananas: small, dense patches in the forest, away from the shore lagoons and not on top of the houses
const patches = []; for (const t of [...trees].sort(() => random() - 0.5)) { if (patches.length >= 26) break; if (t.kind !== 0 || t.now !== 0 || patches.some((p) => Math.hypot(p.x - t.x, p.z - t.z) < 130) || Math.min(...lagoons.map((l) => line(t.x, t.z, l))) < 55 || village(t)) continue; if (trees.filter((q) => q.now === 0 && Math.hypot(q.x - t.x, q.z - t.z) < 17).length < 7) continue; patches.push(t); }
for (const p of patches) { const r = 12 + random() * 6; for (const t of trees) if ((t.now === 0 || t.now === 2 && random() < 0.7) && Math.hypot(t.x - p.x, t.z - p.z) < r) set(t, 6, 0.85 + random() * 0.4); }
for (const t of trees) count[t.now] = (count[t.now] ?? 0) + 1; console.log({ broadleaf: count[0], mangrove: count[1], palm: count[2], frangipani: count[3], pandanus: count[5], banana: count[6], hidden, patches: patches.map((p) => `${Math.round(p.x)},${Math.round(p.z)}`).join(" ") });
fs.writeFileSync(file, data);
