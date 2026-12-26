/* A single mangrove lifted out of the forest and turned beside the text. The tree is a real model (source: scripts/island/mangrove/source.json),
   kept in mangrove.bin: wood, twigs and pods as one skin, and each leaf as a stem point, a length and a width. */
import { BufferAttribute, BufferGeometry, DoubleSide, LinearMipmapLinearFilter, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Texture, TextureLoader, Vector4, type WebGLRenderer } from "three";

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Where the four leaves are in the picture: left and right edge, then top and bottom. */
const LEAVES = [[497, 580], [592, 673], [699, 772], [795, 868]].map((r) => r.map((v) => v / 1024)), TOP = 317 / 512, BOTTOM = 501 / 512;

function unpack(data: ArrayBuffer) {
  const [leaves, corners, tris] = new Uint32Array(data, 0, 3); let at = 12; const after = (bytes: number) => { const from = at; at += Math.ceil(bytes / 4) * 4; return from; };
  const card = new Int16Array(data, after(leaves * 20), leaves * 10), p = new Int16Array(data, after(corners * 8), corners * 4), n = new Int8Array(data, after(corners * 4), corners * 4), t = new Uint16Array(data, after(corners * 4), corners * 2), index = new Uint16Array(data, after(tris * 6), tris * 3);
  const all = corners + leaves * 4, position = new Float32Array(all * 3), normal = new Int8Array(all * 4), uv = new Float32Array(all * 2), leaf = new Uint8Array(all), order = new Uint32Array(tris * 3 + leaves * 6); order.set(index);
  for (let i = 0; i < corners; i++) { for (let k = 0; k < 3; k++) { position[i * 3 + k] = p[i * 4 + k] / 2500; normal[i * 4 + k] = n[i * 4 + k]; } uv[i * 2] = t[i * 2] / 65535; uv[i * 2 + 1] = t[i * 2 + 1] / 65535; }
  for (let i = 0; i < leaves; i++) {
    const c = card.subarray(i * 10, i * 10 + 10), m = [c[0] / 2500, c[1] / 2500, c[2] / 2500], l = [c[3] / 20000, c[4] / 20000, c[5] / 20000], w = [c[6] / 20000, c[7] / 20000, c[8] / 20000], [u0, u1] = LEAVES[c[9]], face = [l[1] * w[2] - l[2] * w[1], l[2] * w[0] - l[0] * w[2], l[0] * w[1] - l[1] * w[0]], size = Math.hypot(...face) || 1, up = face[1] < 0 ? -1 : 1;
    // Shaded partly as the leaf itself and partly as a piece of the round crown, or eleven thousand leaves would flicker
    const round = [m[0], (m[1] - 6.6) * 0.9, m[2]], far = Math.hypot(...round) || 1, nn = face.map((v, k) => ((v / size) * up * 0.62 + (round[k] / far) * 0.62) * 90);
    [[-1, -1, u0, TOP], [-1, 1, u1, TOP], [1, 1, u1, BOTTOM], [1, -1, u0, BOTTOM]].forEach(([a, b, u, v], k) => { const j = corners + i * 4 + k; for (let q = 0; q < 3; q++) { position[j * 3 + q] = m[q] + l[q] * a + w[q] * b; normal[j * 4 + q] = nn[q]; } uv[j * 2] = u; uv[j * 2 + 1] = v; leaf[j] = 255; });
    order.set([0, 1, 2, 0, 2, 3].map((k) => corners + i * 4 + k), tris * 3 + i * 6);
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(position, 3)); g.setAttribute("normal", new BufferAttribute(normal, 4, true)); g.setAttribute("uv", new BufferAttribute(uv, 2)); g.setAttribute("aLeaf", new BufferAttribute(leaf, 1, true)); g.setIndex(new BufferAttribute(order, 1));
  return g;
}

const PLACE = "uniform vec4 uFit; vec4 fit(vec4 p) { p.xy = p.xy * uFit.zw + uFit.xy * p.w; return p; }";
const TREE_VS = `${PLACE} uniform float uNow; attribute float aLeaf; varying vec3 vN, vP; varying vec2 vU; varying float vY, vL, vR;
void main() { vec3 q = position; q += vec3(sin(uNow * 1.1 + q.y * .7 + q.z), 0., cos(uNow * .9 + q.x)) * .007 * max(q.y - 2., 0.) * (.4 + aLeaf); vec4 w = modelMatrix * vec4(q, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; vU = uv; vL = aLeaf; vY = position.y; vR = length(vec3(position.x, (position.y - 6.8) * 1.1, position.z)); gl_Position = fit(projectionMatrix * viewMatrix * w); }`;
/** The water stands this high on the roots. */
const WATER = "1.55";
const TREE_FS = `uniform sampler2D uSkin; uniform float uLit, uShow; varying vec3 vN, vP; varying vec2 vU; varying float vY, vL, vR;
void main() {
  vec4 skin = texture2D(uSkin, vU, vL > .5 ? -.8 : 0.); if (skin.a < .42) discard;
  vec3 v = normalize(cameraPosition - vP), n = normalize(vN), sun = normalize(vec3(-.55, .72, .52)); if (vL < .5 && dot(n, v) < 0.) n = -n;
  float s = max(dot(n, sun), 0.), wood = (1. - vL) * step(vU.y, .612), pod = (1. - vL) * step(.612, vU.y) * step(.192, vU.x);
  float twig = (1. - vL) * step(.612, vU.y) * step(vU.x, .192), below = clamp((${WATER} - vY) / .75, 0., 1.); if (below >= 1.) discard;
  vec3 c = skin.rgb; c = mix(c, c * vec3(1.02,.86,.70) * .92, wood); c = mix(c, c * vec3(.52,.42,.33), twig); c = mix(c, mix(vec3(dot(c, vec3(.3,.6,.1))), c, .80) * vec3(.84,.86,.60), vL);
  float inner = mix(1., mix(.42, 1., smoothstep(1.2, 3.2, vR)), vL), wet = mix(1., mix(.42, 1., smoothstep(${WATER}, ${WATER} + 1.1, vY)), wood);
  vec3 lit = vec3(.56,.68,.72) * (.60 + .40 * n.y) + mix(vec3(1.40,1.26,.96), vec3(1.02,.96,.76), vL) * s;
  c = c * lit * inner * wet + c * vec3(1.0,1.05,.40) * vL * pow(max(dot(-v, sun) * .5 + .5, 0.), 3.) * .35;
  c += vec3(.85,.95,.85) * pow(max(dot(n, normalize(v + sun)), 0.), 26.) * (.16 * vL + .10 * pod);
  float sweep = exp(-pow((vY / 9.5 - uLit * 1.5 + .25) * 5., 2.)) * step(uLit, .999);
  c = mix(c, vec3(.86,1.,.95), clamp((1. - smoothstep(.55, 1., uLit)) * .85, 0., 1.)) + vec3(.6,.95,.9) * sweep * .9;
  c = mix(c, vec3(.03,.12,.10), step(.001, below) * (.45 + .5 * below) * smoothstep(.6, 1., uLit));
  gl_FragColor = vec4(c, uShow * (1. - below * below));
}`;
const POOL_FS = `uniform float uShow, uNow, uLit; varying vec2 vQ; void main() { float d = length(vQ), a = smoothstep(1., .25, d), w = sin(d * 46. - uNow * 1.6) * .5 + .5; gl_FragColor = vec4(mix(vec3(.03,.10,.09), vec3(.22,.42,.38), pow(w, 5.) * .55 * a), a * .74 * uShow * smoothstep(.6, 1., uLit)); }`;

export class Hero {
  private scene = new Scene(); private camera = new PerspectiveCamera(26, 1, 1, 100); private uniforms = { uFit: { value: new Vector4() }, uNow: { value: 0 }, uLit: { value: 0 }, uShow: { value: 0 }, uSkin: { value: null as Texture | null } }; private tree: Mesh;
  private constructor(shape: BufferGeometry, skin: Texture) {
    skin.flipY = false; skin.minFilter = LinearMipmapLinearFilter; skin.anisotropy = 4; this.uniforms.uSkin.value = skin;
    this.tree = new Mesh(shape, new ShaderMaterial({ vertexShader: TREE_VS, fragmentShader: TREE_FS, uniforms: this.uniforms, side: DoubleSide, transparent: true }));
    const pool = new Mesh(new PlaneGeometry(9.4, 9.4).rotateX(-Math.PI / 2).translate(0, Number(WATER), 0), new ShaderMaterial({ vertexShader: `${PLACE} varying vec2 vQ; void main() { vQ = uv * 2. - 1.; gl_Position = fit(projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.)); }`, fragmentShader: POOL_FS, uniforms: this.uniforms, transparent: true, depthWrite: false }));
    pool.renderOrder = -1; for (const m of [this.tree, pool]) { m.frustumCulled = false; this.scene.add(m); }
    this.camera.position.set(0, 7.3, 21.2); this.camera.lookAt(0, 5.55, 0);
  }
  static async load(base: string, renderer: WebGLRenderer) {
    const [data, skin] = await Promise.all([fetch(`${base}/mangrove.bin`).then((r) => { if (!r.ok) throw new Error("mangrove"); return r.arrayBuffer(); }), new TextureLoader().loadAsync(`${base}/mangrove.webp`)]);
    const hero = new Hero(unpack(data), skin); renderer.initTexture(skin); await renderer.compileAsync(hero.scene, hero.camera); return hero;
  }
  /** Draws the tree over the finished picture. `open` 0 to 1: from its place in the forest to its place beside the text. */
  draw(renderer: WebGLRenderer, at: { x: number; y: number }, width: number, height: number, open: number, show: number, turn: number, now: number) {
    const wide = width >= 900, short = height < 740, k = open < 0.12 ? 0 : 1 - (1 - Math.min(1, (open - 0.12) / 0.80)) ** 3, end = wide ? { x: width * 0.72, y: height * 0.55, s: Math.min(height * 0.80, width * 0.50) } : { x: width * 0.5, y: 73 + (height * 0.92 - 73) * (short ? 0.31 : 0.345), s: Math.min(height * (short ? 0.52 : 0.60), width * 1.16) };
    const x = mix(at.x, end.x, k), y = mix(at.y, end.y, k) - Math.sin(k * Math.PI) * height * 0.04, s = mix(34, end.s, k), u = this.uniforms;
    u.uFit.value.set((x / width) * 2 - 1, 1 - (y / height) * 2, s / width, s / height); u.uNow.value = now % 1000; u.uLit.value = Math.min(1, open / 0.55); u.uShow.value = show * Math.min(1, open * 14); this.tree.rotation.y = turn;
    const clear = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth(); renderer.render(this.scene, this.camera); renderer.autoClear = clear;
  }
}
