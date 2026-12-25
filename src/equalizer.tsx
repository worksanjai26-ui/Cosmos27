import { useEffect, useRef } from 'react';
import { PHONE } from './phone';

/**
 * The music as a spectrum: rainbow bars with a small cap floating on each, standing on a line that mirrors them.
 * The bars follow the real music (levels() reads the player's frequencies); muted, they sink to a low resting row.
 */
const HUES: [string, string][] = [['#ff7a3d', '#d63fae'], ['#a6ff4d', '#ff8a2b'], ['#4dffd0', '#7bd63a'], ['#8f9bff', '#35dcd0'], ['#f25fe0', '#7f7bff']];

export function Equalizer({ levels, on, width, height, bars, mirror = true }: {
  levels: (out: Uint8Array<ArrayBuffer>) => boolean; on: boolean; width: number; height: number; bars: number; mirror?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, g = cv?.getContext('2d');
    if (!cv || !g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = width * dpr; cv.height = height * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const still = PHONE || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const base = mirror ? Math.round(height * 0.68) : height, step = width / bars, bw = Math.max(1.5, step * 0.68);
    const fills = HUES.map(([top, foot]) => { const f = g.createLinearGradient(0, 0, 0, base); f.addColorStop(0.1, top); f.addColorStop(1, foot); return f; });
    const h = new Float32Array(bars), cap = new Float32Array(bars), data = new Uint8Array(512);
    const top = new Float32Array(bars).fill(90);   // each bar's own recent loudest, so bass and treble both dance
    let raf = 0, last = 0;
    const rest = (i: number) => 0.1 + 0.05 * Math.sin(i * 0.9);
    const draw = () => {
      g.clearRect(0, 0, width, height);
      for (let i = 0; i < bars; i++) {
        const x = i * step + (step - bw) / 2, tall = h[i] * (base - 4);
        g.fillStyle = fills[i % fills.length];
        g.globalAlpha = on ? 1 : 0.55;
        g.fillRect(x, base - tall, bw, tall);
        if (mirror) {
          // the reflection: the same bar upside down, shorter and fading
          g.save(); g.translate(0, base * 1.42 + 1); g.scale(1, -0.42);
          g.globalAlpha = on ? 0.3 : 0.15; g.fillRect(x, base - tall, bw, tall); g.restore();
        }
        if (on) { g.globalAlpha = 0.95; g.fillStyle = '#8ff5ff'; g.fillRect(x, base - cap[i] * (base - 4) - 2.5, bw, 1.2); }
      }
      g.globalAlpha = 1;
      if (mirror) { g.fillStyle = 'rgba(214,190,255,.35)'; g.fillRect(0, base, width, 0.8); }
    };
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 30) return;               // about 30 pictures a second is plenty for this size
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const live = on && levels(data);
      let moving = false;
      for (let i = 0; i < bars; i++) {
        let to = rest(i);
        if (live) {
          // low notes on the left to high on the right, each bar a wider band than the one before
          const a = Math.floor(1 + 210 * Math.pow(i / bars, 2)), b = Math.max(a + 1, Math.floor(1 + 210 * Math.pow((i + 1) / bars, 2)));
          let s = 0; for (let k = a; k < b; k++) s = Math.max(s, data[k]);
          top[i] = Math.max(s, 60, top[i] - dt * 7);
          // the overall shape is a few soft hills; the music moves each bar under them
          const hill = 0.8 + 0.2 * Math.sin(i * 0.85 + now / 1400);
          to = Math.max(to, Math.pow(s / top[i], 3) * hill);
        }
        h[i] += (to - h[i]) * (1 - Math.exp(-dt * (to > h[i] ? 22 : 9)));
        cap[i] = Math.max(h[i], cap[i] - dt * 0.55);
        if (Math.abs(to - h[i]) > 0.004) moving = true;
      }
      draw();
      if (!on && !moving) { cancelAnimationFrame(raf); raf = 0; }
    };
    if (still) { for (let i = 0; i < bars; i++) h[i] = cap[i] = on ? 0.45 + 0.35 * Math.sin(i * 0.55) : rest(i); draw(); return; }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [levels, on, width, height, bars, mirror]);
  return <canvas ref={ref} style={{ width, height }} aria-hidden="true" />;
}
