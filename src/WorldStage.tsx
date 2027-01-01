/* The world being read on the home page, drawn live beside its board (three/worldsArt.ts), in a thread of its own where
   the browser can do that. Until it is ready, and where there is no 3D, its picture stands there. Laptops and up. */
import { useEffect, useRef, useState } from 'react';
import { FEEBLE, SAVING } from './phone';
import type { World, WorldsCore, WorldSetup, WorldWord } from './three/worldsArt';

// (the thread answers 'none' where it has no 3D; trying it out here would hold up the page)
const threads = () => typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype;

export default function WorldStage({ world }: { world: World }) {
  const box = useRef<HTMLDivElement>(null), say = useRef<((w: WorldWord) => void) | null>(null), now = useRef(world);
  const [live, setLive] = useState(false);
  now.current = world;
  useEffect(() => { say.current?.({ k: 'world', world }); }, [world]);
  useEffect(() => {
    const host = box.current;
    if (!host || SAVING) return;
    const root = document.documentElement, low = FEEBLE || root.classList.contains('tier-low');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let canvas: HTMLCanvasElement | null = null, worker: Worker | null = null, core: WorldsCore | null = null, alive = true, seen = false;
    // sharp enough for gas, light enough for a small graphics chip
    const measure = () => { const w = host.clientWidth, h = host.clientHeight, k = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt((FEEBLE ? 90000 : low ? 200000 : 620000) / Math.max(1, w * h))); return { w: w * k, h: h * k }; };
    const setup = (): WorldSetup => ({ low, lite: FEEBLE, still, base: new URL(import.meta.env.BASE_URL, location.href).href, world: now.current, ...measure() });
    const tell = (w: WorldWord) => { if (worker) worker.postMessage(w); else core?.hear(w); };
    const shown = () => { if (alive) setLive(true); };
    const fresh = () => { canvas?.remove(); canvas = document.createElement('canvas'); canvas.className = 'wstage-canvas'; host.appendChild(canvas); return canvas; };
    const run = () => tell({ k: 'run', on: seen && !document.hidden });
    const here = async () => {
      worker?.terminate(); worker = null;
      const { createWorlds } = await import('./three/worldsArt');
      if (!alive) return;
      core = createWorlds(fresh(), setup(), shown);
      run();
    };
    const start = () => {
      if (!threads()) { void here(); return; }
      const w = worker = new Worker(new URL('./three/worldsWorker.ts', import.meta.url), { type: 'module' });
      let up = false;
      w.onmessage = (e: MessageEvent<'shown' | 'none'>) => { if (worker !== w) return; if (e.data === 'none') void here(); else { up = true; shown(); } };
      w.onerror = () => { if (alive && !up && worker === w) void here(); };
      const off = fresh().transferControlToOffscreen();
      w.postMessage({ canvas: off, setup: setup() }, [off]);
      run();
    };
    say.current = tell;
    // made when the visitor is about two screens away from it, so nothing of it is paid for by those who never scroll there
    let made = false;
    const make = new IntersectionObserver(([e]) => { if (e.isIntersecting && host.clientWidth && !made) { made = true; make.disconnect(); start(); } }, { rootMargin: '200% 0px' });
    const see = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { rootMargin: '80px 0px' });
    const sizes = new ResizeObserver(() => { if (made && host.clientWidth) tell({ k: 'size', ...measure() }); });
    make.observe(host); see.observe(host); sizes.observe(host);
    let told = 0;
    const onScroll = () => { const t = performance.now(); if (made && seen && t - told > 90) { told = t; tell({ k: 'scroll' }); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', run);
    return () => {
      alive = false; say.current = null;
      make.disconnect(); see.disconnect(); sizes.disconnect();
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener('scroll', onScroll);
      worker?.terminate(); core?.dispose(); canvas?.remove();
    };
  }, []);
  return (
    <div ref={box} className={`wstage ${live ? 'is-live' : ''}`} aria-hidden="true">
      <img src={`${import.meta.env.BASE_URL}worlds/${world === 'orbit' ? 'orbit-system' : `${world}-planet`}.webp`} alt="" decoding="async" loading="lazy" draggable={false} />
    </div>
  );
}
