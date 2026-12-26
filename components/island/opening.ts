/* The opening: a point of light on the scene that tears open, with the same place at dusk inside it. The tint and the bright edge are drawn
   over the finished 3D picture (world.ts); the words are ordinary page text, cut to the same outline while it moves. */
import { AddEquation, CustomBlending, DstColorFactor, Mesh, OneFactor, PlaneGeometry, ShaderMaterial, Vector2, ZeroFactor } from "three";

/** The big bumps of the outline: [bumps around the circle, size, start, speed]. Shared by the picture and the text's cut-out. */
const BUMPS = [[2, 0.075, 0.6, 0.05], [3, 0.085, 2.1, -0.07], [5, 0.055, 4.4, 0.09], [7, 0.03, 1.3, -0.12], [11, 0.018, 5.2, 0.16]];
const bump = (angle: number, time: number) => BUMPS.reduce((s, [n, size, start, speed]) => s + size * Math.sin(n * angle + start + time * speed), 0);
const glsl = (v: number) => v.toFixed(3);

const VS = "void main() { gl_Position = vec4(position.xy, 0., 1.); }";
const SHAPE = `
uniform vec2 uAt, uView; uniform float uR, uOpen, uNow, uPixel;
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
  gl_FragColor = vec4(mix(vec3(1.), night, in1), 1.);
}`;
/* Light: the sparkling edge, the glow of the first moment, and the pale start of the scene inside */
const LIGHT = `${SHAPE}
void main() {
  vec2 P = spot(); float d = outline(P), fine = d + (noise(P * .62 + uNow * 1.1) - .5) * 9. * clamp(uR / 90., .1, 1.), away = abs(fine);
  float where = noise(P * .021 + vec2(uNow * .25, 3.)), thick = mix(.75, 1.5, where);
  float core = smoothstep(2.1 * thick, .3, away), halo = exp(-abs(d) / 9.) * .30 + exp(-abs(d) / 34.) * .13;
  float grain = noise(P * .85 + uNow * 1.7) * .55 + noise(P * 1.7 - uNow * 2.3) * .45, crumbs = smoothstep(.60, .74, grain) * smoothstep(17. * where + 3., 0., d) * step(0., d) * smoothstep(.42, .72, where) * 1.2;
  float young = 1. - smoothstep(.0, .42, uOpen), burst = exp(-max(d, 0.) / (14. + uR * .55)) * young * .75, pale = smoothstep(1., -1., d) * pow(1. - smoothstep(.02, .55, uOpen), 1.6);
  float fade = smoothstep(0., .03, uOpen) * (1. - smoothstep(.90, 1., uOpen));
  vec3 c = vec3(.90,.97,1.) * (core + crumbs) + vec3(.55,.82,1.) * (halo + burst) + vec3(.86,.94,1.) * pale;
  gl_FragColor = vec4(c * fade, 1.);
}`;

export class Opening {
  /** 0 closed, 1 open past the edges of the screen */
  open = 0; x = 0; y = 0;
  readonly parts: Mesh[]; private uniforms = { uAt: { value: new Vector2() }, uView: { value: new Vector2(1, 1) }, uR: { value: 0 }, uOpen: { value: 0 }, uNow: { value: 0 }, uPixel: { value: 1 } };
  constructor() {
    this.parts = ([[DUSK, ZeroFactor, 90], [LIGHT, OneFactor, 91]] as const).map(([fragmentShader, keep, order]) => {
      const dusk = keep === ZeroFactor, mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: dusk ? DstColorFactor : OneFactor, blendDst: keep }));
      mesh.frustumCulled = false; mesh.renderOrder = order; return mesh;
    });
  }
  private get radius() { return this.uniforms.uR.value; }
  /** Called before each picture. `pixel` is drawn pixels per CSS pixel. */
  set(at: { x: number; y: number } | null, width: number, height: number, pixel: number, now: number) {
    const u = this.uniforms, shown = this.open > 0; this.parts[0].visible = shown; this.parts[1].visible = shown && this.open < 1; if (!shown) return;
    this.x = at?.x ?? width / 2; this.y = at?.y ?? height * 0.3; u.uAt.value.set(this.x, this.y); u.uView.value.set(width, height); u.uPixel.value = pixel; u.uOpen.value = this.open; u.uNow.value = now % 1000;
    const far = Math.max(...[[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => Math.hypot(x - this.x, y - this.y)));
    u.uR.value = far * 1.42 * (0.16 * this.open + 0.84 * this.open ** 2.1);
  }
  /** Cuts the text to the outline, a little inside the bright edge. */
  cut(text: HTMLElement, left: number, top: number, now: number, here: boolean) {
    if (!here || this.open <= 0 || this.open >= 1) { const clip = here && this.open >= 1 ? "none" : "inset(50%)"; if (text.style.clipPath !== clip) text.style.clipPath = clip; return; }
    const points = Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * Math.PI * 2, r = Math.max(0, this.radius * (1 + bump(a, now % 1000)) - 9); return `${(this.x + Math.cos(a) * r - left).toFixed(1)}px ${(this.y + Math.sin(a) * r - top).toFixed(1)}px`; });
    text.style.clipPath = `polygon(${points.join()})`;
  }
}
