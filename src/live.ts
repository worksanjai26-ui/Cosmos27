/* With a mouse, the card under the pointer turns towards it. One loop does it and stops as soon as the cards have settled;
   it writes only the separate `rotate` property, so whatever an element's own transform or animation does is left alone.
   Scrolling costs nothing here: cards do not lean as they pass, which used to redraw them on every step of a scroll.
   Off on phones and for reduced motion. */
import { PHONE } from './phone';

const TILT = '.crew, .ct-venue, .faq-item, .guest-frame, .pz-medal, .tk, .dl, .sp-card, .rs-board, .brief-tab';

type Item = { el: HTMLElement; rx: number; ry: number };

export function startLive() {
  if (PHONE) return;
  // weak laptops with enough cores still get the light animations (index.css)
  if ((navigator.hardwareConcurrency || 4) >= 6) document.documentElement.classList.add('live');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const items = new WeakMap<Element, Item>();
  const moving = new Set<Item>();
  let raf = 0;
  let mouse: { x: number; y: number; over: Item | null } = { x: 0, y: 0, over: null };

  const step = () => {
    raf = 0;
    for (const it of moving) {
      let rx = 0, ry = 0;
      if (mouse.over === it && it.el.isConnected) {
        const b = it.el.getBoundingClientRect();
        ry = ((mouse.x - b.left) / Math.max(1, b.width) - 0.5) * 9;
        rx = ((mouse.y - b.top) / Math.max(1, b.height) - 0.5) * -7;
      }
      it.rx += (rx - it.rx) * 0.16; it.ry += (ry - it.ry) * 0.16;
      if (Math.abs(rx - it.rx) + Math.abs(ry - it.ry) < 0.05) { it.rx = rx; it.ry = ry; moving.delete(it); }
    }
    if (moving.size) wake();
  };
  const paint = (it: Item) => {
    const angle = Math.hypot(it.rx, it.ry);
    it.el.style.rotate = angle < 0.05 ? '' : `${(it.rx / angle).toFixed(3)} ${(it.ry / angle).toFixed(3)} 0 ${angle.toFixed(2)}deg`;
  };
  const wake = () => { if (!raf) raf = requestAnimationFrame(() => { const now = [...moving]; step(); now.forEach(paint); }); };

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = (e.target as Element | null)?.closest?.<HTMLElement>(TILT) ?? null;
    if (!el && !mouse.over) return;
    if (el && !items.has(el)) {
      items.set(el, { el, rx: 0, ry: 0 });
      if (el.parentElement) el.parentElement.style.perspective = '900px';
    }
    const over = (el && items.get(el)) || null;
    if (mouse.over && mouse.over !== over) moving.add(mouse.over);   // the one just left turns back
    mouse = { x: e.clientX, y: e.clientY, over };
    if (over) moving.add(over);
    wake();
  }, { passive: true });
}
