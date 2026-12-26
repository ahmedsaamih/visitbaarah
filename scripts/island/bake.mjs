// Turns the satellite passes and street map (fetch.mjs) into the files the 3D island loads.
// Usage, in the folder with the downloaded data: node bake.mjs <output folder>
import sharp from "sharp";
import fs from "fs";
import { utm, SIZE } from "./geo.mjs";

const OUT = process.argv[2] || ".";
const EXTENT = 3600, HALF = EXTENT / 2; // metres covered by the ground picture
const frame = JSON.parse(fs.readFileSync("frame.json"));
let seed = 7;
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// 1. One clean picture: the median of all passes, per colour band
const ids = [...new Set(fs.readdirSync(".").filter((f) => /^S2.*\.r\.bin$/.test(f)).map((f) => f.slice(0, -6)))];
const median = (band) => {
  const passes = ids.map((id) => new Uint16Array(new Uint8Array(fs.readFileSync(`${id}.${band}.bin`)).buffer));
  return Float32Array.from({ length: SIZE * SIZE }, (_, i) => { const v = passes.map((p) => p[i]).sort((a, b) => a - b); return (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2; });
};
const band = { r: median("r"), g: median("g"), b: median("b"), n: median("n") };

/** Smooth (Catmull-Rom) reading of a 10 m band at world metres, x east and z south. */
const cubic = (t) => [-0.5 * t + t * t - 0.5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, 0.5 * t + 2 * t * t - 1.5 * t ** 3, -0.5 * t * t + 0.5 * t ** 3];
function read(data, x, z) {
  const u = (x + frame.cx - frame.x0) / 10 - 0.5, v = (frame.y1 - frame.cy + z) / 10 - 0.5, i = Math.floor(u), j = Math.floor(v), a = cubic(u - i), b = cubic(v - j);
  let s = 0;
  for (let q = 0; q < 4; q++) for (let p = 0; p < 4; p++) s += data[(j + q - 1) * SIZE + i + p - 1] * a[p] * b[q];
  return s;
}

// 2. Street map shapes in world metres
const osm = JSON.parse(fs.readFileSync("osm.json")).elements;
const toWorld = (g) => { const [e, n] = utm(g.lat, g.lon); return [e - frame.cx, frame.cy - n]; };
const inFrame = (pts) => pts.every(([x, z]) => Math.abs(x) < 1500 && Math.abs(z) < 1500);
const shapes = (test) => osm.filter((e) => e.geometry && test(e.tags || {})).map((e) => ({ tags: e.tags, pts: e.geometry.map(toWorld) })).filter((e) => inFrame(e.pts));
const roads = shapes((t) => t.highway), piers = shapes((t) => t.man_made === "pier"), lagoons = shapes((t) => t.natural === "water");
const inside = ([x, z], poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if (b > z !== e > z && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; } return c; };
const toLine = ([x, z], pts) => { let best = 1e9; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], l = (c - a) ** 2 + (d - b) ** 2 || 1, t = clamp(((x - a) * (c - a) + (z - b) * (d - b)) / l); best = Math.min(best, Math.hypot(x - a - t * (c - a), z - b - t * (d - b))); } return best; };
const from1440 = (pts) => pts.map(([x, y]) => [x * 2.5 - HALF, y * 2.5 - HALF]); // read off a 1440 px picture of the ground
const VILLAGE = from1440([[885, 497], [975, 520], [1003, 540], [995, 610], [965, 640], [950, 700], [985, 705], [990, 760], [905, 770], [905, 815], [870, 870], [835, 935], [780, 910], [735, 895], [722, 862], [765, 790], [800, 720], [820, 620], [845, 595], [870, 590]]);
const REEF = from1440([[470, 290], [600, 245], [740, 225], [840, 218], [940, 225], [1110, 300], [1200, 400], [1236, 500], [1240, 620], [1180, 800], [1050, 1000], [900, 1130], [720, 1245], [560, 1190], [370, 1080], [220, 960], [140, 800], [125, 680], [165, 500], [290, 370]]);
const REEF_LINE = [...REEF, REEF[0]];
const PITCH = from1440([[836, 546], [870, 546], [864, 600], [832, 597]]);

const hash = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };


// 3. Land, water and distance to the shore, on a 1.76 m grid
const G = 2048, cell = EXTENT / G;
const nir = new Float32Array(G * G);
for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) nir[j * G + i] = read(band.n, (i + 0.5) * cell - HALF, (j + 0.5) * cell - HALF);
const land = Uint8Array.from(nir, (v) => (v > 950 ? 1 : 0));
// The jetties are 3D objects standing in the water, so the bright smear the satellite saw there is removed
const ASHORE = [[223, -118], [166, 34]];
const underPier = (x, z, r) => ASHORE.every(([a, b]) => Math.hypot(x - a, z - b) > 26) && piers.some((p) => toLine([x, z], p.pts) < r);
for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i + 0.5) * cell - HALF, z = (j + 0.5) * cell - HALF; if (x > 70 && x < 230 && z > -240 && z < 50 && underPier(x, z, 9)) land[j * G + i] = 0; }
// Breaking waves on the outer reef look bright: small islets out there are surf, not land
{
  const label = new Int32Array(G * G), sizes = [0];
  for (let s = 0; s < G * G; s++) if (land[s] && !label[s]) { const id = sizes.length, stack = [s]; let n = 0; label[s] = id; while (stack.length) { const c = stack.pop(); n++; for (const d of [c - 1, c + 1, c - G, c + G]) if (land[d] && !label[d]) { label[d] = id; stack.push(d); } } sizes.push(n); }
  for (let s = 0; s < G * G; s++) if (land[s] && sizes[label[s]] < 1500) land[s] = 0;
}
/** Sums over a square window, three times: close to a round blur, and quick. */
function blur(a, r) { for (let pass = 0; pass < 3; pass++) for (const [s, line] of [[1, G], [G, 1]]) { const out = new Float32Array(a.length); for (let q = 0; q < G; q++) { let sum = 0; const at = (k) => q * line + clamp(k, 0, G - 1) * s; for (let k = -r; k <= r; k++) sum += a[at(k)]; for (let k = 0; k < G; k++) { out[at(k)] = sum / (2 * r + 1); sum += a[at(k + r + 1)] - a[at(k - r)]; } } a = out; } return a; }
function distance(mask, value) { // exact distance in metres to the nearest cell holding `value`
  const INF = 1e12, d = Float64Array.from(mask, (v) => (v === value ? 0 : INF)), f = new Float64Array(G), v = new Int32Array(G), z = new Float64Array(G + 1);
  const pass = (at) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < G; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < G; q++) { while (z[k + 1] < q) k++; d[at(q)] = (q - v[k]) ** 2 + f[v[k]]; } };
  for (let i = 0; i < G; i++) { for (let j = 0; j < G; j++) f[j] = d[j * G + i]; pass((q) => q * G + i); }
  for (let j = 0; j < G; j++) { for (let i = 0; i < G; i++) f[i] = d[j * G + i]; pass((q) => j * G + q); }
  return Float32Array.from(d, (x) => Math.sqrt(x) * cell);
}
// The satellite's 10 m steps are smoothed out of the shoreline, then a little natural unevenness is added back
{
  const a = distance(land, 1), w = distance(land, 0), field = blur(Float32Array.from(a, (d, i) => clamp(d > 0 ? d : -w[i], -40, 40)), 4);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const x = (i + 0.5) * cell, z = (j + 0.5) * cell; land[j * G + i] = field[j * G + i] + (noise(x / 13, z / 13) - 0.5) * 2.6 + (noise(x / 5, z / 5) - 0.5) * 1.1 < 0 ? 1 : 0; }
  for (const p of roads) for (let i = 1; i < p.pts.length; i++) { const [a, b] = p.pts[i - 1], [c, d] = p.pts[i], n = Math.ceil(Math.hypot(c - a, d - b)); for (let k = 0; k <= n; k++) { const x = a + ((c - a) * k) / n, z = b + ((d - b) * k) / n; if (z > 560 || x > 780) for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) land[Math.floor((z + HALF) / cell + v) * G + Math.floor((x + HALF) / cell + u)] = 1; } } // tracks across the lagoons stay dry
}
const toLand = distance(land, 1), toWater = distance(land, 0);
const shore = Float32Array.from(toLand, (d, i) => (d > 0 ? d : -toWater[i])); // positive in water
const shoreAt = (x, z) => shore[clamp(Math.floor((z + HALF) / cell), 0, G - 1) * G + clamp(Math.floor((x + HALF) / cell), 0, G - 1)];

// Inland lagoons: water that cannot reach the sea
const sea = new Uint8Array(G * G);
{ const stack = [0]; sea[0] = 1; while (stack.length) { const c = stack.pop(), i = c % G; for (const d of [i > 0 ? c - 1 : -1, i < G - 1 ? c + 1 : -1, c - G, c + G]) if (d >= 0 && d < G * G && !land[d] && !sea[d]) { sea[d] = 1; stack.push(d); } } }
const inland = Uint8Array.from(land, (l, i) => (!l && !sea[i] ? 1 : 0));
const toInland = distance(inland, 1), toSea = distance(sea, 1);
const at = (grid, x, z) => grid[clamp(Math.floor((z + HALF) / cell), 0, G - 1) * G + clamp(Math.floor((x + HALF) / cell), 0, G - 1)];

// 4. Colour. Land and water are upsampled apart so the shoreline stays sharp
const split = (wantLand) => { // 10 m colours of one side, grown over the other
  const out = {}, w0 = Float32Array.from(band.n, (n, i) => { if (wantLand) return step(1100, 2200, n); const x = ((i % SIZE) + 0.5) * 10 + frame.x0 - frame.cx, z = frame.cy - frame.y1 + (Math.floor(i / SIZE) + 0.5) * 10; return x > 60 && x < 240 && z > -250 && z < 60 && piers.some((p) => toLine([x, z], p.pts) < 17) ? 0 : 1 - step(500, 1100, n); });
  for (const c of "rgb") { let v = Float32Array.from(band[c], (x, i) => x * w0[i]), w = w0.slice(); for (let pass = 0; pass < 5; pass++) { const v2 = v.slice(), w2 = w.slice(); for (let j = 1; j < SIZE - 1; j++) for (let i = 1; i < SIZE - 1; i++) { const k = j * SIZE + i; if (w[k] > 0.5) continue; let sv = v[k], sw = w[k]; for (const d of [-1, 1, -SIZE, SIZE]) { sv += v[k + d]; sw += w[k + d]; } if (sw > 0) { v2[k] = sv / sw; w2[k] = Math.min(1, sw); v2[k] *= w2[k]; } } v = v2; w = w2; } out[c] = Float32Array.from(v, (x, i) => (w[i] > 0.05 ? x / w[i] : band[c][i])); }
  return out;
};
const landColour = split(true), waterColour = split(false);
const tone = (v) => 255 * Math.pow(clamp(v / 3300), 0.58);
const DEEP = [16, 52, 92];
const fbm = (x, z) => noise(x, z) * 0.5 + noise(x * 2.1 + 17, z * 2.1 + 5) * 0.3 + noise(x * 4.3 + 3, z * 4.3 + 29) * 0.2;
const LAGOON = [[-300, -425], [-200, -500], [-50, -500], [175, -475], [240, -350], [235, -100], [180, 40], [125, 110], [-50, 270], [-175, 290], [-300, 125], [-350, -50], [-355, -150], [-500, -300], [-525, -375]];
const LAGOON_LINE = [...LAGOON, LAGOON[0]];
const greenness = (x, z) => { const r = read(band.r, x, z), n = read(band.n, x, z); return (n - r) / (n + r + 1); };
const roadNear = ([x, z], max) => roads.reduce((m, r) => Math.min(m, toLine([x, z], r.pts)), max);

// 5. Houses: real outlines, each turned into the tightest rectangle. Roof colours follow aerial photos of the village
const houses = [];
const MOSQUE = [470, 66], SHIPYARD = [279.5, -294]; // given by the owner
const TIN = [[168, 170, 170], [188, 190, 188], [146, 148, 150], [206, 207, 203]], RUST = [[134, 88, 66], [120, 74, 58]], PAINTED = [[96, 142, 134], [112, 146, 166], [78, 112, 94]];
for (const { ar, pts } of JSON.parse(fs.readFileSync("houses.json"))) {
  if (ar < 9 || pts.length < 4) continue;
  let best = null;
  for (let i = 1; i < pts.length; i++) {
    const a = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]), c = Math.cos(a), s = Math.sin(a), u = pts.map((p) => p[0] * c + p[1] * s), v = pts.map((p) => -p[0] * s + p[1] * c), x0 = Math.min(...u), x1 = Math.max(...u), y0 = Math.min(...v), y1 = Math.max(...v), size = (x1 - x0) * (y1 - y0);
    if (!best || size < best.size) best = { size, a, w: x1 - x0, d: y1 - y0, x: ((x0 + x1) / 2) * c - ((y0 + y1) / 2) * s, z: ((x0 + x1) / 2) * s + ((y0 + y1) / 2) * c };
  }
  const fit = Math.sqrt(Math.max(0.6, ar / best.size)), long = best.w >= best.d, w = (long ? best.w : best.d) * fit, d = (long ? best.d : best.w) * fit;
  if (Math.hypot(best.x - MOSQUE[0], best.z - MOSQUE[1]) < 8) { console.log("old mosque", best); continue; } // has its own model
  if (shoreAt(best.x, best.z) > -4) continue; // boats and piers were outlined too
  const t = rand(), roof = ar > 230 ? (t < 0.4 ? PAINTED[0] : TIN[1]) : t < 0.66 ? TIN[Math.floor(rand() * 4)] : t < 0.86 ? RUST[Math.floor(rand() * 2)] : t < 0.97 ? PAINTED[Math.floor(rand() * 3)] : [168, 82, 62];
  houses.push({ x: best.x, z: best.z, w, d, a: -(best.a + (long ? 0 : Math.PI / 2)), h: ar < 22 ? 2.3 : ar > 230 ? 4 : rand() < 0.07 ? 5.6 : 2.7 + rand() * 0.5, roof: roof.map((v) => v * (0.94 + rand() * 0.1)) });
}
// Garden walls along the lanes, wherever there are houses behind them
const walls = [], nearHouse = (x, z, r) => houses.some((h) => Math.abs(h.x - x) < r && Math.abs(h.z - z) < r && Math.hypot(h.x - x, h.z - z) < r);
const hits = (x, z, pad) => houses.some((h) => { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.a), s = Math.sin(h.a); return Math.abs(dx * c - dz * s) < h.w / 2 + pad && Math.abs(dx * s + dz * c) < h.d / 2 + pad; });
for (const { pts } of roads) for (let i = 1; i < pts.length; i++) {
  const [a, b] = pts[i - 1], [c, d] = pts[i], l = Math.hypot(c - a, d - b), ux = (c - a) / l, uz = (d - b) / l, step5 = 5.2;
  for (let t = step5; t < l - 2; t += step5) for (const side of [-1, 1]) {
    const x = a + ux * t - uz * side * 3.1, z = b + uz * t + ux * side * 3.1;
    if (rand() < 0.2 || !nearHouse(x, z, 17) || hits(x, z, 0.4) || roadNear([x, z], 50) < 2.8) continue;
    walls.push({ x, z, a: Math.atan2(-uz, ux), l: step5 + 0.1 });
  }
}

// 6. Trees, where the satellite sees green
const trees = []; // x, z, size, kind (0 broadleaf, 1 mangrove, 2 palm), colour
for (let z = -1400; z < 1400; z += 8.6) for (let x = -1400; x < 1400; x += 8.6) for (let again = 0; again < (inside([x, z], VILLAGE) ? 2 : 1); again++) {
  const px = x + (rand() - 0.5) * 8, pz = z + (rand() - 0.5) * 8, s = shoreAt(px, pz);
  const bank = at(toInland, px, pz) < 16; // mangroves lean out over the lagoon edge
  if (s > (bank ? 1.2 : -5)) continue;
  const g = greenness(px, pz), wet = at(toInland, px, pz), open = at(toSea, px, pz), town = inside([px, pz], VILLAGE);
  if (toLine([px, pz], [[211, -37], [192, 18]]) < 13 || (px > 205 && px < 262 && pz > -176 && pz < -76)) continue; // the Eid beaches
  // The view of the mosque (camera from compass angles 100 to 155, see spots.ts) stays open
  { const d = Math.hypot(px - MOSQUE[0], pz - MOSQUE[1]), a = (Math.atan2(px - MOSQUE[0], pz - MOSQUE[1]) * 180) / Math.PI; if (d < 62 && a > 92 && a < 160) continue; }
  if (Math.hypot(px - MOSQUE[0], pz - MOSQUE[1]) < 17 || Math.hypot(px - SHIPYARD[0], pz - SHIPYARD[1]) < 23) continue;
  const lived = town || nearHouse(px, pz, 24);
  if (inside([px, pz], PITCH) || g < (lived ? 0.3 : bank ? 0.3 : 0.62) || rand() > step(lived || bank ? 0.22 : 0.5, lived || bank ? 0.5 : 0.8, g) || roadNear([px, pz], 50) < (lived ? 3.6 : 5.5) || (lived && hits(px, pz, 0.9))) continue;
  // Coconut palms stand in groves, as in the aerial photos: behind the harbour beach, along the shore and the lagoons, and in clumps inland
  const clump = step(0.5, 0.62, fbm(px / 95 + 7, pz / 95 + 3)), harbourGrove = open < 130 && px > -260 && px < 330 && pz > -60 && pz < 520;
  const palms = lived ? 0.42 : harbourGrove ? 0.82 : wet < 16 ? 0.05 : wet < 30 ? 0.18 + clump * 0.4 : wet < 90 ? 0.22 + clump * 0.6 : open < 75 ? 0.45 + clump * 0.45 : 0.05 + clump * 0.62;
  const kind = rand() < palms ? 2 : wet < 42 && !lived ? 1 : 0;
  const c = lived ? [82, 106, 60] : ["r", "g", "b"].map((k) => tone(read(landColour[k], px, pz))), v = 0.88 + rand() * 0.3;
  trees.push({ x: px, z: pz, kind, size: kind === 1 ? 0.7 + rand() * 0.4 : kind === 2 ? (lived ? 0.8 + rand() * 0.4 : 1.05 + rand() * 0.5) : lived ? 0.5 + rand() * 0.42 : 0.8 + rand() * 0.55, c: [c[0] * v * 0.95 + rand() * 12, c[1] * v * 1.12 + 6, c[2] * v * 0.8] });
}
trees.sort(() => rand() - 0.5); // so phones can simply draw the first half

// 7. Paint the ground
const P = 4096, px = EXTENT / P, ground = Buffer.alloc(P * P * 3), shade = new Float32Array(P * P);
const blob = (x, z, r, k) => { const ci = (x + HALF) / px, cj = (z + HALF) / px, R = r / px; for (let j = Math.max(0, Math.floor(cj - R)); j < Math.min(P, cj + R); j++) for (let i = Math.max(0, Math.floor(ci - R)); i < Math.min(P, ci + R); i++) { const d = Math.hypot(i - ci, j - cj) / R; if (d < 1) shade[j * P + i] = Math.max(shade[j * P + i], k * (1 - d * d)); } };
for (const t of trees) blob(t.x - 2 * t.size, t.z + 1.7 * t.size, (t.kind === 2 ? 3.6 : 5.4) * t.size, t.kind === 2 ? 0.34 : 0.5);
for (const h of houses) for (const o of [-0.32, 0, 0.32]) blob(h.x - 1.2 + Math.cos(h.a) * h.w * o, h.z + 1 - Math.sin(h.a) * h.w * o, h.d * 0.75, 0.38);
let yards = new Float32Array(600 * 600);
for (let j = 0; j < 600; j++) for (let i = 0; i < 600; i++) yards[j * 600 + i] = nearHouse(i * 6 + 3 - HALF, j * 6 + 3 - HALF, 21) ? 1 : 0;
for (let pass = 0; pass < 3; pass++) { const next = yards.slice(); for (let j = 1; j < 599; j++) for (let i = 1; i < 599; i++) { let v = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) v += yards[(j + q) * 600 + i + p]; next[j * 600 + i] = v / 9; } yards = next; }
const yardAt = (x, z) => { const u = (x + HALF) / 6 - 0.5, v = (z + HALF) / 6 - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; if (i < 0 || j < 0 || i > 598 || j > 598) return 0; const k = j * 600 + i; return (yards[k] * (1 - a) + yards[k + 1] * a) * (1 - b) + (yards[k + 600] * (1 - a) + yards[k + 601] * a) * b; };
// The paved path behind the harbour beach
const shorePath = [];
for (let z = -340; z <= -20; z += 16) { let x = 120; while (x < 330 && shoreAt(x, z) > 0) x += 1.5; shorePath.push([x + 19, z]); }
for (let pass = 0; pass < 3; pass++) for (let i = 1; i < shorePath.length - 1; i++) shorePath[i][0] = (shorePath[i - 1][0] + shorePath[i][0] * 2 + shorePath[i + 1][0]) / 4;
const roadPaint = new Float32Array(P * P);
for (const r of roads) { const w = r.tags.highway === "path" ? 1.6 : 2.5; for (let i = 1; i < r.pts.length; i++) { const [a, b] = r.pts[i - 1], [c, d] = r.pts[i], x0 = Math.min(a, c) - 6, x1 = Math.max(a, c) + 6, z0 = Math.min(b, d) - 6, z1 = Math.max(b, d) + 6; for (let j = Math.floor((z0 + HALF) / px); j <= (z1 + HALF) / px; j++) for (let k = Math.floor((x0 + HALF) / px); k <= (x1 + HALF) / px; k++) { const v = 1 - step(w - 0.6, w + 1, toLine([(k + 0.5) * px - HALF, (j + 0.5) * px - HALF], [[a, b], [c, d]])); if (v > roadPaint[j * P + k]) roadPaint[j * P + k] = v; } } }
const smoothShore = (x, z) => { const u = (x + HALF) / cell - 0.5, v = (z + HALF) / cell - 0.5, i = clamp(Math.floor(u), 0, G - 2), j = clamp(Math.floor(v), 0, G - 2), a = clamp(u - i), b = clamp(v - j), k = j * G + i; return (shore[k] * (1 - a) + shore[k + 1] * a) * (1 - b) + (shore[k + G] * (1 - a) + shore[k + G + 1] * a) * b; };
for (let j = 0; j < P; j++) for (let i = 0; i < P; i++) {
  const x = (i + 0.5) * px - HALF, z = (j + 0.5) * px - HALF, k = j * P + i, s = smoothShore(x, z);
  const wet = step(-0.8, 0.8, s), n1 = noise(x / 2.2, z / 2.2), n2 = noise(x / 7 + 40, z / 7), n3 = noise(x / 26, z / 26 + 9), out = [0, 0, 0];
  if (wet > 0) {
    let c = ["r", "g", "b"].map((q) => tone(read(waterColour[q], x, z)));
    const bright = (c[0] + c[1] + c[2]) / 3, reef = step(70, 130, bright) * step(6, 30, s); // coral heads and ripples on the shallow flats
    if (x > -530 && x < 245 && z > -505 && z < 295 && inside([x, z], LAGOON)) {
      const wx = x * 0.8 - z * 0.6 + (fbm(x / 60, z / 60) - 0.5) * 70, wz = x * 0.6 + z * 0.8 + (fbm(x / 60 + 9, z / 60 + 40) - 0.5) * 70; // bent and turned, so no straight edges
      const inner = step(4, 60, toLine([x, z], LAGOON_LINE) + (s < 25 ? 40 : 0)), east = step(-190, 110, x + z * 0.15), broad = fbm(wx / 150 + 11, wz / 150 + 4);
      const grass = step(0.40, 0.74, fbm(wx / 78 + 2, wz / 78 + 31) + east * (1 - step(30, 170, s)) * 0.26 - (1 - east) * 0.12), fleck = step(0.55, 0.85, noise(wx / 4.2, wz / 2.4)) * step(0.35, 0.7, noise(wx / 17, wz / 13));
      c = c.map((v, q) => v * (1 + (broad - 0.5) * 0.24 * inner));
      const k = grass * step(3, 16, s) * inner * (0.52 + n2 * 0.1); c = c.map((v, q) => v * (1 - k) + [36, 74, 78][q] * k); // seagrass beds, thickest off the village beach
      const p = inner * (fleck * grass * 0.16 + step(0.52, 0.8, fbm(wx / 52 + 50, wz / 52 + 8)) * (1 - grass) * 0.2 * (1 - step(120, 260, s))); c = c.map((v, q) => v * (1 - p) + [146, 184, 160][q] * p); // sand showing through
    }
    const m = 1 + reef * ((n1 - 0.5) * 0.1 + (n2 - 0.5) * 0.16 + (n3 - 0.5) * 0.08);
    const open = inside([x, z], REEF) ? 0 : step(0, 130, toLine([x, z], REEF_LINE)); // past the reef edge the satellite only sees haze
    c = c.map((v, q) => (v * m * [0.92, 1.06, 1.06][q]) * (1 - open) + DEEP[q] * open);
    for (let q = 0; q < 3; q++) out[q] += c[q] * wet;
  }
  if (wet < 1) {
    let c = ["r", "g", "b"].map((q) => tone(read(landColour[q], x, z)));
    const g = greenness(x, z), leafy = step(0.45, 0.75, g), m = 1 + (n1 - 0.5) * (0.06 + leafy * 0.34) + (n2 - 0.5) * (0.05 + leafy * 0.26);
    const beach = step(-9, -2, s) * (1 - step(20, 60, at(toSea, x, z))) * 0.75, sand = [210, 197, 168], road = roadPaint[k] * (0.72 + n2 * 0.2);
    c = c.map((v, q) => v * m * [1.0, 1.02, 0.94][q]).map((v, q) => v * (1 - beach) + sand[q] * beach).map((v, q) => v * (1 - road) + [206, 198, 182][q] * road);
    const yard = yardAt(x, z);
    if (yard > 0.01) { const k = (1 - road) * 0.62 * step(0, 1, yard + (n2 - 0.5) * 0.35), soil = [168 + n3 * 26, 160 + n3 * 24, 128 + n3 * 20]; c = c.map((v, q) => v * (1 - k) + soil[q] * (0.9 + n2 * 0.2) * k); }
    if (x > 150 && x < 340 && z > -350 && z < -10) { const k = 1 - step(1.7, 2.2, toLine([x, z], shorePath)); c = c.map((v, q) => v * (1 - k) + [186, 182, 172][q] * (0.96 + n1 * 0.08) * k); }
    c = c.map((v, q) => (v > 172 ? 172 + (v - 172) * 0.42 : v) * [1, 0.98, 0.92][q]); // sand: warm and soft, not white
    const mud = step(9, 1, at(toInland, x, z)) * (0.55 + n2 * 0.4); c = c.map((v, q) => v * (1 - mud) + [92, 86, 64][q] * (0.85 + n1 * 0.3) * mud); // wet, dark margin of the lagoons
    if (Math.abs(x - MOSQUE[0]) < 24 && Math.abs(z - MOSQUE[1]) < 24) { const k = step(16, 13, Math.hypot(x - MOSQUE[0], z - MOSQUE[1]) + (n2 - 0.5) * 2) * 0.85; c = c.map((v, q) => v * (1 - k) + [158, 156, 150][q] * (0.86 + n1 * 0.28) * k); } // coral gravel yard
    if (inside([x, z], PITCH)) { const worn = fbm(x / 21, z / 21), pitch = [178 - worn * 34, 164 - worn * 20, 124 - worn * 30]; c = pitch.map((v) => v * (0.94 + fbm(x / 4, z / 4) * 0.12)); } // sand and thin grass
    for (let q = 0; q < 3; q++) out[q] += c[q] * (1 - shade[k]) * (1 - wet);
  }
  for (let q = 0; q < 3; q++) ground[k * 3 + q] = clamp(out[q], 0, 255);
}
const image = sharp(ground, { raw: { width: P, height: P, channels: 3 } });
await image.clone().webp({ quality: 80, effort: 5 }).toFile(`${OUT}/ground-4k.webp`);
await image.clone().resize(2048).webp({ quality: 80, effort: 5 }).toFile(`${OUT}/ground-2k.webp`);

// Shore map: red is the distance to the shoreline (128 = shore, 2 per metre), green marks whatever lies nearer to a still lagoon than to the sea,
// blue is the distance to the outer reef edge (128 = edge, 1 per metre, smaller inside)
const M = 1024, mask = Buffer.alloc(M * M * 3);
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = ((i + 0.5) * EXTENT) / M - HALF, z = ((j + 0.5) * EXTENT) / M - HALF, k = (j * M + i) * 3; mask[k] = clamp(128 + smoothShore(x, z) * 2, 0, 255); mask[k + 1] = 255 * step(-5, 5, at(toSea, x, z) - at(toInland, x, z)); mask[k + 2] = clamp(128 + (inside([x, z], REEF) ? -1 : 1) * toLine([x, z], REEF_LINE), 0, 255); }
await sharp(mask, { raw: { width: M, height: M, channels: 3 } }).png({ compressionLevel: 9 }).toFile(`${OUT}/shore.png`);

// Placements: houses, trees, then walls (12, 10 and 8 bytes each)
const bin = Buffer.alloc(12 + houses.length * 12 + trees.length * 10 + walls.length * 8);
bin.writeUInt32LE(houses.length, 0); bin.writeUInt32LE(trees.length, 4); bin.writeUInt32LE(walls.length, 8);
let o = 12;
for (const h of houses) { bin.writeInt16LE(Math.round(h.x * 10), o); bin.writeInt16LE(Math.round(h.z * 10), o + 2); bin.writeInt16LE(Math.round(h.a * 1000), o + 4); bin[o + 6] = Math.min(255, Math.round(h.w * 5)); bin[o + 7] = Math.min(255, Math.round(h.d * 5)); bin[o + 8] = Math.round(h.h * 10); h.roof.forEach((c, q) => { bin[o + 9 + q] = c; }); o += 12; }
for (const t of trees) { bin.writeInt16LE(Math.round(t.x * 10), o); bin.writeInt16LE(Math.round(t.z * 10), o + 2); bin[o + 4] = t.kind; bin[o + 5] = Math.round(t.size * 100); t.c.forEach((c, q) => { bin[o + 6 + q] = clamp(c, 0, 255); }); o += 10; }
for (const w of walls) { bin.writeInt16LE(Math.round(w.x * 10), o); bin.writeInt16LE(Math.round(w.z * 10), o + 2); bin.writeInt16LE(Math.round(w.a * 1000), o + 4); bin[o + 6] = Math.round(w.l * 10); o += 8; }
fs.writeFileSync(`${OUT}/placements.bin`, bin);
fs.writeFileSync("outlines.json", JSON.stringify({ lagoons: lagoons.map((l) => l.pts.map((p) => p.map(Math.round))), piers: piers.map((l) => l.pts.map((p) => p.map(Math.round))), village: VILLAGE.map((p) => p.map(Math.round)) }));
console.log({ houses: houses.length, walls: walls.length, trees: trees.length, palms: trees.filter((t) => t.kind === 2).length, mangroves: trees.filter((t) => t.kind === 1).length, landHa: Math.round((land.reduce((a, b) => a + b, 0) * cell * cell) / 1e4), inlandWaterHa: Math.round((inland.reduce((a, b) => a + b, 0) * cell * cell) / 1e4) });
