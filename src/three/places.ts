/* ------------------------------------------------------------------ *
 *  Where each page is in space (the home page's galaxy is in space.ts):
 *  - supernova, nebula, bigbang and orbit's planets move by the clock: lives.ts
 *  - orbit        planets circling a star (lives.ts), and here the belt of tumbling rock and ice outside them
 *  - food         two suns circling each other, one drawing a stream of fire from the other
 *  - mypass       a globular cluster: a swarm of old stars packed round a bright heart
 *  - certificate  a star being born in a turning disc of gold dust
 *  Every place is one unit in radius; space.ts puts it at the right size and distance, and fades it with `on`.
 * ------------------------------------------------------------------ */
import * as THREE from 'three';

import { add, FACING, FLAT, glow, onBall, seeded, sheet, stars, type PlaceKey, type PlaceMaker } from './placeKit';
import { bigbang, nebula, orbitSystem, supernova } from './lives';
export type { PlaceKey } from './placeKit';

const orbit: PlaceMaker = (o) => orbitSystem(o, belt(o));
const belt: PlaceMaker = ({ u, on, many }) => {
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
  const rocks = new THREE.Mesh(g, new THREE.ShaderMaterial({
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
  rocks.frustumCulled = false;
  rocks.renderOrder = 1;
  const dust = stars(Math.round(26000 * many), (_, p) => {
    const a = R() * Math.PI * 2, r = 0.98 + (R() + R() + R() - 1.5) * 0.42;
    p.set(Math.cos(a) * r, (R() + R() - 1) * 0.03, Math.sin(a) * r);
    return [0.06 + R() * R() * 0.18, R() > 0.4 ? 0x9cc4ff : 0xe8f1ff, 0.5];
  }, 'p = turn(p, time * 0.045 / pow(length(p.xz), 1.5)); a = 0.7 + 0.3 * sin(time + r * 60.0);', uniforms, R);
  return [dust, rocks];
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
