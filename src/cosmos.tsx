// COSMOS'27 shared building blocks (direction E · Celestial Orbit).
// Styles live in src/index.css (.cz-*); colours and fonts are also Tailwind tokens (space, chrome, supernova,
// nebula, bigbang, orbit; font-display, font-body). Everything here is flat SVG/CSS: no WebGL.
import { useEffect, useId, useRef, type ReactNode, type CSSProperties, type ButtonHTMLAttributes, type AnchorHTMLAttributes, type RefObject } from 'react';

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

// a four-point star (sparkle) path centred on cx, cy: r = tip radius, w = waist
const star = (cx: number, cy: number, r: number, w: number) =>
  `M${cx} ${cy - r}C${cx + w * 0.35} ${cy - w * 0.35} ${cx + w * 0.35} ${cy - w * 0.35} ${cx + r} ${cy}` +
  `C${cx + w * 0.35} ${cy + w * 0.35} ${cx + w * 0.35} ${cy + w * 0.35} ${cx} ${cy + r}` +
  `C${cx - w * 0.35} ${cy + w * 0.35} ${cx - w * 0.35} ${cy + w * 0.35} ${cx - r} ${cy}` +
  `C${cx - w * 0.35} ${cy - w * 0.35} ${cx - w * 0.35} ${cy - w * 0.35} ${cx} ${cy - r}Z`;
/** The site's cursor as a stylesheet: a sparkle everywhere, a bigger glowing one over anything clickable. */
export const cosmosCursorCss = (hex: string) => {
  const uri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
  // everywhere: a single small white four-point sparkle (hotspot at its centre)
  const spark =
    `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'>` +
    `<path d='${star(12, 12, 10.5, 3.6)}' fill='#ffffff' stroke='#04050b' stroke-width='1.2' stroke-linejoin='round'/></svg>`;
  // over anything clickable: a bigger white sparkle inside a soft glow in the arena colour
  const sparkle =
    `<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'>` +
    `<defs><radialGradient id='g'><stop offset='0' stop-color='${hex}' stop-opacity='.55'/><stop offset='1' stop-color='${hex}' stop-opacity='0'/></radialGradient></defs>` +
    `<circle cx='18' cy='18' r='17' fill='url(#g)'/>` +
    `<path d='${star(18, 18, 13, 4.5)}' fill='#ffffff' stroke='#04050b' stroke-width='1.2'/>` +
    `</svg>`;
  return (
    `html,body,*,*::before,*::after{cursor:url("${uri(spark)}") 12 12, auto !important;}` +
    `a,button,[role='button'],select,summary,label[for],.cursor-pointer,.pass-card,.brief-tab,a *,button *,[role='button'] *,.pass-card *{cursor:url("${uri(sparkle)}") 18 18, pointer !important;}` +
    `input:not([type='button']):not([type='submit']):not([type='checkbox']):not([type='radio']),textarea{cursor:text !important;}` +
    `:disabled,:disabled *{cursor:not-allowed !important;}`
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

/** A lit planet in an arena's colour. */
export function Planet({ arena, size = 40, className }: { arena: ArenaKey; size?: number; className?: string }) {
  const a = ARENA_COLORS[arena];
  return <span aria-hidden="true" className={cx('cz-planet', className)}
    style={{ width: size, height: size, ['--a' as string]: a.color, ['--l' as string]: a.light, ['--s' as string]: size + 'px' } as CSSProperties} />;
}

/** True while orbit motion should be still: reduced motion, a hidden tab or the picture off screen (it runs on every tier: four transforms a frame). */
function useStill(ref: RefObject<Element>, onChange: (still: boolean) => void) {
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let onScreen = true;
    const sync = () => cb.current(mq.matches || !onScreen || document.hidden);
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); });
    io.observe(el);
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    mq.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => { io.disconnect(); mo.disconnect(); mq.removeEventListener('change', sync); document.removeEventListener('visibilitychange', sync); };
  }, [ref]);
}


/**
 * The home page's solar system: the COSMOS'27 logo at the centre, the four arenas circling it on tilted rings.
 * A planet grows as it swings towards you and passes behind the logo on the far side, and each turns on its own
 * axis (its surface bands drift across it); an asteroid belt lies between the middle orbits. Moved by one small
 * requestAnimationFrame loop (4 transforms a frame); still for reduced motion and when off screen. `onPick` makes each planet a button (for example to open that arena).
 */
// the dust ring and the asteroid belt round the home logo (centre 640,372), each dot a tiny circle in one of a few
// paths by brightness; built once
const BELTS = (() => {
  const C = { x: 640, y: 372 }, groups: Record<string, string> = {};
  const dot = (x: number, y: number, r: number, o: number) => {
    const k = o.toFixed(2);
    groups[k] = (groups[k] ?? '') + `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(2 * r).toFixed(2)} 0a${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${(-2 * r).toFixed(2)} 0`;
  };
  for (let j = 0; j < 120; j++) {
    const t = j * 2.39996 + .7, w = ((j * 4421) % 89) / 89, rr = 690 + (w - .5) * 60;
    dot(C.x + Math.cos(t) * rr, C.y + Math.sin(t) * rr * (316 / 690), .5 + ((j * 17) % 4) * .22, [.08, .12, .16][j % 3]);
  }
  for (let j = 0; j < 260; j++) {
    const t = j * 2.39996, w = ((j * 7919) % 97) / 97, rr = 505 + (w - .5) * 44;
    dot(C.x + Math.cos(t) * rr, C.y + Math.sin(t) * rr * (200 / 505), .6 + ((j * 31) % 5) * .28, [.2, .3, .42][j % 3]);
  }
  return Object.entries(groups).map(([o, d]) => ({ o: Number(o), d }));
})();

export function OrbitSystem({ onPick, className }: { onPick?: (arena: ArenaKey) => void; className?: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const uid = useId().replace(/:/g, '');
  const C = { x: 640, y: 372 }, TILT = (-7 * Math.PI) / 180, cosT = Math.cos(TILT), sinT = Math.sin(TILT);
  const RINGS = [
    { rx: 360, ry: 118, dur: 30, a0: 2.2, r: 30 },
    { rx: 462, ry: 172, dur: 44, a0: -0.55, r: 27 },
    { rx: 556, ry: 228, dur: 60, a0: 3.75, r: 34 },
    { rx: 632, ry: 286, dur: 84, a0: 0.35, r: 25 }
  ];
  // planet position at angle t: on the ellipse, then tilted; depth 0 (far) .. 1 (near)
  const at = (i: number, t: number) => {
    const g = RINGS[i], dx = g.rx * Math.cos(t), dy = g.ry * Math.sin(t);
    return { x: C.x + dx * cosT - dy * sinT, y: C.y + dx * sinT + dy * cosT, depth: (Math.sin(t) + 1) / 2 };
  };
  const place = (svg: SVGSVGElement, i: number, t: number) => {
    const p = at(i, t), sc = 0.72 + 0.48 * p.depth, front = p.depth >= 0.5;
    const tr = `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${sc.toFixed(3)})`;
    const lit = `rotate(${((Math.atan2(p.y - C.y, p.x - C.x) * 180) / Math.PI).toFixed(1)})`;
    svg.querySelectorAll<SVGGElement>(`[data-pl="${i}"]`).forEach((n) => {
      n.setAttribute('transform', tr);
      n.style.visibility = (n.dataset.layer === 'front') === front ? 'visible' : 'hidden';
      n.querySelector('[data-night]')?.setAttribute('transform', lit);
    });
  };
  const angles = useRef(RINGS.map((g) => g.a0));
  const raf = useRef(0);
  useStill(svgRef, (still) => {
    cancelAnimationFrame(raf.current);
    const svg = svgRef.current;
    if (!svg) return;
    RINGS.forEach((_, i) => place(svg, i, angles.current[i]));
    if (still) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      // held still while the page glides between home and the fest page: redrawing the big system every frame
      // on top of the moving page was what made the glide judder
      if (document.documentElement.classList.contains('cz-glide')) { raf.current = requestAnimationFrame(tick); return; }
      RINGS.forEach((g, i) => { angles.current[i] += (dt * 2 * Math.PI) / g.dur; place(svg, i, angles.current[i]); });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  });
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const half = (g: (typeof RINGS)[number], far: boolean) =>
    far ? `M ${C.x - g.rx} ${C.y} A ${g.rx} ${g.ry} 0 0 1 ${C.x + g.rx} ${C.y}` : `M ${C.x + g.rx} ${C.y} A ${g.rx} ${g.ry} 0 0 1 ${C.x - g.rx} ${C.y}`;
  const tilt = `rotate(${(TILT * 180) / Math.PI} ${C.x} ${C.y})`;
  const planet = (k: ArenaKey, i: number, layer: 'front' | 'back') => {
    const a = ARENA_COLORS[k], g = RINGS[i], p = at(i, g.a0), front = p.depth >= 0.5;
    const pick = onPick ? () => onPick(k) : undefined;
    return (
      <g key={k + layer} data-pl={i} data-layer={layer} transform={`translate(${p.x} ${p.y}) scale(${0.72 + 0.48 * p.depth})`}
        style={{ visibility: (layer === 'front') === front ? 'visible' : 'hidden', cursor: pick ? 'pointer' : undefined }}
        className="cz-planet-g" role={pick ? 'button' : undefined} tabIndex={pick ? 0 : undefined} aria-label={pick ? `Open ${a.name}` : undefined}
        onClick={pick} onKeyDown={pick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } } : undefined}>
        <g className="cz-pl">
          <g transform={`scale(${(g.r / 58).toFixed(4)})`}>
            <PlanetBody arena={k} uid={`${uid}-${layer}`} core />
            {/* night side: lit from the centre of the system, the far side in shadow (turned each frame) */}
            <circle r="58.5" fill={`url(#${uid}-night)`} data-night />
          </g>
          <text y={g.r + 30} textAnchor="middle" className="cz-pl-name" fill="#ffffff">{a.name}</text>
        </g>
      </g>
    );
  };
  return (
    <svg ref={svgRef} role="img" aria-label="COSMOS'27 at the centre, with the four arenas SuperNova, Nebula, BigBang and Orbit circling it like planets"
      viewBox="0 50 1280 660" className={cx('cz-orbits w-full h-auto overflow-visible', className)}>
      <defs>
        <linearGradient id={`${uid}-night`} x1="0" y1="0" x2="1" y2="0" gradientUnits="objectBoundingBox">
          <stop offset="0" stopColor="#03040a" stopOpacity="0" /><stop offset=".5" stopColor="#03040a" stopOpacity=".08" />
          <stop offset=".72" stopColor="#03040a" stopOpacity=".55" /><stop offset="1" stopColor="#03040a" stopOpacity=".82" />
        </linearGradient>
      </defs>
      {/* a faint ring of dust beyond the outer orbit, and the asteroid belt between the second and third orbits:
          a few paths of dots (grouped by brightness), not hundreds of separate circles */}
      <g transform={tilt} className="cz-belt">
        {BELTS.map((b, k) => <path key={k} d={b.d} fill="#cfd8ee" fillOpacity={b.o} />)}
      </g>
      {/* far halves of the rings and the far-side planets: behind the logo */}
      <g transform={tilt}>{RINGS.map((g, i) => <path key={i} d={half(g, true)} fill="none" stroke="#ffffff" strokeOpacity={0.1 - i * 0.015} />)}</g>
      {ARENA_ORDER.map((k, i) => planet(k, i, 'back'))}
      <image href={COSMOS_LOGO} x={C.x - 330} y={C.y - 114} width="660" height="227" />
      {/* near halves and near-side planets: in front of it */}
      <g transform={tilt}>{RINGS.map((g, i) => <path key={i} d={half(g, false)} fill="none" stroke="#ffffff" strokeOpacity={0.32 - i * 0.05} />)}</g>
      {ARENA_ORDER.map((k, i) => planet(k, i, 'front'))}
    </svg>
  );
}

/**
 * One planet drawing, used everywhere a world's planet appears (circling the home logo, flying, and big on its
 * world's page), so it always looks the same: a lit sphere in the world's colours turning on its own axis (surface
 * bands drifting across it), a soft halo and the world's mark (Orbit's ring, SuperNova's corona, Nebula's haze). Drawn on a sphere of radius 58 around 0,0; `uid` keeps its gradient and clip ids unique per copy
 * (a gradient found in a hidden copy does not paint).
 */
function PlanetBody({ arena, uid, core }: { arena: ArenaKey; uid: string; core?: boolean }) {
  const a = ARENA_COLORS[arena];
  const id = `pb-${arena}-${uid}`;
  return (
    <>
      <defs>
        <radialGradient id={`${id}-p`} cx="36%" cy="32%" r="70%">
          <stop offset="0" stopColor="#ffffff" /><stop offset=".3" stopColor={a.light} /><stop offset=".85" stopColor={a.color} /><stop offset="1" stopColor="#1a1030" />
        </radialGradient>
        <radialGradient id={`${id}-h`}>
          <stop offset=".42" stopColor={a.color} stopOpacity=".4" /><stop offset="1" stopColor={a.color} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-s`} cx="30%" cy="28%" r="85%">
          <stop offset=".45" stopColor="#04050b" stopOpacity="0" /><stop offset="1" stopColor="#04050b" stopOpacity=".62" />
        </radialGradient>
        <clipPath id={`${id}-c`}><circle r="58" /></clipPath>
      </defs>
      <circle r={arena === 'supernova' ? 98 : 88} fill={`url(#${id}-h)`} className={arena === 'supernova' ? 'wp-corona' : undefined} />
      {arena === 'nebula' && <ellipse rx="96" ry="40" fill={a.color} fillOpacity=".12" transform="rotate(-20)" />}
      {arena === 'orbit' && <ellipse rx="96" ry="24" fill="none" stroke={a.light} strokeOpacity=".5" strokeWidth="5" transform="rotate(-14)" />}
      <circle r="58" fill={`url(#${id}-p)`} data-orbit-core={core ? arena : undefined} />
      <g clipPath={`url(#${id}-c)`}>
        <g className="cz-spin wp-spin" style={{ ['--w' as string]: '116px' }}>
          {[-2, 0].map((ox) => (
            <g key={ox} transform={`translate(${ox * 58} 0)`}>
              <ellipse cx="29" cy="-22" rx="44" ry="7" fill="#000" fillOpacity=".15" />
              <ellipse cx="76" cy="10" rx="34" ry="6" fill="#fff" fillOpacity=".15" />
              <ellipse cx="52" cy="32" rx="28" ry="5" fill="#000" fillOpacity=".13" />
              <ellipse cx="18" cy="-44" rx="22" ry="4" fill="#fff" fillOpacity=".1" />
              <ellipse cx="96" cy="-4" rx="16" ry="5" fill="#000" fillOpacity=".1" />
            </g>
          ))}
        </g>
      </g>
      <circle r="58" fill={`url(#${id}-s)`} />
      {arena === 'orbit' && <path d="M -96 0 A 96 24 0 0 0 96 0" fill="none" stroke={a.light} strokeWidth="5" transform="rotate(-14)" />}
    </>
  );
}

/** A world's planet, big, for the top of its page (the same drawing as in the home orbit). The sphere's own box is
 *  the element marked data-world-planet, so the planet flying in from the home orbit lands exactly on it. */
export function WorldPlanet({ arena }: { arena: ArenaKey }) {
  const uid = useId().replace(/:/g, '');
  return (
    <div className="wp relative w-full aspect-square">
      <svg viewBox="-100 -100 200 200" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
        <PlanetBody arena={arena} uid={uid} />
      </svg>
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
type Flight = { key: ArenaKey; from: DOMRect; dir: 'in' | 'out'; art?: SVGSVGElement; dur: number };
let flight: Flight | null = null;
// what to do once the planet has landed (switching worlds: the next planet leaves its orbit right after)
let after: (() => void) | null = null;
const runAfter = () => { const cb = after; after = null; if (cb) window.setTimeout(cb, 0); };
const onScreen = (r: DOMRect) => r.width > 2 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
const orbitDot = (key: string) => document.querySelector(`[data-orbit-core="${key}"]`) as SVGGraphicsElement | null;
// the big planet that is actually shown (a page can hold a phone copy and a laptop copy; one has no size)
const bigPlanet = (key: string) => [...document.querySelectorAll(`[data-world-planet="${key}"]`)].find((e) => e.getBoundingClientRect().width > 2) as HTMLElement | undefined ?? null;
type SwapFlight = { to: string; from: DOMRect; art: SVGSVGElement; dir: 1 | -1 };
// The stand-in holds its surface still while it flies, but the real planet's bands keep turning; shown again, they
// would sit somewhere else (a visible jump: the "blink" on landing). So the real planet's turning is set back to the
// stand-in's moment first: same drawing, same instant, no jump.
const syncTurn = (ghost: Element, real: Element | null | undefined) => {
  if (!real || !('getAnimations' in ghost)) return;
  try {
    const ga = ghost.getAnimations({ subtree: true }), ra = (real as HTMLElement).getAnimations({ subtree: true });
    if (ga.length && ga.length === ra.length) ra.forEach((an, i) => { an.currentTime = ga[i].currentTime; });
  } catch { /* older browser: the bands may jump a little */ }
};
let swapF: SwapFlight | null = null;
const makeGhost = (art: SVGSVGElement, D: number) => {
  const ghost = document.createElement('div');
  ghost.className = 'wp-ghost';
  const G = D / .58;
  ghost.style.width = ghost.style.height = `${G}px`;
  art.removeAttribute('class');
  art.setAttribute('width', '100%'); art.setAttribute('height', '100%');
  art.style.overflow = 'visible';
  ghost.appendChild(art);
  document.body.appendChild(ghost);
  return { ghost, G };
};
function runSwap(sf: SwapFlight) {
  const dest = bigPlanet(sf.to), to = dest?.getBoundingClientRect();
  const wp = dest?.closest('.wp') as HTMLElement | null;
  const art = wp?.querySelector('svg')?.cloneNode(true) as SVGSVGElement | undefined;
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
    else { syncTurn(inn.ghost, wp); wp.style.opacity = ''; out.ghost.remove(); requestAnimationFrame(() => inn.ghost.remove()); }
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
    const art = dir === 'out' ? (el?.closest('.wp')?.querySelector('svg')?.cloneNode(true) as SVGSVGElement | undefined) : undefined;
    if (r && onScreen(r)) flight = { key: key as ArenaKey, from: r, dir, art, dur: opts.dur ?? 950 };
  },
  /** switching straight from one world to the next: this planet leaves its page to one side while the next one
   *  sweeps in from the other side to its place (like one robot stepping out as the next steps in) */
  swap(fromKey: string, toKey: string) {
    flight = null; after = null; swapF = null;
    if (!(fromKey in ARENA_COLORS) || !(toKey in ARENA_COLORS) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = bigPlanet(fromKey), r0 = el?.getBoundingClientRect();
    const art = el?.closest('.wp')?.querySelector('svg')?.cloneNode(true) as SVGSVGElement | undefined;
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
    const art = f.art ?? ((f.dir === 'in' ? dest.closest('.wp') : null)?.querySelector('svg')?.cloneNode(true) as SVGSVGElement | undefined);
    if (!art) { hide.forEach((n) => { n.style.opacity = ''; }); runAfter(); return; }
    const ghost = document.createElement('div');
    ghost.className = 'wp-ghost';
    const big = f.dir === 'in' ? to : f.from;               // the sphere at its big size
    const D = big.width, G = D / .58;                       // the drawing's box is the sphere / 0.58
    ghost.style.width = ghost.style.height = `${G}px`;
    art.removeAttribute('class');
    art.setAttribute('width', '100%'); art.setAttribute('height', '100%');
    art.style.overflow = 'visible';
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
        if (f.dir === 'in') syncTurn(ghost, dest.closest('.wp'));
        ghost.remove();
        hide.forEach((n) => { n.style.opacity = ''; });
        runAfter();
      } else {
        // the real planet comes back at once under the stand-in (one repaint), and only the stand-in, a layer of
        // its own, fades: fading the real planet would repaint the whole orbit / page on every frame
        if (f.dir === 'in') syncTurn(ghost, dest.closest('.wp'));
        hide.forEach((n) => { n.style.opacity = ''; });
        ghost.style.transition = 'opacity .22s ease-out'; ghost.style.opacity = '0';
        window.setTimeout(() => ghost.remove(), 260);
      }
    };
    requestAnimationFrame(step);
  }
};
