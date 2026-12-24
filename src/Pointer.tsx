/* A soft pool of light that travels with the pointer (the arrow itself is the browser's own cursor: cosmosCursorCss, so
   it never lags the hand). It warms to the page's colour over anything that can be pressed. Only with a mouse; nothing
   for touch or reduced motion. */
import { useEffect, useRef } from 'react';

const PRESS = 'a,button,[role="button"],select,summary,label[for],.cursor-pointer,.pass-card,.brief-tab';

export default function Pointer() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia('(hover: hover) and (pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let x = 0, y = 0, rx = 0, ry = 0, raf = 0, last = 0, shown = false;
    const step = (now: number) => {
      const k = 1 - Math.exp((-11 * Math.min(now - last, 50)) / 1000);
      last = now;
      rx += (x - rx) * k; ry += (y - ry) * k;
      el.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0)`;
      raf = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      if (!shown) { shown = true; rx = x; ry = y; el.classList.add('is-on'); }
      el.classList.toggle('is-over', !!(e.target as Element | null)?.closest?.(PRESS));
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    };
    const gone = () => { shown = false; el.classList.remove('is-on'); };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', gone);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', gone);
    };
  }, []);
  return <div ref={ref} className="ptr" aria-hidden="true"><i /></div>;
}
