import { BUMP_GLSL } from "./opening";

/* Shared look: every material reads the same sun, sky and haze, so the island holds together. Colours are display values. */
export const COMMON = /* glsl */ `
uniform float uTime, uDusk, uUnder, uNear;
uniform vec3 uSun;
uniform sampler2D uNoise;
uniform vec4 uHole; uniform vec4 uHoleAt; // mood, strength, radius, time; and x, y, screen height, pixels per CSS pixel
const vec2 WIND = vec2(.83, .56);
vec3 sky(vec3 d) {
  float h = clamp(d.y, 0., 1.), glow = max(dot(normalize(d), uSun), 0.);
  vec3 day = mix(vec3(.76,.89,.95), vec3(.20,.49,.80), pow(h, .52)) + vec3(1.,.93,.75) * (pow(glow, 260.) * .7 + pow(glow, 14.) * .10);
  vec3 dusk = mix(mix(vec3(.50,.42,.55), vec3(1.,.60,.34), pow(glow, 1.6)), vec3(.10,.13,.31), pow(h, .48)) + vec3(1.,.55,.25) * (pow(glow, 420.) * .9 + pow(glow, 20.) * .28);
  return mix(day, dusk, uDusk);
}
vec3 light(vec3 n) { // sun plus sky, as a multiplier on the surface colour
  float s = max(dot(n, uSun), 0.), up = n.y * .5 + .5;
  return mix(vec3(.50,.56,.62) * (.55 + .55 * up) + vec3(1.02,.94,.78) * s * .78, vec3(.25,.25,.40) * (.6 + .6 * up) + vec3(1.,.52,.28) * s * .55, uDusk);
}
vec3 blue(vec3 d) { return mix(vec3(.02,.20,.35), vec3(.16,.60,.70), smoothstep(-.35, .45, d.y)); }
/** An old photograph of the scene, inside the opening only (opening.ts) */
#ifdef VERTEX_STAGE
vec3 aged(vec3 c) { return c; }
#else
vec3 aged(vec3 c) {
  if (uHole.x < .5 || uHole.x > 1.5) return c;
  float in1 = 1.; if (uHole.z < 1e5) { vec2 d = vec2(gl_FragCoord.x, uHoleAt.z * uHoleAt.w - gl_FragCoord.y) / uHoleAt.w - uHoleAt.xy; float a = atan(d.y, d.x); in1 = smoothstep(7., -7., length(d) - uHole.z * (1. + (${BUMP_GLSL}))); }
  float l = dot(c, vec3(.32,.56,.12)); return mix(c, mix(vec3(.17,.105,.06), vec3(.97,.86,.67), smoothstep(.04, .86, l)), in1 * uHole.y);
}
#endif
vec3 atmos(vec3 c, vec3 p) {
  vec3 v = p - cameraPosition; float d = length(v);
  if (uUnder > .5) {
    vec3 deep = blue(v / d);
    c *= mix(vec3(1.), vec3(.46,.86,.94), clamp(d / 58., 0., 1.));
    return mix(c, deep, 1. - exp(-pow(d / 52., 1.8)));
  }
  c = mix(vec3(dot(c, vec3(.30,.59,.11))), c, .80); // photos of Baarah are calmer than the satellite's colours
  float f = 1. - exp(-pow(d / 9500., 1.7));
  return aged(mix(c, sky(normalize(vec3(v.x, max(v.y, 0.) + .02 * d, v.z))), f));
}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
/** Same kind of noise read from a small picture: much cheaper, for shading. */
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); return texture2D(uNoise, (i + f * f * (3. - 2. * f) + .5) / 256.).r; }
/** Gusts travelling with the wind; trees, water and leaves all read this. */
float gust(vec2 p) { return cloud((p - WIND * uTime * 11.) / 74.) * .65 + cloud((p - WIND * uTime * 15.) / 27.) * .35; }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
`;

/**
 * Trees come in a light and a detailed version of the same shape. Coming closer, the detailed one fades in over the light one,
 * which leaves only once it is fully covered. Both distances are fixed, so a tree changes once and never flips back and forth.
 */
const SWAP = /* glsl */ `
uniform float uShare;
float ratio(vec3 root) { return distance(root, cameraPosition) / (uNear * (.94 + .12 * hash(root.xz * .173))); }`;

export const GROUND_VS = /* glsl */ `
varying vec3 vP;
void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

export const GROUND_FS = /* glsl */ `
${COMMON}
uniform sampler2D uGround, uShore, uRipple;
varying vec3 vP;
vec2 spin(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
/** The ripple picture laid twice, turned and at unrelated sizes, mixed by noise that never repeats. */
vec2 waves(vec2 p, float size, vec2 run) {
  vec2 bend = vec2(cloud(p / (size * 2.3)), cloud(p / (size * 2.3) + 37.)) - .5;
  vec2 a = texture2D(uRipple, p / size + bend * .5 + run).xy - .5;
  vec2 b = spin(texture2D(uRipple, spin(p, 1.13) / (size * 1.618) - bend * .4 + spin(run, 1.13) * .8).xy - .5, -1.13);
  return mix(a, b * 1.15, smoothstep(.25, .75, cloud(p / (size * 1.37) + 11.)));
}
vec2 ripple(vec2 p, float d) {
  vec2 r = waves(p, 107., -WIND * uTime * .012) * .5 * exp(-d / 1500.) + waves(p, 263., -WIND * uTime * .006) * .34 * exp(-d / 2200.);
  if (d < 1900.) r += waves(p, 31., -WIND * uTime * .034) * .9 * exp(-d / 650.);
  if (d < 650.) r += waves(p, 9., -WIND * uTime * .075) * exp(-d / 220.);
  return r * (.40 + 1.15 * (gust(p) * .55 + cloud(p / 211. + 5.) * .45)); // calm and ruffled patches
}
/**
 * Waves on the beach. "phase" counts waves reaching this spot; it drifts along the coast by noise, so neighbouring
 * stretches break at different moments, and each wave has its own size there. Some hardly show at all.
 */
vec3 surf(vec3 c, vec3 sand, vec2 p, float shore, float d, float open) {
  float calm = smoothstep(560., 380., length((p - vec2(-60., -110.)) * vec2(1., .95))); // the harbour lagoon is sheltered
  float power = mix(mix(1., .38, smoothstep(-150., -800., p.x)), .22, calm) * open; // so is the west, behind its wide reef flat
  float period = mix(7.8, 4.6, calm), arrive = uTime / period + noise(p / 88.) * 2.6 + noise(p / 31. + 7.) * .7 + noise(p / 240. + 19.) * 3.;
  // Waves travel at the speed the depth allows, sqrt(g h), so they slow down and bunch up toward the beach
  float slope = mix(.05, .03, calm), run = 2. / (3.13 * slope) * (sqrt(slope * max(shore, 0.) + .16) - .4), phase = arrive;
  vec3 white = mix(vec3(.95,.97,.96), vec3(.72,.60,.63), uDusk);
  float lace = cloud(p * .9 + uTime * .12) * .55 + cloud(p * 2.7 - uTime * .1) * .45, soft = smoothstep(1500., 500., d);
  // Rolling in: a bright leading edge with foam trailing behind it, starting where the water gets shallow
  float u = run / period + phase, k = floor(u), f = fract(u);
  float size = smoothstep(.22, .66, noise(p / 47. + k * 13.7)) * (.55 + .45 * hash(vec2(k, 3.)));
  float reach = (9. + 25. * size) * mix(.4, 1., power), roll = smoothstep(reach, reach * .45, shore) * step(0., shore) * size;
  float edge = smoothstep(0., .05, f) * exp(-f * 6.), trail = exp(-f * 2.1) * smoothstep(.34, .62, lace);
  c *= 1. - .16 * smoothstep(.86, 1., f) * roll * power * soft; // the dark face just ahead of the crest
  c = mix(c, white, clamp((edge * 1.1 + trail * .7) * roll * power * 1.5, 0., .92) * mix(.55, 1., soft));
  // Washing up the sand and sliding back
  float n = floor(phase), g = fract(phase), swell = (.35 + .65 * smoothstep(.2, .85, noise(p / 47. + n * 13.7))) * (.5 + .5 * hash(vec2(n, 3.)));
  float up = g < .3 ? 1. - pow(1. - g / .3, 2.) : 1. - pow((g - .3) / .7, 2.), // thrown up, slowed by gravity, then sliding back faster and faster
     far = swell * mix(1.4, 6.8, power) * (.8 + .4 * cloud(p / 6.)), line = -far * up;
  float damp = smoothstep(-far * (g < .3 ? up : 1. - (g - .3) * .5) - 1.2, -far * .55, shore) * step(shore, .8);
  c = mix(c, sand * vec3(.70,.70,.68), damp * .55 * smoothstep(.02, .2, power));
  float sheet = smoothstep(line - .5, line + .5, shore) * smoothstep(1.5, -.5, shore);
  c = mix(c, mix(sand * vec3(.72,.84,.84), white, .22 + .35 * smoothstep(.45, .8, lace)), sheet * .72 * smoothstep(.02, .2, power));
  c = mix(c, white, smoothstep(1.1, .1, abs(shore - line - .5)) * (.45 + .5 * lace) * (1. - g * .75) * smoothstep(.02, .3, power));
  return c;
}
/** Swell breaking along the outer reef, where the sea floor rises suddenly. */
vec3 breakers(vec3 c, vec2 p, float edge, float shore, float d) {
  float out01 = edge + 62., run = 2. / (3.13 * .09) * (sqrt(.09 * max(out01, 0.) + .8) - .894), u = run / 8.6 + uTime / 8.6 + noise(p / 130.) * 3. + noise(p / 47.) * .8, k = floor(u), f = fract(u);
  float size = smoothstep(.28, .66, noise(p / 90. + k * 9.1)) * smoothstep(-4., 6., out01) * smoothstep(46., 14., out01) * smoothstep(44., 60., shore);
  float lace = cloud(p * .5) * .6 + cloud(p * 1.6 + uTime * .1) * .4;
  return mix(c, mix(vec3(.94,.97,.96), vec3(.70,.60,.64), uDusk), clamp((smoothstep(0., .06, f) * exp(-f * 7.) + exp(-f * 2.4) * smoothstep(.42, .7, lace) * .6) * size, 0., .85) * smoothstep(5200., 900., d));
}
void main() {
  vec3 v = vP - cameraPosition; float d = length(v); v /= d;
  vec2 uv = vec2(vP.x, -vP.z) / 3600. + .5;
  bool on = max(abs(uv.x - .5), abs(uv.y - .5)) < .499;
  vec3 c = on ? texture2D(uGround, uv).rgb : vec3(.0627, .2039, .3608);
  vec4 m = on ? texture2D(uShore, uv) : vec4(1., 0., 1., 1.);
  float shore = (m.r * 255. - 128.) * .5, water = smoothstep(-.7, .7, shore), still = m.g;
  bool beach = shore > -9. && shore < 48. && still < .5;
  vec3 land = c, wet = c;
  if (water < 1. || beach) {
    land = c * mix(light(vec3(0., 1., 0.)) * .92, vec3(1.), .12);
    if (d < 2200.) {
      float green = smoothstep(.0, .12, c.g - c.r), g1 = cloud(vP.xz * 1.1) - .5, g2 = cloud(vP.xz * 3.7 + 9.) - .5, g3 = cloud(vP.xz * 11.) - .5;
      land *= 1. + (cloud(vP.xz * .35) - .5) * .16 * exp(-d / 900.) + g1 * (.20 + .22 * green) * exp(-d / 520.) + g2 * (.20 + .16 * green) * exp(-d / 260.) + g3 * .22 * exp(-d / 90.);
    }
  }
  if (water > 0.) {
    vec2 r = ripple(vP.xz, d) * mix(1., .10, still);
    vec3 n = normalize(vec3(r.x * .55, 1., r.y * .55));
    float fres = .02 + mix(.47, .62, still) * pow(1. - max(dot(n, -v), 0.), 5.);
    vec3 R = reflect(v, n); R.y = abs(R.y) + .01;
    float sh = 1. - smoothstep(0., 26., shore);
    vec3 body = c * mix(vec3(1.), vec3(.30,.30,.46), uDusk) * (1. + (r.x + r.y) * .32);
    body = mix(body, body * vec3(1.10,1.12,1.08), sh * (1. - still)); // clear shallows
    if (d < 1100. && still < .5) {
      float web = pow(1. - abs(texture2D(uRipple, vP.xz / 15. + uTime * .017).x + texture2D(uRipple, vP.zx / 19. - uTime * .014).y - 1.), 14.);
      body += web * .10 * exp(-d / 320.) * smoothstep(.42, .75, c.g) * (1. - uDusk);
    }
    wet = mix(body, sky(R), fres);
    float far = exp(-d / 420.), glint = pow(max(dot(R, uSun), 0.), mix(70., 420., far)) * mix(.13, .72, far) + pow(max(dot(R, uSun), 0.), 30.) * .05;
    wet += mix(vec3(1.,.96,.86), vec3(1.,.55,.26), uDusk) * glint * .75 / (1. + glint * 1.5); // sparkles, never plain white
    float edge = m.b * 255. - 128.;
    if (edge > -70. && edge < 0. && shore > 45.) wet = breakers(wet, vP.xz, edge, shore, d);
  }
  vec3 c1 = mix(land, wet, water);
  if (beach) {
    vec2 o = vec2(.0009, .0004); // the shore map has coarse steps: average a few readings for a smooth wave edge
    float even = (texture2D(uShore, uv + o).r + texture2D(uShore, uv - o).r + texture2D(uShore, uv + o.yx * vec2(-1., 1.)).r + texture2D(uShore, uv + o.yx * vec2(1., -1.)).r + m.r) * .2;
    c1 = surf(c1, land, vP.xz, (even * 255. - 128.) * .5, d, 1. - smoothstep(.0, .5, still));
  }
  gl_FragColor = vec4(atmos(c1, vP), 1.);
}`;

/* Trees near the camera: leaf cards cut out by the picture, lit as one round mass, glowing a little against the sun. */
export const LEAF_VS = /* glsl */ `
#define VERTEX_STAGE
${COMMON}${SWAP}
attribute float aLeaf;
varying vec3 vP, vN, vC; varying vec2 vU; varying float vK, vH, vFade;
#ifdef PLANT
attribute vec4 aCol; varying vec3 vOwn;
#endif
void main() {
#ifdef PLANT
  vOwn = aCol.rgb;
#endif
  vec3 root = instanceMatrix[3].xyz; vK = aLeaf; vU = uv; vC = instanceColor; vH = clamp(position.y / 8., 0., 1.);
  vec4 w = instanceMatrix * vec4(position, 1.); w.w = 1.; // the corner used by the rank would bend it
  float close = ratio(root), rank = instanceMatrix[0].w;
  float keep = clamp((uShare - rank) * 70., 0., 1.); // some trees are left out, from high up or on slower devices: the same ones in both versions, or trees would pop up from nothing
  // The change from light to detailed: both stand still, the detailed one fades in over the light one, which fades out only once it is covered
  vFade = keep * (LIGHT > 0 ? smoothstep(.56, .74, close) : 1. - smoothstep(.76, .99, close));
  if (vFade < .01) { gl_Position = vec4(2., 2., 2., 1.); return; }
#if LIGHT < 1
  // Stiff trunk, bending crown: the lean grows with height. Fronds and leaves give way more than wood
  float g = gust(root.xz), high = max(position.y, 0.) / 8., own = hash(root.xz * .31) * 6.28, frond = step(.5, aLeaf) * step(aLeaf, 1.5);
  float lean = (.10 + .75 * g * g) * pow(high, 1.8) * (1. + frond * .5), rock = sin(uTime * (1.5 - .35 * high) + own) * (.03 + .17 * g) * pow(high, 1.8);
  float calm = smoothstep(.55, .85, close); // both versions sway alike where they change places
  w.xz += mix(WIND * (lean + rock) + vec2(-WIND.y, WIND.x) * rock * .4, WIND * (.12 + .10 * sin(uTime * 1.2 - dot(root.xz, WIND) * .05)) * position.y * .06, calm);
  if (aLeaf < 1.5) w.xyz += (1. - calm) * (.02 + .10 * g) * (1. + frond) * sin(uTime * (3.1 + own * .2) + w.zxy * 1.9);
#else
  w.xz += WIND * (.12 + .10 * sin(uTime * 1.2 - dot(root.xz, WIND) * .05)) * position.y * .06; // far away a gentle lean is enough
#endif
  vP = w.xyz; vN = normalize(mat3(instanceMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const LEAF_FS = /* glsl */ `
${COMMON}
uniform sampler2D uLeaf;
varying vec3 vP, vN, vC; varying vec2 vU; varying float vK, vH, vFade;
#ifdef PLANT
varying vec3 vOwn;
#endif
void main() {
  vec3 n = normalize(vN), c; float cover = 1.; float d = length(vP - cameraPosition);
#ifdef PLANT
  c = vOwn;
#if PLANT > 1
  vec4 t = texture2D(uLeaf, vU, -.5); cover = clamp((t.a - .4) / max(fwidth(t.a), .0001) + .5, 0., 1.); if (cover < .02) discard; c = t.rgb;
#endif
  float leaf = step(vK, 1.25); c *= mix(1., vC.r, leaf);
  c = c * light(n) * mix(1.08, .62 + .62 * clamp(vP.y / 5., 0., 1.), leaf) + c * vec3(1.,.95,.4) * leaf * (pow(max(dot(normalize(vP - cameraPosition), uSun), 0.), 3.) * .4 + .10 * max(dot(n, uSun), 0.)) * (1. - .75 * uDusk);
#else
  if (vK < 1.5) {
    vec4 t = texture2D(uLeaf, vU, -.7); float cut = mix(.5, .3, clamp(d / 300., 0., 1.));
    cover = clamp((t.a - cut) / max(fwidth(t.a), .0001) + .5, 0., 1.); if (cover < .02) discard; // soft leaf edges
    vec3 v = normalize(vP - cameraPosition); float through = pow(max(dot(v, uSun), 0.), 3.) * .35;
    float tone = t.r / max(t.a, .4);
    c = (vK > .5 ? vC : mix(vC, vec3(dot(vC, vec3(.3,.6,.1))), .14)) * (.46 + .86 * tone);
#ifdef REAL
    c = mix(vec3(dot(t.rgb, vec3(.3,.6,.1))), t.rgb, .92) * vec3(1.18,1.13,.92) * (vC.g / .41); // the picture's own greens, a little different on every palm
    tone = .8;
#endif
    if (vK > 1.1) c = vec3(.38,.32,.21) * (.5 + .8 * tone); // dry fronds
    c *= light(n) * (vK > .5 ? 1.05 : .52 + .72 * vH);
    c += vC * vec3(1.,.9,.45) * (through * .8 + .10 * max(dot(n, uSun), 0.)) * tone * (1. - .75 * uDusk);
  }
#ifdef REAL
  else if (vK < 2.5) c = (vK < 2.1 ? mix(vec3(.36,.42,.14), vec3(.52,.37,.17), step(.5, fract(vC.r * 41. + floor(vU.x * 3.) * .37))) : vec3(.42,.38,.20)) * light(n) * .95;
#endif
  else if (vK < 2.5) c = vC * light(n) * (LIGHT > 0 ? .50 + .40 * vH : .38 + .40 * vH);
  else c = vec3(.45,.38,.30) * light(n) * (.92 + .08 * sin(vP.y * 9.)) * (.8 + .3 * vH) * 1.15;
#endif
  gl_FragColor = vec4(atmos(c, vP), cover * vFade);
}`;

/* Houses: one box with a hipped roof, stretched per house. Windows light up at dusk. */
export const HOUSE_VS = /* glsl */ `
attribute float aRoof; attribute vec2 aWall;
varying vec3 vP, vC; varying vec2 vW; varying float vRoof; flat varying float vId;
void main() {
  vec4 w = instanceMatrix * vec4(position, 1.);
  vec3 s = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vP = w.xyz; vC = instanceColor; vRoof = aRoof; vW = vec2(aWall.x * (aWall.y > .5 ? s.z : s.x), position.y * s.y);
  vId = fract(instanceMatrix[3].x * .137 + instanceMatrix[3].z * .071);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const HOUSE_FS = /* glsl */ `
${COMMON}
varying vec3 vP, vC; varying vec2 vW; varying float vRoof; flat varying float vId;
void main() {
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(n, cameraPosition - vP) < 0.) n = -n;
  float d = length(vP - cameraPosition), near = exp(-d / 420.);
  vec3 c; vec3 lamp = vec3(0.);
  if (vRoof > .5) { // corrugated sheets, laid side by side, some older and rustier than others
    float sheet = hash(vec2(floor(vW.x / 2.1), floor(vId * 97.))), age = cloud(vP.xz * .55 + vId * 30.);
    c = vC * (.90 + .2 * sheet);
    c = mix(c, vec3(.47,.31,.23), smoothstep(.58, .86, age * .7 + sheet * .38) * .62 * step(c.b, c.r + .06));
    float px = fwidth(vW.x), ridge = 1. - smoothstep(.12, .42, px), lap = 1. - smoothstep(.0, .09 + px, abs(fract(vW.x / 2.1 + .5) - .5) * 2.1);
    c *= 1. + sin(vW.x * 9.5) * .13 * ridge + (cloud(vP.xz * 2.6) - .5) * .16 * near - lap * .20 * (1. - smoothstep(.3, .9, px));
  } else {
    c = mix(vec3(.80,.78,.72), mix(vec3(.62,.72,.70), vec3(.80,.72,.60), step(.5, vId)), step(.45, vId) * .7);
    float n1 = cloud(vW * 1.3 + vId * 40.) * .6 + cloud(vW * 4.6 + vId * 9.) * .4; c *= .78 + .36 * n1;
    vec2 g = vec2(fract(vW.x / 3.4), vW.y);
    float win = step(.34, g.x) * step(g.x, .64) * step(1., g.y) * step(g.y, 2.), on = step(.45, hash(floor(vec2(vW.x / 3.4 + .001, 1.)) + floor(vId * 91.)));
    c = mix(c, vec3(.20,.25,.26), win * .8); lamp = vec3(1.,.72,.34) * win * on * uDusk * .9;
    c *= .68 + .32 * smoothstep(0., 1.6, vW.y);
  }
  gl_FragColor = vec4(atmos(c * light(n) * 1.12 + lamp, vP), 1.);
}`;

/* Boats, people, coral and sea animals: plain coloured shapes. Sea animals swim by bending along their length. */
export const SOLID_VS = /* glsl */ `
uniform float uTime, uWag, uFlap;
attribute vec3 aCol;
varying vec3 vP, vC;
void main() {
  vec3 p = position; vC = aCol; vec4 w;
  p.x += sin(uTime * 3.4 + p.z * .9) * uWag * smoothstep(1.2, -2.6, p.z);
  p.y += sin(uTime * 1.7 - abs(p.x) * .35) * uFlap * p.x * p.x;
#ifdef USE_INSTANCING
  w = instanceMatrix * vec4(p, 1.);
  #ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
  #endif
#else
  w = modelMatrix * vec4(p, 1.);
#endif
  vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const SOLID_FS = /* glsl */ `
${COMMON}
varying vec3 vP, vC;
void main() {
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(n, cameraPosition - vP) < 0.) n = -n;
  vec3 c = vC * light(n) * 1.15;
#ifdef AGED
  // Rain streaks, lichen and chipped lime on old stone and timber
  vec2 q = vec2(vP.x + vP.z, vP.y * 1.0); float a1 = cloud(q * vec2(1.7, .55)), a2 = cloud(vec2(vP.x - vP.z, vP.y) * 4.3 + 7.), pale = smoothstep(.45, .7, min(vC.g, vC.b));
  c *= mix(.90 + .2 * a2, .62 + .62 * a1 * (.55 + .8 * a2), pale); c = mix(c, c * vec3(.74,.76,.66), pale * smoothstep(.55, .85, a1) * .7);
#endif
  if (uUnder > .5) {
    vec2 q = vP.xz * .55; float w = 1. - abs(noise(q + uTime * .5) + noise(q * 1.3 - uTime * .4) - 1.);
    c = vC * (.60 + .42 * max(n.y, 0.)) + vC * pow(w, 9.) * .7 * max(n.y, 0.);
  }
  gl_FragColor = vec4(atmos(c, vP), 1.);
}`;

/* Harbour boats: smooth hulls with a soft shine, darker near the water. */
export const BOAT_VS = /* glsl */ `attribute vec3 aCol; varying vec3 vP, vC, vN; varying float vY; void main() { vC = aCol; vY = position.y; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const BOAT_FS = /* glsl */ `
${COMMON}
varying vec3 vP, vC, vN; varying float vY;
void main() {
  vec3 v = normalize(cameraPosition - vP), g = cross(dFdx(vP), dFdy(vP)); if (dot(g, v) < 0.) g = -g;
  vec3 n = normalize(vN); if (dot(n, g) < 0.) n = -n;
  float rim = pow(1. - max(dot(n, v), 0.), 4.), shine = pow(max(dot(n, normalize(v + uSun)), 0.), 60.);
  vec3 c = vC * light(n) * (.80 + .20 * smoothstep(0., 1.1, vY)); // the sea throws less light on the lowest planks
  c += vec3(.05,.14,.15) * max(-n.y * .5 + .35, 0.) * (1. - uDusk) * .6; // green light from the lagoon
  c = mix(c, mix(vec3(.50,.62,.68), vec3(.50,.38,.40), uDusk), rim * .28) + vec3(1.,.93,.8) * shine * .22 * (1. - .5 * uDusk);
  gl_FragColor = vec4(atmos(c, vP), 1.);
}`;

/* Underwater: sea floor, corals and animals. uMotion: 0 stands still, 1 swims like a fish, 2 flaps like a manta, 3 rows like a turtle, 4 is the sea floor. */
export const SEA_VS = /* glsl */ `#define VERTEX_STAGE
${COMMON}
uniform float uMotion; attribute vec4 aCol;
#ifdef SHOAL
attribute vec4 aWay; attribute vec4 aLoop;
#endif
varying vec3 vP, vN, vL, vLn; varying vec4 vC; varying vec2 vU;
void main() {
  vec3 p = position, n = normal.xyz; vL = p; vLn = n; vU = uv; vC = aCol;
  if (uMotion == 1.) { float own = 0., pace = 5.;
#ifdef SHOAL
    own = aWay.x * 20.; pace = 11.;
#endif
    float bend = smoothstep(.22, -.5, p.z), a = uTime * pace + p.z * 6. + own; p.x += sin(a) * .085 * bend; n.z -= cos(a) * .45 * bend * n.x; }
  else if (uMotion == 2.) { float w = abs(p.x), a = uTime * 1.15 - w * 2.6; p.y += sin(a) * w * w * 1.25; n.x -= sign(p.x) * sin(a) * 1.8 * w; }
  else if (uMotion == 3.) { float w = smoothstep(.17, .5, abs(p.x)), a = uTime * 1.5; p.y += sin(a) * w * .20; p.z += cos(a) * w * .09; }
#ifdef SHOAL
  float a = aWay.x + uTime * aWay.w, r = aWay.y; vec2 q = vec2(cos(a), sin(a)); float wob = sin(a * 3. + aWay.x * 9.);
  vec3 at = vec3(aLoop.x + q.x * r, aWay.z + wob * .35, aLoop.y + q.y * r * aLoop.z), dir = normalize(vec3(-q.y * r, wob * .4, q.x * r * aLoop.z) * sign(aWay.w)), side = normalize(cross(vec3(0., 1., 0.), dir)), up = cross(dir, side);
  mat3 turn = mat3(side, up, dir); vec4 w = modelMatrix * vec4(at + turn * p * aLoop.w, 1.); vN = turn * n; vC *= vec4(instanceTint, 1.);
#else
  #ifdef USE_INSTANCING
  vec4 w = instanceMatrix * vec4(p, 1.); vN = mat3(instanceMatrix) * n;
    #ifdef USE_INSTANCING_COLOR
  vC.rgb *= instanceColor;
    #endif
  #else
  vec4 w = modelMatrix * vec4(p, 1.); vN = n;
  #endif
#endif
  vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`.replace("attribute vec4 aLoop;", "attribute vec4 aLoop; attribute vec3 instanceTint;");
export const SEA_FS = /* glsl */ `${COMMON}
uniform float uMotion; uniform sampler2D uSea; varying vec3 vP, vN, vL, vLn; varying vec4 vC; varying vec2 vU;
float grain3(vec3 p, vec3 n) { vec3 w = abs(n) + .001; w /= w.x + w.y + w.z; return cloud(p.yz) * w.x + cloud(p.xz) * w.y + cloud(p.xy) * w.z; }
void main() {
  vec3 n = normalize(vN), v = normalize(vP - cameraPosition), c = vC.rgb; if (uMotion != 4. && dot(n, v) > 0.) n = -n;
  float d = length(vP - cameraPosition), near = exp(-d / 30.), shade = 1.;
  if (uMotion == 4.) {
    float a = grain3(vP * 1.3, n), b = grain3(vP * 4.1 + 7., n), e = grain3(vP * 13., n);
    float f = grain3(vP * 34., n); vec3 stone = mix(vec3(.30,.25,.20), vec3(.66,.55,.40), a * .6 + e * .5); stone = mix(stone, vec3(.66,.36,.42), smoothstep(.5, .72, b) * .6); stone = mix(stone, vec3(.45,.50,.24), smoothstep(.5, .74, grain3(vP * 2.3 + 31., n)) * .6); stone = mix(stone, vec3(.80,.62,.36), smoothstep(.66, .8, e) * .5); stone = mix(stone, vec3(.72,.52,.30), smoothstep(.56, .7, grain3(vP * 5.7 + 60., n)) * .55); stone = mix(stone, vec3(.40,.34,.52), smoothstep(.6, .74, grain3(vP * 3.1 + 90., n)) * .5); stone *= .50 + .95 * mix(.5, f * .55 + e * .55, .3 + .7 * near);
    vec3 sand = vec3(.80,.74,.61) * (.88 + .2 * b);
    float r = smoothstep(.30, .62, vC.r + (b - .5) * .35); c = mix(sand, stone, r) * (.82 + .36 * mix(b, e, .5 * near)); shade = mix(1., smoothstep(-.05, .75, vC.g) * .75 + .35, r);
  } else if (uMotion == 0.) { // corals: polyps, darker toward the foot and between the branches
    float a = grain3(vL * 13., vLn), e = grain3(vL * 42., vLn); c *= 1.16 * (.66 + .34 * a + .42 * (e - .35) * near); shade = mix(.55, 1.2, smoothstep(-.42, .2, vL.y));
    c = mix(c, c * vec3(1.22,1.16,1.10), smoothstep(.12, .45, vL.y) * .6);
  } else {
    vec3 skin = texture2D(uSea, vU).rgb; float tinted = max(vC.b - vC.r, vC.r - vC.b);
    c = mix(c * skin, c * (.35 + 1.25 * dot(skin, vec3(.4,.5,.1))), smoothstep(.13, .2, tinted)); // strongly tinted shoals keep only the pattern
    if (uMotion == 2.) { // manta: black back with pale shoulders, white belly with dark edges
      float w = abs(vL.x), back = smoothstep(-.15, .25, vLn.y), pale = smoothstep(.055, .0, abs(vL.z - .24 + w * .75)) * smoothstep(.05, .1, w) * smoothstep(.3, .2, w);
      c = mix(mix(vec3(.86,.88,.88), vec3(.30,.33,.36), smoothstep(.24, .42, w)) * (1. - .75 * step(.74, cloud(vL.xz * 38.)) * smoothstep(.2, .05, w)), mix(vec3(.075,.085,.10), vec3(.62,.66,.68), pale * .85), back);
    } else c = mix(c, c * mix(vec3(1.2), vec3(.82), smoothstep(-.3, .6, vLn.y)), .5) * (.88 + .24 * mix(cloud(vL.zy * 34.), cloud(vL.zx * 90.), .4)); // paler below, with a little skin
  }
  float top = n.y * .5 + .5, sun = max(dot(n, normalize(vec3(-.35, .9, .2))), 0.);
  vec3 lit = c * shade * (vec3(.42,.52,.54) * (.5 + .75 * top) + vec3(1.05,1.02,.90) * sun);
  vec2 q = vP.xz * .42 + vP.y * .16; float net = 1. - abs(cloud(q + uTime * .32) + cloud(q * 1.37 - uTime * .27) - 1.); net = pow(net, 10.); // sunlight focused by the waves above
  if (uMotion == 0.) lit += c * shade * vec3(.17,.17,.15);
  lit += c * net * max(n.y, 0.) * shade * vec3(.95,1.1,1.) * .75 * smoothstep(-17., -5., vP.y);
  if (uMotion == 1. || uMotion == 3.) lit = lit * 1.35 + c * .10; // scales catch the light
  if (uMotion > 0. && uMotion < 4.) lit += pow(1. - max(dot(n, -v), 0.), 3.) * vec3(.05,.16,.20);
  gl_FragColor = vec4(atmos(lit, vP), 1.);
}`;
/* Shafts of light, and the specks that drift in every sea. */
export const SHAFT_VS = /* glsl */ `varying vec2 vU; varying float vS; void main() { vU = uv; vS = instanceMatrix[3].x + instanceMatrix[3].z; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`;
export const SHAFT_FS = /* glsl */ `uniform float uTime; varying vec2 vU; varying float vS; void main() { float e = sin(vU.x * 3.1416); float a = e * e * pow(vU.y, 1.5) * (.45 + .55 * sin(uTime * .35 + vS * 3.)) * smoothstep(1., .72, vU.y); gl_FragColor = vec4(vec3(.42,.80,.86) * a * .15, 1.); }`;
export const SPECK_VS = /* glsl */ `uniform float uTime, uScale; attribute float aSize; varying float vA; void main() { vec3 p = position; p += vec3(sin(uTime * .16 + p.z), sin(uTime * .11 + p.x) * .6 - 0., cos(uTime * .13 + p.y)) * .8; vec4 v = viewMatrix * vec4(p, 1.); vA = smoothstep(1.2, 4., -v.z) * smoothstep(30., 12., -v.z); gl_PointSize = clamp(aSize * uScale / -v.z, 1., 7.); gl_Position = projectionMatrix * v; }`;
export const SPECK_FS = /* glsl */ `varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.75, .92, .92) * max(1. - r, 0.) * vA * .5, 1.); }`;

export const SKY_VS = /* glsl */ `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`;
export const SKY_FS = /* glsl */ `${COMMON}
varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  if (uUnder > .5) { gl_FragColor = vec4(blue(d), 1.); return; }
  vec3 c = sky(vec3(d.x, d.y + .02, d.z));
  vec2 q = d.xz / (max(d.y, 0.) + .12) * 1.6; float w = cloud(q + uTime * .004) * .55 + cloud(q * 2.3) * .3 + cloud(q * 5.) * .15;
  c = mix(c, mix(vec3(1.), vec3(1.,.66,.50), uDusk), smoothstep(.52, .86, w) * .5 * smoothstep(.0, .16, d.y));
  gl_FragColor = vec4(aged(c), 1.);
}`;

/* Sea surface seen from below. */
export const SURFACE_FS = /* glsl */ `${COMMON}
uniform sampler2D uRipple; varying vec3 vP;
void main() {
  vec2 r = texture2D(uRipple, vP.xz / 11. + uTime * .03).xy + texture2D(uRipple, vP.zx / 17. - uTime * .024).xy - 1.;
  float d = length(vP.xz - cameraPosition.xz), w = pow(1. - min(abs(r.x + r.y) * 1.4, 1.), 6.);
  vec3 c = mix(vec3(.55,.90,.92), vec3(.12,.50,.62), smoothstep(3., 26., d + r.x * 9.)) + w * .35 * exp(-d / 26.);
  gl_FragColor = vec4(atmos(c, vP), 1.);
}`;

export const CLOUD_VS = /* glsl */ `varying vec2 vU; varying float vS, vFar;
void main() { vU = uv * 2. - 1.; vS = instanceMatrix[3].x; vec4 c = viewMatrix * vec4(instanceMatrix[3].xyz, 1.); vFar = -c.z; float s = length(instanceMatrix[0].xyz); c.xy += position.xy * vec2(s, s * .55); gl_Position = projectionMatrix * c; }`;
export const CLOUD_FS = /* glsl */ `${COMMON}
uniform float uCloud; varying vec2 vU; varying float vS, vFar;
void main() {
  float r = length(vU), n = cloud(vU * 2.2 + vS) * .55 + cloud(vU * 5. + vS * 2.) * .3 + cloud(vU * 11. + vS) * .15;
  float a = smoothstep(.95, .05, r + (.5 - n) * .95) * smoothstep(1., .7, r) * .85 * uCloud * smoothstep(60., 700., vFar);
  gl_FragColor = vec4(mix(vec3(1.), vec3(.95,.66,.55), uDusk) * (.9 + .1 * vU.y), a);
}`;

/* Outline around the place being shown. Drawn over everything, like a mark on a map. */
export const RING_VS = /* glsl */ `attribute vec2 aSide; attribute float aLong; uniform float uWide; varying float vL;
void main() { vL = aLong; gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3(aSide.x, 0., aSide.y) * uWide, 1.); }`;
export const RING_FS = /* glsl */ `uniform float uOn, uTime; varying float vL;
void main() { if (vL > uOn * 1.02) discard; gl_FragColor = vec4(.98, .84, .58, .80 * smoothstep(0., .25, uOn)); }`;

export const LAMP_VS = /* glsl */ `attribute float aSize; uniform float uScale, uDusk, uNight; varying float vA;
void main() { vec4 v = viewMatrix * vec4(position, 1.); vA = max(uDusk, uNight * .95); gl_PointSize = clamp(aSize * (1. + uNight * 1.6) * uScale / -v.z, 1.5 + uNight * 3.5, 60.); gl_Position = projectionMatrix * v; }`;
export const LAMP_FS = /* glsl */ `varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(1. - r, 0.), 2.2); gl_FragColor = vec4(vec3(1., .74, .36) * a * vA * 1.1, 1.); }`;

export const WAKE_FS = /* glsl */ `uniform float uTime; varying vec2 vU; ${"float h(vec2 p){p=fract(p*vec2(123.3,456.2));p+=dot(p,p+45.3);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}"}
void main() { float e = abs(vU.x * 2. - 1.), w = .12 + vU.y * .88; float arm = smoothstep(.22, 0., abs(e - w * .85)), mid = smoothstep(w * .5, 0., e) * .6; float a = (arm + mid) * pow(1. - vU.y, 1.4) * (.5 + ns(vec2(vU.x * 14., vU.y * 40. - uTime * 2.)) * .6); gl_FragColor = vec4(1., 1., 1., clamp(a, 0., .85)); }`;

/* Darker water under the jetties. */
export const SHADE_FS = /* glsl */ `varying vec2 vU; uniform float uDusk; void main() { vec2 e = smoothstep(vec2(0.), vec2(.03, .28), vU) * smoothstep(vec2(0.), vec2(.03, .28), 1. - vU); gl_FragColor = vec4(.01, .10, .12, e.x * e.y * mix(.62, .4, uDusk)); }`;

/* People: arms and legs turn at the shoulder and hip. uMove is how lively they are: 1 dances, 0 sits and eats. */
export const PEOPLE_VS = /* glsl */ `#define VERTEX_STAGE
${COMMON}
uniform float uMove, uDay; uniform vec2 uCrowd; attribute vec3 aCol; attribute vec2 aKind; varying vec3 vP, vN, vC; varying float vY;
vec3 turnX(vec3 p, vec3 at, float a) { p -= at; float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z) + at; }
void main() {
  vec3 root = instanceMatrix[3].xyz, p = position, n = normal; float own = hash(root.xz * 1.7), beat = uTime * mix(1.1, 5.2, uMove) + own * mix(6.28, 1.4, uMove), part = aKind.y, side = part == 1. || part == 3. ? -1. : 1.;
  if (part > 2.5) { float a = sin(beat + side * 1.57) * .42 * uMove; p = turnX(p, vec3(0., .84, 0.), a); n = turnX(n, vec3(0.), a); }
  else if (part > .5) { float a = uMove > .1 ? sin(beat + side * .9 + own) * .5 * uMove : -max(0., sin(beat * .8 + side * 1.2 + own * 9.) - .35) * .55; vec3 at = vec3(0., uMove > .1 ? 1.37 : .62, 0.); p = turnX(p, at, a); n = turnX(n, vec3(0.), a); }
  float spin = sin(beat * .23 + own * 11.) * .75 * uMove * uMove, sc = cos(spin), ss = sin(spin); // turning as they dance, some low and some upright
  p.xz = mat2(sc, ss, -ss, sc) * p.xz; n.xz = mat2(sc, ss, -ss, sc) * n.xz; p.y *= 1. - .14 * uMove * uMove * smoothstep(.55, .8, hash(root.zx * .9)) * (.6 + .4 * sin(beat * .5));
  float lean = sin(beat * .5 + own * 9.) * (.02 + .14 * uMove) * p.y; p.x += lean; p.y += abs(sin(beat)) * .10 * uMove; p.z += sin(beat * .31 + own * 5.) * .05 * p.y;
  vec3 skin = mix(vec3(.36,.23,.15), vec3(.58,.40,.27), hash(root.zx * 2.3)); float scarf = step(.52, own);
  vC = aKind.x < .5 ? aCol : aKind.x < 1.5 ? instanceColor * (.93 + .07 * sin(position.y * 40.)) : aKind.x < 2.5 ? skin : aKind.x < 3.5 ? mix(aCol, instanceColor * .85, scarf) : aCol * instanceColor;
  p *= smoothstep(own * .6, own * .6 + .4, uDay > .5 ? uCrowd.x : uCrowd.y); // people come and go one by one
  vec4 w = instanceMatrix * vec4(p, 1.); vP = w.xyz; vN = normalize(mat3(instanceMatrix) * n); vY = position.y; gl_Position = projectionMatrix * viewMatrix * w;
}`;
export const PEOPLE_FS = /* glsl */ `${COMMON}
varying vec3 vP, vN, vC; varying float vY;
void main() { vec3 n = normalize(vN); if (dot(n, cameraPosition - vP) < 0.) n = -n; float rim = pow(1. - max(dot(n, normalize(cameraPosition - vP)), 0.), 3.); gl_FragColor = vec4(atmos(vC * light(n) * 1.12 * (.72 + .28 * smoothstep(0., .7, vY)) + mix(vec3(.05), vec3(.30,.16,.08), uDusk) * rim, vP), 1.); }`;
/* Soft shadow on the sand under each person. */
export const FOOT_VS = /* glsl */ `varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`;
export const FOOT_FS = /* glsl */ `varying vec2 vU; uniform float uDusk; void main() { gl_FragColor = vec4(.10, .09, .08, pow(max(1. - length(vU), 0.), 1.3) * mix(.55, .4, uDusk)); }`;
