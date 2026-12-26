/* A single tree lifted out of the forest and turned beside the text: Bruguiera gymnorrhiza, built after museum scans of its flowers and pods
   (ffish.asia, CC0) and its description: one straight trunk with buttresses, knee-shaped breathing roots, leaves in rosettes, red flowers, hanging pods. */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, Vector4, type WebGLRenderer } from "three";

type V = [number, number, number];
const random = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function bruguiera() {
  const p: number[] = [], n: number[] = [], c: number[] = [], r = random(41), up = new Vector3(0, 1, 0);
  const corner = (q: Vector3, m: Vector3, k: V, leaf: number) => { p.push(q.x, q.y, q.z); n.push(m.x, m.y, m.z); c.push(...k, leaf); };
  const tube = (path: Vector3[], radius: (t: number) => number, sides: number, colour: (t: number, side: number) => V, ridge = 0) => {
    const rings = path.map((q, i) => { const d = path[Math.min(i + 1, path.length - 1)].clone().sub(path[Math.max(0, i - 1)]).normalize(), u = new Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), w = d.clone().cross(u), t = i / (path.length - 1); return Array.from({ length: sides + 1 }, (_, s) => { const a = (s / sides) * 6.2832, out = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); return { q: q.clone().addScaledVector(out, radius(t) * (1 + ridge * (1 - t) ** 3 * Math.max(0, Math.cos(a * 5)))), out }; }); });
    for (let i = 1; i < rings.length; i++) for (let s = 0; s < sides; s++) { const a = rings[i - 1][s], b = rings[i - 1][s + 1], d = rings[i][s + 1], e = rings[i][s], k = colour((i - 0.5) / (rings.length - 1), s); for (const v of [a, b, d, a, d, e]) corner(v.q, v.out, k, 0); }
  };
  const curve = (points: Vector3[], steps: number) => new CatmullRomCurve3(points).getPoints(steps), bark = (t: number, s: number): V => { const v = 0.92 + 0.09 * r() - (s % 2) * 0.10; return [0.215 * v, 0.180 * v, 0.150 * v]; };
  const leaf = (at: Vector3, dir: Vector3, long: number, wide: number, colour: V) => {
    const side = dir.clone().cross(up).normalize(), top = side.clone().cross(dir).normalize(), at2 = (t: number, w: number, lift: number) => at.clone().addScaledVector(dir, long * t).addScaledVector(side, w * wide).addScaledVector(top, long * lift + Math.abs(w) * wide * 0.38);
    const l1 = at2(0.34, -0.92, 0.05), m1 = at2(0.34, 0, 0.05), r1 = at2(0.34, 0.92, 0.05), l2 = at2(0.70, -0.80, 0.03), m2 = at2(0.70, 0, 0.03), r2 = at2(0.70, 0.80, 0.03), tip = at2(1, 0, -0.07), nl = top.clone().addScaledVector(side, 0.45).normalize(), nr = top.clone().addScaledVector(side, -0.45).normalize(), dark: V = [colour[0] * 0.84, colour[1] * 0.88, colour[2] * 0.86];
    for (const [x, y, z, m, k] of [[at, l1, m1, nl, dark], [at, m1, r1, nr, colour], [l1, l2, m2, nl, dark], [l1, m2, m1, nl, dark], [m1, m2, r2, nr, colour], [m1, r2, r1, nr, colour], [l2, tip, m2, nl, dark], [m2, tip, r2, nr, colour]] as const) for (const v of [x, y, z]) corner(v, m, k, 1);
  };
  /** Leaves stand in a whorl at the end of each twig, the young ones pointing up. */
  const rosette = (at: Vector3, dir: Vector3, size: number, light: number) => {
    const u = dir.clone().cross(new Vector3(0.31, 0.2, 0.93)).normalize(), w = dir.clone().cross(u);
    for (let i = 0; i < 8; i++) { const a = i * 2.39996 + r(), open = mix(0.45, 1.62, i / 7), d = dir.clone().multiplyScalar(Math.cos(open)).addScaledVector(u, Math.cos(a) * Math.sin(open)).addScaledVector(w, Math.sin(a) * Math.sin(open)).normalize(), k = light * (0.80 + r() * 0.42), old = r() < 0.006; leaf(at, d, size * (0.8 + r() * 0.4), size * 0.21, old ? [0.45, 0.40, 0.13] : [0.128 * k + (7 - i) * 0.006, 0.215 * k + (7 - i) * 0.007, 0.092 * k]); }
    if (r() < 0.13) { // a red flower cup, some already carrying a long green pod
      const down = new Vector3((r() - 0.5) * 0.5, -1, (r() - 0.5) * 0.5).normalize(), foot = at.clone().addScaledVector(down, size * 0.3), pod = r() < 0.6;
      tube([at, foot], () => 0.012, 4, () => [0.35, 0.3, 0.16]);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283, x = new Vector3(Math.cos(a), 0, Math.sin(a)); leaf(foot, down.clone().multiplyScalar(0.9).addScaledVector(x, 0.42).normalize(), size * 0.40, size * 0.05, [0.50, 0.095, 0.075]); }
      if (pod) tube([foot, foot.clone().addScaledVector(down, size * 0.6), foot.clone().addScaledVector(down, size * 1.35)], (t) => 0.036 * (1 - t * 0.55), 6, (t) => [0.32 + 0.12 * t, 0.40, 0.14]);
    }
  };
  const trunk = curve([new Vector3(0, -0.2, 0), new Vector3(0.1, 1.6, 0.05), new Vector3(-0.08, 4, 0.1), new Vector3(0.1, 6.6, -0.06), new Vector3(0, 8.6, 0)], 26);
  tube(trunk, (t) => 0.30 * (1 - t) ** 0.75 + 0.05 + 0.20 * (1 - t) ** 9, 20, bark, 0.9);
  for (let i = 0; i < 30; i++) {
    const h = i / 29, y = mix(2.5, 8.5, h ** 0.9), a = i * 2.39996 + 0.4, long = 3.3 * Math.sin(Math.PI * (0.24 + 0.74 * h)) ** 0.75 * (0.85 + r() * 0.3) + 0.25, out = new Vector3(Math.cos(a), 0, Math.sin(a)), from = trunk[Math.min(26, Math.round(((y + 0.2) / 8.8) * 26))].clone();
    const path = curve([from, from.clone().addScaledVector(out, long * 0.5).add(new Vector3(0, long * 0.16, 0)), from.clone().addScaledVector(out, long).add(new Vector3(0, long * mix(0.28, 0.95, h), 0))], 8);
    tube(path, (t) => 0.085 * (1 - h * 0.5) * (1 - t) + 0.02, 6, bark);
    const twigs = Math.round(8 + long * 8.4);
    for (let k = 0; k < twigs; k++) { const t = 0.30 + 0.70 * ((k + 0.5) / twigs), at = path[Math.min(8, Math.round(t * 8))].clone(), b = k * 2.39996 + r(), dir = out.clone().multiplyScalar(0.55 + t * 0.4).add(new Vector3(Math.cos(b) * 0.85, 0.25 + r() * 0.75, Math.sin(b) * 0.85)).normalize(), end = at.clone().addScaledVector(dir, 0.35 + r() * 0.5); tube([at, end], () => 0.016, 4, bark); rosette(end, dir, 0.40, 0.70 + 0.40 * ((y - 2.5) / 6) + t * 0.22); }
  }
  for (let i = 0; i < 22; i++) { // breathing roots: they rise out of the mud, bend like a knee and go down again
    const a = i * 2.39996, d = 0.8 + (i / 22) * 2.3, w = 0.16 + r() * 0.16, h = 0.16 + r() * 0.26, q = new Vector3(Math.cos(a) * d, 0, Math.sin(a) * d), along = new Vector3(-Math.sin(a + r()), 0, Math.cos(a + r())).multiplyScalar(w);
    tube(curve([q.clone().sub(along).setY(-0.15), q.clone().addScaledVector(along, -0.6).setY(h * 0.75), q.clone().setY(h), q.clone().addScaledVector(along, 0.65).setY(h * 0.6), q.clone().add(along).setY(-0.15)], 9), () => 0.055, 6, (t, s) => { const k = bark(t, s); return [k[0] * 1.1, k[1] * 1.08, k[2] * 1.05]; });
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(p), 3)); g.setAttribute("normal", new BufferAttribute(Int8Array.from(n, (v) => v * 127), 3, true)); g.setAttribute("aCol", new BufferAttribute(Uint8Array.from(c, (v) => Math.min(255, v * 255)), 4, true));
  return g;
}

const PLACE = "uniform vec4 uFit; vec4 fit(vec4 p) { p.xy = p.xy * uFit.zw + uFit.xy * p.w; return p; }";
const TREE_VS = `${PLACE} uniform float uNow; attribute vec4 aCol; varying vec3 vN, vP; varying vec4 vC; varying float vY;
void main() { vec3 q = position; q += vec3(sin(uNow * 1.1 + q.y * .7), 0., cos(uNow * .9 + q.x)) * .012 * q.y * (.3 + aCol.a); vec4 w = modelMatrix * vec4(q, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; vC = aCol; vY = position.y; gl_Position = fit(projectionMatrix * viewMatrix * w); }`;
const TREE_FS = `uniform float uLit, uShow; varying vec3 vN, vP; varying vec4 vC; varying float vY;
void main() {
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN); if (dot(n, v) < 0.) n = -n; vec3 sun = normalize(vec3(-.55, .75, .5));
  float s = max(dot(n, sun), 0.), through = vC.a * pow(max(dot(-n, sun), 0.), .8), rim = pow(1. - max(dot(n, v), 0.), 3.), deep = mix(.55, 1., smoothstep(.4, 3.3, length(vP.xz) + max(0., vY - 5.5) * .5));
  float inner = mix(1., deep, vC.a);
  vec3 c = vC.rgb * (vec3(.62,.74,.78) * (.55 + .45 * n.y) + vec3(1.45,1.32,1.02) * s) * inner * 1.25 + vC.rgb * vec3(1.5,1.5,.5) * through * .8;
  c += vec3(.75,.9,.8) * pow(max(dot(n, normalize(v + sun)), 0.), 34.) * .20 * vC.a + vec3(.25,.45,.42) * rim * .18;
  float sweep = exp(-pow((vY / 9.5 - uLit * 1.5 + .25) * 5., 2.)) * step(uLit, .999);
  c = mix(c, vec3(.86,1.,.95), clamp((1. - smoothstep(.55, 1., uLit)) * .85, 0., 1.)) + vec3(.6,.95,.9) * sweep * .9;
  gl_FragColor = vec4(c, uShow);
}`;
const POOL_FS = `uniform float uShow, uNow, uLit; varying vec2 vQ; void main() { float d = length(vQ), a = smoothstep(1., .25, d), w = sin(d * 46. - uNow * 1.6) * .5 + .5; gl_FragColor = vec4(mix(vec3(.03,.10,.09), vec3(.22,.42,.38), pow(w, 5.) * .55 * a), a * .74 * uShow * smoothstep(.6, 1., uLit)); }`;

export class Hero {
  private scene = new Scene(); private camera = new PerspectiveCamera(26, 1, 1, 100); private uniforms = { uFit: { value: new Vector4() }, uNow: { value: 0 }, uLit: { value: 0 }, uShow: { value: 0 } }; private tree: Mesh;
  constructor() {
    this.tree = new Mesh(bruguiera(), new ShaderMaterial({ vertexShader: TREE_VS, fragmentShader: TREE_FS, uniforms: this.uniforms, side: DoubleSide, transparent: true }));
    const pool = new Mesh(new PlaneGeometry(9.4, 9.4).rotateX(-Math.PI / 2), new ShaderMaterial({ vertexShader: `${PLACE} varying vec2 vQ; void main() { vQ = uv * 2. - 1.; gl_Position = fit(projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.)); }`, fragmentShader: POOL_FS, uniforms: this.uniforms, transparent: true, depthWrite: false }));
    pool.renderOrder = -1; for (const m of [this.tree, pool]) { m.frustumCulled = false; this.scene.add(m); }
    this.camera.position.set(0, 7.2, 23); this.camera.lookAt(0, 4.45, 0);
  }
  /** Draws the tree over the finished picture. `open` 0 to 1: from its place in the forest to its place beside the text. */
  draw(renderer: WebGLRenderer, at: { x: number; y: number }, width: number, height: number, open: number, show: number, turn: number, now: number) {
    const wide = width >= 900, k = open < 0.12 ? 0 : 1 - (1 - Math.min(1, (open - 0.12) / 0.80)) ** 3, end = wide ? { x: width * 0.72, y: height * 0.545, s: Math.min(height * 0.70, width * 0.48) } : { x: width * 0.5, y: 73 + (height * 0.92 - 73) * (height < 740 ? 0.305 : 0.345), s: Math.min(height * (height < 740 ? 0.47 : 0.56), width * 1.02) };
    const x = mix(at.x, end.x, k), y = mix(at.y, end.y, k) - Math.sin(k * Math.PI) * height * 0.04, s = mix(34, end.s, k), u = this.uniforms;
    u.uFit.value.set((x / width) * 2 - 1, 1 - (y / height) * 2, s / width, s / height); u.uNow.value = now % 1000; u.uLit.value = Math.min(1, open / 0.55); u.uShow.value = show * Math.min(1, open * 14); this.tree.rotation.y = turn;
    const clear = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(this.scene, this.camera); renderer.autoClear = clear;
  }
  /** Prepares the tree while loading. */
  warm(renderer: WebGLRenderer) { renderer.compile(this.scene, this.camera); }
}
