/* The studio every event scene is shown in: the renderer, its light and the round stand. Used on the page (eventStage.ts)
   and in the light stage's own thread (liteStageWorker.ts), so it touches nothing of the page. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { canvasTexture, disposeTree, metal, Tier } from './kit';

export type Studio = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  key: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
};

export function makeStudio(tier: Tier, canvas?: OffscreenCanvas): Studio | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ ...(canvas ? { canvas: canvas as unknown as HTMLCanvasElement } : {}), alpha: true, antialias: true, powerPreference: tier === 'high' ? 'high-performance' : 'default' });
  } catch {
    return null;
  }
  renderer.debug.checkShaderErrors = false;   // asking for errors makes the page wait for the graphics card
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = tier !== 'low';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (!canvas) renderer.domElement.className = 'ev3d-canvas';

  const scene = new THREE.Scene();
  const lightRoom = () => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    pmrem.dispose();
    disposeTree(room);
  };
  lightRoom();
  scene.environmentIntensity = 0.55;
  // a phone may throw the graphics memory away while the page is in the background: the reflections are remade
  renderer.domElement.addEventListener('webglcontextrestored', () => setTimeout(lightRoom));

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

  const key = new THREE.DirectionalLight(0xfff1e0, 2.3);
  key.position.set(-2.6, 4.2, 3);
  key.castShadow = tier !== 'low';
  const size = tier === 'high' ? 2048 : 1024;
  key.shadow.mapSize.set(size, size);
  Object.assign(key.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 12 });
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;

  const rim = new THREE.DirectionalLight(0xffffff, 1.7);
  rim.position.set(3, 2.2, -3);

  scene.add(key, rim, new THREE.HemisphereLight(0xb9c6ff, 0x14121c, 0.35));
  return { renderer, scene, camera, key, rim };
}

/** The round stand every scene sits on, with a thin ring in the arena's colour. */
export function plinth(radius: number, accent: THREE.Color, tier: Tier) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.02, 0.14, 96), new THREE.MeshStandardMaterial({ color: 0x151824, roughness: 0.62, metalness: 0.45 }));
  top.position.y = -0.07;
  top.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.004, 0.011, 8, 128), metal(accent, 0.25));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.004;
  g.add(top, ring);
  // a light running round the edge: three arcs, each fainter, make its tail
  const runner = new THREE.Group();
  const glows = [[0.16, 0.95], [0.3, 0.45], [0.5, 0.18]].map(([arc, opacity], i) => {
    const mat = new THREE.MeshBasicMaterial({ color: accent.clone().lerp(new THREE.Color(0xffffff), 0.65 - i * 0.2), transparent: true, opacity, depthWrite: false });
    const m = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.004, 0.0135, 8, 28, arc), mat);
    m.rotation.set(Math.PI / 2, 0, [0, 0.16, 0.46][i]);
    runner.add(m);
    return { mat, opacity };
  });
  runner.position.y = -0.004;
  g.add(runner);
  const blobs: THREE.Object3D[] = [];
  {
    const soft = canvasTexture(128, 128, (c, w) => {
      const s = c.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2);
      s.addColorStop(0, 'rgba(0,0,0,.6)');
      s.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = s;
      c.fillRect(0, 0, w, w);
    }).texture;
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(radius * 1.7, radius * 1.4), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.003;
    blob.visible = tier === 'low';
    blobs.push(blob);
    g.add(blob);
  }
  return {
    group: g,
    runner,
    softShadow: (on = true) => blobs.forEach((b) => { b.visible = on; }),
    glow: (pulse: number) => glows.forEach((k) => { k.mat.opacity = Math.min(1, k.opacity * (0.8 + pulse)); })
  };
}

/** How far the camera stands: as close as the stand allows. Its height decides on a wide stage, its width on a phone's. */
export const reach = (camera: THREE.PerspectiveCamera, radius: number) => {
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  return Math.max((radius * 0.88) / Math.sin(Math.atan(tan)), (radius * 1.04) / (tan * camera.aspect));
};
