/* What the places in space are made of: swarms of points, sheets of light and glows (places.ts, lives.ts). */
import * as THREE from 'three';

export type PlaceKey = 'supernova' | 'nebula' | 'bigbang' | 'orbit' | 'food' | 'mypass' | 'certificate';
export type Shared = { time: { value: number }; px: { value: number } };
export type Uniforms = Record<string, { value: unknown }>;
/** `many`: how much the device can draw, 0.2 (weak) to 1. `sky`: the painted clouds, used as a source of noise. */
export type PlaceMaker = (o: { u: Shared; on: { value: number }; sky: THREE.Texture; many: number; photo?: THREE.Texture | null }) => THREE.Object3D[];
/** A place that tells a story moves with its age, the seconds since the visitor arrived: an object's `userData.step`. */
export type Step = (age: number) => void;

export const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export const add = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false } as const;

const DOT = `
  varying vec3 vC; varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = exp(-d * d * 5.0) * smoothstep(1.0, 0.7, d);
    gl_FragColor = vec4(vC * a * vA, 1.0);
  }`;
// `move` bends the position p of one point (r: its own random number), sets its light a and colours it with tint
const swarm = (move: string) => `
  uniform float time, px, on; attribute vec3 color; attribute float size, seed; varying vec3 vC; varying float vA;
  vec3 turn(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c); }
  void main() {
    vec3 p = position, tint = vec3(1.0); float r = seed, a = 1.0;
    ${move}
    vec4 v = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * v;
    float z = size * px * 62.0 / max(-v.z, 1.0);
    gl_PointSize = clamp(z, 2.3 * px, 26.0 * px);
    vA = on * a * min(1.0, 0.8 + 0.2 * z / (2.3 * px)) * smoothstep(1.0, 8.0, -v.z); vC = color * tint;
  }`;

export type Put = (i: number, p: THREE.Vector3) => [size: number, hex: number, light: number, seed?: number];
export function stars(n: number, put: Put, move: string, uniforms: Uniforms, R: () => number) {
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

export const FLAT = 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// always turned to the eye: `at` its middle, position.xy its size
export const FACING = 'varying vec2 vP; void main() { vP = position.xy; vec4 v = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); v.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * v; }';
export const sheet = (w: number, h: number, vertexShader: string, fragmentShader: string, uniforms: Uniforms, order = -4) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, ...add }));
  m.renderOrder = order;
  m.frustumCulled = false;
  return m;
};
export const glow = (hex: number, size: number, uniforms: Uniforms, power = 1) => sheet(size, size, FACING, `
  uniform float on; uniform vec3 tint; varying vec2 vP;
  void main() { float r = length(vP) / ${(size / 2).toFixed(3)}; float g = (exp(-r * r * 30.0) + 0.28 * exp(-r * 6.0)) * smoothstep(1.0, 0.35, r); gl_FragColor = vec4(tint * g * on * ${power.toFixed(2)}, 1.0); }`,
{ ...uniforms, tint: { value: new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace) } }, -5);

export const onBall = (R: () => number, p: THREE.Vector3) => { const y = R() * 2 - 1, a = R() * Math.PI * 2, k = Math.sqrt(1 - y * y); return p.set(Math.cos(a) * k, y, Math.sin(a) * k); };
