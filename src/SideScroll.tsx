import { useEffect, useRef, type PointerEvent } from 'react';

/** The staff pages' own scroll bar, on the right edge. The browser's bar is hidden while it is shown (html.own-scroll);
 *  wheel, touch and keys scroll as always. The thumb can be dragged, and a press on the track jumps there. */
export default function SideScroll() {
  const track = useRef<HTMLDivElement>(null), thumb = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);   // where on the thumb it is held
  useEffect(() => {
    const root = document.documentElement, t = track.current!, b = thumb.current!;
    root.classList.add('own-scroll');
    let raf = 0;
    const draw = () => {
      raf = 0;
      const max = root.scrollHeight - window.innerHeight;
      t.classList.toggle('is-on', max > 2);
      if (max <= 2) return;
      const h = Math.max(48, (window.innerHeight / root.scrollHeight) * t.clientHeight);
      b.style.height = `${h}px`;
      b.style.transform = `translate3d(0, ${(Math.min(1, window.scrollY / max) * (t.clientHeight - h)).toFixed(1)}px, 0)`;
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(draw); };
    const ro = new ResizeObserver(queue);   // a longer or shorter tab
    ro.observe(document.body);
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    draw();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('scroll', queue); window.removeEventListener('resize', queue); root.classList.remove('own-scroll'); };
  }, []);
  const go = (y: number) => {
    const t = track.current!.getBoundingClientRect(), h = thumb.current!.offsetHeight;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: Math.max(0, Math.min(1, (y - t.top - (grab.current ?? h / 2)) / (t.height - h))) * max, behavior: 'instant' as ScrollBehavior });
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button) return;
    e.preventDefault();
    const b = thumb.current!.getBoundingClientRect();
    grab.current = e.clientY >= b.top && e.clientY <= b.bottom ? e.clientY - b.top : b.height / 2;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.classList.add('is-held');
    go(e.clientY);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => { grab.current = null; e.currentTarget.classList.remove('is-held'); };
  return (
    <div ref={track} className="side-sb" aria-hidden="true" onPointerDown={down} onPointerMove={(e) => { if (grab.current !== null) go(e.clientY); }} onPointerUp={up} onPointerCancel={up}>
      <div ref={thumb} />
    </div>
  );
}
