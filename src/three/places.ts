/* ------------------------------------------------------------------ *
 *  Where each page is in space (the home page's galaxy is in space.ts):
 *  - supernova    the remnant of an exploded star: a torn shell of glowing filaments, embers still flying out
 *  - nebula       inside a cloud of gas, in layers that slide past each other, with young stars burning in it
 *  - bigbang      the web of matter spreading from one point, a wave of light running out along it
 *  - orbit        a belt of tumbling rock and ice sweeping round the page
 *  - food         two suns circling each other, one drawing a stream of fire from the other
 *  - mypass       a globular cluster: a swarm of old stars packed round a bright heart
 *  - certificate  a star being born in a turning disc of gold dust
 *  Every place is one unit in radius; space.ts puts it at the right size and distance, and fades it with `on`.
 * ------------------------------------------------------------------ */
import * as THREE from 'three';

export type PlaceKey = 'supernova' | 'nebula' | 'bigbang' | 'orbit' | 'food' | 'mypass' | 'certificate';
type Shared = { time: { value: number }; px: { value: number } };
type Uniforms = Record<string, { value: unknown }>;
/** `many`: how much the device can draw, 0.2 (weak) to 1. `sky`: the painted clouds, used as a source of noise. */
export type PlaceMaker = (o: { u: Shared; on: { value: number }; sky: THREE.Texture; many: number }) => THREE.Object3D[];

const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const add = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false } as const;

const DOT = `
  varying vec3 vC; varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = exp(-d * d * 5.0) * smoothstep(1.0, 0.7, d);
    gl_FragColor = vec4(vC * a * vA, 1.0);
  }`;
// `move` bends the position p of one point (r: its own random number) and sets its light a
const swarm = (move: string) => `
  uniform float time, px, on; attribute vec3 color; attribute float size, seed; varying vec3 vC; varying float vA;
  vec3 turn(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c); }
  void main() {
    vec3 p = position; float r = seed, a = 1.0;
    ${move}
    vec4 v = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * v;
    float z = size * px * 62.0 / max(-v.z, 1.0);
    gl_PointSize = clamp(z, 2.3 * px, 26.0 * px);
    vA = on * a * min(1.0, 0.8 + 0.2 * z / (2.3 * px)) * smoothstep(1.0, 8.0, -v.z); vC = color;
  }`;

type Put = (i: number, p: THREE.Vector3) => [size: number, hex: number, light: number, seed?: number];
function stars(n: number, put: Put, move: string, uniforms: Uniforms, R: () => number) {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), seed = new Float32Array(n);
  const p = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const [s, hex, light, own] = put(i, p);
    p.toArray(pos, i * 3);
    c.setHex(hex, THREE.LinearSRGBColorSpace).multiplyScalar(light).toArray(col, i * 3);
    size[i] = s; seed[i] = own ?? R();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms, vertexShader: swarm(move), fragmentShader: DOT, ...add }));
  m.frustumCulled = false;
  m.renderOrder = -2;
  return m;
}

const FLAT = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// always turned to the eye: `at` its middle, position.xy its size
const FACING = 'varying vec2 vP; void main() { vP = position.xy; vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * v; }';
const sheet = (w: number, h: number, vertexShader: string, fragmentShader: string, uniforms: Uniforms, order = -4) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, ...add }));
  m.renderOrder = order;
  m.frustumCulled = false;
  return m;
};
const glow = (hex: number, size: number, uniforms: Uniforms, power = 1) => sheet(size, size, FACING, `
  uniform float on; uniform vec3 tint; varying vec2 vP;
  void main() { float r = length(vP) / ${(size / 2).toFixed(3)}; float g = (exp(-r * r * 30.0) + 0.28 * exp(-r * 6.0)) * smoothstep(1.0, 0.35, r); gl_FragColor = vec4(tint * g * on * ${power.toFixed(2)}, 1.0); }`,
{ ...uniforms, tint: { value: new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace) } }, -5);

const onBall = (R: () => number, p: THREE.Vector3) => { const y = R() * 2 - 1, a = R() * Math.PI * 2, k = Math.sqrt(1 - y * y); return p.set(Math.cos(a) * k, y, Math.sin(a) * k); };

const supernova: PlaceMaker = ({ u, on, sky, many }) => {
  const R = seeded(1054), uniforms = { ...u, on, map: { value: sky } };
  // filaments: long crooked threads lying on the torn shell
  const threads = Array.from({ length: 150 }, () => {
    const at = onBall(R, new THREE.Vector3()).clone(), way = onBall(R, new THREE.Vector3()).clone().cross(at).normalize();
    return { at, way, depth: 0.66 + R() * 0.32, len: 0.35 + R() * 0.8, bend: R() * 6.28, hex: [0xff8a4a, 0xffb060, 0xff5f4a, 0xffd9a0, 0x6fd0d8][Math.floor(R() * 5)] };
  });
  const side = new THREE.Vector3();
  const shell = stars(Math.round(46000 * many), (i, p) => {
    const t = threads[i % threads.length], k = R() - 0.5, w = 0.006 + 0.03 * R() * R();
    side.crossVectors(t.at, t.way);
    p.copy(t.at).addScaledVector(t.way, k * t.len).addScaledVector(side, Math.sin(k * 9 + t.bend) * 0.07 + Math.sin(k * 23 + t.bend * 2) * 0.022 + (R() - 0.5) * w).normalize()
      .multiplyScalar(t.depth + Math.sin(k * 14 + t.bend) * 0.035 + (R() - 0.5) * w);
    p.y *= 0.8;
    return [0.2 + R() * R() * 2.2, t.hex, 0.95 * (1 - Math.abs(k) * 1.2)];
  }, 'p = turn(p, time * 0.018) * (1.0 + 0.035 * sin(time * 0.35 + r * 5.0)); a = 0.75 + 0.25 * sin(time * 0.8 + r * 40.0);', uniforms, R);
  const embers = stars(Math.round(5000 * many), (_, p) => { onBall(R, p); return [0.12 + R() * 0.3, R() > 0.5 ? 0xffc27a : 0xff7a4c, 0.9]; },
    'float f = fract(r + time * 0.022); p *= mix(0.12, 1.5, f); p = turn(p, time * 0.018); a = sin(f * 3.1416) * 0.9;', uniforms, R);
  const haze = sheet(2.9, 2.9, FACING, `
    uniform sampler2D map; uniform float on, time; varying vec2 vP;
    void main() {
      float r = length(vP), th = atan(vP.y, vP.x);
      float n = dot(texture2D(map, vP * 0.21 + vec2(time * 0.0012, 0.4)).rgb, vec3(0.75)), n2 = dot(texture2D(map, vP.yx * 0.5 + 0.7).rgb, vec3(0.75));
      float edge = r + (n - 0.35) * 0.55;
      float s = smoothstep(0.42, 0.9, edge) * smoothstep(1.22, 0.92, edge);
      vec3 c = mix(vec3(1.0, 0.42, 0.20), vec3(0.24, 0.46, 0.55), smoothstep(0.6, 1.15, n2 + 0.25 * sin(th * 3.0)));
      float inside = exp(-r * r * 3.2) * (0.3 + n);
      gl_FragColor = vec4((c * s * (0.06 + n * n2 * 1.15) + vec3(0.95, 0.42, 0.16) * inside * 0.3) * smoothstep(1.4, 1.1, r) * on, 1.0);
    }`, uniforms);
  return [haze, shell, embers];
};

const nebula: PlaceMaker = ({ u, on, sky, many }) => {
  const R = seeded(1656), out: THREE.Object3D[] = [];
  const tones: [number, number][] = [[0x5b2a86, 0x2b5fae], [0xc23a7c, 0x6b2f92], [0xf08aa8, 0xb63a78], [0xffc2a0, 0xe05a8e]];
  const layers = many < 0.3 ? [1, 2] : many < 0.6 ? [0, 1, 2] : [0, 1, 2, 3];
  for (const k of layers) {
    const far = -0.75 + k * 0.42;
    const m = sheet(5.4, 3.6, FLAT, `
      uniform sampler2D map; uniform float on, time, own; uniform vec3 c1, c2; varying vec2 vP;
      float cloud(vec2 q) { return dot(texture2D(map, q * vec2(0.5, 1.0)).rgb, vec3(0.75)); }   // (the picture is twice as wide as high)
      void main() {
        vec2 q = vP * (0.10 + own * 0.022) + vec2(own * 0.37, own * 0.21) + vec2(time * (0.0007 + own * 0.0004), 0.0);
        float n = cloud(q); q += (vec2(n, cloud(q + vec2(0.43, 0.17))) - 0.35) * 0.07;
        float a = cloud(q * 1.6 + 0.2), b = cloud(q * 3.4 + 0.55), f = cloud(q * 8.0 + 0.1);
        // pillars: the lower part of each layer rises into columns
        float rise = smoothstep(1.0, -0.9, vP.y + sin(vP.x * 2.3 + own * 2.0) * 0.45 + (a - 0.35) * 1.3);
        float body = smoothstep(0.34, 0.92, a * 0.72 + b * 0.34 + f * 0.14 + rise * 0.13);
        float dust = smoothstep(0.35, 0.65, cloud(q * 2.6 + 0.81));
        vec3 c = mix(c2, c1, smoothstep(0.25, 0.7, b + rise * 0.2));
        float edge = smoothstep(2.7, 1.5, abs(vP.x)) * smoothstep(1.8, 0.9, abs(vP.y));
        gl_FragColor = vec4(c * body * (0.3 + b * 0.9 + f * 0.35) * (1.0 - dust * 0.7) * edge * on * mix(0.26, 0.5, smoothstep(-1.5, 0.4, vP.x)), 1.0);
      }`, { ...u, on, map: { value: sky }, own: { value: k }, c1: { value: new THREE.Color().setHex(tones[k][0], THREE.LinearSRGBColorSpace) }, c2: { value: new THREE.Color().setHex(tones[k][1], THREE.LinearSRGBColorSpace) } }, -6 + k);
    m.position.z = far;
    out.push(m);
  }
  const uniforms = { ...u, on };
  out.push(stars(Math.round(5200 * many), (i, p) => {
    p.set((R() - 0.5) * 3.8, (R() - 0.5) * 2.4, (R() - 0.5) * 1.8);
    const big = i % 60 === 0;
    return [big ? 1.1 + R() * 0.7 : 0.1 + R() * 0.3, big ? 0xdfe8ff : R() > 0.5 ? 0xffd0e2 : 0xc9d6ff, big ? 1 : 0.8];
  }, 'p.x += sin(time * 0.05 + r * 20.0) * 0.02; p.y += cos(time * 0.04 + r * 30.0) * 0.02; a = 0.7 + 0.3 * sin(time * (0.5 + r) + r * 50.0);', uniforms, R));
  return out;
};

const bigbang: PlaceMaker = ({ u, on, many }) => {
  const R = seeded(1380), uniforms = { ...u, on };
  // knots of matter, each tied to its nearest neighbours by a sagging thread
  const knots = Array.from({ length: 120 }, () => onBall(R, new THREE.Vector3()).clone().multiplyScalar(0.12 + Math.cbrt(R()) * 1.12));
  const ties: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
  knots.forEach((a, i) => {
    knots.map((b, j) => ({ b, j, d: a.distanceToSquared(b) })).sort((x, y) => x.d - y.d).slice(1, 4).forEach(({ b, j }) => {
      if (j > i || R() > 0.5) ties.push([a, b, a.clone().lerp(b, 0.5).multiplyScalar(0.9 + R() * 0.12)]);
    });
  });
  const q = new THREE.Vector3();
  const web = stars(Math.round(44000 * many), (i, p) => {
    if (i % 5 === 0) {
      const k = knots[(i / 5) % knots.length | 0], r = Math.pow(R(), 2.2) * 0.06;
      onBall(R, p).multiplyScalar(r).add(k);
      if (i / 5 < knots.length) { p.copy(k); return [6 + R() * 9, R() > 0.35 ? 0xd8c4ff : 0xffd2a8, 0.55]; }
      return [0.2 + R() * 1.2, R() > 0.35 ? 0xf0e4ff : 0xffdcb4, 0.8];
    }
    const [a, b, m] = ties[i % ties.length], t = R();
    p.copy(a).lerp(m, t); q.copy(m).lerp(b, t); p.lerp(q, t);
    const w = 0.006 + 0.03 * Math.pow(Math.abs(t - 0.5) * 2, 3);
    p.x += (R() - 0.5) * w; p.y += (R() - 0.5) * w; p.z += (R() - 0.5) * w;
    return [0.3 + R() * 1.4, R() > 0.45 ? 0xa98aff : R() > 0.4 ? 0x7fa6ff : 0xe6b6ff, 0.8];
  }, `float l = length(p), wave = fract(time * 0.085) * 1.9 - 0.15, hit = exp(-pow((l - wave) * 9.0, 2.0));
     p *= 0.94 + 0.06 * sin(time * 0.12) + hit * 0.03; p = turn(p, time * 0.03); a = 0.72 + hit * 2.2;`, uniforms, R);
  const sparks = stars(Math.round(3600 * many), (_, p) => { onBall(R, p); return [0.1 + R() * 0.22, R() > 0.5 ? 0xffffff : 0xcdb4ff, 0.9]; },
    'float f = fract(r * 7.0 + time * (0.03 + r * 0.03)); p *= f * f * 1.7; p = turn(p, time * 0.03); a = smoothstep(0.0, 0.1, f) * (1.0 - f);', uniforms, R);
  return [glow(0xd9c4ff, 1.5, uniforms, 0.55), web, sparks];
};

const orbit: PlaceMaker = ({ u, on, many }) => {
  const R = seeded(1801), uniforms = { ...u, on };
  // one lumpy rock, drawn many times at its own size, tilt and speed
  const rock = new THREE.IcosahedronGeometry(1, many > 0.6 ? 3 : 2), pos = rock.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const b = Math.sin(v.x * 3.1 + 1) * Math.sin(v.y * 2.7 + 2) * Math.sin(v.z * 3.7) * 0.34 + Math.sin(v.x * 8.3 + v.y * 6.1) * Math.sin(v.z * 7.9 + 1) * 0.1;
    v.multiplyScalar(1 + b); v.x *= 1.3; v.z *= 0.85;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  const n = Math.round(1500 * many), g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', pos);
  const put = new Float32Array(n * 4), spin = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const r = 0.98 + (R() + R() + R() - 1.5) * 0.34;
    put.set([R() * Math.PI * 2, r, (R() + R() - 1) * 0.055, 0.0025 + Math.pow(R(), 7) * 0.026], i * 4);
    onBall(R, v);
    spin.set([v.x, v.y, v.z, (0.15 + R() * 0.7) * (R() > 0.5 ? 1 : -1)], i * 4);
  }
  g.setAttribute('put', new THREE.InstancedBufferAttribute(put, 4));
  g.setAttribute('spin', new THREE.InstancedBufferAttribute(spin, 4));
  g.instanceCount = n;
  const belt = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: true, depthTest: true,
    vertexShader: `
      uniform float time; attribute vec4 put, spin; varying vec3 vW, vO; varying float vD, vTone;
      vec3 about(vec3 p, vec3 k, float a) { float c = cos(a), s = sin(a); return p * c + cross(k, p) * s + k * dot(k, p) * (1.0 - c); }
      void main() {
        float a = put.x + time * 0.045 / pow(put.y, 1.5);
        vO = position;
        vec3 p = about(position, spin.xyz, spin.w * time + put.x * 9.0) * put.w + vec3(cos(a) * put.y, put.z, sin(a) * put.y);
        vec4 w = modelMatrix * vec4(p, 1.0), e = viewMatrix * w;
        vW = w.xyz; vD = -e.z; vTone = fract(put.x * 13.7);
        gl_Position = projectionMatrix * e;
      }`,
    fragmentShader: `
      uniform float on; varying vec3 vW, vO; varying float vD, vTone;
      void main() {
        vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
        float grit = sin(vO.x * 21.0 + sin(vO.y * 17.0) * 2.0) * sin(vO.z * 19.0 + vO.y * 9.0);
        float l = max(dot(n, normalize(vec3(-0.62, 0.55, 0.55))), 0.0), back = max(dot(n, normalize(vec3(0.8, 0.1, -0.35))), 0.0);
        vec3 c = mix(vec3(0.40, 0.44, 0.52), vec3(0.62, 0.70, 0.82), vTone) * (0.86 + 0.14 * grit);
        c = c * (l * 1.15 + 0.035) + vec3(0.22, 0.46, 0.95) * back * 0.4;
        gl_FragColor = vec4(c * 0.86, on * smoothstep(2.0, 7.0, vD));
      }`
  }));
  belt.frustumCulled = false;
  belt.renderOrder = 1;
  const dust = stars(Math.round(26000 * many), (_, p) => {
    const a = R() * Math.PI * 2, r = 0.98 + (R() + R() + R() - 1.5) * 0.42;
    p.set(Math.cos(a) * r, (R() + R() - 1) * 0.03, Math.sin(a) * r);
    return [0.06 + R() * R() * 0.18, R() > 0.4 ? 0x9cc4ff : 0xe8f1ff, 0.5];
  }, 'p = turn(p, time * 0.045 / pow(length(p.xz), 1.5)); a = 0.7 + 0.3 * sin(time + r * 60.0);', uniforms, R);
  return [dust, belt];
};

const SUN = (hot: string, cool: string) => `
  uniform float on, time; varying vec2 vP;
  float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
    return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
  float boil(vec3 p) { p += (n3(p * 0.7) - 0.5) * 1.6; return 1.0 - 2.6 * abs(n3(p) - 0.5); }
  void main() {
    float r = length(vP); if (r > 1.0) discard;
    vec3 n = vec3(vP, sqrt(1.0 - r * r));
    // boiling cells of three sizes, with dark lanes between them
    float heat = 0.66 + 0.34 * boil(n * 3.2 + time * 0.03) + 0.26 * boil(n * 8.5 - time * 0.05) + 0.14 * boil(n * 19.0 + time * 0.08);
    vec3 c = mix(${cool}, ${hot}, smoothstep(0.6, 1.35, heat)) * (0.5 + 0.62 * heat);
    gl_FragColor = vec4(c * (0.2 + 0.86 * pow(n.z, 0.6)), on * smoothstep(1.0, 0.965, r));
  }`;
const food: PlaceMaker = ({ u, on, sky, many }) => {
  const R = seeded(612), uniforms = { ...u, on, map: { value: sky } };
  const pair = new THREE.Group();
  const sun = (size: number, x: number, hot: string, cool: string, halo: number) => {
    const s = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader: FACING, fragmentShader: SUN(hot, cool), transparent: true, depthWrite: false, depthTest: false }));
    face.renderOrder = -1;
    face.frustumCulled = false;
    const crown = sheet(9, 9, FACING, `
      uniform sampler2D map; uniform float on, time; uniform vec3 tint; varying vec2 vP;
      void main() {
        float r = length(vP); float ray = dot(texture2D(map, vec2(atan(vP.y, vP.x) * 0.3183 + 0.5, 0.35 + time * 0.002)).rgb, vec3(0.75));
        float g = exp(-max(r - 0.9, 0.0) * 1.9) * (0.45 + 0.55 * ray) * smoothstep(4.4, 1.2, r) + exp(-max(r - 0.97, 0.0) * 14.0) * 0.6;
        gl_FragColor = vec4(tint * g * on, 1.0);
      }`, { ...uniforms, tint: { value: new THREE.Color().setHex(halo, THREE.LinearSRGBColorSpace) } }, -5);
    s.add(crown, face);
    s.scale.setScalar(size);
    s.position.x = x;
    pair.add(s);
  };
  sun(0.19, -0.8, 'vec3(1.0, 0.80, 0.46)', 'vec3(0.86, 0.30, 0.07)', 0xff9a4a);
  sun(0.075, 0.84, 'vec3(0.95, 0.98, 1.0)', 'vec3(0.46, 0.66, 1.0)', 0x8fb8ff);
  // the stream: out of the big sun's near side, round and into the small one's disc
  const stream = stars(Math.round(26000 * many), () => [0.2 + R() * 1.1, R() > 0.5 ? 0xffb066 : 0xffe0b4, 0.6], `
    float f = fract(r + time * 0.045), w = fract(sin(r * 917.1) * 43758.5), h = fract(sin(r * 373.7) * 24634.6);
    if (w > 0.45) { float t = f * f * (3.0 - 2.0 * f); p = vec3(mix(-0.62, 0.76, t), sin(t * 3.1416) * 0.2, sin(t * 3.1416) * 0.2); p += (vec3(h, fract(sin(r * 531.3) * 35412.1), fract(sin(r * 719.9) * 28111.3)) - 0.5) * mix(0.08, 0.02, t); }
    else { float q = r * 620.0 + time * 0.9 / (0.4 + h); float d = 0.095 + h * 0.11; p = vec3(0.84 + cos(q) * d, sin(q) * d * 0.12, sin(q) * d); }
    a = 0.55 + 0.45 * sin(f * 3.1416);`, uniforms, R);
  pair.add(stream);

  return [pair];
};

const mypass: PlaceMaker = ({ u, on, many }) => {
  const R = seeded(1764), uniforms = { ...u, on };
  const swarmed = stars(Math.round(40000 * many), (i, p) => {
    const r = Math.min(1.7, 0.2 * Math.pow(1 / Math.pow(Math.max(R(), 0.004), 0.62) - 0.98, 0.72));
    onBall(R, p).multiplyScalar(r);
    const big = i % 140 === 0;
    return [big ? 0.9 + R() * 0.6 : 0.09 + R() * R() * 0.34, big ? (R() > 0.4 ? 0xffc890 : 0x9fc0ff) : R() > 0.45 ? 0xffe9c9 : R() > 0.4 ? 0xbcd2ff : 0xffffff, big ? 1 : 0.95];
  }, 'p = turn(p, time * (0.022 + r * 0.02)); a = 0.72 + 0.28 * sin(time * (0.6 + r * 1.4) + r * 80.0);', uniforms, R);
  return [glow(0xffe2b8, 2.6, uniforms, 0.45), swarmed];
};

const certificate: PlaceMaker = ({ u, on, sky, many }) => {
  const R = seeded(2027), uniforms = { ...u, on, map: { value: sky } };
  const disc = sheet(2.5, 2.5, FLAT, `
    uniform sampler2D map; uniform float on, time; varying vec2 vP;
    void main() {
      float r = length(vP); if (r > 1.24) discard;
      float t = time * 0.03 / (0.3 + r), c = cos(t), s = sin(t); vec2 q = mat2(c, -s, s, c) * vP;
      float n = dot(texture2D(map, q * 0.3 + 0.5).rgb, vec3(0.75)), grain = dot(texture2D(map, q.yx * 1.1 + 0.2).rgb, vec3(0.75));
      float w = r + (n - 0.35) * 0.02;
      float gaps = (1.0 - 0.9 * exp(-pow((w - 0.40) * 34.0, 2.0))) * (1.0 - 0.85 * exp(-pow((w - 0.63) * 26.0, 2.0))) * (1.0 - 0.8 * exp(-pow((w - 0.86) * 40.0, 2.0)));
      float fine = 0.9 + 0.1 * sin(w * 88.0) * smoothstep(0.1, 0.3, r);
      float d = (exp(-r * 2.4) * 1.1 + 0.1) * gaps * fine * (0.45 + grain * 1.1) * smoothstep(1.2, 0.85, r) * smoothstep(0.03, 0.09, r);
      vec3 k = mix(vec3(1.0, 0.86, 0.58), vec3(0.80, 0.36, 0.16), smoothstep(0.05, 0.75, r));
      gl_FragColor = vec4(k * d * on, 1.0);
    }`, uniforms);
  disc.rotation.x = -Math.PI / 2;
  const dust = stars(Math.round(17000 * many), (_, p) => {
    const a = R() * Math.PI * 2, r = 0.1 + Math.pow(R(), 0.8) * 1.05;
    p.set(Math.cos(a) * r, (R() + R() - 1) * 0.02 * (0.4 + r), Math.sin(a) * r);
    return [0.06 + R() * R() * 0.22, R() > 0.4 ? 0xffd49a : 0xfff2dc, 0.5 * (1.15 - r)];
  }, 'p = turn(p, time * 0.03 / (0.3 + length(p.xz))); a = 0.7 + 0.3 * sin(time + r * 60.0);', uniforms, R);
  return [disc, dust, glow(0xffe0a8, 1.1, uniforms, 0.95)];
};

export const PLACES: Record<PlaceKey, PlaceMaker> = { supernova, nebula, bigbang, orbit, food, mypass, certificate };
/** Size against the screen, tilt (x, z), and where its middle sits (across, up; in screens). */
export const STAND: Record<PlaceKey, { size: number; tilt: [number, number]; at: [number, number]; up?: number; wide?: number }> = {   // `up`, `wide`: on a phone
  supernova: { size: 0.5, tilt: [0.18, 0.2], at: [0.03, 0] },
  nebula: { size: 0.62, tilt: [0, 0], at: [0, 0] },
  bigbang: { size: 0.72, tilt: [0.25, 0.15], at: [0.03, 0] },
  orbit: { size: 0.74, tilt: [0.3, -0.24], at: [0.03, -0.02] },
  food: { size: 0.98, tilt: [0.16, -0.1], at: [0, 0.16], up: 0.33, wide: 0.5 },
  mypass: { size: 0.62, tilt: [0.1, 0], at: [0, 0.1] },
  certificate: { size: 0.66, tilt: [0.5, -0.26], at: [0, 0.08] }
};
