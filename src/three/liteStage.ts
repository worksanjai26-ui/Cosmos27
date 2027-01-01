/* The page's side of the light event stage (liteStageWorker.ts): one canvas and one thread for the whole visit, handed from
   event to event. `touch`: the scene can be turned by hand (phones with power to spare); otherwise it only plays. */
import type { LiteAnswer, LiteWord } from './liteStageWorker';

export const canLite = () => typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype;
export type LiteHandle = { setVisible: (on: boolean) => void; dispose: () => void };

let worker: Worker | null = null, canvas: HTMLCanvasElement | null = null, broken = false, count = 0;
let hear: (a: LiteAnswer) => void = () => {};
const say = (m: LiteWord, move: Transferable[] = []) => worker?.postMessage(m, move);
const give = () => { broken = true; worker?.terminate(); worker = null; canvas?.remove(); hear({ k: 'none' }); };

/** Null where it cannot be drawn: the picture stays. `shown` runs once the scene is up. */
export function mountLiteStage(host: HTMLElement, scene: string, accent: string, touch: boolean, shown: () => void, gone: () => void): LiteHandle | null {
  if (broken || !canLite() || !host.clientWidth) return null;
  if (!worker) {
    worker = new Worker(new URL('./liteStageWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<LiteAnswer>) => { if (e.data.k === 'none') give(); else hear(e.data); };
    worker.onerror = give;
    canvas = document.createElement('canvas');
    canvas.className = 'ev3d-canvas';
    const off = canvas.transferControlToOffscreen();
    say({ k: 'canvas', canvas: off }, [off]);
  }
  const id = ++count, el = canvas!;
  let visible = true, alive = true;
  const run = () => { if (id === count) say({ k: 'run', on: alive && visible && !document.hidden }); };
  hear = (a) => {
    if (!alive) return;
    if (a.k === 'none') { gone(); return; }
    if (a.id !== id) return;
    el.style.pointerEvents = touch ? '' : 'none';
    host.appendChild(el);
    shown();
  };
  say({ k: 'open', id, scene, accent, w: host.clientWidth, h: host.clientHeight, dpr: window.devicePixelRatio || 1 });
  run();

  let told = 0, px = 0, py = 0, finger = -1;
  const onScroll = () => { const t = performance.now(); if (visible && t - told > 70) { told = t; say({ k: 'scroll' }); } };
  const down = (e: PointerEvent) => { finger = e.pointerId; px = e.clientX; py = e.clientY; el.setPointerCapture?.(e.pointerId); say({ k: 'hold', on: true }); };
  const move = (e: PointerEvent) => { if (e.pointerId !== finger) return; say({ k: 'turn', dx: e.clientX - px, dy: e.clientY - py }); px = e.clientX; py = e.clientY; };
  const up = (e: PointerEvent) => { if (e.pointerId === finger) { finger = -1; say({ k: 'hold', on: false }); } };
  const sizes = new ResizeObserver(() => { if (host.clientWidth && id === count) say({ k: 'size', w: host.clientWidth, h: host.clientHeight }); });
  sizes.observe(host);
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', run);
  if (touch) { el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }
  return {
    setVisible: (on) => { visible = on; run(); },
    dispose: () => {
      if (!alive) return;
      alive = false; run();
      sizes.disconnect();
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', run);
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      if (el.parentNode === host) host.removeChild(el);
    }
  };
}
