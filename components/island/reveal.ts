/* Text that stands still and appears in a way that belongs to its place. The words are normal page text (for links, search and screen
   readers); what you see is a picture of them, drawn on one small canvas that can wash, burn or refract it. Scrolling only moves the story. */
export type Kind = "wave" | "burn" | "light";
const KINDS: Kind[] = ["wave", "burn", "light"];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const RATE = 1.25; // most a text may appear or leave in one second, however fast someone scrolls

const VS = `#version 300 es
in vec2 p; out vec2 vU; void main() { vU = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 vU; out vec4 o;
uniform sampler2D uText; uniform vec2 uSize; uniform vec4 uBox; uniform float uV, uTime, uWide; uniform int uPass, uKind;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.; a *= .5; } return s / .9375; }
float box(vec2 p, vec4 b, float r) { vec2 h = b.zw * .5, d = abs(p - b.xy - h) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
vec4 over(vec4 a, vec4 b) { return b + a * (1. - b.a); }
/* Height of the water's edge while one wave (0 to 1) runs up and back */
float shore(vec2 P, float a) { float c = sin(3.14159 * a); c = c * c * (3. - 2. * c); return mix(uSize.y + 70., 66., c) + (fbm(vec2(P.x * .011, uTime * .22)) - .5) * 90. + sin(P.x * .021 + uTime * 1.3) * 7.; }
/* When each bit of paper is there: grows outward from the middle of the left side, unevenly */
float burnt(vec2 P) { vec2 q = (P - uBox.xy) / uBox.zw; return .60 * length((q - vec2(.22, .45)) * vec2(.95, .85)) + .52 * fbm(P * .014 + 3.) + .10 * noise(P * .09); }
float caustic(vec2 q) { float a = 0.; for (int i = 0; i < 3; i++) { float k = float(i); q += vec2(sin(q.y * 1.3 + uTime * .7 + k), cos(q.x * 1.2 - uTime * .6 + k * 2.)) * .55; a += 1. - abs(sin(q.x + q.y * .6 + k)); } return a / 3.; }
void main() {
  vec2 P = vU * uSize; float in1 = clamp(uV, 0., 1.), out1 = clamp(uV - 1., 0., 1.), show = in1 * (1. - out1); o = vec4(0.);
  if (uPass == 0) { // what lies behind the words
    if (uKind == 1) {
      float d = box(P, uBox, 6.) + (fbm(P * .035) - .5) * 26. + (noise(P * .16) - .5) * 5., f = burnt(P), at = mix(-.05, 1.35, uV < 1. ? in1 : 1. - out1), e = at - f; // e > 0: paper is there
      float lit = uV < 1. || out1 > 0. ? 1. : 0., on = smoothstep(0., .012, e) * smoothstep(1.2, -1.2, d);
      vec3 c = mix(vec3(.80,.69,.50), vec3(.91,.83,.66), fbm(P * vec2(.012, .02))); c *= .93 + .10 * noise(P * vec2(.9, .25)); c = mix(c, vec3(.62,.46,.28), smoothstep(.56, .78, fbm(P * .008 + 9.)) * .5);
      float edge = min(-d / 34., 1.), hot = lit * smoothstep(.17, .02, e); // brown toward the rim, black at it
      c = mix(vec3(.10,.05,.03), mix(vec3(.45,.27,.13), c, smoothstep(.12, 1., edge)), smoothstep(.0, .22, edge)); c = mix(c, vec3(.07,.035,.02), hot * .93);
      float glow = lit * smoothstep(.045, .0, abs(e - .012)) * smoothstep(3., -3., d) * (.65 + .5 * noise(P * .07 + uTime * 3.));
      o = vec4(c, 1.) * on * .97; o.rgb += vec3(1.,.42,.08) * glow * 1.25 + vec3(1.,.8,.35) * glow * glow * .8; o.a = max(o.a, glow * .75);
      float shade = smoothstep(46., -8., d) * smoothstep(0., .25, e) * .34 * (1. - on); o.a += shade; // soft shadow around the sheet
      for (int i = 0; i < 2; i++) { float s = 26. + 17. * float(i); vec2 g = P / s + vec2(sin(uTime * .8 + P.y * .02) * .35, uTime * (1.1 + .5 * float(i))), id = floor(g), l = fract(g) - .5 - (vec2(hash(id), hash(id + 7.)) - .5) * .6; float sp = step(.80, hash(id + 3.)) * smoothstep(.07, .0, length(l)) * lit * smoothstep(.26, .0, abs(e + .06)); o += vec4(1.,.55,.16, .6) * sp; }
    } else {
      float d = box(P, uBox, 30.) + (fbm(P * .009 + uTime * .03) - .5) * 70., a = smoothstep(mix(120., 90., uWide), -50., d) * show;
      vec3 c = uKind == 0 ? vec3(.015,.105,.15) : vec3(.01,.09,.17); o = vec4(c, 1.) * a * (uKind == 0 ? .70 : .66);
    }
  } else if (uPass == 1) { // words
    vec2 u = vU;
    if (uKind == 0) {
      float a = out1 > 0. ? out1 : in1, dry = smoothstep(-10., 14., shore(P, a) - P.y), on = out1 > 0. ? (out1 < .5 ? dry : 0.) : (in1 >= 1. ? 1. : in1 < .5 ? 0. : dry);
      o = texture(uText, u) * on;
    } else if (uKind == 1) {
      float f = .55 * fbm(P * .045 + 5.) + .45 * (P.x - uBox.x) / uBox.z, at = mix(-.1, 1.15, show), e = at - f, lit = show < 1. ? 1. : 0.; vec4 t = texture(uText, u);
      float glow = lit * smoothstep(.20, .0, abs(e - .04)); o = t * smoothstep(0., .03, e); o.rgb = mix(o.rgb, vec3(1.,.40,.06) * t.a, glow * .95); o.a = max(o.a, t.a * glow);
    } else {
      float far = 1. - show, c = caustic(P * .021); vec2 px = 1. / uSize, w = vec2(sin(P.y * .045 + uTime * 2.1) + .5 * sin(P.y * .11 - uTime * 1.6), cos(P.x * .038 + uTime * 1.7)) * far * far * 17.; w.y -= (out1 - (1. - in1)) * 22.;
      if (far < .002) o = texture(uText, u); else { for (int i = 0; i < 12; i++) { float k = float(i) * 2.399, r = sqrt((float(i) + .5) / 12.) * far * 13.; o += texture(uText, u + (w + vec2(cos(k), sin(k)) * r) * px); } o /= 12.; }
      o *= smoothstep(0., .55, show * 1.7 - (1. - c) * .75); o.rgb += o.a * vec3(.5,.95,1.) * pow(c, 5.) * far * 1.6;
    }
  } else if (uKind == 0) { // the wave itself
    float a = uV, E = shore(P, a), w = P.y - E; if (a <= 0. || a >= 1.) return;
    float side = mix(1., smoothstep(uSize.x - 10., uSize.x - 260., P.x + (fbm(P * .009 + uTime * .05) - .5) * 240.), uWide);
    float deep = smoothstep(0., 150., w), lace = smoothstep(.50, .60, 1. - abs(fbm(P * .022 + vec2(uTime * .10, -uTime * .3)) * 2. - 1.) * 1.35);
    vec4 sea = vec4(mix(vec3(.45,.86,.84), vec3(.05,.46,.52), deep), 1.) * smoothstep(0., 26., w) * mix(.40, .74, deep);
    sea.rgb += sea.a * vec3(.4,.6,.55) * pow(caustic(P * .017), 6.) * .7;
    float bub = noise(P * .22 + vec2(0., uTime)) * .5 + noise(P * .55) * .5, rim = smoothstep(-5., 2., w) * exp(-max(w, 0.) / 15.), foam = clamp(rim * smoothstep(.18, .5, bub + rim * .4) * 1.2 + lace * smoothstep(0., 8., w) * exp(-max(w, 0.) / 90.) * .75, 0., 1.);
    float left = a > .5 ? smoothstep(-62., -2., w) * step(w, 0.) * smoothstep(.62, .74, bub) * .45 : 0.; // bubbles left on the wet sand
    o = over(sea, vec4(.93,.97,.96, 1.) * max(foam, left) * .95) * side;
  }
}`;

type Layer = { el: HTMLElement; v: number; goal: number; picture: WebGLTexture | null; used: number };
type Tale = { stop: number; kind: Kind; card: HTMLElement; layers: Layer[]; box: number[] }; // layer 0 is the heading and whatever lies behind the words

export class Reveal {
  /** Something is still appearing or leaving, or water is moving. */
  busy = false;
  private tales: Tale[] = []; private gl: WebGL2RenderingContext | null = null; private at: Record<string, WebGLUniformLocation | null> = {}; private ratio = 1; private clean = true; private tick = 0; private dead = false;

  constructor(private canvas: HTMLCanvasElement, private plain: boolean) {
    const gl = plain ? null : canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) { this.plain = true; return; }
    const program = gl.createProgram()!;
    for (const [type, code] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { this.plain = true; return; }
    gl.useProgram(program); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    for (const name of ["uText", "uSize", "uBox", "uV", "uTime", "uWide", "uPass", "uKind"]) this.at[name] = gl.getUniformLocation(program, name);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    canvas.addEventListener("webglcontextlost", () => { this.dead = this.plain = true; canvas.style.display = "none"; document.getElementById("main")?.classList.remove("drawn"); });
    this.gl = gl;
  }
  get drawn() { return !this.plain; }

  /** Finds the told stops again after the page or the window changed. */
  measure(stops: string[]) {
    const old = new Map(this.tales.flatMap((t) => t.layers.map((l) => [l.el, l])));
    for (const l of old.values()) if (l.picture) { this.gl?.deleteTexture(l.picture); l.picture = null; }
    this.tales = [...document.querySelectorAll<HTMLElement>(".stop.told")].map((section) => {
      const card = section.querySelector<HTMLElement>(".stop-card")!;
      return { stop: stops.indexOf(section.dataset.stop!), kind: section.dataset.reveal as Kind, card, box: [], layers: [card.querySelector<HTMLElement>("h2")!, ...card.querySelectorAll<HTMLElement>(".beat")].map((el) => old.get(el) ?? { el, v: 0, goal: 0, picture: null, used: 0 }) };
    });
    const gl = this.gl; if (!gl || this.dead) return;
    const { clientWidth: w, clientHeight: h } = this.canvas; if (!w || !h) return;
    this.ratio = Math.min(devicePixelRatio, 3, Math.sqrt(2.6e6 / (w * h))); this.canvas.width = Math.round(w * this.ratio); this.canvas.height = Math.round(h * this.ratio); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    const at = this.canvas.getBoundingClientRect();
    for (const t of this.tales) { const r = t.card.getBoundingClientRect(), high = Math.max(...t.layers.map((l) => l.el.getBoundingClientRect().bottom)) - r.top, x = t.kind === "burn" ? 20 : 8, y = t.kind === "burn" ? 26 : 10; t.box = [r.left - at.left - x, r.top - at.top - y, r.width + 2 * x, high + 2 * y]; }
    this.clean = false;
  }

  /** Copies the words exactly where the browser put them. Links and buttons stay real and only fade. */
  private picture(layer: Layer) {
    const gl = this.gl!; layer.used = ++this.tick; if (layer.picture) return layer.picture;
    const all = this.tales.flatMap((t) => t.layers).filter((l) => l.picture).sort((a, b) => a.used - b.used); while (all.length > 4) { const l = all.shift()!; gl.deleteTexture(l.picture); l.picture = null; }
    const sheet = document.createElement("canvas"); sheet.width = this.canvas.width; sheet.height = this.canvas.height;
    const c = sheet.getContext("2d")!, o = this.canvas.getBoundingClientRect(), walk = document.createTreeWalker(layer.el, NodeFilter.SHOW_TEXT), range = document.createRange(); c.scale(this.ratio, this.ratio);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const parent = node.parentElement!; if (parent.closest("a, button, dialog")) continue;
      const style = getComputedStyle(parent); c.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`; c.fillStyle = style.getPropertyValue("--ink-shown") || "#fff"; c.textBaseline = "alphabetic";
      for (const word of node.textContent!.matchAll(/\S+/g)) { range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length); const r = range.getClientRects()[0]; if (r) { const m = c.measureText(word[0]); c.fillText(word[0], r.left - o.left, r.top - o.top + (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent); } }
    }
    const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    sheet.width = 0; return (layer.picture = t);
  }

  /** `at` as in Flight: 2i to 2i+1 is reading stop i, 2i+1 to 2i+2 is flying on. `away`: a clicked flight, no text on the way. */
  update(at: number, dt: number, time: number, away: boolean) {
    this.busy = false; const showing: Tale[] = [];
    for (const t of this.tales) {
      const n = t.layers.length - 1, r = at - t.stop * 2, come = clamp((r + 0.2) / 0.2), go = clamp((r - 1) / 0.16), turn = (k: number) => clamp((r * n - k) / 0.3); // turn: how far text k has replaced the one before
      t.layers.forEach((l, k) => {
        l.goal = away ? (l.v > 1 ? 2 : 0) : k === 0 ? come + go : (k === 1 ? (t.kind === "burn" ? turn(0) : come) : turn(k - 1)) + (k === n ? go : turn(k));
        if ((l.goal === 2 && l.v < 1) || (l.goal === 0 && l.v > 1)) l.v = 2 - l.v; // passed by before it had fully appeared: leave from there
        if (this.plain) l.v = Math.round(l.goal); else { const step = RATE * dt * (away ? 2 : 1); l.v += clamp(l.goal - l.v, -step, step); }
        if (away && l.v >= 2) l.v = 0; // ready to appear again after the flight
        if (l.v !== l.goal) this.busy = true;
        const seen = l.v < 1 ? clamp(l.v * 6 - 5) : clamp(1 - (l.v - 1) * 4);
        if (l.el.style.getPropertyValue("--seen") !== `${seen.toFixed(2)}`) { l.el.style.setProperty("--seen", seen.toFixed(2)); l.el.classList.toggle("now", seen > 0.5); }
      });
      if (t.layers.some((l) => l.v > 0 && l.v < 2)) showing.push(t);
    }
    const gl = this.gl; if (!gl || this.plain) return;
    const moving = this.busy || showing.length > 0 && !this.clean;
    if (!moving && (this.clean || !showing.length)) { if (!this.clean) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.clean = true; this.canvas.style.visibility = "hidden"; } return; }
    this.canvas.style.visibility = "visible"; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const { clientWidth: w, clientHeight: h } = this.canvas, u = this.at;
    gl.uniform2f(u.uSize, w, h); gl.uniform1f(u.uTime, time % 1000); gl.uniform1f(u.uWide, innerWidth >= 900 ? 1 : 0);
    const draw = (pass: number, v: number) => { gl.uniform1i(u.uPass, pass); gl.uniform1f(u.uV, v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    for (const t of showing) {
      gl.uniform4f(u.uBox, ...(t.box as [number, number, number, number])); gl.uniform1i(u.uKind, KINDS.indexOf(t.kind));
      const [x, y, bw, bh] = t.box, pad = t.kind === "burn" ? 60 : 130, k = this.ratio; // only the part around the words
      if (t.kind === "wave") gl.disable(gl.SCISSOR_TEST); else { gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor((x - pad) * k), Math.floor((h - y - bh - pad) * k), Math.ceil((bw + 2 * pad) * k), Math.ceil((bh + 2 * pad) * k)); }
      draw(0, t.layers[0].v);
      for (const l of t.layers) if (l.v > 0 && l.v < 2) { gl.bindTexture(gl.TEXTURE_2D, this.picture(l)); draw(1, t.kind === "burn" && l === t.layers[0] && l.v < 1 ? clamp((l.v - 0.45) / 0.55) : l.v); }
      if (t.kind === "wave") { const part = t.layers.map((l) => l.v % 1).filter((v) => v > 0).sort((a, b) => Math.abs(a - 0.5) - Math.abs(b - 0.5))[0]; if (part) draw(2, part); }
    }
    gl.disable(gl.SCISSOR_TEST); this.clean = !this.busy && showing.length > 0; // a finished picture stays without drawing it again
  }
  dispose() { this.gl?.getExtension("WEBGL_lose_context")?.loseContext(); }
}
