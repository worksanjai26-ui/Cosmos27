// COSMOS'27 shared building blocks (direction E · Celestial Orbit).
// Styles live in src/index.css (.cz-*); colours and fonts are also Tailwind tokens (space, chrome, supernova,
// nebula, bigbang, orbit; font-display, font-body). Everything here is flat SVG/CSS: no WebGL.
import type { PlanetHandle } from './three/planet';
import { useEffect, useState, useRef, type ReactNode, type CSSProperties, type ButtonHTMLAttributes, type AnchorHTMLAttributes } from 'react';

const BASE = import.meta.env.BASE_URL;
export const COSMOS_LOGO = BASE + 'assets/cosmos-logo.webp';      // full wordmark with "Beyond Infinity" (transparent)
export const COSMOS_LOGO_SM = BASE + 'assets/cosmos-logo-sm.webp'; // 800 px wide, for headers and small places
export const COSMOS_MARK = BASE + 'assets/cosmos-mark.webp';      // square black-hole mark (badges, seals, icons)

export type ArenaKey = 'supernova' | 'nebula' | 'bigbang' | 'orbit';
export const ARENA_COLORS: Record<ArenaKey, { name: string; color: string; light: string; numeral: string }> = {
  supernova: { name: 'SuperNova', color: '#f5b942', light: '#ffd98a', numeral: 'I' },
  nebula: { name: 'Nebula', color: '#e0529c', light: '#ffa8d3', numeral: 'II' },
  bigbang: { name: 'BigBang', color: '#a874ff', light: '#d2bcff', numeral: 'III' },
  orbit: { name: 'Orbit', color: '#4ea8ff', light: '#a9d4ff', numeral: 'IV' }
};
const ARENA_ORDER: ArenaKey[] = ['supernova', 'nebula', 'bigbang', 'orbit'];

/** The site's pointer as a stylesheet: a slim arrow cut from metal, two facets meeting along its spine, lit in the page's
 *  colour over anything that can be pressed. The browser draws it itself, so it never lags the hand. */
export const cosmosCursorCss = (hex: string) => {
  const arrow = (press: boolean) => {
    // two facets of one blade: the upper catches the light, the lower lies in shade
    const [l1, l2, d1, d2] = press ? ['#ffffff', hex, hex, '#1a1730'] : ['#ffffff', '#c3ccdd', '#aab5ca', '#4b556d'];
    const grad = (id: string, p: string, q: string) => `<linearGradient id='${id}' x1='.05' y1='0' x2='.9' y2='1'><stop offset='0' stop-color='${p}'/><stop offset='1' stop-color='${q}'/></linearGradient>`;
    const blade = 'M4 3.5 L26 12.6 L16.2 16 L12.4 25.6 Z';
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'><defs>${grad('a', l1, l2)}${grad('b', d1, d2)}</defs>` +
      `<path d='${blade}' transform='translate(1 1.8)' fill='#000' fill-opacity='.35' stroke='#000' stroke-opacity='.22' stroke-width='2.6' stroke-linejoin='round'/>` +
      `<path d='${blade}' fill='#06070d' stroke='#06070d' stroke-width='2' stroke-linejoin='round'/>` +
      `<path d='M4 3.5 L26 12.6 L16.2 16 Z' fill='url(#a)'/><path d='M4 3.5 L16.2 16 L12.4 25.6 Z' fill='url(#b)'/>` +
      `<path d='M4 3.5 L16.2 16' stroke='#fff' stroke-opacity='.85' stroke-width='.5'/></svg>`)}`;
  };
  const at = (press: boolean, last: string) => `cursor:url("${arrow(press)}") 4 3, ${last} !important;`;
  return (
    `:root{--ptr:${hex};}@media (hover:hover) and (pointer:fine){` +
    `html,body,*,*::before,*::after{${at(false, 'auto')}}` +
    `a,button,[role='button'],select,summary,label[for],.cursor-pointer,.pass-card,.brief-tab,a *,button *,[role='button'] *,.pass-card *{${at(true, 'pointer')}}` +
    `input:not([type='button']):not([type='submit']):not([type='checkbox']):not([type='radio']),textarea{cursor:text !important;}` +
    `:disabled,:disabled *{cursor:not-allowed !important;}}`
  );
};

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

/** The COSMOS'27 logo. `size="sm"` loads the lighter 800 px file. */
export function CosmosLogo({ size = 'lg', className, style }: { size?: 'sm' | 'lg'; className?: string; style?: CSSProperties }) {
  return <img src={size === 'sm' ? COSMOS_LOGO_SM : COSMOS_LOGO} alt="COSMOS'27 · Beyond Infinity" className={className} style={style} decoding="async" />;
}

type BtnLook = { variant?: 'primary' | 'ghost'; size?: 'sm' | 'md' | 'lg' };
const btnClass = ({ variant = 'primary', size = 'md' }: BtnLook, extra?: string) =>
  cx('cz-btn', variant === 'primary' ? 'cz-btn-primary' : 'cz-btn-ghost', size === 'lg' && 'cz-btn-lg', size === 'sm' && 'cz-btn-sm', extra);

/** Pill button: chrome (primary) or a thin white ring (ghost). */
export function PillButton({ variant, size, className, ...rest }: BtnLook & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...rest} className={btnClass({ variant, size }, className)} />;
}
export function PillLink({ variant, size, className, ...rest }: BtnLook & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...rest} className={btnClass({ variant, size }, className)} />;
}

/** Soft rounded panel. Give `arena` to tint it with that arena's colour, or `lit` for the highlighted one. */
export function Panel({ arena, lit, className, style, children, as: Tag = 'div' }: {
  arena?: ArenaKey; lit?: boolean; className?: string; style?: CSSProperties; children?: ReactNode; as?: 'div' | 'article' | 'section';
}) {
  const s = arena ? ({ ...style, ['--a' as string]: ARENA_COLORS[arena].color } as CSSProperties) : style;
  return <Tag className={cx('cz-panel', arena && 'cz-panel-arena', lit && 'cz-panel-lit', className)} style={s}>{children}</Tag>;
}

/** Spaced eyebrow label over a big chrome heading, centred. */
export function SectionHeading({ eyebrow, title, id, className }: { eyebrow: string; title: ReactNode; id?: string; className?: string }) {
  return (
    <div className={cx('flex flex-col items-center gap-3 text-center', className)}>
      <p className="cz-eyebrow">{eyebrow}</p>
      <h2 id={id} className="cz-head cz-chrome m-0 text-[clamp(1.7rem,3.6vw,2.6rem)]">{title}</h2>
    </div>
  );
}

/** Round badge: a value in the display face with a small label under it (countdown units, prices). */
export function OrbitBadge({ value, label, size = 104, lit, className }: { value: ReactNode; label?: ReactNode; size?: number; lit?: boolean; className?: string }) {
  return (
    <div className={cx('cz-badge', lit && 'cz-badge-lit', className)} style={{ width: size, height: size }}>
      <span className="cz-display cz-chrome tabular-nums" style={{ fontSize: Math.round(size * 0.27) }}>{value}</span>
      {label && <span className="text-[12px] tracking-[0.2em] text-[#b9c0ce] uppercase">{label}</span>}
    </div>
  );
}

/** The picture of a world's planet, taken from the live 3D one at its first moment (src/three/planet.ts), so the two
 *  can stand in for each other unseen. The sphere is 58 of the box's 100; the picture reaches 35 past it on every side
 *  for the glow and the rings. */
const planetPicture = (arena: ArenaKey) => `${import.meta.env.BASE_URL}worlds/${arena}-planet.webp`;
/** Fetch the pictures and the 3D code early, so opening a world has nothing left to wait for. */
export const warmPlanets = () => {
  ARENA_ORDER.forEach((a) => { const i = new Image(); i.src = planetPicture(a as ArenaKey); i.decode?.().catch(() => {}); warmed.push(i); });
  return import('./three/planet').then((m) => m.warmPlanets()).catch(() => {});
};
const warmed: HTMLImageElement[] = [];

export function Planet({ arena, size = 40, className }: { arena: ArenaKey; size?: number; className?: string }) {
  return <span aria-hidden="true" className={cx('wp-mini', className)} style={{ width: size, height: size }}><img className="wp-pic" src={planetPicture(arena)} alt="" decoding="async" /></span>;
}

/** These worlds are not a planet but a story told in space itself (src/three/lives.ts): the page only keeps their place
 *  free, and shows their picture where there is no 3D (html.space-off). */
const IN_SPACE: readonly string[] = ['supernova', 'nebula', 'bigbang'];
const inSpace = (arena: string) => IN_SPACE.includes(arena) && !document.documentElement.classList.contains('space-off');

/** A world's planet, big, for the top of its page. The sphere's own box is the element marked data-world-planet, so a
 *  planet flying in lands exactly on it. */
export function WorldPlanet({ arena }: { arena: ArenaKey }) {
  const host = useRef<HTMLDivElement>(null);
  const [solid, setSolid] = useState(false);
  // Its picture is there from the first frame, and the live 3D planet starts from exactly that picture, so there is
  // no change to see. Where WebGL is missing, the picture stays.
  useEffect(() => {
    const el = host.current;
    if (!el || IN_SPACE.includes(arena) || typeof IntersectionObserver === 'undefined') return;
    let handle: PlanetHandle | null = null, stopped = false, asked = false, near = false;
    const open = () => {
      if (asked) return;
      asked = true;
      import('./three/planet').then((m) => {
        if (stopped) return;
        handle = m.mountPlanet(el, arena, () => { if (!stopped) setSolid(true); });
        handle?.setVisible(near);
      }, () => { /* the picture stays */ });
    };
    const watcher = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      if (near) open();
      handle?.setVisible(near);
    });
    watcher.observe(el);
    return () => { stopped = true; watcher.disconnect(); handle?.dispose(); setSolid(false); };
  }, [arena]);
  return (
    <div className={`wp relative w-full aspect-square ${solid ? 'is-3d' : ''} ${IN_SPACE.includes(arena) ? 'wp-space' : ''}`}>
      <div className="wp-flat absolute inset-0">
        <img className="wp-pic" src={planetPicture(arena)} alt="" decoding="sync" {...{ fetchpriority: 'high' }} draggable={false} />
      </div>
      <div ref={host} className="wp-3d" aria-hidden="true" />
      {/* the sphere's exact box (58 of 100 of the half-width): where a planet flying in from the home orbit lands */}
      <div data-world-planet={arena} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none" style={{ width: '58%', height: '58%' }} />
    </div>
  );
}

/**
 * Moves a planet between the home orbit and a world's page. Before the page changes, `planetFlight.capture(key,
 * 'in' | 'out')` notes where the planet is on screen now (its orbit dot on the home page, or the big planet on a
 * world page); after the next render `planetFlight.land()` finds where it is now and glides a stand-in sphere from
 * the old place to the new one (one transform transition), hiding the real planet until the stand-in arrives.
 */
type Flight = { key: ArenaKey; from: DOMRect; dir: 'in' | 'out'; art?: HTMLElement; dur: number };
let flight: Flight | null = null;
// what to do once the planet has landed (switching worlds: the next planet leaves its orbit right after)
let after: (() => void) | null = null;
const runAfter = () => { const cb = after; after = null; if (cb) window.setTimeout(cb, 0); };
const onScreen = (r: DOMRect) => r.width > 2 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
const orbitDot = (key: string) => document.querySelector(`[data-orbit-core="${key}"]`) as SVGGraphicsElement | null;
// the big planet that is actually shown (a page can hold a phone copy and a laptop copy; one has no size)
const bigPlanet = (key: string) => [...document.querySelectorAll(`[data-world-planet="${key}"]`)].find((e) => e.getBoundingClientRect().width > 2) as HTMLElement | undefined ?? null;
type SwapFlight = { to: string; from: DOMRect; art: HTMLElement; dir: 1 | -1 };
/** The planet as it looks at this moment, to fly in its place. */
const planetArt = (el: Element | null | undefined): HTMLElement | undefined => {
  const wp = el?.closest('.wp');
  if (wp && inSpace(wp.querySelector('[data-world-planet]')?.getAttribute('data-world-planet') ?? '')) return undefined;
  const live = wp?.classList.contains('is-3d') ? (wp.querySelector('.wp-canvas') as (HTMLCanvasElement & { snap?: () => HTMLCanvasElement }) | null) : null;
  const art = live?.snap?.() ?? (wp?.querySelector('img.wp-pic')?.cloneNode() as HTMLElement | undefined);
  if (art) art.className = 'wp-pic';
  return art;
};
let swapF: SwapFlight | null = null;
const makeGhost = (art: HTMLElement, D: number) => {
  const ghost = document.createElement('div');
  ghost.className = 'wp-ghost';
  const G = D / .58;
  ghost.style.width = ghost.style.height = `${G}px`;
  ghost.appendChild(art);
  document.body.appendChild(ghost);
  return { ghost, G };
};
function runSwap(sf: SwapFlight) {
  const dest = bigPlanet(sf.to), to = dest?.getBoundingClientRect();
  const wp = dest?.closest('.wp') as HTMLElement | null;
  const art = planetArt(wp);
  if (!dest || !to || !wp || !art || !onScreen(to)) return;
  wp.style.opacity = '0';
  const out = makeGhost(sf.art, sf.from.width), inn = makeGhost(art, to.width);
  const vw = window.innerWidth, DUR = 620, t0 = performance.now();
  const ease = (t: number) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const put = (g: { ghost: HTMLDivElement; G: number }, r: DOMRect, dx: number, sc: number, op: number) => {
    const cx = r.left + r.width / 2 + dx, cy = r.top + r.height / 2;
    g.ghost.style.transform = `translate3d(${(cx - g.G / 2).toFixed(1)}px, ${(cy - g.G / 2).toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
    g.ghost.style.opacity = op.toFixed(3);
  };
  // the old one goes off one side, small and fading; the new one comes from the other side, growing into place
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / DUR), e = ease(p);
    put(out, sf.from, -sf.dir * vw * .55 * e, 1 - .55 * e, 1 - e);
    put(inn, to, sf.dir * vw * .55 * (1 - e), .45 + .55 * e, Math.min(1, e * 1.6));
    if (p < 1) requestAnimationFrame(step);
    else { wp.style.opacity = ''; out.ghost.remove(); requestAnimationFrame(() => inn.ghost.remove()); }
  };
  put(out, sf.from, 0, 1, 1); put(inn, to, sf.dir * vw * .55, .45, 0);
  requestAnimationFrame(step);
}
export const planetFlight = {
  /** can this planet fly from where it is now? (its big planet or orbit dot is on screen) */
  canFly(key: string, dir: 'in' | 'out') {
    if (!(key in ARENA_COLORS) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const r = (dir === 'in' ? orbitDot(key) : bigPlanet(key))?.getBoundingClientRect();
    return !!r && onScreen(r);
  },
  capture(key: string, dir: 'in' | 'out', opts: { dur?: number; then?: () => void } = {}) {
    flight = null; swapF = null;
    after = opts.then ?? null;
    if (!(key in ARENA_COLORS) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = dir === 'in' ? orbitDot(key) : bigPlanet(key);
    const r = el?.getBoundingClientRect();
    // leaving a world: copy its planet drawing now (the page is about to go), to fly that very planet home
    const art = dir === 'out' ? planetArt(el) : undefined;
    if (r && onScreen(r)) flight = { key: key as ArenaKey, from: r, dir, art, dur: opts.dur ?? 950 };
  },
  /** switching straight from one world to the next: this planet leaves its page to one side while the next one
   *  sweeps in from the other side to its place (like one robot stepping out as the next steps in) */
  swap(fromKey: string, toKey: string) {
    flight = null; after = null; swapF = null;
    if (!(fromKey in ARENA_COLORS) || !(toKey in ARENA_COLORS) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = bigPlanet(fromKey), r0 = el?.getBoundingClientRect();
    const art = planetArt(el);
    if (!r0 || !art) return;
    // where the old planet sits at the top of its page: the switch lands the new page at its top, so the old planet
    // steps out from there even when the visitor had scrolled down to the events (it was off screen then)
    const r = new DOMRect(r0.x, r0.y + window.scrollY, r0.width, r0.height);
    if (!onScreen(r)) return;
    const order = ARENA_ORDER as readonly string[];
    swapF = { to: toKey, from: r, art, dir: order.indexOf(toKey) > order.indexOf(fromKey) ? 1 : -1 };
  },
  land() {
    if (swapF) { const sf = swapF; swapF = null; runSwap(sf); return; }
    const f = flight;
    flight = null;
    if (!f) { runAfter(); return; }
    const dest = f.dir === 'in' ? bigPlanet(f.key) : orbitDot(f.key);
    const to = dest?.getBoundingClientRect();
    if (!dest || !to || !onScreen(to)) { runAfter(); return; }
    // the real planet waits, invisible, while its stand-in travels
    const hide = (f.dir === 'in' ? [dest.closest('.wp')] : [...document.querySelectorAll(`[data-orbit-core="${f.key}"]`)].map((n) => n.closest('.cz-planet-g')))
      .filter(Boolean) as (HTMLElement | SVGElement)[];
    hide.forEach((n) => { n.style.opacity = '0'; });
    // the stand-in is the real planet drawing (a copy of the big one), so it looks the same all the way: drawn
    // once at the size it lands or leaves at, then only moved and scaled (no layout or repaint while it flies)
    const art = f.art ?? (f.dir === 'in' ? planetArt(dest) : undefined);
    if (!art) { hide.forEach((n) => { n.style.opacity = ''; }); runAfter(); return; }
    const ghost = document.createElement('div');
    ghost.className = 'wp-ghost';
    const big = f.dir === 'in' ? to : f.from;               // the sphere at its big size
    const D = big.width, G = D / .58;                       // the drawing's box is the sphere / 0.58
    ghost.style.width = ghost.style.height = `${G}px`;
    ghost.appendChild(art);
    document.body.appendChild(ghost);

    // a big planet stands still, so it is measured once; an orbit dot keeps moving, so it is read each frame
    const moving = f.dir === 'out';
    const from = f.from, t0 = performance.now(), DUR = f.dur;
    const ease = (t: number) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const place = (r: DOMRect, e: number) => {
      const cx = from.left + from.width / 2 + (r.left + r.width / 2 - from.left - from.width / 2) * e;
      const cy = from.top + from.height / 2 + (r.top + r.height / 2 - from.top - from.height / 2) * e;
      const sc = (from.width + (r.width - from.width) * e) / D;
      ghost.style.transform = `translate3d(${(cx - G / 2).toFixed(1)}px, ${(cy - G / 2).toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
    };
    place(to, 0);
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / DUR);
      place(moving ? dest.getBoundingClientRect() : to, ease(p));
      if (p < 1) requestAnimationFrame(step);
      // arrived: the real planet fades in under the stand-in as it fades out (a cross-fade, no pop)
      // when another planet is waiting to leave, it goes now: this one simply settles into its orbit
      else if (after) {
        ghost.remove();
        hide.forEach((n) => { n.style.opacity = ''; });
        runAfter();
      } else {
        // the real planet comes back at once under the stand-in (one repaint), and only the stand-in, a layer of
        // its own, fades: fading the real planet would repaint the whole orbit / page on every frame
        hide.forEach((n) => { n.style.opacity = ''; });
        ghost.style.transition = 'opacity .22s ease-out'; ghost.style.opacity = '0';
        window.setTimeout(() => ghost.remove(), 260);
      }
    };
    requestAnimationFrame(step);
  }
};
