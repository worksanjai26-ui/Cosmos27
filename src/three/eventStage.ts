/* ------------------------------------------------------------------ *
 *  The studio the event scenes are shown in: one renderer for the whole page
 *  (a browser only allows a few WebGL contexts), studio lighting, a plinth,
 *  soft shadows and the camera. Loaded only when an event's scene is about to
 *  be seen, so three.js costs nothing before that.
 *
 *  Quality follows the site's device tier (the tier-low / mid / high class):
 *    low   no shadow maps (a soft contact shadow instead), 30 fps
 *    mid   shadows
 *    high  sharper shadows
 *  The tier is a guess (it calls every phone "low"), so a device with enough cores starts at mid, and any device
 *  that cannot keep up sheds shadows first and then pixels, by measurement.
 *  Reduced motion shows one still frame, which can be turned by hand and plays for a while when tapped.
 * ------------------------------------------------------------------ */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { canvasTexture, disposeTree, keepShaders, metal, smooth, Tier, EventScene } from './kit';
import { SCENES } from './scenes';
import { restMoment } from '../pageSwitch';

const tierNow = (): Tier => {
  const c = document.documentElement.classList;
  if (c.contains('tier-low')) return (navigator.hardwareConcurrency || 4) >= 6 ? 'mid' : 'low';
  return c.contains('tier-mid') ? 'mid' : 'high';
};
const isPhone = () => window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;

type Studio = {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  key: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
};

let studio: Studio | null | undefined;   // null: this device cannot show WebGL

function makeStudio(tier: Tier): Studio | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: tier === 'high' ? 'high-performance' : 'default' });
  } catch {
    return null;
  }
  renderer.debug.checkShaderErrors = false;   // asking for errors makes the page wait for the graphics card
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = tier !== 'low';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'ev3d-canvas';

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
function plinth(radius: number, accent: THREE.Color, tier: Tier) {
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

/** `shown` (mountEventStage) runs once the scene is on screen: its shaders are compiled in the background first. */
export type StageHandle = { setVisible: (on: boolean) => void; alive: () => boolean; dispose: () => void };

let current: StageHandle | null = null;

// The scenes built so far, kept with what the graphics card holds of them, so coming back to one costs nothing.
type Built = { item: EventScene; stand: ReturnType<typeof plinth> };
const built = new Map<string, Built>();
const KEEP = 14;                                // every scene there is; a weak phone keeps fewer
const drop = (b: Built) => { disposeTree(b.stand.group); disposeTree(b.item.root); };

/** Builds the scenes a page opens with once, out of sight, so opening that page finds their shaders ready. */
export async function warmStages(list: [id: string, accent: string][]) {
  for (const [id, accent] of list) {
    await restMoment();
    if (current) return;                       // one is on screen already: leave it alone
    if (studio === undefined) { studio = makeStudio(tierNow()); await restMoment(); if (current) return; }
    const box = document.createElement('div');
    await new Promise<void>((done) => { const h = mountEventStage(box, id, accent, done, true); if (!h) done(); else setTimeout(done, 5000); });
    if (current && box.contains(studio?.renderer.domElement ?? null)) current.dispose();
  }
}

export function mountEventStage(host: HTMLElement, eventId: string, accentHex: string, shown: () => void, warming = false): StageHandle | null {
  const build = SCENES[eventId];
  if (!build) return null;
  const tier = tierNow();
  if (studio === undefined) studio = makeStudio(tier);
  if (!studio) return null;
  const { renderer, scene, camera, key, rim } = studio;
  if (renderer.getContext().isContextLost()) return null;
  current?.dispose();

  const accent = new THREE.Color(accentHex);
  rim.color.copy(accent).lerp(new THREE.Color(0xffffff), 0.35);

  const name = eventId + accentHex;
  let made = built.get(name);
  if (!made) {
    try {
      const item = build({ accent, tier });
      const stand = plinth(item.view.stand || item.view.radius * 1.02, accent, tier);
      stand.group.visible = item.view.stand !== 0;
      made = { item, stand };
    } catch (e) {
      console.error(`Could not build the ${eventId} scene`, e);
      return null;
    }
  }
  built.delete(name); built.set(name, made);    // the latest one last
  const { item, stand } = made;
  scene.add(stand.group, item.root);
  stand.softShadow(tier === 'low');
  key.shadow.intensity = 1;
  key.shadow.autoUpdate = true;

  const canvas = renderer.domElement;

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = isPhone();
  let ratio = Math.min(window.devicePixelRatio || 1, tier === 'high' || phone ? 2 : tier === 'mid' ? 1.5 : 1.25);
  const frameGap = tier === 'low' ? 1000 / 31 : 0;
  const target = new THREE.Vector3(...item.view.target);

  let visible = true, alive = true, ready = false, raf = 0, last = 0, clock = 0, slow = 0, frames = 0;
  let yaw = 0, pitch = 0, dragging = false, px = 0, py = 0;
  let spinX = 0, pulse = 0, moved = 0, touchEnds = 0, playUntil = 0, scrolled = 0;
  const pointer = new THREE.Vector2();
  let hovering = false;
  const ray = new THREE.Raycaster();

  const draw = (time: number) => {
    // a short glide in: the camera starts a little further out and to the side, then settles
    const frozen = still && !playUntil;
    const intro = still ? 1 : smooth(time / 1.5);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    // as close as the stand allows: its height decides on a wide stage, its width on a phone's
    const R = item.view.radius;
    const distance = Math.max((R * 0.88) / Math.sin(Math.atan(tan)), (R * 1.04) / (tan * camera.aspect)) * (1.28 - 0.28 * intro) * (1 - pulse * 0.05);
    const sway = frozen ? 0 : Math.sin(time * 0.34) * (item.view.sway ?? 0.22) * 1.25;
    // the camera leans as the page scrolls past, so the scene has depth even without a finger on it
    if (!frozen) {
      const box = canvas.getBoundingClientRect();
      const lean = THREE.MathUtils.clamp((box.top + box.height / 2) / window.innerHeight - 0.5, -0.6, 0.6);
      scrolled += (lean - scrolled) * 0.12;
    }
    const a = item.view.yaw + sway + yaw + (1 - intro) * -0.9 + scrolled * 0.35;
    const b = THREE.MathUtils.clamp(item.view.pitch + pitch + scrolled * 0.28 + (frozen ? 0 : Math.sin(time * 0.23) * 0.04), 0.04, 1.25);
    // the pieces rise onto the stand, and the coloured light travels round them so the metal keeps catching it
    const rise = still ? 1 : 1 - Math.pow(1 - THREE.MathUtils.clamp(time / 1.1, 0, 1), 3);
    item.root.scale.setScalar(0.82 + 0.18 * rise);
    item.root.position.y = (rise - 1) * 0.12;
    stand.runner.rotation.y = -time * 0.9;
    stand.glow(pulse * 1.4);
    if (!frozen) rim.position.set(Math.sin(time * 0.5) * 3.4, 2.2, -3 + Math.cos(time * 0.5) * 0.8);
    else rim.position.set(3, 2.2, -3);
    camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(distance).add(target);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    if (hovering) ray.setFromCamera(pointer, camera);
    item.update({ t: still ? (item.stillAt ?? 2) + time : time, ray: hovering ? ray : null });
    renderer.render(scene, camera);
  };

  const size = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h || !ready) return;
    // giving a canvas its size again makes the browser build it again, even when nothing changed
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    const was = renderer.getSize(new THREE.Vector2());
    if (was.x !== w || was.y !== h) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw(clock);
  };

  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = last ? now - last : 16;
    if (dt < frameGap) return;
    last = now;
    clock += Math.min(dt, 100) / 1000;
    if (!dragging) {
      // a flick keeps turning and slows down; then the view eases back to its place
      yaw += spinX; spinX *= 0.95;
      if (Math.abs(spinX) < 0.002) { yaw *= 0.985; pitch *= 0.985; }
    }
    pulse *= 0.94;
    if (touchEnds && now > touchEnds) { touchEnds = 0; hovering = false; }
    if (playUntil && now > playUntil && !dragging) { playUntil = 0; clock = 0; yaw = pitch = spinX = 0; draw(clock); run(); return; }
    draw(clock);
    // sustained slow frames: drop the shadows, then render fewer pixels, rather than stutter
    if (dt > Math.max(30, frameGap * 1.5) && dt < 400) slow++;
    if (++frames >= 60) {
      if (slow > 30) {
        // (switched off this way the materials need no recompiling, which would itself stall the page)
        if (key.castShadow && key.shadow.intensity) { key.shadow.intensity = 0; key.shadow.autoUpdate = false; stand.softShadow(); }
        else if (ratio > 1) { ratio = Math.max(1, ratio - 0.35); size(); }
      }
      frames = slow = 0;
    }
  };

  const run = () => {
    const should = alive && ready && visible && !document.hidden && (!still || !!playUntil);
    if (should && !raf) { last = 0; raf = requestAnimationFrame(loop); }
    if (!should && raf) { cancelAnimationFrame(raf); raf = 0; }
  };

  const point = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1);
    hovering = true;
    touchEnds = 0;
  };
  const onDown = (e: PointerEvent) => {
    dragging = true; px = e.clientX; py = e.clientY; moved = 0; spinX = 0;
    canvas.setPointerCapture?.(e.pointerId);
    point(e);
  };
  const onMove = (e: PointerEvent) => {
    point(e);
    if (dragging) {
      const dx = (e.clientX - px) * 0.01;
      yaw -= dx;
      spinX = THREE.MathUtils.clamp(-dx * 0.6 + spinX * 0.4, -0.12, 0.12);
      moved += Math.abs(e.clientX - px) + Math.abs(e.clientY - py);
      pitch = THREE.MathUtils.clamp(pitch + (e.clientY - py) * 0.006, -0.35, 0.6);
      px = e.clientX; py = e.clientY;
      if (still && !playUntil && ready) draw(clock);
    }
  };
  const onUp = (e: PointerEvent) => {
    if (dragging && e.type === 'pointerup' && moved < 8) {
      pulse = 1;                                                     // a tap: the scene answers with light
      if (still) { playUntil = performance.now() + 9000; run(); }    // and plays, for a visitor who prefers stillness
    }
    dragging = false;
    // a finger leaves no pointer behind, so what it touched stays picked out for a moment
    if (e.pointerType !== 'mouse') touchEnds = performance.now() + 1400;
  };
  const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse') hovering = false; };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointerleave', onLeave);
  document.addEventListener('visibilitychange', run);
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(size);
  observer?.observe(host);

  // the camera's place does not matter for compiling; the scene is built and lit as it will be drawn
  const compiled = renderer.compileAsync(scene, camera).then(() => {
    if (!alive) return;
    ready = true;
    keepShaders(renderer);
    host.appendChild(canvas);
    if (warming) { draw(0); keepShaders(renderer); shown(); return; }   // one picture nobody sees: shadows and textures too
    size();
    keepShaders(renderer);
    run();
    shown();
  });

  const handle: StageHandle = {
    setVisible: (on) => { visible = on; run(); },
    alive: () => alive,
    dispose: () => {
      if (!alive) return;
      alive = false;
      run();
      observer?.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', run);
      scene.remove(stand.group, item.root);
      compiled.finally(() => {                  // not while still compiling
        const most = tier === 'low' ? 3 : KEEP;
        for (const [key, b] of built) { if (built.size <= most) break; if (b.item.root.parent) continue; built.delete(key); drop(b); }
      });
      if (canvas.parentNode === host) host.removeChild(canvas);
      if (current === handle) current = null;
    }
  };
  current = handle;
  return handle;
}
