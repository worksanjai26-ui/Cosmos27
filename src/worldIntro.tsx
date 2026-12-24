import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ARENA_COLORS, type ArenaKey } from './cosmos';

/**
 * A world's entrance film (public/worlds/<key>.mp4), played the first time a visitor opens that world.
 *
 *   open   a round portal opens where the visitor clicked (the planet) and grows over the whole screen,
 *          the film already running inside it; the letterbox bars slide in
 *   play   the world's page is switched in underneath (onCovered); the film plays, its name rises in,
 *          a hairline at the bottom runs with the film; Skip / Esc / a scroll ends it early
 *   close  the portal shrinks onto the world's big planet (the film turns into the planet) and fades
 *
 * Everything moves with transforms (Web Animations), so the compositor carries it, and the frame is a
 * 16:9 video with object-fit: cover, never a canvas.
 */
const BASE = import.meta.env.BASE_URL;
const small = () => window.matchMedia('(max-width: 820px)').matches || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const src = (key: string) => `${BASE}worlds/${key}${small() ? '-480' : ''}.mp4`;
export const worldStill = (key: string, which: 'first' | 'last') => `${BASE}worlds/${key}-${which}.webp`;

// One prepared <video> per world, made ahead (idle, or when the pointer heads for a planet) so the film is
// buffered by the time it is opened. The same element is moved into the portal.
const prepared = new Map<string, HTMLVideoElement>();
export function prepWorldFilm(key: string, eager = true) {
  if (!(key in ARENA_COLORS)) return null;
  let v = prepared.get(key);
  if (!v) {
    v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = eager ? 'auto' : 'metadata';
    v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    v.poster = worldStill(key, 'first');
    v.src = src(key);
    v.className = 'wi-video';
    prepared.set(key, v);
  } else if (eager && v.preload !== 'auto') {
    v.preload = 'auto';
    v.load();
  }
  return v;
}

export type FilmFrom = { x: number; y: number; r: number };
export const filmWanted = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const RATE = 1.12;   // a touch quicker than the source: the cuts land tighter

export function WorldIntro({ worldKey, from, title, tagline, sound, onCovered, onClosing, onDone, onSound }: {
  worldKey: ArenaKey; from: FilmFrom; title: string; tagline: string; sound: boolean;
  onCovered: () => void; onClosing?: () => void; onDone: () => void; onSound?: (playing: boolean) => void;
}) {
  const portalRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<'open' | 'play' | 'close'>('open');
  const [named, setNamed] = useState(false);
  const closing = useRef(false);
  const cb = useRef({ onCovered, onClosing, onDone, onSound });
  cb.current = { onCovered, onClosing, onDone, onSound };
  const close = useRef<() => void>(() => {});
  const c = ARENA_COLORS[worldKey];

  useEffect(() => {
    const portal = portalRef.current, frame = frameRef.current;
    if (!portal || !frame) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const R = Math.hypot(vw, vh) / 2 + 2;
    // the portal is a circle round the middle of the screen; it starts as a planet-sized disc where the click was
    portal.style.width = portal.style.height = `${R * 2}px`;
    portal.style.left = `${vw / 2 - R}px`; portal.style.top = `${vh / 2 - R}px`;
    frame.style.left = `${R - vw / 2}px`; frame.style.top = `${R - vh / 2}px`;
    frame.style.width = `${vw}px`; frame.style.height = `${vh}px`;
    // while the portal is a small disc the 16:9 film is zoomed to fill the circle (no black above and below it)
    const fill = `scale(${((R * 2) / Math.min(vw, vh)).toFixed(4)})`;
    const at = (x: number, y: number, r: number) => `translate3d(${(x - vw / 2).toFixed(1)}px, ${(y - vh / 2).toFixed(1)}px, 0) scale(${Math.max(0.002, r / R).toFixed(4)})`;

    const v = prepWorldFilm(worldKey)!;
    v.className = 'wi-video';
    v.currentTime = 0;
    v.playbackRate = RATE;
    v.muted = !sound;
    v.volume = 0.9;
    frame.prepend(v);
    let raf = 0, done = false, started = false, shown = false;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const d = v.duration || 8;
      if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, v.currentTime / d).toFixed(4)})`;
      if (!shown && v.currentTime > d * 0.42) { shown = true; setNamed(true); }
      if (v.currentTime >= d - 0.12) close.current();
    };
    const play = () => {
      if (started) return;
      started = true;
      v.play().then(() => { if (!v.muted) cb.current.onSound?.(true); }).catch(() => { v.muted = true; v.play().catch(() => {}); });
      raf = requestAnimationFrame(tick);
    };
    if (v.readyState >= 3) play(); else v.addEventListener('canplay', play, { once: true });
    // a slow network: wait a little on the poster frame, then go without the film
    const stall = window.setTimeout(() => { if (!started || v.readyState < 2) close.current(); }, 3200);
    const onEnd = () => close.current();
    v.addEventListener('ended', onEnd);

    const open = portal.animate(
      [{ transform: at(from.x, from.y, from.r), opacity: 0.85 }, { transform: at(vw / 2, vh / 2, R), opacity: 1 }],
      { duration: 820, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' });
    const openFill = frame.animate([{ transform: fill }, { transform: 'none' }], { duration: 820, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' });
    open.finished.then(() => { if (!closing.current) { setPhase('play'); cb.current.onCovered(); } }).catch(() => {});

    close.current = () => {
      if (closing.current) return;
      closing.current = true;
      clearTimeout(stall);
      const covered = open.playState === 'finished';
      if (!covered) { open.finish(); openFill.finish(); cb.current.onCovered(); }
      setPhase('close');
      cb.current.onClosing?.();
      // land on the world's big planet once the page under has its layout
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const dest = [...document.querySelectorAll(`[data-world-planet="${worldKey}"]`)]
          .map((e) => e.getBoundingClientRect()).find((r) => r.width > 2 && r.bottom > 0 && r.top < vh);
        const end = dest ? at(dest.left + dest.width / 2, dest.top + dest.height / 2, dest.width / 2) : `${at(vw / 2, vh / 2, R)} scale(1.18)`;
        const shrink = portal.animate(
          [{ transform: at(vw / 2, vh / 2, R), opacity: 1 }, { transform: end, opacity: 1, offset: 0.62 }, { transform: end, opacity: 0 }],
          { duration: dest ? 1150 : 700, easing: 'cubic-bezier(.65,0,.3,1)', fill: 'forwards' });
        if (dest) frame.animate([{ transform: 'none' }, { transform: fill, offset: 0.62 }, { transform: fill }], { duration: 1150, easing: 'cubic-bezier(.65,0,.3,1)', fill: 'forwards' });
        // the music comes back up as the film goes
        let faded = 0;
        const fade = window.setInterval(() => { v.volume = Math.max(0, v.volume - 0.08); if (++faded > 12) clearInterval(fade); }, 40);
        shrink.finished.catch(() => {}).then(() => {
          clearInterval(fade);
          if (done) return; done = true;
          v.pause(); cancelAnimationFrame(raf);
          cb.current.onSound?.(false);
          cb.current.onDone();
        });
      }));
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close.current(); } };
    let wheelAt = 0;
    const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaY) > 30 && performance.now() - wheelAt > 400) { wheelAt = performance.now(); close.current(); } };
    let ty = 0;
    const ts = (e: TouchEvent) => { ty = e.touches[0]?.clientY ?? 0; };
    const tm = (e: TouchEvent) => { if (Math.abs((e.touches[0]?.clientY ?? ty) - ty) > 60) close.current(); };
    const pop = () => close.current();
    window.addEventListener('keydown', key);
    window.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('touchstart', ts, { passive: true });
    window.addEventListener('touchmove', tm, { passive: true });
    window.addEventListener('popstate', pop);
    return () => {
      cancelAnimationFrame(raf); clearTimeout(stall);
      v.removeEventListener('canplay', play); v.removeEventListener('ended', onEnd);
      window.removeEventListener('keydown', key);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('touchstart', ts);
      window.removeEventListener('touchmove', tm);
      window.removeEventListener('popstate', pop);
      v.pause();
      if (!done) cb.current.onSound?.(false);
      v.remove();
    };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  // the sound button can be pressed while the film runs
  useEffect(() => {
    const v = prepared.get(worldKey);
    if (!v || closing.current) return;
    v.muted = !sound;
    cb.current.onSound?.(sound && !v.paused);
  }, [sound, worldKey]);

  const letters = [...title];
  return (
    <div className={`wi wi-${phase}${named ? ' wi-named' : ''}`} style={{ ['--c' as string]: c.color, ['--cl' as string]: c.light } as CSSProperties}
      role="dialog" aria-label={`${title}: entrance film`}>
      <div ref={portalRef} className="wi-portal">
        <div ref={frameRef} className="wi-frame">
          <img className="wi-poster" src={worldStill(worldKey, 'first')} alt="" draggable={false} />
          <i className="wi-grade" />
          <i className="wi-vig" />
          <i className="wi-grain" />
        </div>
        <i className="wi-rim" />
      </div>
      <i className="wi-bar wi-bar-t" /><i className="wi-bar wi-bar-b" />
      <div className="wi-title" aria-hidden={!named}>
        <p className="wi-eyebrow">World {c.numeral}</p>
        <h2 className="wi-name">{letters.map((ch, i) => <span key={i} style={{ ['--i' as string]: i } as CSSProperties}>{ch}</span>)}</h2>
        <p className="wi-tag">{tagline}</p>
      </div>
      <div className="wi-foot">
        <span className="wi-track"><span ref={barRef} className="wi-run" /></span>
        {/* like a streaming player's "Skip intro": a plain square button, the key that does the same, and an arrow */}
        <button type="button" className="wi-skip" onClick={() => close.current()}>
          <kbd aria-hidden="true">Esc</kbd><span>Skip intro</span>
          <svg viewBox="0 0 16 12" aria-hidden="true"><path d="M1 6h12M9 1.5 13.5 6 9 10.5" /></svg>
        </button>
      </div>
    </div>
  );
}
