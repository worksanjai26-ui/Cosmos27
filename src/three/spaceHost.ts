/* The page's side of space (space.ts): the canvas, and everything space has to know of the page. Space runs in a thread of
   its own wherever the browser can draw 3D from one, so building its places never holds up the page; elsewhere it runs
   here, and prepares things only in idle moments. */
import type { Answer, SpaceCore, SpaceScene, SpaceSetup, Word } from './space';
import { idleMoment, onPageSwitch, view } from '../pageSwitch';
import { FEEBLE, LITE } from '../phone';

export type SpaceHandle = { setScene: (scene: SpaceScene) => void; dispose: () => void };

// Only what can be asked for nothing: trying out a 3D canvas here held up the page for over a second on slow devices.
// Where the thread turns out to have no 3D, it answers 'none' and space runs here instead.
const canThread = () => typeof Worker !== 'undefined' && typeof createImageBitmap !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype;

export function mountSpace(host: HTMLElement, base: string, first: SpaceScene, tell: (a: Answer) => void): SpaceHandle {
  const root = document.documentElement;
  const low = root.classList.contains('tier-low'), phone = root.classList.contains('phone'), weak = phone || FEEBLE || (low && !root.classList.contains('live'));
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let kind = first, alive = true, worker: Worker | null = null, core: SpaceCore | null = null, canvas: HTMLCanvasElement, waiting: Word[] | null = null;
  const say = (w: Word) => { if (worker) worker.postMessage(w); else if (core) core.hear(w); else waiting?.push(w); };
  const setup = (): SpaceSetup => ({ lite: FEEBLE, low: low || phone || FEEBLE, weak, phone, still, base, first: kind, w: host.clientWidth, h: host.clientHeight, dpr: window.devicePixelRatio || 1, y: window.scrollY, vh: window.innerHeight });
  const answer = (a: Answer) => { if (alive) tell(a); };
  const newCanvas = () => { canvas?.remove(); canvas = document.createElement('canvas'); canvas.className = 'cz-space3d-canvas'; host.appendChild(canvas); };

  const here = async () => {
    worker?.terminate(); worker = null; waiting = [];
    newCanvas();
    const { createSpace } = await import('./space');
    if (!alive) return;
    core = createSpace(canvas, setup(), answer, idleMoment);
    if (!core) { answer('lost'); return; }
    if (document.hidden) say({ k: 'hidden', hidden: true });
    waiting.forEach(say); waiting = null;
    findMiddle();
  };

  newCanvas();
  if (canThread()) {
    const w = worker = new Worker(new URL('./spaceWorker.ts', import.meta.url), { type: 'module' });
    let up = false;
    w.onmessage = (e: MessageEvent<Answer | 'none'>) => { if (worker !== w) return; if (e.data === 'none') void here(); else { up = true; answer(e.data); } };
    w.onerror = () => { if (alive && !up && worker === w) void here(); };
    const off = canvas!.transferControlToOffscreen();
    w.postMessage({ canvas: off, setup: setup() }, [off]);
    if (document.hidden) say({ k: 'hidden', hidden: true });
  } else void here();

  // Where a world tells its story: measured when its page opens and when the window changes (shares of the window)
  let soon = 0;
  const findMiddle = () => {
    const box = [...document.querySelectorAll(`[data-world-planet="${kind}"]`)].map((e) => e.getBoundingClientRect()).find((b) => b.width > 2);
    if (box) say({ k: 'middle', x: (box.left + box.width / 2) / window.innerWidth - 0.5, y: 0.5 - (box.top + window.scrollY + box.height / 2) / window.innerHeight, r: box.width / 2 / window.innerHeight });
  };
  const findSoon = () => { clearTimeout(soon); soon = window.setTimeout(findMiddle, 60); };
  findSoon();

  let held = -1, lastX = 0, lastY = 0, sideways = false;
  const quietSky = () => kind === 'logo';
  const quiet = 'a,button,input,textarea,select,label,summary,[role="button"],[role="dialog"],.ev3d,p,h1,h2,h3,h4,li,dl,table,img';
  const onMove = (e: PointerEvent) => {
    if (quietSky()) return;
    const mouse = e.pointerType === 'mouse';
    if (mouse) say({ k: 'look', x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 });
    if (held !== e.pointerId) { if (mouse && held < 0) say({ k: 'nudge', dx: e.movementX, dy: e.movementY }); return; }
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    if (!mouse && !sideways) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return; sideways = true; }
    lastX = e.clientX; lastY = e.clientY;
    say({ k: 'drag', dx, dy, mouse });
  };
  const onDown = (e: PointerEvent) => {
    const el = e.target as Element | null;
    if (quietSky() || e.button || held >= 0 || (e.pointerType === 'mouse' ? el?.closest?.(quiet) : el?.closest?.('.ev3d,input,textarea,[role="dialog"],.pass-deck'))) return;
    held = e.pointerId; lastX = e.clientX; lastY = e.clientY; sideways = false;
    say({ k: 'grab' });
    if (e.pointerType === 'mouse') { root.classList.add('space-held'); getSelection()?.removeAllRanges(); }
  };
  const letGo = () => { held = -1; root.classList.remove('space-held'); };
  const onUp = (e: PointerEvent) => { if (held === e.pointerId) { letGo(); say({ k: 'drop' }); } };
  const onWarp = () => say({ k: 'warp' });
  const onHidden = () => say({ k: 'hidden', hidden: document.hidden });
  const onScroll = () => say({ k: 'scroll', y: view.y, h: view.h });
  const onSize = () => { say({ k: 'size', w: host.clientWidth, h: host.clientHeight, dpr: window.devicePixelRatio || 1 }); findSoon(); };
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(onSize);
  observer?.observe(host);
  const offSwitch = onPageSwitch((ms) => say({ k: 'busy', ms }));
  const quick = { passive: true } as const;
  document.addEventListener('visibilitychange', onHidden);
  window.addEventListener('cosmos-warp', onWarp);
  window.addEventListener('scroll', onScroll, quick);
  window.addEventListener('resize', onScroll);
  if (!still && !LITE) {   // low-end devices only watch
    window.addEventListener('pointermove', onMove, quick);
    window.addEventListener('pointerdown', onDown, quick);
    window.addEventListener('pointerup', onUp, quick);
    window.addEventListener('pointercancel', onUp, quick);
  }

  return {
    setScene: (next) => {
      if (next === kind) return;
      kind = next;
      if (quietSky()) letGo();
      say({ k: 'scene', scene: next });
      findSoon();   // not at once: that would make the browser lay the new page out in the middle of opening it
    },
    dispose: () => {
      alive = false;
      clearTimeout(soon);
      observer?.disconnect();
      offSwitch();
      root.classList.remove('space-held');
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('cosmos-warp', onWarp);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      worker?.terminate();
      core?.dispose();
      canvas.remove();
    }
  };
}
