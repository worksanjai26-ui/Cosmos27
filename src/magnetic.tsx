import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Magnetic wrapper: when the pointer comes within `radius` px of the button, the button leans toward it (its label,
 * `.mag-in`, a little further) and springs back when the pointer leaves. One spring moves it every frame, so new pointer
 * positions only change where it is heading and never restart the motion. Mouse only; off for touch and reduced motion.
 */
export function Magnetic({ children, strength = 0.95, radius = 420, className }: {
  children: ReactNode; strength?: number; radius?: number; className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const label = el.querySelector<HTMLElement>('.mag-in');
    let raf = 0, last = 0, x = 0, y = 0, vx = 0, vy = 0, tx = 0, ty = 0;
    // the button's resting box, measured now and then instead of on every move
    let box: { cx: number; cy: number; w: number; h: number } | null = null, measured = 0;
    const measure = (now: number) => {
      if (box && now - measured < 400) return;
      const r = el.getBoundingClientRect(); measured = now;
      box = r.width ? { cx: r.left - x + r.width / 2, cy: r.top - y + r.height / 2, w: r.width, h: r.height } : null;
    };
    const paint = () => {
      el.style.transform = x || y ? `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)` : '';
      if (label) label.style.transform = x || y ? `translate3d(${(x * 0.3).toFixed(2)}px, ${(y * 0.3).toFixed(2)}px, 0)` : '';
    };
    const frame = (now: number) => {
      let left = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60); last = now;
      // small fixed steps: the spring feels the same on 60 and 144 Hz screens and after a dropped frame
      while (left > 0) {
        const dt = Math.min(left, 1 / 240); left -= dt;
        vx += ((tx - x) * 190 - vx * 21) * dt; vy += ((ty - y) * 190 - vy * 21) * dt;
        x += vx * dt; y += vy * dt;
      }
      if (Math.abs(tx - x) + Math.abs(ty - y) < 0.05 && Math.abs(vx) + Math.abs(vy) < 0.5) {
        x = tx; y = ty; vx = vy = 0; raf = 0; last = 0; paint(); return;
      }
      paint(); raf = requestAnimationFrame(frame);
    };
    const head = (nx: number, ny: number) => {
      tx = nx; ty = ny;
      if (!raf && (tx !== x || ty !== y)) raf = requestAnimationFrame(frame);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      measure(performance.now());
      if (!box) return;
      const dx = e.clientX - box.cx, dy = e.clientY - box.cy;
      // full pull over the button, easing to nothing at the edge of the field, so it never snaps on or off
      const far = Math.max(Math.abs(dx) - box.w / 2, Math.abs(dy) - box.h / 2, 0) / radius;
      const pull = far >= 1 ? 0 : strength * (1 - far * far), max = Math.max(10, box.h * 1.25 * strength);
      // less up and down than sideways, and least of all downward: the countdown sits right under the button
      const soft = (v: number, m: number) => m * Math.tanh((v * pull) / m);
      head(soft(dx, max), soft(dy, max * (dy > 0 ? 0.33 : 0.5)));
    };
    const leave = () => head(0, 0);
    const stale = () => { box = null; };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('scroll', stale, { passive: true });
    window.addEventListener('resize', stale);
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('scroll', stale);
      window.removeEventListener('resize', stale);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
      cancelAnimationFrame(raf);
    };
  }, [strength, radius]);
  return <span ref={ref} className={className ? `mag ${className}` : 'mag'}>{children}</span>;
}
