/* The opening: something in the scene lights up, and the view tears open from it into another mood of the same place. The tint and the bright edge are drawn
   over the finished 3D picture (world.ts); the words are ordinary page text, cut to the same outline while it moves. */
import { AddEquation, AdditiveBlending, BufferGeometry, CustomBlending, DoubleSide, DstColorFactor, Mesh, OneFactor, PlaneGeometry, ShaderMaterial, Vector2, ZeroFactor } from "three";

/** The big bumps of the outline: [bumps around the circle, size, start, speed]. Shared by the picture and the text's cut-out. */
const BUMPS = [[2, 0.075, 0.6, 0.05], [3, 0.085, 2.1, -0.07], [5, 0.055, 4.4, 0.09], [7, 0.03, 1.3, -0.12], [11, 0.018, 5.2, 0.16]];
const bump = (angle: number, time: number) => BUMPS.reduce((s, [n, size, start, speed]) => s + size * Math.sin(n * angle + start + time * speed), 0);
const glsl = (v: number) => v.toFixed(3);

/** 0 dusk, 1 an old photograph, 2 the green shade under the trees */
export type Mood = 0 | 1 | 2;
/** What each told stop opens from (metres on the island) and into. */
export const OPENINGS: Record<string, { mood: Mood; from: [number, number, number] }> = { mosque: { mood: 0, from: [467.3, 3, 76.7] }, ship: { mood: 1, from: [279.5, 2.6, -294] }, mangroves: { mood: 2, from: [-352, 4, 905] } };
/** The turn to sepia happens in every material (COMMON in shaders.ts), because it needs the picture's own brightness. This is the outline it uses. */
export const BUMP_GLSL = BUMPS.map(([n, size, start, speed]) => `${glsl(size)} * sin(${glsl(n)} * a + ${glsl(start)} + uHole.w * ${glsl(speed)})`).join(" + ");
const VS = "void main() { gl_Position = vec4(position.xy, 0., 1.); }";
const SHAPE = `
uniform vec2 uAt, uView; uniform float uR, uOpen, uNow, uPixel, uFade, uMind;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec2 spot() { return vec2(gl_FragCoord.x, uView.y * uPixel - gl_FragCoord.y) / uPixel; }
/* Distance to the outline in CSS pixels, below 0 inside */
float outline(vec2 P) {
  vec2 d = P - uAt; float a = atan(d.y, d.x), r = length(d), b = ${BUMPS.map(([n, size, start, speed]) => `${glsl(size)} * sin(${glsl(n)} * a + ${glsl(start)} + uNow * ${glsl(speed)})`).join(" + ")};
  float rough = clamp(uR / 90., .12, 1.);
  return r - uR * (1. + b) + ((noise(P * .035 + uNow * .12) - .5) * 26. + (noise(P * .10 - uNow * .2) - .5) * 13. + (noise(P * .27 + uNow * .35) - .5) * 7.) * rough;
}`;
/* Dusk: darkens and cools what is inside, and leaves a warm pool of light on the place itself */
const DUSK = `${SHAPE}
void main() {
  vec2 P = spot(); float in1 = uOpen >= 1. ? 1. : smoothstep(1., -1., outline(P)); if (in1 <= 0.) discard;
  float pool = exp(-pow(length((P - uAt) * vec2(1., 1.25)) / (min(uView.x, uView.y) * .30), 2.));
  float low = uView.x < 900. ? smoothstep(uView.y * .34, uView.y * .60, P.y) : smoothstep(uView.x * .62, uView.x * .36, P.x); // calmest behind the words
  vec3 night = mix(vec3(.155,.235,.42), vec3(.085,.135,.25), low); night = mix(night, vec3(1.18,.95,.68), pool * .92 * (1. - low * .85));
  if (uMind > .5 && uMind < 1.5) { // old photograph: burnt corners, grain, stains, darker behind the words
    vec2 q = P / uView - .5; float corner = smoothstep(.30, .80, length(q * vec2(1.05, .95))), stain = smoothstep(.55, .8, noise(P * .006 + 4.) * .7 + noise(P * .02) * .3);
    night = mix(vec3(1.), vec3(.30,.205,.135), low * .93) * mix(vec3(1.), vec3(.42,.31,.22), corner * .85) * mix(vec3(1.), vec3(.86,.78,.66), stain * .5) * (1. + (hash(floor(P * 1.6)) - .5) * .13);
    night *= 1. + step(.9965, hash(vec2(floor(P.x * .9), 7.))) * .22 * noise(P * vec2(.1, .02));
  } else if (uMind > 1.5) night = mix(vec3(.22,.40,.34), vec3(.085,.185,.155), low) * (1. + .5 * exp(-pow(length((P - uView * (uView.x < 900. ? vec2(.5, .34) : vec2(.72, .5))) / min(uView.x, uView.y)) / .42, 2.)));
  gl_FragColor = vec4(mix(vec3(1.), night, in1 * uFade), 1.);
}`;
/* Light: the sparkling edge, the glow of the first moment, and the pale start of the scene inside */
const LIGHT = `${SHAPE}
void main() {
  vec2 P = spot(); float d = outline(P), fine = d + (noise(P * .62 + uNow * 1.1) - .5) * 9. * clamp(uR / 90., .1, 1.), away = abs(fine);
  float where = noise(P * .021 + vec2(uNow * .25, 3.)), thick = mix(.75, 1.5, where);
  float core = smoothstep(2.1 * thick, .3, away), halo = exp(-abs(d) / 9.) * .30 + exp(-abs(d) / 34.) * .13;
  float grain = noise(P * .85 + uNow * 1.7) * .55 + noise(P * 1.7 - uNow * 2.3) * .45, crumbs = smoothstep(.60, .74, grain) * smoothstep(17. * where + 3., 0., d) * step(0., d) * smoothstep(.42, .72, where) * 1.2;
  float young = 1. - smoothstep(.0, .42, uOpen), burst = exp(-max(d, 0.) / (10. + uR * .3)) * young * .30, pale = smoothstep(1., -1., d) * pow(1. - smoothstep(.02, .55, uOpen), 1.6);
  float fade = smoothstep(0., .03, uOpen) * (1. - smoothstep(.90, 1., uOpen));
  vec3 hot = uMind < .5 ? vec3(.90,.97,1.) : uMind < 1.5 ? vec3(1.,.95,.84) : vec3(.90,1.,.93), soft = uMind < .5 ? vec3(.55,.82,1.) : uMind < 1.5 ? vec3(1.,.72,.40) : vec3(.45,.95,.72);
  vec3 c = hot * (core + crumbs) + soft * (halo + burst) + hot * pale * (uMind < .5 ? .8 : .42);
  gl_FragColor = vec4(c * fade * uFade, 1.);
}`;

/* The object itself, lit along its shape from the foot up, just before the view opens from it */
const GLOW_VS = "varying vec3 vP; varying float vY; uniform vec2 uTall; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vY = (position.y - uTall.x) / (uTall.y - uTall.x); gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z -= .0006 * gl_Position.w; }";
const GLOW_FS = `uniform float uAll, uFade, uMind; varying vec3 vP; varying float vY;
void main() {
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), v = normalize(cameraPosition - vP); float rim = pow(1. - abs(dot(n, v)), 1.6), run = uAll / .26, up = smoothstep(run * 1.25, run * 1.25 - .35, vY), front = exp(-pow((vY - run * 1.25 + .12) * 6., 2.));
  vec3 hot = uMind < .5 ? vec3(.80,.94,1.) : vec3(1.,.86,.62); gl_FragColor = vec4(hot * (uMind < .5 ? 1. : .55) * (up * (.34 + .55 * rim) + front * .9) * (1. - smoothstep(.34, .62, uAll)) * uFade, 1.);
}`;
/* Night over the whole island, for the last view */
const NIGHT = "uniform float uNight; uniform vec2 uView; uniform float uPixel; void main() { vec2 q = gl_FragCoord.xy / (uView * uPixel) - .5; gl_FragColor = vec4(mix(vec3(1.), vec3(.165,.275,.50) * (1.08 - .75 * dot(q, q)), uNight), 1.); }";

export class Opening {
  /** How much of the mood is there: 1 while reading, back to 0 as the camera flies on. */
  fade = 0; night = 0; mood: Mood = 0;
  /** 0 closed, 1 open past the edges of the screen */
  open = 0; x = 0; y = 0;
  readonly parts: Mesh[]; private uniforms = { uAt: { value: new Vector2() }, uView: { value: new Vector2(1, 1) }, uR: { value: 0 }, uOpen: { value: 0 }, uNow: { value: 0 }, uPixel: { value: 1 }, uFade: { value: 0 }, uMind: { value: 0 }, uNight: { value: 0 }, uAll: { value: 0 } }; private glows = new Map<string, Mesh>();
  constructor() {
    const darkness = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: VS, fragmentShader: NIGHT, uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: DstColorFactor, blendDst: ZeroFactor })); darkness.frustumCulled = false; darkness.renderOrder = 90;
    this.parts = [...([[DUSK, ZeroFactor, 90], [LIGHT, OneFactor, 91]] as const).map(([fragmentShader, keep, order]) => {
      const dusk = keep === ZeroFactor, mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: dusk ? DstColorFactor : OneFactor, blendDst: keep }));
      mesh.frustumCulled = false; mesh.renderOrder = order; return mesh;
    }), darkness];
  }
  /** A copy of the object's shape that lights up. Put it where the object stands. */
  glow(stop: string, shape: BufferGeometry) {
    shape.computeBoundingBox(); const mesh = new Mesh(shape, new ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: GLOW_FS, uniforms: { ...this.uniforms, uTall: { value: new Vector2(shape.boundingBox!.min.y, shape.boundingBox!.max.y) } }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }));
    mesh.renderOrder = 80; mesh.visible = false; this.glows.set(stop, mesh); return mesh;
  }
  /** For the sepia in the island's own materials: mood, strength, radius (huge when fully open), time; and where the hole is. */
  get tint(): [number, number, number, number] { return [this.fade > 0 ? this.mood : 0, this.fade, this.open >= 1 ? 1e6 : this.radius, this.uniforms.uNow.value]; }
  private get radius() { return this.uniforms.uR.value; }
  /** Called before each picture. `pixel` is drawn pixels per CSS pixel. */
  set(stop: string | null, at: { x: number; y: number } | null, width: number, height: number, pixel: number, now: number) {
    const u = this.uniforms, shown = this.open > 0 && this.fade > 0, tear = Math.max(0, Math.min(1, (this.open - 0.2) / 0.8)); this.parts[0].visible = shown && tear > 0; this.parts[1].visible = shown && tear > 0 && tear < 1; this.parts[2].visible = this.night > 0;
    u.uNight.value = this.night; u.uView.value.set(width, height); u.uPixel.value = pixel; for (const [id, mesh] of this.glows) mesh.visible = shown && id === stop && this.open < 0.62; if (!shown) return;
    this.x = at?.x ?? width / 2; this.y = at?.y ?? height * 0.3; u.uAt.value.set(this.x, this.y); u.uOpen.value = tear; u.uAll.value = this.open; u.uFade.value = this.fade; u.uMind.value = this.mood; u.uNow.value = now % 1000;
    const far = Math.max(...[[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => Math.hypot(x - this.x, y - this.y)));
    u.uR.value = far * 1.42 * (0.16 * tear + 0.84 * tear ** 2.1);
  }
  /** Cuts the text to the outline, a little inside the bright edge. */
  cut(text: HTMLElement, left: number, top: number, now: number, here: boolean) {
    const seen = here ? this.fade.toFixed(2) : "0"; if (text.style.opacity !== seen) text.style.opacity = seen;
    if (!here || this.open <= 0.2 || this.open >= 1) { const clip = here && this.open >= 1 ? "none" : "inset(50%)"; if (text.style.clipPath !== clip) text.style.clipPath = clip; return; }
    const points = Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * Math.PI * 2, r = Math.max(0, this.radius * (1 + bump(a, now % 1000)) - 9); return `${(this.x + Math.cos(a) * r - left).toFixed(1)}px ${(this.y + Math.sin(a) * r - top).toFixed(1)}px`; });
    text.style.clipPath = `polygon(${points.join()})`;
  }
}
