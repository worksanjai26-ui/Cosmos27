/* Movement that answers the visitor, across every page:
   - cards and headings lean away in depth as they come on and leave the screen, driven directly by the scroll;
   - with a mouse, the card under the pointer turns towards it.
   One loop does all of it and stops as soon as everything has settled. It writes only the separate `translate` and
   `rotate` properties, so whatever an element's own transform or animation does is left alone. Off for reduced motion. */
import { PHONE } from './phone';

const LEAN = '.sec-title, .crew, .ct-venue, .faq-item, .guest-frame, .pz-medal, .pz-orbit-title, .tk, .dl, .tl-gbox, .sp-card, .rs-board, .brief-tab';

type Item = { el: HTMLElement; rx: number; ry: number; ty: number; seen: boolean };

export function startLive() {
  const root = document.documentElement;
  if (PHONE) return;   // tilting the cards at every step of a scroll is work a phone does not have time for
  // weak laptops with enough cores still get the light animations (index.css)
  if ((navigator.hardwareConcurrency || 4) >= 6) root.classList.add('live');
  if (typeof IntersectionObserver === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const items = new WeakMap<Element, Item>();
  const shown = new Set<Item>();
  let raf = 0;
  let mouse: { x: number; y: number; over: Item | null } | null = null;

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const it = items.get(e.target);
      if (!it) continue;
      if (e.isIntersecting) shown.add(it);
      else { shown.delete(it); it.seen = false; }
    }
    wake();
  }, { rootMargin: '80px 0px' });

  const step = () => {
    raf = 0;
    if (document.hidden || root.classList.contains('cz-glide')) return;
    const vh = window.innerHeight, y = window.scrollY, left = Math.max(0, root.scrollHeight - vh - y);
    // nothing stays leaning at the very top or bottom of a page, where it cannot be scrolled any further
    const topRoom = Math.min(1, y / 240), endRoom = Math.min(1, left / 240);
    const list = [...shown].filter((it) => it.el.isConnected || (shown.delete(it), false));
    const boxes = list.map((it) => it.el.getBoundingClientRect());
    let moving = false;
    list.forEach((it, i) => {
      const b = boxes[i];
      if (!b.height) return;
      const k = ((b.top + b.bottom) / 2 - it.ty - vh / 2) / (vh / 2);
      const past = Math.min(1, Math.max(0, Math.abs(k) - 0.45) / 0.6) * (k > 0 ? endRoom : topRoom);
      let rx = -Math.sign(k) * past * 10, ry = 0;
      const ty = k > 0 ? past * 26 : 0;
      if (mouse?.over === it) {
        ry = ((mouse.x - b.left) / b.width - 0.5) * 9;
        rx -= ((mouse.y - b.top) / b.height - 0.5) * 7;
      }
      const ease = it.seen ? 0.16 : 1;
      it.seen = true;
      it.rx += (rx - it.rx) * ease; it.ry += (ry - it.ry) * ease; it.ty += (ty - it.ty) * ease;
      if (Math.abs(rx - it.rx) + Math.abs(ry - it.ry) + Math.abs(ty - it.ty) > 0.05) moving = true;
      const angle = Math.hypot(it.rx, it.ry);
      it.el.style.rotate = angle < 0.05 ? '' : `${(it.rx / angle).toFixed(3)} ${(it.ry / angle).toFixed(3)} 0 ${angle.toFixed(2)}deg`;
      it.el.style.translate = Math.abs(it.ty) < 0.05 ? '' : `0 ${it.ty.toFixed(1)}px`;
    });
    if (moving) wake();
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(step); };

  const scan = () => {
    if (document.hidden) return;
    document.querySelectorAll<HTMLElement>(LEAN).forEach((el) => {
      if (items.has(el)) return;
      items.set(el, { el, rx: 0, ry: 0, ty: 0, seen: false });
      if (el.parentElement) el.parentElement.style.perspective = '900px';
      io.observe(el);
    });
  };
  scan();
  window.setInterval(scan, 600);
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', wake);
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = (e.target as Element | null)?.closest?.(LEAN);
    const over = (el && !el.matches('.sec-title, .pz-orbit-title') && items.get(el)) || null;
    if (!over && !mouse?.over) return;
    mouse = { x: e.clientX, y: e.clientY, over };
    wake();
  }, { passive: true });
}
