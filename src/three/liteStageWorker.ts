/* The event scenes for low-end devices and phones, in a thread of their own (liteStage.ts is the page's side), so building
   and drawing one never holds up the page. The same scenes and light, without shadow maps, in fewer pixels and at most 30
   pictures a second; nothing is drawn while the page scrolls. A device that still cannot keep up gets fewer pixels, then
   fewer pictures, and in the end the scene simply stands still. */
import * as THREE from 'three';
import { disposeTree, keepShaders, type EventScene } from './kit';
import { makeStudio, plinth, reach, type Studio } from './studio';
import { SCENES } from './scenes';

export type LiteWord =
  | { k: 'canvas'; canvas: OffscreenCanvas }
  | { k: 'open'; id: number; scene: string; accent: string; w: number; h: number; dpr: number }
  | { k: 'size'; w: number; h: number } | { k: 'run'; on: boolean } | { k: 'scroll' }
  | { k: 'hold'; on: boolean } | { k: 'turn'; dx: number; dy: number };
export type LiteAnswer = { k: 'shown'; id: number } | { k: 'none' };

const port = self as unknown as { postMessage: (m: LiteAnswer) => void; onmessage: ((e: MessageEvent<LiteWord>) => void) | null };
type Shown = { name: string; item: EventScene; stand: ReturnType<typeof plinth> };
const MOST = 260000;   // pixels: a stage of 700 x 370
let studio: Studio | null = null, now: Shown | null = null;
const kept: Shown[] = [];
let id = 0, w = 1, h = 1, dpr = 1, on = false, ready = false, raf = 0, last = 0, clock = 1.5, resting = 0;
let gap = 31, sharp = 1, lag = 0, seen = 0, tired = false;
let yaw = 0, pitch = 0, spin = 0, held = false;

const draw = () => {
  if (!studio || !now) return;
  const { renderer, scene, camera, rim } = studio, { item, stand } = now, v = item.view, t = clock;
  const a = v.yaw + Math.sin(t * 0.34) * (v.sway ?? 0.22) * 1.25 + yaw, b = THREE.MathUtils.clamp(v.pitch + pitch + Math.sin(t * 0.23) * 0.04, 0.04, 1.25);
  stand.runner.rotation.y = -t * 0.9;
  rim.position.set(Math.sin(t * 0.5) * 3.4, 2.2, -3 + Math.cos(t * 0.5) * 0.8);
  camera.position.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(reach(camera, v.radius)).add(new THREE.Vector3(...v.target));
  camera.lookAt(...v.target);
  camera.updateMatrixWorld();
  item.update({ t, ray: null });
  renderer.render(scene, camera);
};
const size = () => {
  if (!studio) return;
  studio.renderer.setPixelRatio(Math.min(dpr, 1.5, Math.sqrt(MOST / (w * h))) * sharp);
  studio.renderer.setSize(w, h, false);
  studio.camera.aspect = w / h;
  studio.camera.updateProjectionMatrix();
};
const loop = (time: number) => {
  raf = requestAnimationFrame(loop);
  const dt = last ? time - last : 33;
  if (dt < gap || time < resting) return;
  last = time;
  clock += Math.min(dt, 100) / 1000;
  if (!held) { yaw += spin; spin *= 0.93; if (Math.abs(spin) < 0.002) { yaw *= 0.97; pitch *= 0.97; } }
  draw();
  if (dt > 900) return;   // it was away, not slow
  lag = lag ? lag * 0.9 + dt * 0.1 : dt;
  if (++seen < 24 || lag < gap + 26) return;
  seen = 0;
  if (sharp > 0.6) { sharp -= 0.2; size(); draw(); } else if (gap < 45) gap = 48; else if (lag > 150) { tired = true; run(); }
  lag = 0;
};
const run = () => {
  const go = on && ready && !tired;
  if (go && !raf) { last = lag = seen = 0; raf = requestAnimationFrame(loop); }
  if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
};
const open = async (m: Extract<LiteWord, { k: 'open' }>) => {
  id = m.id; ready = false; run();
  const build = SCENES[m.scene];
  if (!studio || !build || studio.renderer.getContext().isContextLost()) { port.postMessage({ k: 'none' }); return; }
  const { scene, camera, rim, renderer } = studio, accent = new THREE.Color(m.accent), name = m.scene + m.accent;
  if (now) scene.remove(now.stand.group, now.item.root);
  rim.color.copy(accent).lerp(new THREE.Color(0xffffff), 0.35);
  let next = kept.find((x) => x.name === name);
  if (!next) {
    const item = build({ accent, tier: 'low' }), stand = plinth(item.view.stand || item.view.radius * 1.02, accent, 'low');
    stand.group.visible = item.view.stand !== 0;
    stand.glow(0);
    kept.push(next = { name, item, stand });
  }
  now = next;
  scene.add(now.stand.group, now.item.root);
  clock = 1.5; yaw = pitch = spin = 0; held = false;
  w = m.w; h = m.h; dpr = m.dpr;
  size();
  await renderer.compileAsync(scene, camera);
  if (id !== m.id) return;   // another event was opened meanwhile
  keepShaders(renderer);
  draw();
  ready = true;
  port.postMessage({ k: 'shown', id });
  run();
  // the last two stay, so going back to one costs nothing
  while (kept.length > 2) { const i = kept.findIndex((x) => x !== now), [old] = kept.splice(i, 1); disposeTree(old.stand.group); disposeTree(old.item.root); }
};

port.onmessage = ({ data: m }) => {
  switch (m.k) {
    case 'canvas': studio = makeStudio('low', m.canvas); if (!studio) port.postMessage({ k: 'none' }); break;
    case 'open': open(m).catch(() => port.postMessage({ k: 'none' })); break;
    case 'size': w = m.w; h = m.h; if (ready) { size(); draw(); } break;
    case 'run': on = m.on; run(); break;
    case 'scroll': resting = performance.now() + 160; last = 0; break;
    case 'hold': held = m.on; break;
    case 'turn': {
      const dx = m.dx * 0.01;
      yaw -= dx; spin = THREE.MathUtils.clamp(-dx * 0.6 + spin * 0.4, -0.12, 0.12);
      pitch = THREE.MathUtils.clamp(pitch + m.dy * 0.006, -0.35, 0.6);
    }
  }
};
