/* ------------------------------------------------------------------ *
 *  The space behind the whole site, live in 3D.
 *  - a painted sky (public/worlds/sky.webp) on a sphere all round the visitor, with far stars fixed to it;
 *  - near stars in a box that wraps around the camera, so moving through them never ends;
 *  - on the home page, a spiral galaxy built of tens of thousands of stars over a disc of gas;
 *  - on every other page a place of its own (places.ts), in that place's light and another part of the sky.
 *  Changing page flies there: the stars stretch into lines, the old place goes by, the new one comes up from afar.
 *  'logo' is the still, quiet sky behind the COSMOS'27 logo.
 *
 *  Moving the pointer looks around and leaves the view gliding; holding the button and dragging (or swiping sideways)
 *  turns space with the hand and lets it coast; scrolling flies onwards. Nothing here takes clicks from the page.
 *  It knows nothing of the page: spaceHost.ts tells it what happens there (Word), so it can run in a thread of its own
 *  (spaceWorker.ts) and nothing it does can hold up the page, nor the page hold up space.
 *  It draws fewer pixels when a device cannot keep up, rests while the tab is hidden, and is a single still picture
 *  for reduced motion.
 * ------------------------------------------------------------------ */
import * as THREE from 'three';
import { PLACES, STAND, type PlaceKey } from './places';
import type { Step } from './placeKit';
import { skyAt } from './lives';

export type SpaceScene = 'logo' | 'full' | PlaceKey;
/** lite: the weakest laptops and phones. Nothing is shown until every place is prepared, then few pixels and pictures, none while the page scrolls. */
export type SpaceSetup = { lite: boolean; low: boolean; weak: boolean; phone: boolean; still: boolean; base: string; first: SpaceScene; w: number; h: number; dpr: number; y: number; vh: number };
/** What the page tells space. middle: where a world's story is told (shares of the window). busy: a page is changing, for `ms`. */
export type Word =
  | { k: 'scene'; scene: SpaceScene } | { k: 'middle'; x: number; y: number; r: number } | { k: 'size'; w: number; h: number; dpr: number }
  | { k: 'scroll'; y: number; h: number } | { k: 'busy'; ms: number } | { k: 'hidden'; hidden: boolean } | { k: 'warp' }
  | { k: 'look'; x: number; y: number } | { k: 'nudge'; dx: number; dy: number } | { k: 'grab' } | { k: 'drag'; dx: number; dy: number; mouse: boolean } | { k: 'drop' };
/** What space answers. shown: the first picture is up. ready: every place is prepared. lost: the pictures cannot be had. */
export type Answer = 'shown' | 'ready' | 'lost';
export type SpaceCore = { hear: (w: Word) => void; dispose: () => void };
const LIGHT: Record<SpaceScene, [number, number, number]> = {
  logo: [1, 1, 1], full: [1, 1, 1], supernova: [1.25, 0.82, 0.58], nebula: [0.5, 0.62, 1.1], bigbang: [0.86, 0.78, 1.25], orbit: [0.6, 0.95, 1.2],
  food: [1.2, 0.9, 0.66], mypass: [0.72, 0.9, 1.2], certificate: [1.2, 0.98, 0.7]
};
// which way each page looks: another part of the painted sky (radians), and how bright it is there
const HEADING: Record<SpaceScene, [number, number]> = {
  logo: [0, 1], full: [0, 1], supernova: [1.1, 0.62], nebula: [2.3, 0.2], bigbang: [3.5, 0.55], orbit: [-1.2, 0.72], food: [-2.2, 0.66], mypass: [4.4, 0.6], certificate: [-3.0, 0.62]
};

const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
// blue-white hot stars to orange cool ones, in the proportions the eye sees
const STARS: [number, number][] = [[0.16, 0xaac3ff], [0.36, 0xcddcff], [0.74, 0xffffff], [0.88, 0xfff2dc], [0.96, 0xffd6a5], [1, 0xffb482]];
const starHex = (r: number) => STARS.find(([p]) => r <= p)![1];

const SKY_FRAG = `
  uniform sampler2D map; uniform float dim; uniform vec3 light; varying vec2 vUv;
  float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec3 c = texture2D(map, vUv).rgb;
    // finer wisps inside the painted clouds, so they stay crisp on a sharp screen
    float w = dot(texture2D(map, vUv * vec2(5.0, 4.0) + 0.21).rgb + texture2D(map, vUv.yx * vec2(9.0, 13.0) + 0.57).rgb * 0.6, vec3(0.62));
    c *= 0.74 + 0.62 * w;
    c = max(c - vec3(0.105, 0.105, 0.17), 0.0) * vec3(1.75, 1.6, 1.7);      // true black between the clouds
    c = pow(c, vec3(1.18)) * light * dim + vec3(0.012, 0.014, 0.028);
    gl_FragColor = vec4(c + (grain(gl_FragCoord.xy) - 0.5) / 200.0, 1.0);    // a breath of grain hides banding
  }`;

const POINT_FRAG = `
  varying vec3 vC; varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = exp(-d * d * 5.5) * smoothstep(1.0, 0.7, d);
    gl_FragColor = vec4(vC * a * vA, 1.0);
  }`;

const NEAR_VERT = `
  uniform float time, px, born; uniform vec3 at; attribute vec3 color; attribute float size; varying vec3 vC; varying float vA;
  const vec3 BOX = vec3(150.0, 110.0, 150.0);
  void main() {
    vec3 p = mod(position + at, BOX) - BOX * 0.5;
    vec4 v = modelViewMatrix * vec4(p, 1.0);
    float d = -v.z;
    gl_Position = projectionMatrix * v;
    float s = size * px * 62.0 / max(d, 1.0);
    gl_PointSize = clamp(s, 2.2 * px, 15.0 * px);
    float tw = 0.86 + 0.14 * sin(time * (0.6 + size) + position.x);
    vA = tw * smoothstep(75.0, 42.0, d) * smoothstep(1.5, 9.0, d) * min(1.0, 0.3 + 0.7 * s / (2.2 * px));
    vC = color * born;
  }`;

const FAR_VERT = `
  uniform float px, born; attribute vec3 color; attribute float size; varying vec3 vC; varying float vA;
  void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = (1.6 + size) * px; vA = min(1.0, 0.45 + size * 0.3); vC = color * born; }`;

const GALAXY_VERT = `
  uniform float px, on, time; attribute vec3 color; attribute float size; varying vec3 vC; varying float vA;
  void main() {
    float r = length(position.xz), an = time * 0.02 / (0.25 + r);           // the inner stars go round faster
    float c = cos(an), s = sin(an);
    vec4 v = modelViewMatrix * vec4(position.x * c - position.z * s, position.y, position.x * s + position.z * c, 1.0);
    gl_Position = projectionMatrix * v;
    float z = size * px * 62.0 / max(-v.z, 1.0);
    gl_PointSize = max(z, 2.0 * px); vA = on * min(1.0, 0.35 + 0.65 * z / (2.0 * px)); vC = color;
  }`;

const DISC_FRAG = `
  uniform sampler2D map; uniform float on, time; varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0; float r = length(p);
    if (r > 1.0) discard;
    float spin = time * 0.012, cs = cos(spin), sn = sin(spin);
    vec2 q = mat2(cs, -sn, sn, cs) * p;
    float n = dot(texture2D(map, q * 0.23 + 0.5).rgb, vec3(0.6)), n2 = dot(texture2D(map, q.yx * 0.47 + 0.31).rgb, vec3(0.6));
    float th = atan(q.y, q.x) * 2.0 - log(r + 0.05) * 5.2 + (n - 0.3) * 1.5;
    float arm = pow(0.5 + 0.5 * cos(th), 1.7), lane = pow(0.5 + 0.5 * cos(th + 1.15), 5.0);
    float gas = 0.35 + 1.9 * n2;
    float d = exp(-r * 10.0) * 0.8 + arm * exp(-r * 2.3) * smoothstep(0.03, 0.24, r) * gas * 0.8 + exp(-r * 4.5) * 0.14;
    d *= 1.0 - 0.72 * lane * smoothstep(0.05, 0.2, r);
    d *= smoothstep(1.0, 0.55, r);
    vec3 c = mix(vec3(1.0, 0.83, 0.62), vec3(0.46, 0.60, 1.0), smoothstep(0.04, 0.42, r));
    c = mix(c, vec3(0.95, 0.42, 0.68), smoothstep(0.42, 0.62, n2) * arm * smoothstep(0.12, 0.3, r) * 0.75);
    gl_FragColor = vec4(c * d * on, 1.0);
  }`;

// the near stars drawn out into lines while flying; `end` is 0 at the head and 1 at the tail
const STREAK_VERT = `
  uniform vec3 at; uniform float pull; attribute vec3 color; attribute float end; varying vec3 vC;
  const vec3 BOX = vec3(150.0, 110.0, 150.0);
  void main() {
    vec3 p = mod(position + at, BOX) - BOX * 0.5;
    float d = -p.z;
    p.z -= end * pull * 34.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    vC = color * (1.0 - end) * smoothstep(75.0, 40.0, d) * smoothstep(2.0, 14.0, d) * min(1.0, pull * 1.6);
  }`;

const UV_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

async function texture(url: string, width: number, soft: boolean) {
  let source: TexImageSource;
  const inWorker = typeof document === 'undefined';
  if (inWorker) {
    // decoded here, the right way up for the graphics card already
    const blob = await (await fetch(url)).blob(), how: ImageBitmapOptions = { imageOrientation: 'flipY', premultiplyAlpha: 'none' };
    let bmp = await createImageBitmap(blob, how);
    if (bmp.width > width) { const big = bmp; bmp = await createImageBitmap(big, { resizeWidth: width, resizeHeight: Math.round((width * big.height) / big.width), resizeQuality: 'medium' }); big.close(); }
    source = bmp;
  } else {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    source = img;
    if (img.naturalWidth > width) {
      const c = document.createElement('canvas');
      c.width = width; c.height = Math.round((width * img.naturalHeight) / img.naturalWidth);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      source = c;
    }
  }
  const t = new THREE.Texture(source as HTMLImageElement);
  t.flipY = !inWorker;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = soft ? THREE.MirroredRepeatWrapping : THREE.ClampToEdgeWrapping;
  // smaller copies of the picture for the places that show it shrunk: reading the full one there was most of the work
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapNearestFilter;
  t.needsUpdate = true;
  return t;
}

/** Null where WebGL is missing. `idle` waits for a moment with nothing else to do (needed only on the page's own thread). */
export function createSpace(canvas: HTMLCanvasElement | OffscreenCanvas, setup: SpaceSetup, tell: (a: Answer) => void, idle?: () => Promise<void>): SpaceCore | null {
  const { lite, low, weak, phone: handheld, still, base, first } = setup, view = { y: setup.y, h: Math.max(1, setup.vh) };
  let gl: THREE.WebGLRenderer;
  try { gl = new THREE.WebGLRenderer({ canvas: canvas as HTMLCanvasElement, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: still }); } catch { return null; }
  gl.outputColorSpace = THREE.LinearSRGBColorSpace;   // the shaders here write finished colours, to the screen and to `small` alike
  gl.autoClear = false;
  gl.debug.checkShaderErrors = false;   // asking for errors makes the page wait for the graphics card

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 900);
  camera.rotation.order = 'YXZ';
  const R = rng(20270211), gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += R(); return (s - 3) / 1.75; };
  const u = { time: { value: 0 }, px: { value: 1 }, at: { value: new THREE.Vector3() }, dim: { value: 0.8 }, born: { value: 1 }, on: { value: first === 'logo' ? 0 : 1 }, light: { value: new THREE.Vector3(...LIGHT[first]) } };
  const add = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false } as const;
  const c = new THREE.Color();

  const cloud = (n: number, place: (i: number, p: number[]) => [size: number, hex: number, light: number]) => {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), p = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const [s, hex, light] = place(i, p);
      pos.set(p, i * 3); size[i] = s;
      c.setHex(hex, THREE.LinearSRGBColorSpace);
      col.set([c.r * light, c.g * light, c.b * light], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(size, 1));
    return g;
  };
  const points = (g: THREE.BufferGeometry, vertexShader: string, order: number, depthTest: boolean) => {
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader: POINT_FRAG, ...add, depthTest }));
    m.frustumCulled = false;
    m.renderOrder = order;
    return m;
  };

  // far: the sky and the stars that never come closer
  const far = new THREE.Group();
  far.rotation.set(0.1, 2.35, 0.12);
  scene.add(far);
  far.add(points(cloud(weak ? 2200 : low ? 3600 : 8000, (_, p) => {
    const y = R() * 2 - 1, a = R() * Math.PI * 2, k = Math.sqrt(1 - y * y) * 400, m = R();
    p[0] = Math.cos(a) * k; p[1] = y * 400; p[2] = Math.sin(a) * k;
    return [m > 0.985 ? 2.6 : m > 0.9 ? 1.8 : 0.5 + R() * 0.8, starHex(R()), m > 0.9 ? 0.95 : 0.3 + R() * 0.4];
  }), FAR_VERT, -9, false));

  // near: stars to fly through
  const near = points(cloud(weak ? 1600 : low ? 3200 : 7000, (_, p) => {
    p[0] = R() * 150; p[1] = R() * 110; p[2] = R() * 150;
    const m = R();
    return [m > 0.97 ? 1.5 : 0.35 + R() * 0.55, starHex(R()), 0.95];
  }), NEAR_VERT, 6, true);
  scene.add(near);

  // the galaxy, one unit in radius; placed and scaled for the screen in size()
  const galaxy = new THREE.Group();
  scene.add(galaxy);
  galaxy.add(points(cloud(weak ? 7000 : low ? 16000 : 42000, (i, p) => {
    if (i % 9 === 0) {                                              // the bulge
      const r = Math.abs(gauss()) * 0.09;
      const a = R() * Math.PI * 2, y = R() * 2 - 1, k = Math.sqrt(1 - y * y);
      p[0] = Math.cos(a) * k * r; p[1] = y * r * 0.6; p[2] = Math.sin(a) * k * r;
      return [0.1 + R() * 0.12, R() > 0.4 ? 0xffd9a8 : 0xfff1dc, 0.5];
    }
    const r = 0.06 + Math.pow(R(), 1.55) * 0.92, loose = R() < 0.28;
    const a = (Math.log(r + 0.05) * 5.2) / 2 + (i % 2) * Math.PI + (loose ? R() * Math.PI * 2 : gauss() * (0.2 + 0.12 * r));
    p[0] = Math.cos(a) * r; p[1] = gauss() * 0.013; p[2] = -Math.sin(a) * r;
    const pink = !loose && R() > 0.95;
    return [pink ? 0.34 : 0.09 + R() * R() * 0.32, pink ? 0xff7fb4 : r < 0.2 ? 0xffe6c4 : R() > 0.3 ? 0xa9c4ff : 0xffffff, (pink ? 0.55 : 0.85) * (1 - r * 0.45)];
  }), GALAXY_VERT, -3, false));

  // the lines the stars become in flight
  const pull = { value: 0 };
  const streaks = (() => {
    const n = weak ? 260 : low ? 520 : 1100, pos = new Float32Array(n * 6), col = new Float32Array(n * 6), end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const p = [R() * 150, R() * 110, R() * 150];
      pos.set([...p, ...p], i * 6); end[i * 2 + 1] = 1;
      c.setHex(starHex(R()), THREE.LinearSRGBColorSpace).multiplyScalar(0.35 + R() * 0.5);
      col.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('end', new THREE.BufferAttribute(end, 1));
    const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { ...u, pull }, vertexShader: STREAK_VERT, fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }', ...add, depthTest: false }));
    m.frustumCulled = false;
    m.renderOrder = 5;
    scene.add(m);
    return m;
  })();

  let quietAt = 0, hidden = false;
  const isCalm = () => performance.now() >= quietAt;
  const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const calm = async () => { if (idle) await idle(); else while (!isCalm()) await pause(quietAt - performance.now() + 5); };

  // the other pages' places. `way`: -1 far ahead, 0 here, 1 gone by
  type Place = { key: PlaceKey; group: THREE.Group; on: { value: number }; way: number; age: number; made: boolean; done: Promise<void> };
  const places = new Map<PlaceKey, Place>();
  let sky: THREE.Texture | null = null, helix: THREE.Texture | null = null;
  const placeOf = (key: PlaceKey) => {
    const old = places.get(key);
    if (old || !sky || (key === 'nebula' && !helix)) return old;
    const on = { value: 1 }, group = new THREE.Group();
    group.add(...PLACES[key]({ u, on, sky, photo: helix, many: weak ? 0.2 : low ? 0.42 : 1 }));
    const p: Place = { key, group, on, way: -1, age: 0, made: false, done: Promise.resolve() };
    places.set(key, p);
    scene.add(group);
    // compiled off to the side, so arriving never waits for it in the middle of a frame
    p.done = gl.compileAsync(group, camera, scene).then(async () => { await firstDraw(p); p.made = true; if (still && ready && alive) one(); }, () => { p.made = true; });
    return p;
  };

  // The first picture of a place is the slow one: the graphics card finishes its shaders and takes in its shapes. It is
  // drawn ahead of time into a single pixel that is never shown (the still sky behind the logo must stay as it is),
  // while no page is changing.
  const nowhere = new THREE.WebGLRenderTarget(1, 1);
  const firstDraw = async (p: Place) => {
    if (kind !== p.key) await calm();
    if (!alive || !W) return;
    const was = p.on.value, culled: THREE.Object3D[] = [];
    p.on.value = 0;
    p.group.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
    p.group.visible = true;
    gl.setRenderTarget(nowhere); gl.render(p.group, camera); gl.setRenderTarget(null);
    p.group.visible = false;
    culled.forEach((o) => { o.frustumCulled = true; });
    p.on.value = was;
  };

  // pointer, drag and scroll
  let mx = 0, my = 0, ex = 0, ey = 0, yaw = 0, pitch = 0, vy = 0, vp = 0, held = false, rest = 0;
  let scrolled = view.y / view.h, rush = 0, kind: SpaceScene = first, move = first === 'logo' ? 0 : 1;
  const quietSky = () => kind === 'logo', goalLight = new THREE.Vector3();
  let turned = HEADING[first][0], bright = HEADING[first][1], gone = kind === 'logo' || kind === 'full' ? 0 : 1, kick = 0;
  const at = u.at.value;

  let alive = true, ready = false, raf = 0, last = 0, W = 0, H = 0, wide = true, base0 = 1, sharp = 1, slow = 0, seen = 0, drops = 0, moving = false, drawn = 1, easeTill = 0;
  const spot = new THREE.Vector3();

  // The four worlds whose story is told around the middle of the page.
  const STORY: Partial<Record<SpaceScene, number>> = { supernova: 2.6, nebula: 3.5, bigbang: 3.7, orbit: 2.85 };   // unit, in planet radii
  const STILL_AT: Partial<Record<SpaceScene, number>> = { supernova: 13, nebula: 60, bigbang: 17, orbit: 30 };   // reduced motion: one picture
  let middle: { x: number; y: number; r: number } | null = null;

  let drift = 0;
  const place = (dt: number) => {
    const s = scrolled, look = ex * 0.1, lift = ey * 0.06;
    camera.position.set(ex * 2.6, -ey * 1.7, 0);
    camera.rotation.set(pitch - lift, yaw - look, 0);
    drift += dt * 0.0035;
    far.rotation.y = 2.35 + drift + turned;
    // further down the page the sky has turned, and the galaxy lies further off and fainter behind the text
    far.rotation.x = 0.1 + s * 0.045;
    const back = Math.min(1, s * 0.8);
    galaxy.position.set(spot.x + Math.sin(s * 0.35) * 26 * back, spot.y + back * 9 - Math.sin(s * 0.23) * 7 * back, spot.z - back * 46 + (gone > 0 ? gone * 60 : gone * 300));
    galaxy.rotation.set(0.66 + back * 0.22 + Math.sin(s * 0.3) * 0.12, 0, -0.33 + s * 0.02);
    galaxy.visible = u.on.value > 0.01 && Math.abs(gone) < 0.98;
    fade.value = u.on.value * (1 - 0.42 * back) * Math.max(0, 1 - Math.abs(gone) * 1.3);
    // the places: scrolling drifts round them and a little further off
    places.forEach((p) => {
      const g = p.group;
      g.visible = p.made && p.way > -0.995 && p.way < 0.98;
      if (!g.visible) return;
      const st = STAND[p.key], tall = 66 * 2 * Math.tan(Math.PI / 6), across = tall * camera.aspect, phone = camera.aspect < 0.8;
      g.position.set(st.at[0] * (phone ? 0 : across) + Math.sin(s * 0.5) * 5 * back, (phone && st.up !== undefined ? st.up : st.at[1]) * tall + back * 4, -66 - back * 16 + (p.way < 0 ? p.way * 420 : p.way * 74));
      g.scale.setScalar(p.key === 'nebula' ? tall * st.size : Math.min(across * (phone ? st.wide ?? 1.02 : 0.62), tall) * st.size);
      g.rotation.set(st.tilt[0] + Math.sin(s * 0.4) * 0.16, p.key === 'nebula' ? 0 : s * 0.3, st.tilt[1]);
      const unit = STORY[p.key];
      if (unit && middle) {
        // it scrolls away with the page, more slowly, and stays as a faint sky behind the text
        g.position.x = middle.x * across; g.position.y = middle.y * tall + Math.min(s, 1.4) * tall * 0.42;
        g.scale.setScalar(middle.r * tall * unit * (phone ? (p.key === 'nebula' ? 0.86 : p.key === 'orbit' ? 0.72 : 1) : 1));
        g.rotation.set(Math.sin(s * 0.4) * 0.16, p.key === 'nebula' ? 0 : s * 0.3, 0);
      }
      if (p.key === kind && p.way > -0.4) p.age += dt;
      const age = still ? STILL_AT[p.key] ?? 0 : p.age;
      g.children.forEach((o) => { if (o.userData.turn) o.rotation.y += dt * o.userData.turn; (o.userData.step as Step | undefined)?.(age); });
      p.on.value = (p.way < 0 ? Math.pow(1 + p.way, 1.5) : Math.max(0, 1 - p.way * 1.5)) * (1 - (p.key in STORY ? 0.62 : 0.3) * back);
    });
    const bang = places.get('bigbang');
    u.born.value = bang?.group.visible ? 1 + (skyAt(still ? STILL_AT.bigbang! : bang.age) - 1) * Math.max(0, 1 - Math.abs(bang.way) * 1.6) : 1;
    if (still) kick = 0;
    streaks.visible = kick > 0.02;
    pull.value = kick;
    const fov = 60 + kick * 20;
    if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
    u.dim.value = (0.86 - 0.2 * back) * (0.8 + 0.2 * u.on.value) * bright * u.born.value;
  };
  const fade = { value: 1 };
  // Fewer pixels: the picture is drawn into a corner of `small`, and that corner is stretched over the canvas. The canvas
  // keeps its own size, so nothing has to be built again when the sharpness changes.
  const corner = { value: new THREE.Vector2(1, 1) }, edge = { value: new THREE.Vector2() }, picture = { value: null as THREE.Texture | null };
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { corner, edge, picture }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D picture; uniform vec2 corner, edge; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(picture, min(vUv * corner, edge)).rgb, 1.0); }'
  }));
  sheet.frustumCulled = false;
  const screen = new THREE.Scene();
  screen.add(sheet);
  let small: THREE.WebGLRenderTarget | null = null;
  const render = () => {
    if (drawn > 0.99) { gl.clear(); gl.render(scene, camera); return; }
    const w = Math.round(W * base0), h = Math.round(H * base0), a = Math.round(w * drawn), b = Math.round(h * drawn);
    small ??= new THREE.WebGLRenderTarget(w, h, { generateMipmaps: false });
    if (small.width !== w || small.height !== h) small.setSize(w, h);
    small.viewport.set(0, 0, a, b);
    picture.value = small.texture; corner.value.set(a / w, b / h); edge.value.set((a - 0.5) / w, (b - 0.5) / h);
    gl.setRenderTarget(small); gl.clear(); gl.render(scene, camera);
    gl.setRenderTarget(null); gl.render(screen, camera);
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    // thirty a second is enough for a slow sky; fewer still while a finger scrolls the page over it, which comes first
    if (lite ? gap < (now < easeTill ? 400 : isCalm() ? 47 : 30) : weak && gap < (now < easeTill ? 62 : isCalm() ? 30 : 14)) return;
    // behind the logo nothing moves: once everything has come to rest, stop drawing
    if (quietSky() && move < 0.004 && u.on.value < 0.004) { move = 0; u.on.value = 0; cancelAnimationFrame(raf); raf = 0; return; }
    last = now;
    const dt = Math.min(gap, 60) / 1000, k = (rate: number) => 1 - Math.exp(-rate * dt);
    move += ((quietSky() ? 0 : 1) - move) * k(2.2);
    u.time.value += dt * move;
    ex += ((quietSky() ? 0 : mx) - ex) * k(2.6); ey += ((quietSky() ? 0 : my) - ey) * k(2.6);
    if (quietSky()) { yaw -= yaw * k(2.4); pitch -= pitch * k(2.4); vy = vp = 0; }
    // the view coasts on after the hand lets go, then slowly finds its way home
    if (!held) {
      yaw += vy * dt; pitch += vp * dt;
      vy *= Math.exp(-1.15 * dt); vp *= Math.exp(-1.6 * dt);
      rest += dt;
      if (rest > 1.6) { const home = k(0.42 * Math.min(1, (rest - 1.6) / 2)); yaw -= yaw * home; pitch -= pitch * home; }
    }
    pitch = Math.max(-0.7, Math.min(0.7, pitch));
    const goal = view.y / view.h, step = (goal - scrolled) * k(4.5);
    scrolled += step;
    rush *= Math.exp(-1.7 * dt);
    at.z = (at.z + dt * (1.5 * move + rush * 95) + Math.min(9, Math.abs(step) * 26)) % 150;
    at.y = (at.y + step * 9 + 1100) % 110;
    u.on.value += ((quietSky() ? 0 : 1) - u.on.value) * k(2.4);
    kick += (rush - kick) * k(5);
    const [head, light] = HEADING[kind], home = kind === 'logo' || kind === 'full';
    turned += (head - turned) * k(1.7); bright += (light - bright) * k(1.7);
    gone += ((home ? 0 : 1) - gone) * k(home ? 1.9 : 3.2);
    if (!home) placeOf(kind as PlaceKey);
    // one that is only prepared, or was left before it was reached, waits far ahead; one that was reached goes by
    places.forEach((p) => { if (p.made) p.way += ((p.key === kind ? 0 : p.way < -0.05 ? -1 : 1) - p.way) * k(p.key === kind ? 1.9 : 3.2); });
    u.light.value.lerp(goalLight.set(...LIGHT[kind]), k(1.8));
    place(dt * move);
    render();
    // too slow: draw fewer pixels
    // (a page change is busy by nature and says nothing about the device)
    if (!isCalm()) { seen = 0; slow = 0; } else seen++;
    // in flight everything is a blur anyway: fewer pixels then, so the page itself moves in smoothly
    if (low && moving === isCalm()) { moving = !moving; applySize(); }
    if (seen > 16 && gap < (lite ? 600 : 250) && now > easeTill) {
      slow = slow ? slow * 0.93 + gap * 0.07 : gap;
      if (lite && sharp <= 0.55 && slow > 170) { alive = false; cancelAnimationFrame(raf); raf = 0; tell('lost'); return; }   // too much even so: the picture comes back
      if (slow > (lite ? 80 : weak ? 44 : 25) && sharp > 0.55) { sharp = Math.max(0.5, sharp - 0.17); seen = 0; slow = 0; drops++; applySize(); }
      // a busy moment (the page opening) has passed: back to full sharpness, unless it keeps proving too much
      else if (sharp < 1 && drops < 5 && seen > 240 && slow < 17.5) { sharp = Math.min(1, sharp + 0.17); seen = 0; slow = 0; applySize(); }
    }
  };
  let prepared = !lite;
  const run = () => {
    const should = alive && ready && prepared && !still && !hidden && !(quietSky() && move === 0);
    if (should && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!should && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const one = () => { scrolled = view.y / view.h; u.on.value = quietSky() ? 0 : 1; u.light.value.set(...LIGHT[kind]); [turned, bright] = HEADING[kind]; gone = kind === 'logo' || kind === 'full' ? 0 : 1; if (gone) placeOf(kind as PlaceKey); places.forEach((p) => { p.way = p.key === kind ? 0 : -1; }); place(0); render(); };   // reduced motion

  const applySize = () => {
    if (gl.getPixelRatio() !== base0) gl.setPixelRatio(base0);
    const was = gl.getSize(new THREE.Vector2());
    if (was.x !== W || was.y !== H) gl.setSize(W, H, false);
    drawn = Math.min(sharp, moving ? 0.7 : 1);
    u.px.value = base0 * drawn;
  };
  const size = (w: number, h: number, dpr: number) => {
    // a phone's address bar coming and going is no reason to rebuild the picture
    if (!w || !h || (w === W && Math.abs(h - H) < 140)) return;
    W = w; H = h; wide = w >= 1024;
    base0 = Math.min(dpr || 1, lite ? (handheld ? 0.9 : 0.75) : handheld ? 1.1 : weak ? 1.25 : low ? 2 : 1.5);
    applySize();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const tall = 2 * Math.tan(Math.PI / 6), across = tall * camera.aspect;
    spot.set(0, 66 * tall * (wide ? -0.02 : -0.2), -66);
    galaxy.scale.setScalar(66 * Math.min(across * (wide ? 0.47 : 0.95), tall * 0.8));
    if (ready && !raf) one();
  };

  const onLost = (e: Event) => { e.preventDefault(); ready = false; run(); };
  const onBack = () => { ready = true; run(); if (still) one(); };

  const texs: THREE.Texture[] = [];
  const opened = (async () => {
    sky = await texture(`${base}worlds/sky.webp`, weak ? 2048 : 4096, true);
    texs.push(sky);
    const photo = texture(`${base}worlds/helix.webp`, 1041, true).then((h) => { helix = h; texs.push(h); if (still && ready && alive) one(); }, () => {});
    if (!alive) return;
    if (Math.min(gl.capabilities.maxTextureSize, 4096) < 4096) throw new Error('small textures');
    const map = { value: sky };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), new THREE.ShaderMaterial({ uniforms: { map, dim: u.dim, light: u.light }, vertexShader: UV_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false }));
    dome.renderOrder = -10;
    far.add(dome);
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.ShaderMaterial({ uniforms: { map, on: fade, time: u.time }, vertexShader: UV_VERT, fragmentShader: DISC_FRAG, side: THREE.DoubleSide, ...add, depthTest: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.renderOrder = -4;
    galaxy.add(disc);
    ((galaxy.children[0] as THREE.Points).material as THREE.ShaderMaterial).uniforms = { ...u, on: fade };
    galaxy.visible = streaks.visible = true;
    await Promise.all([gl.compileAsync(scene, camera), gl.compileAsync(screen, camera)]);
    if (!alive) return;
    ready = true;
    size(setup.w, setup.h, setup.dpr);
    one();
    run();
    if (!lite) tell('shown');
    // the other places: in a thread of its own all together, straight away, else one at a time while nothing is going on
    if (still) { tell('ready'); return; }
    if (idle) await pause(3500);
    await photo;
    for (const key of Object.keys(PLACES) as PlaceKey[]) {
      await calm();
      if (!alive) return;
      const p = placeOf(key);
      if (idle) await p?.done;
      await pause(idle ? 500 : lite ? 250 : 0);
      if (lite) await p?.done;   // one after another, so a small device keeps a hand free for the page
    }
    await Promise.all([...places.values()].map((p) => p.done));
    if (!alive) return;
    if (lite) { prepared = true; one(); tell('shown'); run(); }
    tell('ready');
  })();
  opened.catch(() => { if (alive) tell('lost'); });

  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onBack);

  const setScene = (next: SpaceScene) => {
    if (next === kind) return;
    const from = kind;
    kind = next;
    // a new place always comes up from far ahead, also when it was left by going past it
    const p = places.get(next as PlaceKey);
    if (p && p.way > 0.3) p.way = -1;
    if (p) p.age = 0;
    if (next === 'full' && gone > 0.3) gone = -1;
    if (from !== 'logo' && !quietSky()) rush = 1;
    if (next === 'logo') gone = 0;
    if (quietSky()) { held = false; rush = 0; }
    else { rush = Math.max(rush, 0.55); move = Math.max(move, 0.01); }
    if (still && ready) one();
    run();
  };
  const hear = (w: Word) => {
    switch (w.k) {
      case 'scene': setScene(w.scene); break;
      case 'middle': middle = w; if (still && ready) one(); break;
      case 'size': if (ready) size(w.w, w.h, w.dpr); setup.w = w.w; setup.h = w.h; setup.dpr = w.dpr; break;
      case 'scroll': view.y = w.y; view.h = Math.max(1, w.h); if (handheld || lite) easeTill = performance.now() + 200; break;
      case 'busy': quietAt = performance.now() + w.ms; break;
      case 'hidden': hidden = w.hidden; run(); break;
      case 'warp': if (!quietSky()) rush = 1; break;
      case 'look': mx = w.x; my = w.y; break;
      case 'nudge': vy = Math.max(-0.35, Math.min(0.35, vy - w.dx * 0.0011)); vp = Math.max(-0.2, Math.min(0.2, vp - w.dy * 0.0007)); rest = Math.min(rest, 1.2); break;
      case 'grab': held = true; vy = vp = 0; break;
      case 'drag': {
        const turn = 1.7 / Math.min(1100, W + 300);
        yaw += w.dx * turn; vy = vy * 0.6 + w.dx * turn * 60 * 0.4;
        if (w.mouse) { pitch += w.dy * turn * 0.8; vp = vp * 0.6 + w.dy * turn * 0.8 * 60 * 0.4; }
        vy = Math.max(-2.4, Math.min(2.4, vy)); vp = Math.max(-1.2, Math.min(1.2, vp));
        rest = 0;
        break;
      }
      case 'drop': held = false; rest = 0; break;
    }
  };

  return {
    hear,
    dispose: () => {
      alive = false;
      run();
      opened.catch(() => {}).finally(() => {
        scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
        sheet.geometry.dispose(); sheet.material.dispose(); small?.dispose(); nowhere.dispose();
        texs.forEach((t) => t.dispose());
        gl.dispose();
        gl.forceContextLoss();
      });
    }
  };
}
