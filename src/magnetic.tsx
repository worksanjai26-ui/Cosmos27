import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Magnetic wrapper: when the pointer comes within `radius` px of the button's box,
 * the button leans toward it (and its label leans a little further), then springs
 * back when the pointer leaves. Mouse/trackpad only; off for touch and reduced motion.
 * Only one transform per frame, read from a single getBoundingClientRect.
 */
export function Magnetic({ children, strength = 0.35, radius = 70, className }: {
  children: ReactNode; strength?: number; radius?: number; className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, px = 0, py = 0, tx = 0, ty = 0, on = false;
    const set = (x: number, y: number) => {
      tx = x; ty = y;
      el.style.setProperty('--mgx', `${x.toFixed(1)}px`);
      el.style.setProperty('--mgy', `${y.toFixed(1)}px`);
    };
    const frame = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      // the box without the current pull, so the pull doesn't chase itself
      const cx = r.left - tx + r.width / 2, cy = r.top - ty + r.height / 2;
      const dx = px - cx, dy = py - cy;
      const near = Math.abs(dx) < r.width / 2 + radius && Math.abs(dy) < r.height / 2 + radius;
      if (near) {
        if (!on) { on = true; el.classList.add('mag-on'); }
        const max = Math.max(8, r.height * 0.3);
        const clamp = (v: number) => Math.max(-max, Math.min(max, v));
        set(clamp(dx * strength), clamp(dy * strength));
        el.style.setProperty('--mhx', `${(((px - (r.left)) / r.width) * 100).toFixed(1)}%`);
        el.style.setProperty('--mhy', `${(((py - (r.top)) / r.height) * 100).toFixed(1)}%`);
      } else if (on) {
        on = false; el.classList.remove('mag-on'); set(0, 0);
      }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      px = e.clientX; py = e.clientY;
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const leave = () => { if (on) { on = false; el.classList.remove('mag-on'); set(0, 0); } };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [strength, radius]);
  return <span ref={ref} className={className ? `mag ${className}` : 'mag'}>{children}</span>;
}

/**
 * Glide row: one chrome pill sits under the "home" button (`data-glide-home`) and glides to whichever
 * `[data-glide]` button the pointer is on, is focused or was tapped. It follows the button's real box
 * (magnetic pull included), easing a little behind it, so it reads as one piece of glass sliding over.
 * The button under the pill gets `glide-on` (dark text).
 */
export function GlideRow({ children, className }: { children: ReactNode; className?: string }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const row = rowRef.current, pill = pillRef.current;
    if (!row || !pill) return;
    const items = () => [...row.querySelectorAll<HTMLElement>('[data-glide]')];
    const home = () => row.querySelector<HTMLElement>('[data-glide-home]') ?? items()[0] ?? null;
    let active: HTMLElement | null = home();
    let raf = 0, last = 0, x = 0, y = 0, w = 0, h = 0, placed = false, inside = false, backId = 0, until = 0;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mark = () => items().forEach((el) => el.classList.toggle('glide-on', el === active));
    const tick = (now: number) => {
      raf = 0;
      if (!active) return;
      const rr = row.getBoundingClientRect(), er = active.getBoundingClientRect();
      if (!er.width) { raf = requestAnimationFrame(tick); return; }
      const tx = er.left - rr.left, ty = er.top - rr.top, tw = er.width, th = er.height;
      const dt = last ? Math.min(64, now - last) : 16; last = now;
      const k = still || !placed ? 1 : 1 - Math.exp(-dt / 75);
      x += (tx - x) * k; y += (ty - y) * k; w += (tw - w) * k; h += (th - h) * k;
      placed = true;
      pill.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      pill.style.width = `${w.toFixed(2)}px`; pill.style.height = `${h.toFixed(2)}px`;
      pill.style.opacity = '1';
      const settled = Math.abs(tx - x) + Math.abs(ty - y) + Math.abs(tw - w) + Math.abs(th - h) < 0.3;
      // keep following while the pointer is near (the magnetic pull moves the button), else stop once settled
      if (!settled || inside || now < until) raf = requestAnimationFrame(tick); else last = 0;
    };
    // keep following ~1 s after the last nudge: the magnetic spring-back is still moving the button
    const kick = () => { until = performance.now() + 1000; if (!raf) raf = requestAnimationFrame(tick); };
    const go = (el: HTMLElement | null) => { if (el && el !== active) { active = el; mark(); } kick(); };
    const pick = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>('[data-glide]') ?? null;
    const over = (e: PointerEvent) => { if (e.pointerType === 'mouse' || e.pointerType === 'pen') { const el = pick(e); if (el) { clearTimeout(backId); go(el); } } };
    const down = (e: PointerEvent) => {
      const el = pick(e); if (!el) return;
      clearTimeout(backId); go(el);
      // touch has no "leave": glide home a moment after the tap
      if (e.pointerType === 'touch') backId = window.setTimeout(() => go(home()), 1400);
    };
    const focus = (e: FocusEvent) => go(pick(e));
    const blur = () => { if (!row.matches(':hover')) go(home()); };
    const leave = () => { backId = window.setTimeout(() => go(home()), 120); };
    const near = (e: PointerEvent) => {
      const r = row.getBoundingClientRect(), pad = 110;
      const now = e.clientX > r.left - pad && e.clientX < r.right + pad && e.clientY > r.top - pad && e.clientY < r.bottom + pad;
      if (now !== inside) { inside = now; kick(); } else if (now) kick();
    };
    const resize = () => { placed = false; kick(); };
    row.addEventListener('pointerover', over);
    row.addEventListener('pointerdown', down);
    row.addEventListener('focusin', focus);
    row.addEventListener('focusout', blur);
    row.addEventListener('pointerleave', leave);
    window.addEventListener('pointermove', near, { passive: true });
    window.addEventListener('resize', resize);
    const ro = new ResizeObserver(resize); ro.observe(row);
    mark(); kick();
    return () => {
      row.removeEventListener('pointerover', over);
      row.removeEventListener('pointerdown', down);
      row.removeEventListener('focusin', focus);
      row.removeEventListener('focusout', blur);
      row.removeEventListener('pointerleave', leave);
      window.removeEventListener('pointermove', near);
      window.removeEventListener('resize', resize);
      ro.disconnect(); clearTimeout(backId);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div ref={rowRef} className={className ? `glide-row ${className}` : 'glide-row'}>
      <span ref={pillRef} className="glide-pill" aria-hidden="true" />
      {children}
    </div>
  );
}
