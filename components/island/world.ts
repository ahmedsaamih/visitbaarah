import {
  AdditiveBlending, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, DataTexture, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, LinearMipmapLinearFilter,
  Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Points, Quaternion, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, SphereGeometry, TextureLoader, Vector2, Vector3, Vector4, WebGLRenderer, InstancedBufferGeometry,
  type Texture,
} from "three";
import * as fleet from "./boats";
import { Hero } from "./hero";
import { OPENINGS, Opening } from "./opening";
import * as glsl from "./shaders";
import * as folk from "./people";
import * as sea from "./reef";
import * as make from "./shapes";
import { KINDS, MANGROVE, PALM, PLANTS, leafPicture, leafyPalm, leafyTree, realPalm, realPlants } from "./trees";
import { SPOTS, type Spot, type SpotId } from "./spots";

const RAD = Math.PI / 180;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** A fixed number from 0 to 1 for every tree. Trees above the share being drawn are left out, in their light and their detailed version alike. */
const rankOf = (at: number) => ((((at / 2) * 2654435761) >>> 0) % 100003) / 100003;
const CELL = 60, cell = (x: number, z: number) => Math.floor(x / CELL) * 1000 + Math.floor(z / CELL);
/** Starts from rest and gathers speed over more than half the way, then slows down into the next place. The owner finds quick departures unpleasant. */
const smooth = (t: number) => { const a = 0.58, b = 0.36, top = 1 / (1 - a / 2 - b / 2), rise = (x: number) => x * x * x * (1 - x / 2); return t < a ? top * a * rise(t / a) : t < 1 - b ? top * (a / 2 + t - a) : 1 - top * b * rise((1 - t) / b); };
const calm01 = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };
/** For clicked flights: gently away, long slow-down. */
const glide = (t: number) => { const s = 1 - (1 - t) ** 1.2; return s < 0.5 ? 4 * s ** 3 : 1 - (2 - 2 * s) ** 3 / 2; };
const random = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** Where the camera is in the story: at stop `from`, or part of the way (`t`) to the next one. `stay` runs 0 to 1 while a stop is being read. */
export type Place = { from: number; t: number; stay: number };

const REEF = new Vector3(...SPOTS.reef.look);
const ROUTE: [number, number][] = [[-820, -1620], [-690, -1290], [-600, -1050], [-455, -745], [-312, -450], [-190, -290], [-40, -190], [74, -150], [103, -108]]; // through the reef channel to the pier
const DAY_SUN = new Vector3(0.55, 0.72, -0.42).normalize(), DUSK_SUN = new Vector3(-0.95, 0.13, -0.28).normalize();

type Pose = { look: number[]; turn: number; tilt: number; far: number; dusk: number };
const TRIP = 3.2; // seconds for a short clicked flight; longer ones get up to two more
const LEVELS = [{ trees: 1, sharp: 1 }, { trees: 0.65, sharp: 1 }, { trees: 0.45, sharp: 0.87 }, { trees: 0.35, sharp: 0.75 }, { trees: 0.25, sharp: 0.62 }];

export class World {
  readonly camera = new PerspectiveCamera(38, 1, 1, 60000);
  /** The hole into dusk, and the stop it opens at. */
  readonly opening = new Opening(); openAt: SpotId | null = null; private hero: Hero | null = null;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private island = new Group();
  private under = new Group();
  private shared = { uHole: { value: new Vector4() }, uHoleAt: { value: new Vector4() }, uNight: { value: 0 }, uTime: { value: 0 }, uDusk: { value: 0 }, uUnder: { value: 0 }, uSun: { value: DAY_SUN.clone() }, uRipple: { value: null as Texture | null }, uCloud: { value: 1 }, uScale: { value: 800 }, uWide: { value: 4 }, uNear: { value: 220 }, uShare: { value: 1 }, uCrowd: { value: new Vector2(1, 0) }, uLeaf: { value: null as Texture | null }, uNoise: { value: null as Texture | null } };
  private grove = new Map<number, number[]>(); private groveData!: DataView; private leafy: InstancedMesh[] = []; private stands: { mesh: InstancedMesh; all: number }[] = []; private planted = false; private plantNear = { value: 130 }; private groveAt = { x: 1e9, z: 0, turn: 0, y: 0 };
  private boat!: Mesh; private feast = new Group(); private dance = new Group(); private wake!: Mesh; private afloat: { mesh: Mesh; y: number; size: number; long: number }[] = [];
  private swimmers: sea.Swimmer[] = []; private seaPicture = { value: null as Texture | null }; private gone = false;
  private rings = new Map<number, ShaderMaterial>();
  private now: Pose | null = null; private trip: { from: Pose; start: number; to: number; long: number } | null = null; private drift = { x: 0, y: 0 };
  private width = 1; private height = 1; private phone = false; private ratio = 1; private device = 1; private level = 0; private trees = 1; private pace: number[] = []; private before = 0; private useless = 0; private settled = false; private waitUntil = 0; private filled = 0;

  constructor(canvas: HTMLCanvasElement, private stops: SpotId[], phone: boolean) {
    this.phone = phone;
    const picture = { alpha: false, antialias: true, powerPreference: "high-performance" } as const; // no see-through pixels: the page must not shine through leaf edges
    this.renderer = new WebGLRenderer({ canvas, context: (canvas.getContext("webgl2", picture) ?? undefined) as WebGLRenderingContext | undefined, ...picture });
    // Graphics built into the processor start with fewer trees, so there is no slow first second
    const gl = this.renderer.getContext(), name = gl.getExtension("WEBGL_debug_renderer_info");
    if (name && /Intel|UHD|Iris|Radeon\(TM\) Graphics|Mali|SwiftShader|llvmpipe/i.test(String(gl.getParameter(name.UNMASKED_RENDERER_WEBGL)))) this.level = 1;
    this.scene.add(this.island, this.under, ...this.opening.parts);
  }

  async load(base = "/island") {
    const loader = new TextureLoader(), memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8, large = this.renderer.capabilities.maxTextureSize >= (this.phone ? 8192 : 4096) && memory >= 4;
    const [ground, shore, bin, sport, coconut, plants] = await Promise.all([loader.loadAsync(`${base}/ground-${large ? "4k" : "2k"}.webp`), loader.loadAsync(`${base}/shore.png`), fetch(`${base}/placements.bin`).then((r) => { if (!r.ok) throw new Error("placements"); return r.arrayBuffer(); }), fleet.sportBoat(base).catch(() => null), realPalm(base).catch(() => null), realPlants(base).catch(() => null)]);
    ground.anisotropy = Math.min(16, this.renderer.capabilities.getMaxAnisotropy()); ground.minFilter = LinearMipmapLinearFilter; ground.wrapS = ground.wrapT = ClampToEdgeWrapping;
    shore.generateMipmaps = false; shore.minFilter = LinearFilter;
    this.shared.uRipple.value = ripples(); this.shared.uNoise.value = grain();
    this.addSea(ground, shore); this.addPlants(new DataView(bin), coconut, plants); this.addBoats(sport); this.addEid(); this.addRings(); this.addReef();
    // Prepare everything once, hidden parts included, so nothing has to be set up in the middle of a scroll
    this.camera.position.set(700, 150, 500); this.camera.lookAt(300, 0, 0); this.camera.updateMatrixWorld();
    await this.renderer.compileAsync(this.scene, this.camera);
    this.fillGrove(0); this.scene.traverse((o) => { o.userData.cull = o.frustumCulled; o.frustumCulled = false; });
    this.renderer.render(this.scene, this.camera); this.scene.traverse((o) => { o.frustumCulled = o.userData.cull; });
  }

  private material(vertexShader: string, fragmentShader: string, extra: ConstructorParameters<typeof ShaderMaterial>[0] = {}) {
    const { uniforms, ...rest } = extra;
    return new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...this.shared, uWag: { value: 0 }, uFlap: { value: 0 }, ...uniforms }, ...rest });
  }
  private solid(uniforms = {}) { return this.material(glsl.SOLID_VS, glsl.SOLID_FS, { side: DoubleSide, uniforms }); }

  private addSea(ground: Texture, shore: Texture) {
    const dome = new Mesh(new SphereGeometry(1, 32, 24), this.material(glsl.SKY_VS, glsl.SKY_FS, { side: DoubleSide, depthWrite: false }));
    dome.frustumCulled = false; dome.renderOrder = 2; // after the land: only the open sky gets drawn
    this.scene.add(dome);
    const sea = new Mesh(groundGrid(), this.material(glsl.GROUND_VS, glsl.GROUND_FS, { uniforms: { uGround: { value: ground }, uShore: { value: shore } } }));
    sea.renderOrder = 1; this.island.add(sea);
    const clouds = new InstancedMesh(new PlaneGeometry(2, 2), this.material(glsl.CLOUD_VS, glsl.CLOUD_FS, { transparent: true, depthWrite: false }), 13), r = random(5), m = new Matrix4();
    for (let i = 0; i < 13; i++) { const a = r() * 6.28, far = 700 + r() * 1500, s = 240 + r() * 330; clouds.setMatrixAt(i, m.makeScale(s, s, s).setPosition(Math.cos(a) * far, 880 + r() * 420, Math.sin(a) * far)); }
    clouds.frustumCulled = false; clouds.renderOrder = 5; this.island.add(clouds);
  }

  private addPlants(data: DataView, coconut: Awaited<ReturnType<typeof realPalm>> | null, plants: Awaited<ReturnType<typeof realPlants>> | null) {
    this.planted = !!plants;
    const houses = data.getUint32(0, true), all = data.getUint32(4, true), walls = data.getUint32(8, true), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), c = new Color(), lamps: number[] = [];
    const homes = new InstancedMesh(make.house(), this.material(glsl.HOUSE_VS, glsl.HOUSE_FS, { side: DoubleSide }), houses);
    let o = 12;
    for (let i = 0; i < houses; i++, o += 12) {
      const x = data.getInt16(o, true) / 10, z = data.getInt16(o + 2, true) / 10, a = data.getInt16(o + 4, true) / 1000;
      homes.setMatrixAt(i, m.compose(new Vector3(x, 0, z), q.setFromAxisAngle(up, a), new Vector3(data.getUint8(o + 6) / 5, data.getUint8(o + 8) / 10, data.getUint8(o + 7) / 5)));
      homes.setColorAt(i, c.setRGB(data.getUint8(o + 9) / 255, data.getUint8(o + 10) / 255, data.getUint8(o + 11) / 255));
      if (i % 3 === 0) lamps.push(x + Math.cos(a) * 6, 4, z + Math.sin(a) * 6, 9);
    }
    this.island.add(homes);
    this.addLamps(lamps);
    const fence = new InstancedMesh(new make.Shape().box(-0.5, 0, -0.5, 0.5, 1, 0.5, [0.80, 0.78, 0.72]).build(), this.solid(), walls), first = o + all * 10;
    for (let i = 0; i < walls; i++) { const at = first + i * 8, own = (i * 7919) % 100 / 100; fence.setMatrixAt(i, m.compose(new Vector3(data.getInt16(at, true) / 10, 0, data.getInt16(at + 2, true) / 10), q.setFromAxisAngle(up, data.getInt16(at + 4, true) / 1000), new Vector3(data.getUint8(at + 6) / 10, 1.25, 0.2))); fence.setColorAt(i, own < 0.12 ? c.setRGB(0.72, 0.95, 0.95) : c.setScalar(0.84 + own * 0.16)); }
    fence.computeBoundingSphere(); this.island.add(fence);
    // Light versions of all trees, in tiles so whatever is off screen is skipped. Phones get fewer, slightly larger ones
    this.groveData = data; this.shared.uLeaf.value = leafPicture();
    const count = Math.floor(all * (this.phone ? 0.6 : 1)), tiles = new Map<string, number[]>(), soft = { side: DoubleSide, alphaToCoverage: true } as const;
    for (let i = 0; i < count; i++) {
      const at = o + i * 10, x = data.getInt16(at, true) / 10, z = data.getInt16(at + 2, true) / 10, kind = this.kindOf(at), span = kind >= MANGROVE ? 900 : 700, tile = `${kind},${Math.floor(x / span)},${Math.floor(z / span)}`, key = cell(x, z);
      if (!tiles.has(tile)) tiles.set(tile, []); tiles.get(tile)!.push(at);
      if (!this.grove.has(key)) this.grove.set(key, []); this.grove.get(key)!.push(at);
    }
    const light = this.material(glsl.LEAF_VS, glsl.LEAF_FS, { ...soft, defines: { LIGHT: 1 } }), full = this.material(glsl.LEAF_VS, glsl.LEAF_FS, { ...soft, defines: { LIGHT: 0 } });
    const simple = Array.from({ length: KINDS + 1 }, (_, k) => (k === PALM ? leafyPalm(this.phone ? 8 : 9, true) : leafyTree(k, this.phone ? 11 : 14, true)));
    const palms = coconut && [0, 1].map((LIGHT) => this.material(glsl.LEAF_VS, glsl.LEAF_FS, { ...soft, defines: { LIGHT, REAL: 1 }, uniforms: { uLeaf: { value: coconut.picture } } }));
    const real = (LIGHT: number, k: number) => this.material(glsl.LEAF_VS, glsl.LEAF_FS, { ...soft, defines: { LIGHT, PLANT: PLANTS[k] === "banana" ? 2 : 1 }, uniforms: { uLeaf: { value: plants!.picture }, uNear: this.plantNear } }), distant = plants ? PLANTS.map((_, k) => real(1, k)) : [];
    for (const [tile, list] of tiles) {
      const kind = Number(tile.split(",")[0]), extra = kind - PALM - 1, mesh = new InstancedMesh(extra < 0 ? (kind === PALM && coconut?.far) || simple[kind] : (plants!.shapes.get(`${PLANTS[extra]}-far`) ?? plants!.shapes.get(PLANTS[extra]))!, extra < 0 ? (kind === PALM && palms?.[1]) || light : distant[extra], list.length);
      list.sort((a, b) => rankOf(a) - rankOf(b));
      list.forEach((at, i) => { this.seat(at, m, c); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); });
      mesh.computeBoundingSphere(); list.forEach((at, i) => { mesh.instanceMatrix.array[i * 16 + 3] = rankOf(at); }); // an unused corner of the matrix carries the rank to the shader
      this.island.add(mesh); this.stands.push({ mesh, all: list.length });
    }
    // The detailed trees: a fixed number, always handed to whichever trees are closest to the camera
    const room = this.phone ? 150 : 330;
    for (let k = 0; k <= KINDS; k++) { const mesh = new InstancedMesh(k < KINDS ? leafyTree(k, this.phone ? 32 : 48) : coconut?.shape ?? leafyPalm(this.phone ? 18 : 24), (k === PALM && palms?.[0]) || full, k === PALM ? Math.round(room * 2) : k === MANGROVE ? Math.round(room * 0.6) : room); mesh.frustumCulled = false; mesh.count = 0; mesh.setColorAt(0, c.set("#fff")); mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.instanceColor!.setUsage(DynamicDrawUsage); this.leafy.push(mesh); this.island.add(mesh); }
    if (plants) PLANTS.forEach((name, k) => { const mesh = new InstancedMesh(plants.shapes.get(name)!, real(0, k), Math.round([12, 70, 34][k] * (this.phone ? 0.5 : 1))); mesh.frustumCulled = false; mesh.count = 0; mesh.setColorAt(0, c.set("#fff")); mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.instanceColor!.setUsage(DynamicDrawUsage); this.leafy.push(mesh); this.island.add(mesh); });
  }

  private kindOf(at: number) { let kind = this.groveData.getUint8(at + 4); if (kind > 2) { if (this.planted) return PALM + (kind === 3 ? 1 : kind - 3); kind = kind === 5 ? 1 : 0; } return kind === 2 ? PALM : kind === 1 ? MANGROVE : Math.floor(((((at * 7919) % 1000) * 97) / 1000) % 1 * MANGROVE); }
  /** Place, size, direction and colour of a tree: the same for its light and its detailed version, so the change hardly shows. */
  private seat(at: number, m: Matrix4, c: Color) {
    const d = this.groveData, own = ((at * 7919) % 1000) / 1000, palm = d.getUint8(at + 4) === 2, s = (d.getUint8(at + 5) / 100) * (palm ? 1.05 : this.phone ? 1.3 : 1.12), tint = 0.92 + ((own * 53) % 1) * 0.2;
    m.compose(new Vector3(d.getInt16(at, true) / 10, 0, d.getInt16(at + 2, true) / 10), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), own * 6.28), new Vector3(s, s * (0.88 + ((own * 31) % 1) * 0.3), s));
    if (palm) c.setRGB(0.36 * tint, 0.41 * tint, 0.2); else if (this.planted && d.getUint8(at + 4) > 2) c.setScalar(tint); else leafGreen(c, d.getUint8(at + 6) / 255, d.getUint8(at + 7) / 255, d.getUint8(at + 8) / 255, tint, (own * 71) % 1);
  }

  /** Picks the trees in front of the camera, nearest first, until the detailed ones are used up. */
  private fillGrove(now: number) {
    const p = this.camera.position, d = this.camera.getWorldDirection(new Vector3()), turn = Math.atan2(d.x, d.z), last = this.groveAt, slack = clamp(p.y * 0.1, 8, 40);
    const moved = Math.hypot(p.x - last.x, p.z - last.z), turned = Math.abs(((turn - last.turn + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (moved < slack && Math.abs(p.y - last.y) < slack && turned < 0.14) return;
    if (now && now - this.filled < 0.16 && moved < 400) return; // at most six times a second
    this.filled = now;
    this.groveAt = { x: p.x, z: p.z, y: p.y, turn };
    const spread = Math.atan(Math.tan((this.camera.fov / 2) * RAD) * this.camera.aspect) * 1.25 + 0.42, l = Math.hypot(d.x, d.z) || 1, near: { at: number; far: number }[] = [], full = (this.phone ? 150 : 230) * (0.55 + 0.45 * this.trees), reach = p.y > full ? 0 : Math.sqrt(full * full - p.y * p.y) * 1.08 + slack * 1.3;
    for (let i = Math.floor((p.x - reach) / CELL); i <= (p.x + reach) / CELL; i++) for (let j = Math.floor((p.z - reach) / CELL); j <= (p.z + reach) / CELL; j++) {
      const list = reach ? this.grove.get(cell(i * CELL + 1, j * CELL + 1)) : undefined; if (!list) continue;
      const x = (i + 0.5) * CELL - p.x, z = (j + 0.5) * CELL - p.z, far = Math.hypot(x, z);
      if (far > CELL * 1.5 && Math.acos(clamp((x * d.x + z * d.z) / (far * l), -1, 1)) > spread + CELL / far) continue;
      for (const at of list) near.push({ at, far: Math.hypot(this.groveData.getInt16(at, true) / 10 - p.x, this.groveData.getInt16(at + 2, true) / 10 - p.z) });
    }
    near.sort((a, b) => a.far - b.far);
    const used = new Array(this.leafy.length).fill(0), m = new Matrix4(), c = new Color();
    let cut = Infinity, cutPlants = Infinity; // the frangipani, pandanus and banana turn detailed only close by
    for (const { at, far } of near) {
      if (far > reach) break;
      const k = this.kindOf(at), plant = k > PALM; if (plant && Math.hypot(far, p.y) > 150) continue;
      if (plant && used[k] >= this.leafy[k].instanceMatrix.count) { cutPlants = Math.min(cutPlants, far); continue; }
      if (used[k] >= this.leafy[k].instanceMatrix.count) { cut = Math.min(cut, far); continue; }
      this.seat(at, m, c); this.leafy[k].setMatrixAt(used[k], m); this.leafy[k].instanceMatrix.array[used[k] * 16 + 3] = rankOf(at); this.leafy[k].setColorAt(used[k]++, c);
    }
    // Always the same distance. Only if a grove is too dense for the number of detailed trees does it shrink, and then slowly
    const want = Math.min(full, cut === Infinity ? full : Math.hypot(Math.max(20, cut - slack), p.y) / 0.98), near0 = this.shared.uNear;
    near0.value = now ? near0.value + (want - near0.value) * (want < near0.value ? 0.5 : 0.12) : want;
    const wantPlants = Math.min(130, cutPlants === Infinity ? 130 : Math.hypot(Math.max(12, cutPlants - slack * 0.5), p.y) / 0.98); this.plantNear.value = now ? this.plantNear.value + (wantPlants - this.plantNear.value) * (wantPlants < this.plantNear.value ? 0.6 : 0.12) : wantPlants;
    this.leafy.forEach((mesh, k) => { mesh.count = used[k];
      for (const [part, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor!, 3]] as const) { part.clearUpdateRanges(); part.addUpdateRange(0, used[k] * size); part.needsUpdate = true; } // send only what changed
    });
  }

  private addLamps(list: number[]) {
    const n = list.length / 4, p = new Float32Array(n * 3), s = new Float32Array(n), g = new BufferGeometry();
    for (let i = 0; i < n; i++) { p.set(list.slice(i * 4, i * 4 + 3), i * 3); s[i] = list[i * 4 + 3]; }
    g.setAttribute("position", new BufferAttribute(p, 3)); g.setAttribute("aSize", new BufferAttribute(s, 1));
    const lamps = new Points(g, this.material(glsl.LAMP_VS, glsl.LAMP_FS, { transparent: true, depthWrite: false, blending: AdditiveBlending }));
    lamps.renderOrder = 92; /* over the night */ lamps.userData.night = true; this.island.add(lamps);
  }

  private addBoats(sport: BufferGeometry | null) {
    const paint = this.solid(), put = (g: BufferGeometry, x: number, z: number, turn: number, size: number, y = 0) => { const mesh = new Mesh(g, paint); mesh.position.set(x, y, z); mesh.rotation.order = "YXZ"; mesh.rotation.y = turn * RAD; mesh.scale.setScalar(size); this.island.add(mesh); g.computeBoundingBox(); this.afloat.push({ mesh, y, size, long: (g.boundingBox!.max.z - g.boundingBox!.min.z) * size }); return mesh; };
    const dark = this.material("varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }", glsl.SHADE_FS, { transparent: true, depthWrite: false });
    const hull = this.material(glsl.BOAT_VS, glsl.BOAT_FS, { side: DoubleSide }), moor = (...a: Parameters<typeof put>) => { const mesh = put(...a); mesh.material = hull; const { min, max } = mesh.geometry.boundingBox!, under = new Mesh(new PlaneGeometry((max.z - min.z) * 0.96, (max.x - min.x) * 1.35).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), dark); under.position.set(0, 0.1, (max.z + min.z) / 2); mesh.add(under); return mesh; };
    // Few boats on purpose: a fishing dhoni and a speedboat at the new jetty, a passenger dhoni at the old one, two sport fishing boats at the pontoons
    moor(fleet.fishingDhoni(), 139.2, -159, 165, 1); moor(fleet.dhoni(), 122.9, 6.7, -118, 1);
    const fast = fleet.speedboat(); moor(fast, 131.6, -104, 14, 1.15);
    if (sport) for (const i of [1, 3]) { const t = 0.412 + i * 0.105; moor(sport, 187 + 26.5 * t - 8.6, -128 - 96 * t - 2.6, 74, 1.1); }
    const { deck, shade } = make.jetties(); this.island.add(new Mesh(deck, paint));
    for (let i = 0; i < shade.length; i += 2) { const [x, z, long, wide] = shade[i], under = new Mesh(new PlaneGeometry(long + 3, wide * 1.25 + 1.4).rotateX(-Math.PI / 2), dark); under.position.set(x - 0.8, 0.12, z + 0.6); under.rotation.y = shade[i + 1][0]; this.island.add(under); }
    const aged = this.material(glsl.SOLID_VS, glsl.SOLID_FS, { side: DoubleSide, defines: { AGED: 1 } });
    for (const [shape, x, y, z, turn] of [[make.shipyard(), 279.5, 1.35, -294, 82], [make.oldMosque(), 469.4, 0, 66.9, -1.9312 / RAD]] as const) { const mesh = new Mesh(shape, aged); mesh.position.set(x, y, z); mesh.rotation.y = turn * RAD; this.island.add(mesh); }
    // What lights up before the view opens: the minaret, and the half-built hull
    const tower = this.opening.glow("mosque", new make.Shape().box(8.24, 0.3, -3.16, 11.56, 4.36, 0.16, [1, 1, 1]).box(8.04, 4.3, -3.36, 11.76, 4.6, 0.36, [1, 1, 1]).build()), ship = this.opening.glow("ship", make.shipyard());
    tower.position.set(469.4, 0, 66.9); tower.rotation.y = -1.9312; ship.position.set(279.5, 1.35, -294); ship.rotation.y = 82 * RAD; this.island.add(tower, ship);
    this.boat = moor(fast, ...ROUTE[0], 0, 1.3);
    this.wake = new Mesh(new PlaneGeometry(26, 120).rotateX(-Math.PI / 2).translate(0, 0.15, -62), this.material("varying vec2 vU; void main() { vU = vec2(uv.x, uv.y); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }", glsl.WAKE_FS, { transparent: true, depthWrite: false, side: DoubleSide }));
    this.island.add(this.wake);
  }

  /** The two Eids on the harbour beach: the long meal by the old jetty, and Koadi with Bodu Beru by the new one. */
  private addEid() {
    const r = random(3), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), c = new Color(), some = this.phone ? 0.6 : 1, feet: [number, number, number, Group][] = [];
    const dress = ["#c9412f", "#e8a838", "#2c7f8c", "#3f6f3d", "#7a3f78", "#e9e3d3", "#29507f", "#d97b6c", "#8fb7a6", "#f0ede4", "#b5552d", "#5b7fa3"], white = ["#efece2", "#e5dfd0", "#f4f1e8"];
    type Person = [x: number, z: number, turn: number];
    const add = (group: Group, shape: BufferGeometry, move: number, list: Person[], clothes: string[], size = 1.12, spread = 0.16) => {
      const crowd = new InstancedMesh(shape, this.material(glsl.PEOPLE_VS, glsl.PEOPLE_FS, { side: DoubleSide, uniforms: { uMove: { value: move }, uDay: { value: group === this.feast ? 1 : 0 } } }), list.length);
      list.forEach(([x, z, turn], i) => { const s = size * (0.9 + r() * spread); crowd.setMatrixAt(i, m.compose(new Vector3(x, 0, z), q.setFromAxisAngle(up, turn), new Vector3(s, s, s))); crowd.setColorAt(i, c.set(clothes[Math.floor(r() * clothes.length)]).convertLinearToSRGB()); feet.push([x, z, move < 0.1 ? 0.75 : 0.5, group]); });
      crowd.computeBoundingSphere(); group.add(crowd);
    };
    // Dhigu Baiypen: one long meal, families along both sides, a few people serving
    const A: [number, number] = [211, -37], B: [number, number] = [192, 18], long = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / long, uz = (B[1] - A[1]) / long, along = (t: number, side: number): [number, number] => [A[0] + ux * t - uz * side, A[1] + uz * t + ux * side], turn = Math.atan2(-uz, ux), mid = along(long / 2, 0);
    const sit: Person[] = [], serve: Person[] = [];
    for (const side of [-1, 1]) for (let t = 0.6; t < long - 0.4; t += 0.82 / some) if (r() < 0.93) { const [x, z] = along(t + (r() - 0.5) * 0.2, side * (1.12 + r() * 0.12)); sit.push([x, z, Math.atan2(uz * side, -ux * side) + (r() - 0.5) * 0.5]); }
    for (let i = 0; i < 26 * some; i++) { const side = r() < 0.3 ? -1 : 1, [x, z] = along(r() * long, side * (2.4 + r() * 3.4)); serve.push([x, z, r() * 6.28]); }
    for (let i = 0; i < 9; i++) serve.push([mid[0] + 9 + Math.cos(i * 0.7) * 2.6, mid[1] - 6 + Math.sin(i * 0.7) * 2, -i * 0.7 - 1.57]);
    add(this.feast, folk.seated(), 0, sit, dress); add(this.feast, folk.standing(), 0.16, serve, dress);
    const still = this.material(glsl.PEOPLE_VS, glsl.PEOPLE_FS, { side: DoubleSide, uniforms: { uMove: { value: 0 }, uDay: { value: 1 } } });
    for (const [shape, x, z, a] of [[folk.longMeal(long), mid[0], mid[1], turn], [folk.kitchen(), mid[0] + 9, mid[1] - 6, 0.4]] as const) { const one = new InstancedMesh(shape, still, 1); one.setMatrixAt(0, m.makeRotationY(a).setPosition(x, 0.02, z)); one.setColorAt(0, c.set("#fff")); one.computeBoundingSphere(); this.feast.add(one); }
    // Koadi: drummers in the middle, people in palm leaves and charcoal dancing around them, families at the edge
    const cx = 239, cz = -131, taken: [number, number][] = [], spot = (x: number, z: number, gap: number) => { if ((x < 232 && Math.abs(z + 116.5 - (229 - x) * -0.25) < 3.6) || taken.some(([a, b]) => Math.hypot(a - x, b - z) < gap)) return false; taken.push([x, z]); return true; };
    const drums: Person[] = [], leaves: Person[] = [], watch: Person[] = [];
    for (let i = 0; i < 16; i++) { const a = i * 0.393, x = cx + Math.cos(a) * 3.6, z = cz + Math.sin(a) * 3; if (spot(x, z, 0.9)) drums.push([x, z, Math.atan2(cx - x, cz - z)]); }
    for (let i = 0; i < 4200 && leaves.length < 250 * some; i++) { const a = r() * 6.283, d = 5.4 + Math.sqrt(r()) * 25, x = cx + Math.cos(a) * d * 0.62 - Math.sin(a) * d * 0.22, z = cz + Math.sin(a) * d * 1.25; if (x > 211 + (cz - z) * 0.2 && x < 256 && spot(x, z, 1.05)) leaves.push([x, z, Math.atan2(cx - x, cz - z) + (r() - 0.5) * 1.7]); }
    for (let i = 0; i < 3000 && watch.length < 130 * some; i++) { const z = cz - 46 + r() * 92, x = 246 + r() * 15 - Math.abs(z - cz) * 0.12; if (spot(x, z, 0.95)) watch.push([x, z, Math.atan2(cx - x, cz - z) + (r() - 0.5) * 0.8]); }
add(this.dance, folk.drummer(), 0.55, drums, white);
    // Four kinds of Maali, dealt out so that neighbours differ. The leaves run from fresh green to dry yellow
    const fresh = ["#ffffff", "#e2f0c8", "#fff0b8", "#d8c896", "#c4dca4", "#f2dfae"], rags = ["#7d5a3c", "#8a7a5c", "#5c5040", "#94422f", "#6f6a5e"];
    const kinds: { kind: folk.Maali; part: number; move: number; colours: string[]; list: Person[] }[] = [{ kind: "leaf", part: 0.38, move: 1, colours: fresh, list: [] }, { kind: "dheli", part: 0.26, move: 0.9, colours: fresh, list: [] }, { kind: "masked", part: 0.2, move: 0.75, colours: rags, list: [] }, { kind: "covered", part: 0.16, move: 0.6, colours: fresh, list: [] }];
    for (const one of leaves) {
      const near = kinds.map(({ list }) => list.reduce((s, q) => s + (Math.hypot(q[0] - one[0], q[1] - one[1]) < 2.6 ? 1 : 0), 0)), total = Math.max(1, kinds.reduce((s, k) => s + k.list.length, 0));
      kinds.map((k, i) => ({ k, score: k.part - k.list.length / total - near[i] * 0.3 + r() * 0.25 })).sort((a, b) => b.score - a.score)[0].k.list.push(one);
    }
    for (const { kind, move, colours, list } of kinds) { const tall = list.splice(0, Math.max(1, Math.round(list.length * 0.07))); add(this.dance, folk.maali(kind), move, list, colours, 1.08, 0.26); add(this.dance, folk.maali(kind), move * 0.8, tall, colours, 1.5, 0.1); }
    add(this.dance, folk.standing(), 0.24, watch, dress);
    // Children, close to the grown-ups
    const kids = (people: Person[], n: number) => people.filter((_, i) => i % n === 0).map(([x, z, a]): Person => [x + Math.cos(a) * 0.62, z - Math.sin(a) * 0.62, a + (r() - 0.5) * 0.9]);
    add(this.dance, folk.standing(), 0.4, kids(watch, 4), dress, 0.7, 0.24); add(this.feast, folk.standing(), 0.35, kids(serve, 3), dress, 0.7, 0.24);
    for (const group of [this.feast, this.dance]) {
      const list = feet.filter((f) => f[3] === group), shadow = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), this.material(glsl.FOOT_VS, glsl.FOOT_FS, { transparent: true, depthWrite: false }), list.length);
      list.forEach(([x, z, s], i) => shadow.setMatrixAt(i, m.makeScale(s, 1, s).setPosition(x - 0.12, 0.045, z + 0.1))); shadow.computeBoundingSphere(); shadow.renderOrder = 2; group.add(shadow); this.island.add(group);
    }
    this.addLamps([134, 9.1, -128, 14, 130, 9.1, -112, 14, 126, 9.1, -96, 14, 176, 9.1, -132.6, 14, 206, 9.1, -124.6, 14]); // the lights along the jetty
  }

  private addRings() {
    this.stops.forEach((id, stop) => {
      const spot: Spot = SPOTS[id]; if (!spot.rings) return;
      const pos: number[] = [], side: number[] = [], long: number[] = [], index: number[] = [];
      for (const raw of spot.rings) {
        const pts = rounded(rounded(raw)), n = pts.length, start = pos.length / 3;
        for (let i = 0; i <= n; i++) { const p = pts[i % n], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; for (const s of [-1, 1]) { pos.push(p[0], 1.5, p[1]); side.push((-dz / l) * s, (dx / l) * s); long.push(i / n); } if (i) { const k = start + i * 2; index.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
      }
      const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("aSide", new BufferAttribute(new Float32Array(side), 2)); g.setAttribute("aLong", new BufferAttribute(new Float32Array(long), 1)); g.setIndex(index);
      const paint = this.material(glsl.RING_VS, glsl.RING_FS, { transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, uniforms: { uOn: { value: 0 } } }), mesh = new Mesh(g, paint);
      mesh.frustumCulled = false; mesh.renderOrder = 4; this.rings.set(stop, paint); this.island.add(mesh);
    });
  }

  /** Sea floor, surface, light and drifting specks. The animals and corals follow once the island is on screen. */
  private addReef() {
    const bottom = new Mesh(sea.seaFloor(this.phone), this.material(glsl.SEA_VS, glsl.SEA_FS, { uniforms: { uMotion: { value: 4 }, uSea: this.seaPicture } })); bottom.position.copy(REEF); bottom.frustumCulled = false; this.under.add(bottom);
    const top = new Mesh(new PlaneGeometry(400, 400).rotateX(Math.PI / 2), this.material(glsl.GROUND_VS, glsl.SURFACE_FS, { side: DoubleSide })); top.position.set(REEF.x, 0, REEF.z); this.under.add(top);
    const r = random(5), m = new Matrix4(), q = new Quaternion(), shafts = new InstancedMesh(new PlaneGeometry(1, 1), this.material(glsl.SHAFT_VS, glsl.SHAFT_FS, { transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }), 9);
    for (let i = 0; i < 9; i++) shafts.setMatrixAt(i, m.compose(new Vector3(REEF.x - 26 + r() * 34, -5.6, REEF.z - 34 + i * 8.4 + r() * 4), q.setFromAxisAngle(new Vector3(1, 0, 0), 0.22 + r() * 0.12).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 1.45)), new Vector3(1.6 + r() * 3.4, 15, 1)));
    shafts.frustumCulled = false; shafts.renderOrder = 6; this.under.add(shafts);
    const n = this.phone ? 160 : 360, p = new Float32Array(n * 3), s = new Float32Array(n), g = new BufferGeometry(); for (let i = 0; i < n; i++) { p.set([REEF.x - 48 + r() * 32, REEF.y - 7 + r() * 15, REEF.z - 20 + r() * 42], i * 3); s[i] = 0.02 + r() * 0.035; }
    g.setAttribute("position", new BufferAttribute(p, 3)); g.setAttribute("aSize", new BufferAttribute(s, 1)); const specks = new Points(g, this.material(glsl.SPECK_VS, glsl.SPECK_FS, { transparent: true, depthWrite: false, blending: AdditiveBlending })); specks.frustumCulled = false; specks.renderOrder = 7; this.under.add(specks);
  }

  /** Loads the reef's life. Call when the first picture is up; without it the dive still shows sea floor and light. */
  async loadReef(base = "/island") {
    if (this.stops.includes("mangroves")) await Hero.load(base, this.renderer).then((hero) => { if (!this.gone) this.hero = hero; }).catch(() => {}); // it comes before the reef; without it that stop simply has no tree
    if (this.gone) return;
    const { models, picture } = await sea.loadModels(base, new TextureLoader()); if (this.gone) return;
    this.seaPicture.value = picture;
    const narrow = this.phone ? 0.38 : 1; // a phone sees a narrow slice of the reef, so its life gathers there
    const r = random(21), life = new Group(), paint = (motion: number, defines = {}) => this.material(glsl.SEA_VS, glsl.SEA_FS, { side: DoubleSide, defines, uniforms: { uMotion: { value: motion }, uSea: this.seaPicture } });
    const coral = paint(0);
    for (const [key, list] of sea.plantCorals(this.phone ? 0.5 : this.level > 0 ? 0.72 : 1, narrow, r, REEF, new Vector3(-46, 0, 5))) { const mesh = new InstancedMesh(models.get(key)!, coral, list.length); list.forEach(({ m, c }, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); }); mesh.computeBoundingSphere(); life.add(mesh); }
    const animal = (name: string, motion: number, size: number, centre: [number, number], loop: [number, number], high: number, speed: number, phase: number) => { const mesh = new InstancedMesh(models.get(name)!, paint(motion), 1); mesh.setColorAt(0, new Color(1, 1, 1)); mesh.frustumCulled = false; life.add(mesh); this.swimmers.push({ mesh, size, centre: [centre[0], 2 + (centre[1] - 2) * narrow], r: [loop[0], loop[1] * (this.phone ? 0.36 : 1)], high: high + (this.phone ? (name === "turtle0" ? 6.2 : name === "shark0" ? 3.6 : 1.4) : 0), // on phones above the text
      speed, phase }); };
    animal("shark0", 1, 3.7, [-29, 2], [6, 15], 0.6, 0.085, 2.6); animal("shark0", 1, 3.3, [-24, -3], [8, 17], 3.6, 0.075, 0.6); animal("shark0", 1, 3.5, [-25, 6], [9, 15], -1.4, 0.08, 4.6); animal("shark0", 1, 3, [-12, 6], [12, 21], 5.4, 0.066, 1.7);
    animal("manta0", 2, 4.8, [-18, 3], [10, 17], 4.8, 0.075, 1.4); animal("manta0", 2, 4.2, [-8, -6], [13, 20], 6.8, 0.066, 4.4); animal("turtle0", 3, 2.7, [-30, 1], [4.5, 9], -2.6, -0.06, 3.1); animal("turtle0", 3, 2.3, [-21, -7], [6, 8], 1.6, 0.055, 0.6);
    const shoal = (name: string, many: number, size: number, centre: [number, number], squash: number, spread: [number, number], high: [number, number], speed: number, bunch: number, tint: string) => {
      const count = Math.round(many * (this.phone ? 0.5 : 1)), from = models.get(name)!, g = new InstancedBufferGeometry(), way = new Float32Array(count * 4), loop = new Float32Array(count * 4), colour = new Float32Array(count * 3), c = new Color(tint).convertLinearToSRGB();
      for (const key of ["position", "normal", "aCol", "uv"]) g.setAttribute(key, from.getAttribute(key)); g.setIndex(from.getIndex());
      for (let i = 0; i < count; i++) { const k = 0.85 + r() * 0.3; way.set([bunch ? (Math.floor(r() * 2) * 3.1) + (r() + r() - 1) * bunch : r() * 6.28, spread[0] + r() * spread[1], high[0] + r() * high[1], speed * (0.94 + r() * 0.12)], i * 4); loop.set([centre[0] + (r() - 0.5) * 1.5, 2 + (centre[1] - 2) * narrow + (r() - 0.5) * 1.5, squash * (this.phone ? 0.42 : 1), size * (0.8 + r() * 0.4)], i * 4); colour.set([c.r * k, c.g * k, c.b * k], i * 3); }
      g.setAttribute("aWay", new InstancedBufferAttribute(way, 4)); g.setAttribute("aLoop", new InstancedBufferAttribute(loop, 4)); g.setAttribute("instanceTint", new InstancedBufferAttribute(colour, 3)); g.instanceCount = count;
      const mesh = new Mesh(g, paint(1, { SHOAL: 1 })); mesh.position.copy(REEF); mesh.frustumCulled = false; life.add(mesh);
    };
    // Big shoals over the slope, a silver-blue stream of fusiliers above, and clouds of small orange fish over the coral heads
    shoal("snapper0", 74, 0.46, [-19, -7], 1.3, [4.5, 3], [-2.4, 2.6], 0.085, 1.28, "#ffffff"); shoal("snapper0", 34, 0.4, [-24, 11], 1.2, [3, 2.6], [-4.4, 2], -0.08, 1.44, "#ffffff");
    shoal("snapper1", 130, 0.32, [-8, 4], 1.7, [10, 4.5], [3.4, 2.6], -0.115, 1.2, "#5fb4f0"); shoal("snapper1", 74, 0.28, [-18, -4], 1.5, [9, 4], [1.2, 3], 0.12, 0.96, "#8ec9ef");
    shoal("surgeon0", 32, 0.38, [-20, 8], 1.2, [4, 4], [-3.4, 3], -0.075, 1.76, "#d8dcf0"); shoal("surgeon0", 30, 0.34, [-15, -13], 1.2, [3, 4], [-1.6, 2.4], 0.07, 1.92, "#b9d6f5");
    shoal("butterfly0", 18, 0.26, [-26, 1], 1.5, [4, 6], [-4.8, 2.4], 0.05, 0, "#ffffff"); shoal("butterfly0", 14, 0.25, [-14, 4], 1.4, [4, 6], [-1, 2], -0.05, 0, "#ffffff");
    if (this.phone) { // the open water a phone looks into, above the slope
      shoal("snapper1", 76, 0.4, [-19, 2], 1, [3, 6], [3.6, 5], -0.11, 0, "#5fb4f0"); shoal("snapper0", 46, 0.5, [-24, 2], 1, [2.5, 5], [1.4, 4], 0.09, 0, "#ffffff"); shoal("surgeon0", 18, 0.42, [-27, 2], 1, [2, 4], [0, 3.6], -0.08, 0, "#d8dcf0"); shoal("butterfly0", 14, 0.32, [-29, 2], 1, [2, 4], [-1, 3], 0.06, 0, "#ffffff");
    }
    for (const [x, z, h] of [[-27, -5, -4.4], [-21, 3, -2.8], [-24, 15, -4], [-13, -8, 0.2], [-11, 9, 0.8]]) shoal("snapper1", 22, 0.13, [x, z], 1.1, [0.5, 2.3], [h, 1.7], 0.16, 0, "#ff9a4a");
    for (const s of this.swimmers) sea.swim(s, 0, REEF);
    // Get it onto the graphics chip now, out of sight, so arriving at the reef causes no hitch
    const seen = this.under.visible; this.under.visible = true; this.under.add(life); await this.renderer.compileAsync(this.scene, this.camera).catch(() => {}); this.under.visible = seen;
  }

  resize(width: number, height: number, device: number) {
    this.width = width; this.height = height; this.device = Math.min(device, this.phone ? 1.8 : 2);
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix(); this.applyLevel();
  }

  /** Picture quality steps. Trees are thinned out first, sharpness goes last. */
  private applyLevel() {
    const { trees, sharp } = LEVELS[this.level], ratio = Math.max(Math.min(1, this.device), this.device * sharp);
    this.trees = trees; this.groveAt.x = 1e9;
    this.renderer.setPixelRatio(ratio); this.renderer.setSize(this.width, this.height, false); this.ratio = ratio;
    this.shared.uScale.value = (this.height * ratio) / 2 / Math.tan((this.camera.fov / 2) * RAD);
  }

  /**
   * Call before drawing, with the time since the last frame. A device that can't keep up steps down one level at a time,
   * mostly in the first seconds, and then stays there: changing quality costs a hitch, so it never goes back and forth.
   */
  measure(ms: number, now: number) {
    if (this.level === LEVELS.length - 1 || this.settled || ms > 250) return;
    this.pace.push(ms); if (this.pace.length < 45) return;
    const typical = [...this.pace].sort((a, b) => a - b)[30]; this.pace = [];
    if (now < this.waitUntil) return;
    if (this.before && typical > this.before * 0.93) { // stepping down changed nothing: something else sets the pace, such as battery saving
      if (++this.useless > 1) { this.level = Math.max(0, this.level - this.useless); this.settled = true; this.applyLevel(); return; }
    } else this.useless = 0;
    if (typical < 21) { this.before = 0; return; }
    this.before = typical; this.level++; this.applyLevel(); this.waitUntil = now + 400;
  }

  private pose(stop: number, stay: number) {
    const s: Spot = SPOTS[this.stops[stop]], narrow = this.width / this.height < 0.8;
    const dive = narrow && s.look[1] < -5; // on phones the dive looks a little higher, so there is open water for the big animals
    return { look: dive ? [s.look[0], s.look[1] + 5, s.look[2]] : s.look, turn: s.turn + (stay - 0.5) * (s.far > 2000 ? 12 : 16), tilt: s.tilt, far: s.far * (narrow ? s.phone ?? 1.2 : 1), dusk: s.dusk ?? 0 };
  }

  /** Flies straight from wherever the camera is to stop `to`, instead of along the story. Call it, then render the new place. */
  flyTo(to: number, seconds: number) { if (this.now) this.trip = { from: { ...this.now, look: [...this.now.look] }, start: seconds, to, long: TRIP + Math.min(2, Math.hypot(this.now.look[0] - SPOTS[this.stops[to]].look[0], this.now.look[2] - SPOTS[this.stops[to]].look[2]) / 900) }; }

  /** From one view to another: eased at both ends, pulling up and away in the middle, more so for longer trips. */
  private between(a: Pose, b: Pose, e: number): Pose {
    const swing = ((((b.turn - a.turn) % 360) + 540) % 360) - 180, travel = Math.hypot(a.look[0] - b.look[0], a.look[2] - b.look[2]), lift = Math.sin(Math.PI * e);
    // Rise first, then cross, then come down: moving sideways while still close to the ground feels like being pulled away
    const across = calm01(e) * 0.35 + clamp(e * 1.04 - 0.02) * 0.65, rising = a.look[1] < b.look[1], height = calm01(rising ? e / 0.42 : (e - 0.58) / 0.42);
    return { look: [mix(a.look[0], b.look[0], across), mix(a.look[1], b.look[1], height), mix(a.look[2], b.look[2], across)], turn: a.turn + swing * across, tilt: mix(a.tilt, b.tilt, e) + lift * Math.min(18, travel / 45), far: Math.exp(mix(Math.log(a.far), Math.log(b.far), e)) + lift * lift * travel * 0.5, dusk: mix(a.dusk, b.dusk, smooth(clamp(e * 1.4 - 0.2))) };
  }

  /** `seconds` is real time for clicked flights; `time` moves the water and animals; `pointer` is -0.5 to 0.5 across the screen. */
  render({ from, t, stay }: Place, time: number, seconds = time, pointer = { x: 0, y: 0 }) {
    const to = Math.min(from + 1, this.stops.length - 1), u = this.shared, done = this.trip ? clamp((seconds - this.trip.start) / this.trip.long) : 1;
    let view = this.between(this.pose(from, stay), this.pose(to, 0), smooth(t));
    if (this.trip && done < 1) view = this.between(this.trip.from, view, glide(done));
    else this.trip = null;
    this.now = view;
    const { far } = view, look = new Vector3(...view.look);
    this.drift.x += (pointer.x - this.drift.x) * 0.06; this.drift.y += (pointer.y - this.drift.y) * 0.06;
    const turn = (view.turn + this.drift.x * 7) * RAD, tilt = clamp(view.tilt + this.drift.y * 4, 1, 85) * RAD;
    const position = new Vector3(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(far).add(look);
    const under = position.y < 0.15;
    if (!under && position.y < 1.2) position.y = 1.2;
    u.uTime.value = time; u.uDusk.value = view.dusk; u.uUnder.value = under ? 1 : 0;
    u.uSun.value.copy(DAY_SUN).lerp(DUSK_SUN, u.uDusk.value).normalize();
    u.uCloud.value = clamp((far - 700) / 1200); u.uWide.value = clamp(far * 0.0042, 0.5, 9);
    const beach = Math.hypot(position.x - 220, position.y, position.z + 70) < 1100; const later = clamp((u.uDusk.value - 0.1) / 0.16);
    for (const [group, size] of [[this.dance, later], [this.feast, 1 - later]] as const) { group.visible = beach && size > 0.02; } // one Eid at a time
    u.uCrowd.value.set(1 - later, later); this.island.visible = !under; this.under.visible = under;
    this.camera.near = under ? 0.3 : clamp(position.y * 0.08, 0.6, 60); this.camera.position.copy(position); this.camera.lookAt(look);
    // Keep the place clear of the text: beside the card on wide screens, above it on phones
    const wide = this.width >= 900;
    this.camera.setViewOffset(this.width, this.height, wide ? -this.width * 0.17 : 0, wide ? 0 : this.height * 0.2, this.width, this.height);
    if (!under) this.fillGrove(seconds);
    // Only from very high up, where a tree is a few pixels, are some left out. They sink away slowly instead of vanishing
    const share = (1 - clamp((position.y - 900) / 1300) * 0.5) * (0.6 + 0.4 * this.trees); u.uShare.value = share; for (const { mesh, all } of this.stands) mesh.count = Math.min(all, Math.ceil(all * Math.min(1, share + 0.03)));
    for (const [stop, paint] of this.rings) { const on = this.trip ? (stop === this.trip.to ? done * 3 - 2 : 0) : stop === from ? 1 - t * 2.4 : stop === to ? t * 3 - 2 : 0; paint.uniforms.uOn.value = clamp(on); }
    this.moveBoats(from, t, stay, time);
    if (under) for (const s of this.swimmers) sea.swim(s, time, REEF);
    this.camera.updateMatrixWorld(); const hole = this.opening, ratio = this.renderer.getPixelRatio(), real = performance.now() / 1000, from3 = this.openAt && OPENINGS[this.openAt]?.from;
    if (this.openAt) hole.mood = OPENINGS[this.openAt].mood;
    hole.set(this.openAt, from3 ? this.onScreen(new Vector3(...from3)) : null, this.width, this.height, ratio, real); u.uHole.value.set(...hole.tint); u.uHoleAt.value.set(hole.x, hole.y, this.height, ratio); u.uNight.value = hole.night;
    this.renderer.render(this.scene, this.camera);
    if (this.hero && this.openAt === "mangroves" && hole.fade > 0 && hole.open > 0) this.hero.draw(this.renderer, hole, this.width, this.height, hole.open, hole.fade, 0.6 + (this.stops[from] === "mangroves" ? stay * 2.6 + t * 1.5 : 0) + time * 0.10, real);
  }

  private moveBoats(from: number, t: number, stay: number, time: number) {
    // Boats ride the water they float in: small, quick ripples in the lagoon, long swell outside. Longer hulls move less
    for (const { mesh, y, long } of this.afloat) {
      const { x, z } = mesh.position, out = clamp((Math.hypot(x + 60, z + 110) - 420) / 400), calm = 1 - out, span = 9 / long, a = time * 2.1 - x * 0.09 - z * 0.06, b = time * 0.72 - x * 0.021 - z * 0.014;
      mesh.position.y = y + (Math.sin(a) * 0.035 + Math.sin(a * 1.37 + 1) * 0.02) * span + Math.sin(b) * 0.55 * out;
      mesh.rotation.z = (Math.sin(a * 0.83 + z) * 0.016 + Math.sin(a * 1.21) * 0.008) * span * (calm * 0.6 + 0.4) + Math.sin(b + 0.8) * 0.07 * out;
      mesh.rotation.x = Math.sin(a * 0.9 + 2) * 0.007 * span + Math.cos(b) * 0.05 * out;
    }
    // The speedboat comes in through the channel as the visitor scrolls to the harbour
    const dock = this.stops.indexOf("harbour"), run = clamp(from < dock - 1 ? 0 : from === dock - 1 ? t * 0.55 : from === dock ? 0.55 + stay * 0.45 : 1), way = 1 - (1 - run) ** 1.6;
    const s = way * (ROUTE.length - 1), at = (v: number) => { const i = Math.min(ROUTE.length - 2, Math.floor(clamp(v, 0, ROUTE.length - 1))), f = v - i, p = (k: number) => ROUTE[clamp(k, 0, ROUTE.length - 1)], c = (k: 0 | 1) => 0.5 * (2 * p(i)[k] + (p(i + 1)[k] - p(i - 1)[k]) * f + (2 * p(i - 1)[k] - 5 * p(i)[k] + 4 * p(i + 1)[k] - p(i + 2)[k]) * f * f + (3 * p(i)[k] - p(i - 1)[k] - 3 * p(i + 1)[k] + p(i + 2)[k]) * f ** 3); return [c(0), c(1)]; };
    const [x, z] = at(s), [x2, z2] = at(Math.min(s + 0.05, ROUTE.length - 1)), [x1, z1] = at(Math.max(s - 0.05, 0)), turn = Math.atan2(x2 - x1, z2 - z1);
    this.boat.position.x = this.wake.position.x = x; this.boat.position.z = this.wake.position.z = z; this.boat.rotation.y = this.wake.rotation.y = turn;
    this.wake.visible = run < 0.97; this.wake.scale.set(1, 1, 1.4 - run * 0.8);
  }

  /** Screen position of a stop's pin, or null when it is behind the camera or under water. */
  project(id: SpotId) { const [x, z] = SPOTS[id].pin; return this.onScreen(new Vector3(x, 4, z)); }
  private onScreen(point: Vector3) {
    const v = point.project(this.camera);
    return v.z > 1 || this.shared.uUnder.value ? null : { x: (v.x * 0.5 + 0.5) * this.width, y: (-v.y * 0.5 + 0.5) * this.height };
  }
  /** What the camera looks at, for the small map. */
  get target() { const d = this.camera.getWorldDirection(new Vector3()), p = this.camera.position, k = d.y < -0.01 ? Math.min(-p.y / d.y, 6000) : 0; return { x: p.x + d.x * k, z: p.z + d.z * k, height: p.y }; }
  get flying() { return !!this.trip; }
  get stats() { const { calls, triangles } = this.renderer.info.render; return { calls, triangles, ratio: this.ratio }; }

  dispose() {
    this.gone = true; this.seaPicture.value?.dispose();
    this.scene.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); (m.material as ShaderMaterial | undefined)?.dispose?.(); });
    this.shared.uRipple.value?.dispose(); this.shared.uLeaf.value?.dispose(); this.shared.uNoise.value?.dispose(); this.renderer.dispose();
  }
}

/** The satellite's colour, kept inside the range real leaves have: never minty, never yellow. */
function leafGreen(c: Color, r: number, g: number, b: number, tint: number, warm: number) { return c.setRGB(clamp(r, g * 0.72, g * 0.92) * tint * (0.94 + warm * 0.12), g * 0.92 * tint, clamp(b, g * 0.4, g * 0.52) * tint); }

/** Corner cutting, so outlines drawn from map points look smooth. */
function rounded(pts: [number, number][]): [number, number][] {
  return pts.flatMap((p, i) => { const q = pts[(i + 1) % pts.length]; return [[p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]] as [number, number][]; });
}

/** Small repeating picture of water slopes, made from sine waves. */
function ripples() {
  const n = 256, r = random(9), waves = Array.from({ length: 34 }, () => { const k = 1 + Math.floor(r() * 13), a = r() * 6.283, kx = Math.round(Math.cos(a) * k), kz = Math.round(Math.sin(a) * k); return { kx, kz, p: r() * 6.283, h: 1 / Math.pow(Math.hypot(kx, kz) || 1, 0.85) }; }), out = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let x = 0, z = 0; for (const w of waves) { const s = Math.cos(((w.kx * i + w.kz * j) / n) * 6.283 + w.p) * w.h, l = Math.hypot(w.kx, w.kz) || 1; x += (s * w.kx) / l; z += (s * w.kz) / l; } const k = (j * n + i) * 4; out[k] = clamp(128 + x * 62, 0, 255); out[k + 1] = clamp(128 + z * 62, 0, 255); out[k + 2] = 128; out[k + 3] = 255; }
  const t = new DataTexture(out, n, n, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** Random dots, read smoothly by the shaders as cheap noise. Repeats only every 256 steps. */
function grain() {
  const r = random(41), out = new Uint8Array(256 * 256 * 4).map(() => Math.floor(r() * 256)), t = new DataTexture(out, 256, 256, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true;
  return t;
}

/** The ground as many pieces, small around the island. One sheet to the horizon would sit decimetres off and swallow feet. */
function groundGrid() {
  const lines = [-45000, -16000, -6000, -3000]; for (let v = -1800; v <= 1800; v += 120) lines.push(v); lines.push(3000, 6000, 16000, 45000);
  const n = lines.length, g = new BufferGeometry(), index: number[] = [];
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  g.setAttribute("position", new BufferAttribute(new Float32Array(lines.flatMap((z) => lines.flatMap((x) => [x, 0, z]))), 3)); g.setIndex(index);
  return g;
}
