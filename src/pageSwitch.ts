/* Keeps heavy work out of the moment a page changes.
   - `pageSwitched()` is called as another page is opened; `whenCalm()` runs its work once the move has finished.
   - `view` is the scroll position and window height, kept up to date by events: asking the browser for them inside an
     animation makes it lay the page out again, on every frame. */
const MOVE = 1050;   // the planet's flight and the entrance of the page
let quietAt = 0;

const listeners = new Set<(ms: number) => void>();
export const pageSwitched = () => { quietAt = performance.now() + MOVE; listeners.forEach((f) => f(MOVE)); };
/** Tells `f` of every page change and how long it takes. Returns a function that stops it. */
export const onPageSwitch = (f: (ms: number) => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const isCalm = () => performance.now() >= quietAt;

/** Runs `fn` when no page change is under way (at once if there is none). Returns a function that cancels it. */
export function whenCalm(fn: () => void) {
  let timer = 0;
  const check = () => {
    const left = quietAt - performance.now();
    if (left > 0) timer = window.setTimeout(check, left + 5); else fn();
  };
  check();
  return () => clearTimeout(timer);
}

/** Waits for a moment with nothing else to do, so preparing something ahead of time is not felt. */
export const idleMoment = () => new Promise<void>((done) => {
  const go = () => whenCalm(done);
  if ('requestIdleCallback' in window) window.requestIdleCallback(go, { timeout: 1500 }); else setTimeout(go, 120);
});

export const view = { y: 0, h: 1 };
const read = () => { view.y = window.scrollY; view.h = Math.max(1, window.innerHeight); };
read();
window.addEventListener('scroll', read, { passive: true });
window.addEventListener('resize', read);

/** For work that would be felt: at once behind the loading screen, later only while the visitor's hands are still. */
let touched = 0;
for (const t of ['pointermove', 'pointerdown', 'wheel', 'touchmove', 'keydown', 'scroll'] as const) window.addEventListener(t, () => { touched = performance.now(); }, { passive: true });
export const restMoment = async () => {
  const covered = () => { const s = document.getElementById('splash'); return !!s && !s.classList.contains('sp-out'); };
  if (covered()) { await new Promise((r) => setTimeout(r)); return; }
  do await new Promise((r) => setTimeout(r, 250)); while (performance.now() - touched < 1200 || document.hidden);
  await idleMoment();
};

/** Settles once every place in space is prepared (Space.tsx), or there is no 3D. */
export let spaceMade: () => void = () => {};
export const spaceWarm = new Promise<void>((done) => { spaceMade = done; });
