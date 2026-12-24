/* Animations that keep running while nobody can see them still cost a style update every frame (on a phone that
   was a good part of each scrolling frame). This watches the looping decorations and pauses each one while it is
   off screen (the class `cz-off`, see index.css); it starts again, from where it was, as it comes back. New copies
   (a section that re-rendered) are picked up on the next scan. */
const LOOPS = [
  '.pass-deck', '.faq-coin-spin', '.tape-run', '.rk-fire', '.rk-fire-core', '.rk-glow', '.cz-divider',
  '.cz-spin', '.cz-travel', '.cz-sat', '.wp-corona', '.wp-shell', '.pv-conduit', '.cz-sunglow', '.tk', '.dl', '.cz-medal'
].join(',');

export function startOffscreenPause() {
  if (typeof IntersectionObserver === 'undefined') return;
  const seen = new WeakSet<Element>();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle('cz-off', !e.isIntersecting);
  }, { rootMargin: '120px 0px' });
  const scan = () => {
    document.querySelectorAll(LOOPS).forEach((el) => { if (!seen.has(el)) { seen.add(el); io.observe(el); } });
  };
  scan();
  // cheap: a selector query twice a second, and only while the tab is shown
  window.setInterval(() => { if (!document.hidden) scan(); }, 500);
}
