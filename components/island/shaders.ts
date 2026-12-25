/* Shared look: every material reads the same sun, sky and haze, so the island holds together. Colours are display values. */
export const COMMON = /* glsl */ `
uniform float uTime, uDusk, uUnder, uNear;
uniform vec3 uSun;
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
vec3 atmos(vec3 c, vec3 p) {
  vec3 v = p - cameraPosition; float d = length(v);
  if (uUnder > .5) {
    vec3 deep = blue(v / d);
    c *= mix(vec3(1.), vec3(.46,.86,.94), clamp(d / 40., 0., 1.));
    return mix(c, deep, 1. - exp(-pow(d / 36., 1.6)));
  }
  c = mix(vec3(dot(c, vec3(.30,.59,.11))), c, .80); // photos of Baarah are calmer than the satellite's colours
  float f = 1. - exp(-pow(d / 9500., 1.7));
  return mix(c, sky(normalize(vec3(v.x, max(v.y, 0.) + .02 * d, v.z))), f);
}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
`;

/** Each tree changes from its detailed to its light version at its own distance, somewhere before uNear metres. */
const SWAP = /* glsl */ `
bool isNear(vec3 root) { return length(root.xz - cameraPosition.xz) < uNear * (.72 + .28 * hash(root.xz * .173)); }`;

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
  vec2 bend = vec2(noise(p / (size * 2.3)), noise(p / (size * 2.3) + 37.)) - .5;
  vec2 a = texture2D(uRipple, p / size + bend * .5 + run).xy - .5;
  vec2 b = spin(texture2D(uRipple, spin(p, 1.13) / (size * 1.618) - bend * .4 + run.yx * 1.3).xy - .5, -1.13);
  return mix(a, b * 1.15, smoothstep(.25, .75, noise(p / (size * 1.37) + 11.)));
}
vec2 ripple(vec2 p, float d) {
  float gust = noise(p / 83. + uTime * .006) * .6 + noise(p / 211. + 5.) * .4, wind = .45 + 1.1 * gust; // calm and ruffled patches
  return (waves(p, 9., uTime * vec2(.021, .013)) * exp(-d / 220.) + waves(p, 31., -uTime * vec2(.009, .012)) * .9 * exp(-d / 650.) + waves(p, 107., uTime * vec2(-.004, .005)) * .5 * exp(-d / 1500.) + waves(p, 263., uTime * vec2(.002, -.003)) * .34 * exp(-d / 2200.)) * wind;
}
/**
 * Waves on the beach. "phase" counts waves reaching this spot; it drifts along the coast by noise, so neighbouring
 * stretches break at different moments, and each wave has its own size there. Some hardly show at all.
 */
vec3 surf(vec3 c, vec3 sand, vec2 p, float shore, float d, float open) {
  float calm = smoothstep(560., 380., length((p - vec2(-60., -110.)) * vec2(1., .95))); // the harbour lagoon is sheltered
  float power = mix(mix(1., .55, smoothstep(-700., -1000., p.x)), .26, calm) * open;
  float period = mix(7.4, 5.2, calm), gap = mix(17., 8., calm);
  float phase = uTime / period + noise(p / 88.) * 2.6 + noise(p / 31. + 7.) * .7 + noise(p / 240. + 19.) * 3.;
  vec3 white = mix(vec3(.95,.97,.96), vec3(.72,.60,.63), uDusk);
  float lace = noise(p * .9 + uTime * .12) * .55 + noise(p * 2.7 - uTime * .1) * .45, soft = smoothstep(1500., 500., d);
  // Rolling in: a bright leading edge with foam trailing behind it, starting where the water gets shallow
  float u = shore / gap + phase, k = floor(u), f = fract(u);
  float size = smoothstep(.22, .66, noise(p / 47. + k * 13.7)) * (.55 + .45 * hash(vec2(k, 3.)));
  float reach = (9. + 25. * size) * mix(.4, 1., power), roll = smoothstep(reach, reach * .45, shore) * step(0., shore) * size;
  float edge = smoothstep(0., .05, f) * exp(-f * 6.), trail = exp(-f * 2.1) * smoothstep(.34, .62, lace);
  c *= 1. - .16 * smoothstep(.86, 1., f) * roll * power * soft; // the dark face just ahead of the crest
  c = mix(c, white, clamp((edge * 1.1 + trail * .7) * roll * power * 1.5, 0., .92) * mix(.55, 1., soft));
  // Washing up the sand and sliding back
  float n = floor(phase), g = fract(phase), swell = (.35 + .65 * smoothstep(.2, .85, noise(p / 47. + n * 13.7))) * (.5 + .5 * hash(vec2(n, 3.)));
  float up = g < .3 ? 1. - pow(1. - g / .3, 2.) : 1. - pow((g - .3) / .7, 1.6), far = swell * mix(1.4, 6.8, power) * (.8 + .4 * noise(p / 6.)), line = -far * up;
  float damp = smoothstep(-far * (g < .3 ? up : 1. - (g - .3) * .5) - 1.2, -far * .55, shore) * step(shore, .8);
  c = mix(c, sand * vec3(.70,.70,.68), damp * .55 * smoothstep(.02, .2, power));
  float sheet = smoothstep(line - .5, line + .5, shore) * smoothstep(1.5, -.5, shore);
  c = mix(c, mix(sand * vec3(.72,.84,.84), white, .22 + .35 * smoothstep(.45, .8, lace)), sheet * .72 * smoothstep(.02, .2, power));
  c = mix(c, white, smoothstep(1.1, .1, abs(shore - line - .5)) * (.45 + .5 * lace) * (1. - g * .75) * smoothstep(.02, .3, power));
  return c;
}
void main() {
  vec3 v = vP - cameraPosition; float d = length(v); v /= d;
  vec2 uv = vec2(vP.x, -vP.z) / 3600. + .5;
  bool on = max(abs(uv.x - .5), abs(uv.y - .5)) < .499;
  vec3 c = on ? texture2D(uGround, uv).rgb : vec3(.0627, .2039, .3608);
  vec4 m = on ? texture2D(uShore, uv) : vec4(1., 0., 0., 1.);
  float shore = (m.r * 255. - 128.) * .5, water = smoothstep(-.7, .7, shore), still = m.g;
  vec3 land = c * mix(light(vec3(0., 1., 0.)) * .92, vec3(1.), .12);
  float green = smoothstep(.0, .12, c.g - c.r), g1 = noise(vP.xz * 1.1) - .5, g2 = noise(vP.xz * 3.7 + 9.) - .5, g3 = noise(vP.xz * 11.) - .5;
  land *= 1. + (noise(vP.xz * .35) - .5) * .16 * exp(-d / 900.) + g1 * (.20 + .22 * green) * exp(-d / 520.) + g2 * (.20 + .16 * green) * exp(-d / 260.) + g3 * .22 * exp(-d / 90.);
  vec2 r = ripple(vP.xz, d) * mix(1., .28, still);
  vec3 n = normalize(vec3(r.x * .55, 1., r.y * .55));
  float fres = .02 + .47 * pow(1. - max(dot(n, -v), 0.), 5.);
  vec3 R = reflect(v, n); R.y = abs(R.y) + .01;
  float sh = 1. - smoothstep(0., 26., shore);
  vec3 body = c * mix(vec3(1.), vec3(.30,.30,.46), uDusk) * (1. + (r.x + r.y) * .32);
  body = mix(body, body * vec3(1.10,1.12,1.08), sh * (1. - still)); // clear shallows
  float web = pow(1. - abs(texture2D(uRipple, vP.xz / 15. + uTime * .017).x + texture2D(uRipple, vP.zx / 19. - uTime * .014).y - 1.), 14.);
  body += web * .10 * exp(-d / 320.) * smoothstep(.42, .75, c.g) * (1. - uDusk);
  vec3 wet = mix(body, sky(R), fres);
  float far = exp(-d / 420.), glint = pow(max(dot(R, uSun), 0.), mix(70., 420., far)) * mix(.13, .72, far) + pow(max(dot(R, uSun), 0.), 30.) * .05;
  wet += mix(vec3(1.,.96,.86), vec3(1.,.55,.26), uDusk) * glint * .75 / (1. + glint * 1.5); // sparkles, never plain white
  vec3 c1 = mix(land, wet, water);
  if (shore > -9. && shore < 42. && still < .98) {
    vec2 o = vec2(.0009, .0004); // the shore map has coarse steps: average a few readings for a smooth wave edge
    float even = (texture2D(uShore, uv + o).r + texture2D(uShore, uv - o).r + texture2D(uShore, uv + o.yx * vec2(-1., 1.)).r + texture2D(uShore, uv + o.yx * vec2(1., -1.)).r + m.r) * .2;
    c1 = surf(c1, land, vP.xz, (even * 255. - 128.) * .5, d, 1. - still);
  }
  gl_FragColor = vec4(atmos(c1, vP), 1.);
}`;

/* Trees near the camera: leaf cards cut out by the picture, lit as one round mass, glowing a little against the sun. */
export const LEAF_VS = /* glsl */ `
${COMMON}${SWAP}
attribute float aLeaf;
varying vec3 vP, vN, vC; varying vec2 vU; varying float vK, vH;
void main() {
  vec3 root = instanceMatrix[3].xyz; vK = aLeaf; vU = uv; vC = instanceColor; vH = clamp(position.y / 8., 0., 1.);
  vec4 w = instanceMatrix * vec4(position, 1.);
  float sway = position.y * .03, soft = aLeaf < 1.5 ? 1. : 0.;
  w.xz += sway * vec2(sin(uTime * .9 + root.x * .05), cos(uTime * .7 + root.z * .05));
  w.xyz += soft * .07 * sin(uTime * 2.3 + w.xzy * 1.7);
  vP = w.xyz; vN = normalize(mat3(instanceMatrix) * normal);
  gl_Position = isNear(root) != (LIGHT < 1) ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * w;
}`;
export const LEAF_FS = /* glsl */ `
${COMMON}
uniform sampler2D uLeaf;
varying vec3 vP, vN, vC; varying vec2 vU; varying float vK, vH;
void main() {
  vec3 n = normalize(vN), c; float cover = 1.; float d = length(vP - cameraPosition);
  if (vK < 1.5) {
    vec4 t = texture2D(uLeaf, vU, -.7); float cut = mix(.5, .3, clamp(d / 300., 0., 1.));
    cover = clamp((t.a - cut) / max(fwidth(t.a), .0001) + .5, 0., 1.); if (cover < .02) discard; // soft leaf edges
    vec3 v = normalize(vP - cameraPosition); float through = pow(max(dot(v, uSun), 0.), 3.) * .35;
    float tone = t.r / max(t.a, .4);
    c = (vK > .5 ? vC : mix(vC, vec3(dot(vC, vec3(.3,.6,.1))), .14)) * (.46 + .86 * tone);
    if (vK > 1.1) c = vec3(.38,.32,.21) * (.5 + .8 * tone); // dry fronds
    c *= light(n) * (vK > .5 ? 1.05 : .52 + .72 * vH);
    c += vC * vec3(1.,.9,.45) * (through * .8 + .10 * max(dot(n, uSun), 0.)) * tone * (1. - .75 * uDusk);
  } else if (vK < 2.5) c = vC * light(n) * (LIGHT > 0 ? .62 + .34 * vH : .38 + .40 * vH);
  else c = vec3(.45,.38,.30) * light(n) * (.92 + .08 * sin(vP.y * 9.)) * (.8 + .3 * vH) * 1.15;
  gl_FragColor = vec4(atmos(c, vP), cover);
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
    float sheet = hash(vec2(floor(vW.x / 2.1), floor(vId * 97.))), age = noise(vP.xz * .55 + vId * 30.);
    c = vC * (.90 + .2 * sheet);
    c = mix(c, vec3(.47,.31,.23), smoothstep(.58, .86, age * .7 + sheet * .38) * .62 * step(c.b, c.r + .06));
    float px = fwidth(vW.x), ridge = 1. - smoothstep(.12, .42, px), lap = 1. - smoothstep(.0, .09 + px, abs(fract(vW.x / 2.1 + .5) - .5) * 2.1);
    c *= 1. + sin(vW.x * 9.5) * .13 * ridge + (noise(vP.xz * 2.6) - .5) * .16 * near - lap * .20 * (1. - smoothstep(.3, .9, px));
  } else {
    c = mix(vec3(.80,.78,.72), mix(vec3(.62,.72,.70), vec3(.80,.72,.60), step(.5, vId)), step(.45, vId) * .7);
    float n1 = noise(vW * 1.3 + vId * 40.) * .6 + noise(vW * 4.6 + vId * 9.) * .4; c *= .78 + .36 * n1;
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
  if (uUnder > .5) {
    vec2 q = vP.xz * .55; float w = 1. - abs(noise(q + uTime * .5) + noise(q * 1.3 - uTime * .4) - 1.);
    c = vC * (.60 + .42 * max(n.y, 0.)) + vC * pow(w, 9.) * .7 * max(n.y, 0.);
  }
  gl_FragColor = vec4(atmos(c, vP), 1.);
}`;

/* A shoal: every fish circles the reef on its own path. */
export const FISH_VS = /* glsl */ `
uniform float uTime; attribute vec4 aWay; attribute vec3 aCol;
varying vec3 vP, vC;
void main() {
  float a = aWay.x + uTime * aWay.w, r = aWay.y;
  vec3 at = vec3(cos(a) * r, aWay.z + sin(a * 3. + aWay.x) * .5, sin(a) * r * .7), dir = normalize(vec3(-sin(a) * r, 0., cos(a) * r * .7)) * sign(aWay.w);
  vec3 p = position; p.x += sin(uTime * 9. + aWay.x * 20. + p.z * 5.) * .06 * smoothstep(.1, -.5, p.z);
  vec3 side = vec3(dir.z, 0., -dir.x);
  vec4 w = modelMatrix * vec4(at + side * p.x + vec3(0., p.y, 0.) + dir * p.z, 1.);
  vP = w.xyz; vC = aCol; gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const SKY_VS = /* glsl */ `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }`;
export const SKY_FS = /* glsl */ `${COMMON}
varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  if (uUnder > .5) { gl_FragColor = vec4(blue(d), 1.); return; }
  vec3 c = sky(vec3(d.x, d.y + .02, d.z));
  vec2 q = d.xz / (max(d.y, 0.) + .12) * 1.6; float w = noise(q + uTime * .004) * .55 + noise(q * 2.3) * .3 + noise(q * 5.) * .15;
  c = mix(c, mix(vec3(1.), vec3(1.,.66,.50), uDusk), smoothstep(.52, .86, w) * .5 * smoothstep(.0, .16, d.y));
  gl_FragColor = vec4(c, 1.);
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
  float r = length(vU), n = noise(vU * 2.2 + vS) * .55 + noise(vU * 5. + vS * 2.) * .3 + noise(vU * 11. + vS) * .15;
  float a = smoothstep(.95, .05, r + (.5 - n) * .95) * smoothstep(1., .7, r) * .85 * uCloud * smoothstep(60., 700., vFar);
  gl_FragColor = vec4(mix(vec3(1.), vec3(.95,.66,.55), uDusk) * (.9 + .1 * vU.y), a);
}`;

/* Outline around the place being shown. Drawn over everything, like a mark on a map. */
export const RING_VS = /* glsl */ `attribute vec2 aSide; attribute float aLong; uniform float uWide; varying float vL;
void main() { vL = aLong; gl_Position = projectionMatrix * viewMatrix * vec4(position + vec3(aSide.x, 0., aSide.y) * uWide, 1.); }`;
export const RING_FS = /* glsl */ `uniform float uOn, uTime; varying float vL;
void main() { if (vL > uOn * 1.02) discard; gl_FragColor = vec4(.98, .84, .58, .80 * smoothstep(0., .25, uOn)); }`;

export const LAMP_VS = /* glsl */ `attribute float aSize; uniform float uScale, uDusk; varying float vA;
void main() { vec4 v = viewMatrix * vec4(position, 1.); vA = uDusk; gl_PointSize = clamp(aSize * uScale / -v.z, 1.5, 60.); gl_Position = projectionMatrix * v; }`;
export const LAMP_FS = /* glsl */ `varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; float a = pow(max(1. - r, 0.), 2.2); gl_FragColor = vec4(vec3(1., .74, .36) * a * vA * 1.1, 1.); }`;

export const WAKE_FS = /* glsl */ `uniform float uTime; varying vec2 vU; ${"float h(vec2 p){p=fract(p*vec2(123.3,456.2));p+=dot(p,p+45.3);return fract(p.x*p.y);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}"}
void main() { float e = abs(vU.x * 2. - 1.), w = .12 + vU.y * .88; float arm = smoothstep(.22, 0., abs(e - w * .85)), mid = smoothstep(w * .5, 0., e) * .6; float a = (arm + mid) * pow(1. - vU.y, 1.4) * (.5 + ns(vec2(vU.x * 14., vU.y * 40. - uTime * 2.)) * .6); gl_FragColor = vec4(1., 1., 1., clamp(a, 0., .85)); }`;

/* Darker water under the jetties. */
export const SHADE_FS = /* glsl */ `varying vec2 vU; uniform float uDusk; void main() { vec2 e = smoothstep(vec2(0.), vec2(.03, .28), vU) * smoothstep(vec2(0.), vec2(.03, .28), 1. - vU); gl_FragColor = vec4(.01, .10, .12, e.x * e.y * mix(.62, .4, uDusk)); }`;
