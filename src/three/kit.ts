/* ------------------------------------------------------------------ *
 *  Shared building blocks for the event scenes (src/three/scenes):
 *  materials, bevelled solids, rods, canvas textures and easing.
 *  Everything is made in code, so the scenes download no model files.
 * ------------------------------------------------------------------ */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type Tier = 'low' | 'mid' | 'high';

export type SceneContext = { accent: THREE.Color; tier: Tier };

export type SceneFrame = {
  t: number;                       // seconds since the scene was shown
  ray: THREE.Raycaster | null;     // under the pointer, or null when the pointer is elsewhere
};

export type EventScene = {
  root: THREE.Group;
  /** how the camera frames the scene; yaw / pitch in radians */
  view: { target: [number, number, number]; radius: number; yaw: number; pitch: number; sway?: number; /** radius of the stand; 0 for none */ stand?: number };
  update: (frame: SceneFrame) => void;
  /** the moment shown when the visitor prefers reduced motion */
  stillAt?: number;
};

export type SceneBuilder = (ctx: SceneContext) => EventScene;

type V3 = [number, number, number];
type Place = { at?: V3; rot?: V3; parent?: THREE.Object3D; cast?: boolean; receive?: boolean };

export const std = (color: THREE.ColorRepresentation, opts: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...opts });

export const metal = (color: THREE.ColorRepresentation, roughness = 0.32) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.9 });

export const lacquer = (color: THREE.ColorRepresentation, opts: THREE.MeshPhysicalMaterialParameters = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.18, ...opts });

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, { at, rot, parent, cast = true, receive = true }: Place = {}) {
  const m = new THREE.Mesh(geometry, material);
  if (at) m.position.set(...at);
  if (rot) m.rotation.set(...rot);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent?.add(m);
  return m;
}

export function group(parent?: THREE.Object3D, at?: V3, rot?: V3) {
  const g = new THREE.Group();
  if (at) g.position.set(...at);
  if (rot) g.rotation.set(...rot);
  parent?.add(g);
  return g;
}

/** A box with bevelled edges: the bevel is what catches the light and stops things looking like blocks. */
export const block = (w: number, h: number, d: number, radius: number, material: THREE.Material, place?: Place) =>
  mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2, h / 2, d / 2)), material, place);

export const cylinder = (rTop: number, rBottom: number, h: number, material: THREE.Material, place?: Place, segments = 40) =>
  mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), material, place);

/** A round bar from one point to another. */
export function rod(from: V3, to: V3, radius: number, material: THREE.Material, parent: THREE.Object3D, segments = 14) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const m = mesh(new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), segments), material, { parent });
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return m;
}

export type Painter = (g: CanvasRenderingContext2D, w: number, h: number) => void;

/** A texture painted with the 2D canvas. `paint` redraws it (for screens that change). */
export function canvasTexture(w: number, h: number, draw: Painter) {
  // (in a thread of its own there is no page to make one)
  const canvas = (typeof document === 'undefined' ? new OffscreenCanvas(w, h) : document.createElement('canvas')) as HTMLCanvasElement;
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  draw(g, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return {
    texture,
    paint: (next: Painter) => {
      g.clearRect(0, 0, w, h);
      next(g, w, h);
      texture.needsUpdate = true;
    }
  };
}

/** A lit screen: shows its texture at full brightness, unaffected by the room's light. */
export const screenMaterial = (texture: THREE.Texture) => new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });

export function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 before `from`, 1 after `to`, eased between. */
export const span = (t: number, from: number, to: number) => smooth((t - from) / (to - from));

/** Wood grain, for the auction block, gavel and easels. */
export function woodTexture(base: string, grain: string, seed = 7) {
  const r = rng(seed);
  return canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = grain;
    for (let i = 0; i < 90; i++) {
      const y = r() * h, wave = 3 + r() * 9, phase = r() * 6.28;
      g.globalAlpha = 0.12 + r() * 0.35;
      g.lineWidth = 0.6 + r() * 3;
      g.beginPath();
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / 95 + phase) * wave);
      g.stroke();
    }
    g.globalAlpha = 1;
  }).texture;
}

/** Steam rising from a point: a few soft wisps, each drifting up, spreading and thinning. */
export function steam(parent: THREE.Object3D, count = 6, strength = 0.2) {
  const wisp = canvasTexture(64, 64, (g, w) => {
    const s = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    s.addColorStop(0, 'rgba(255,255,255,.75)');
    s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s;
    g.fillRect(0, 0, w, w);
  }).texture;
  const wisps = Array.from({ length: count }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wisp, transparent: true, opacity: 0, depthWrite: false }));
    parent.add(s);
    return s;
  });
  return (t: number) => wisps.forEach((s, i) => {
    const k = (t * 0.32 + i / count) % 1;
    s.position.set(Math.sin(t * 0.9 + i * 2 + k * 4) * 0.05 * k, k * 0.6, Math.cos(i * 3 + k * 3) * 0.03);
    s.scale.setScalar(0.12 + k * 0.24);
    s.material.opacity = Math.sin(k * Math.PI) * strength;
  });
}

/** Frees a scene's geometry, materials and textures. */
/** Keeps the finished shaders of a renderer for the life of the page. Otherwise three.js throws them away with the last
 *  object using them, and opening the same page again has to build them again. */
export function keepShaders(renderer: THREE.WebGLRenderer) {
  renderer.info.programs?.forEach((p) => {
    const held = p as unknown as { usedTimes: number; held?: boolean };
    if (!held.held) { held.held = true; held.usedTimes++; }
  });
}

export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const materials = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    materials.forEach((mat) => {
      Object.values(mat).forEach((v) => { if (v instanceof THREE.Texture) v.dispose(); });
      mat.dispose();
    });
    const light = o as THREE.SpotLight;
    if (light.isLight) light.shadow?.map?.dispose();
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  });
}
