import { useEffect, useRef, useState } from 'react';

/* ------------------------------------------------------------------------------------------------------------------ *
 *  Two canvases for the sky behind the site.
 *  DeepSky: drawn once (and again on resize), never animated: thousands of stars in true colours (blue-white hot stars
 *  to orange cool ones) with a few bright ones carrying soft halos and diffraction spikes, the Milky Way as a dense
 *  river of faint stars with dark dust lanes across it, two far galaxies, a star cluster and faint red gas wisps.
 *  SkyMeteors: now and then a meteor burns across: it curves slightly as it falls, its trail tapers and fades
 *  behind it, it brightens, sometimes flares and breaks into sparks, and burns out. The canvas only animates while a
 *  meteor is alight, and none start while the page is gliding between pages, hidden, or for reduced motion.
 * ------------------------------------------------------------------------------------------------------------------ */

// a seeded random, so the sky is the same on every visit
const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

// star colour by temperature class, weighted the way the sky looks to the eye (mostly white, some blue, a few warm)
const STAR_COLS: [number, string][] = [[0.16, '170,195,255'], [0.36, '205,220,255'], [0.72, '255,255,255'], [0.86, '255,244,220'], [0.95, '255,214,165'], [1, '255,180,130']];
const starCol = (r: number) => STAR_COLS.find(([p]) => r <= p)![1];

type Glint = { x: number; y: number; c: string; L: number; dur: number; delay: number };
function paintDeepSky(cv: HTMLCanvasElement): Glint[] {
  const glints: Glint[] = [];
  // weak devices: fewer of the faintest stars, painted less finely
  const low = document.documentElement.classList.contains('tier-low'), some = low ? 0.4 : 1;
  const dpr = Math.min(window.devicePixelRatio || 1, low ? 1 : 1.5);
  const W = window.innerWidth, H = window.innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d');
  if (!g) return glints;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const R = rng(20270211);
  const area = (W * H) / (1440 * 900);

  // the Milky Way's axis: a band from lower left to upper right
  const ang = (-24 * Math.PI) / 180, ca = Math.cos(ang), sa = Math.sin(ang);
  const cx = W * 0.5, cy = H * 0.55;
  const toBand = (u: number, v: number) => ({ x: cx + u * ca - v * sa, y: cy + u * sa + v * ca });
  const bandW = Math.max(H * 0.17, 120);
  const gauss = () => { let s = 0; for (let k = 0; k < 4; k++) s += R(); return (s - 2) / 2; };

  // faint red emission gas (hydrogen) in a few wisps along the band
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 5; k++) {
    const p = toBand((R() - 0.5) * W * 1.1, gauss() * bandW * 0.8);
    const rr = (60 + R() * 140) * Math.sqrt(area + 0.3);
    const grd = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
    const c = k % 2 ? '200,70,120' : '150,80,200';
    grd.addColorStop(0, `rgba(${c},.07)`); grd.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = grd; g.beginPath(); g.ellipse(p.x, p.y, rr * 1.6, rr * 0.7, ang + (R() - 0.5) * 0.6, 0, Math.PI * 2); g.fill();
  }

  // the band's unresolved glow, then its countless faint stars
  for (let k = 0; k < 14; k++) {
    const p = toBand((k / 13 - 0.5) * W * 1.5, gauss() * bandW * 0.25);
    const rr = bandW * (1.1 + R() * 0.8);
    const grd = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
    grd.addColorStop(0, 'rgba(200,205,235,.045)'); grd.addColorStop(1, 'rgba(200,205,235,0)');
    g.fillStyle = grd; g.fillRect(p.x - rr, p.y - rr, rr * 2, rr * 2);
  }
  const bandN = Math.round(5200 * area * some);
  for (let k = 0; k < bandN; k++) {
    const p = toBand((R() - 0.5) * W * 1.6, gauss() * bandW);
    const a = 0.12 + R() * 0.45, s = 0.35 + R() * R() * 0.9;
    g.fillStyle = `rgba(${starCol(R())},${a.toFixed(3)})`;
    g.fillRect(p.x, p.y, s, s);
  }

  // dark dust lanes cutting along the band (they dim what is behind them)
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 26; k++) {
    const u = (R() - 0.5) * W * 1.5, v = (R() - 0.45) * bandW * 0.55;
    const p = toBand(u, v);
    const rx = 40 + R() * 160, ry = 6 + R() * 22;
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grd.addColorStop(0, 'rgba(0,0,0,.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.translate(p.x, p.y); g.rotate(ang + (R() - 0.5) * 0.35); g.scale(rx, ry);
    g.fillStyle = grd; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill(); g.restore();
  }
  g.globalCompositeOperation = 'lighter';

  // the field stars all over: most tiny and faint, a few bright
  const fieldN = Math.round(1700 * area * some);
  for (let k = 0; k < fieldN; k++) {
    const x = R() * W, y = R() * H, m = R();
    const s = m > 0.985 ? 1.6 + R() * 0.8 : m > 0.9 ? 0.9 + R() * 0.6 : 0.4 + R() * 0.5;
    const a = m > 0.9 ? 0.6 + R() * 0.4 : 0.15 + R() * 0.45;
    const c = starCol(R());
    if (s > 1.2) {   // a soft halo round the brighter ones
      const grd = g.createRadialGradient(x, y, 0, x, y, s * 4);
      grd.addColorStop(0, `rgba(${c},${(a * 0.35).toFixed(3)})`); grd.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = grd; g.fillRect(x - s * 4, y - s * 4, s * 8, s * 8);
    }
    g.fillStyle = `rgba(${c},${a.toFixed(3)})`;
    g.beginPath(); g.arc(x, y, s / 2, 0, Math.PI * 2); g.fill();
  }

  // a handful of bright stars with halos and four-point diffraction spikes
  const brightN = Math.max(5, Math.round(9 * area));
  for (let k = 0; k < brightN; k++) {
    const x = R() * W, y = R() * H, c = starCol(0.2 + R() * 0.75), L = 10 + R() * 22, s = 1.4 + R() * 1.2;
    const halo = g.createRadialGradient(x, y, 0, x, y, L * 0.9);
    halo.addColorStop(0, `rgba(${c},.5)`); halo.addColorStop(0.15, `rgba(${c},.14)`); halo.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = halo; g.fillRect(x - L, y - L, L * 2, L * 2);
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const ln = g.createLinearGradient(x - dx * L, y - dy * L, x + dx * L, y + dy * L);
      ln.addColorStop(0, `rgba(${c},0)`); ln.addColorStop(0.5, `rgba(${c},.55)`); ln.addColorStop(1, `rgba(${c},0)`);
      g.strokeStyle = ln; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - dx * L, y - dy * L); g.lineTo(x + dx * L, y + dy * L); g.stroke();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, s, 0, Math.PI * 2); g.fill();
    // each one also flares now and then (an element over it, see DeepSky): every 7 – 15 s, out of step
    glints.push({ x, y, c, L, dur: 7 + R() * 8, delay: -R() * 15 });
  }

  // a star cluster: a tight swarm of blue-white stars
  {
    const x = W * (0.18 + R() * 0.15), y = H * (0.14 + R() * 0.12);
    for (let k = 0; k < 70; k++) {
      const r = Math.pow(R(), 1.8) * 34, t = R() * Math.PI * 2;
      g.fillStyle = `rgba(${starCol(R() * 0.5)},${(0.35 + R() * 0.55).toFixed(2)})`;
      g.beginPath(); g.arc(x + Math.cos(t) * r, y + Math.sin(t) * r, 0.35 + R() * 0.7, 0, Math.PI * 2); g.fill();
    }
    const grd = g.createRadialGradient(x, y, 0, x, y, 30);
    grd.addColorStop(0, 'rgba(190,210,255,.10)'); grd.addColorStop(1, 'rgba(190,210,255,0)');
    g.fillStyle = grd; g.fillRect(x - 30, y - 30, 60, 60);
  }

  // two far galaxies: a tilted spiral-ish disc with a warm core, and a small edge-on one
  const galaxy = (x: number, y: number, rx: number, ry: number, rot: number, warm: boolean) => {
    g.save(); g.translate(x, y); g.rotate(rot);
    const disc = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    disc.addColorStop(0, warm ? 'rgba(255,236,200,.55)' : 'rgba(225,230,255,.5)');
    disc.addColorStop(0.18, warm ? 'rgba(240,215,190,.22)' : 'rgba(200,210,255,.2)');
    disc.addColorStop(1, 'rgba(180,190,255,0)');
    g.scale(1, ry / rx); g.fillStyle = disc; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
    // two faint arms
    g.strokeStyle = 'rgba(200,210,255,.08)'; g.lineWidth = rx * 0.12;
    for (const sgn of [1, -1]) { g.beginPath(); for (let t = 0; t < 3.2; t += 0.1) { const r = rx * 0.15 + t * rx * 0.22; g.lineTo(sgn * Math.cos(t) * r, sgn * Math.sin(t) * r); } g.stroke(); }
    g.restore();
  };
  galaxy(W * (0.78 + R() * 0.1), H * (0.7 + R() * 0.12), 26, 11, -0.5, true);
  galaxy(W * (0.42 + R() * 0.15), H * (0.08 + R() * 0.08), 16, 4, 0.35, false);
  g.globalCompositeOperation = 'source-over';
  return glints;
}

export function DeepSky() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [glints, setGlints] = useState<Glint[]>([]);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    setGlints(paintDeepSky(cv));
    let t = 0, lastW = window.innerWidth;
    // repaint only when the width changes (a phone's address bar showing / hiding changes the height alone)
    const onResize = () => { clearTimeout(t); t = window.setTimeout(() => { if (window.innerWidth !== lastW) { lastW = window.innerWidth; setGlints(paintDeepSky(cv)); } }, 250); };
    window.addEventListener('resize', onResize);
    return () => { clearTimeout(t); window.removeEventListener('resize', onResize); };
  }, []);
  // the bright stars flare in turn: a brief swell of light and longer spikes, then back to their steady glow
  // (opacity and transform only, so it costs nothing per frame)
  return (
    <>
      <canvas ref={ref} className="cz-deepsky" aria-hidden="true" />
      <div className="cz-glints" aria-hidden="true">
        {glints.map((k, i) => (
          <i key={i} style={{ left: k.x, top: k.y, ['--c' as string]: k.c, ['--L' as string]: `${(k.L * 2.6).toFixed(0)}px`,
            animationDuration: `${k.dur.toFixed(1)}s`, animationDelay: `${k.delay.toFixed(1)}s` }} />
        ))}
      </div>
    </>
  );
}

type Meteor = {
  x: number; y: number; vx: number; vy: number; ax: number; ay: number;
  t: number; life: number; size: number; col: string; flare: number;
  trail: { x: number; y: number; t: number }[]; sparks: { x: number; y: number; vx: number; vy: number; t: number }[];
};
// meteor colours: mostly white-blue, sometimes the green of magnesium or the orange of sodium
const METEOR_COLS = ['225,235,255', '225,235,255', '210,228,255', '200,255,220', '255,220,180'];

export function SkyMeteors() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const g = cv.getContext('2d');
    if (!g) return;
    let dpr = 1, W = 0, H = 0;
    const size = () => { dpr = Math.min(window.devicePixelRatio || 1, 1.5); W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
    size();
    const meteors: Meteor[] = [];
    let raf = 0, last = 0, spawnT = 0;
    const R = Math.random;
    const busy = () => document.hidden || document.documentElement.classList.contains('cz-glide');
    const spawn = () => {
      // starts high on the screen, falls at 18°–50° below the horizon, to the left or right
      const dir = R() < 0.5 ? 1 : -1;
      const a = ((18 + R() * 32) * Math.PI) / 180;
      const speed = (W * (0.75 + R() * 0.75));   // px a second: it crosses a good part of the screen in under a second
      const life = 0.55 + R() * 0.6;
      const vx = Math.cos(a) * speed * dir, vy = Math.sin(a) * speed;
      // a slight bend: pulled a little further down as it goes
      const ax = -vx * 0.05, ay = speed * (0.1 + R() * 0.18);
      meteors.push({
        x: dir > 0 ? R() * W * 0.65 : W * 0.35 + R() * W * 0.65, y: R() * H * 0.45,
        vx, vy, ax, ay, t: 0, life, size: 0.9 + R() * 0.9,
        col: METEOR_COLS[Math.floor(R() * METEOR_COLS.length)], flare: R() < 0.3 ? 0.55 + R() * 0.3 : 0,
        trail: [], sparks: []
      });
    };
    const schedule = () => { spawnT = performance.now() + 2600 + R() * 5200; };
    schedule();
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.t += dt;
        m.vx += m.ax * dt; m.vy += m.ay * dt;
        m.x += m.vx * dt; m.y += m.vy * dt;
        const k = m.t / m.life;
        // brightness: catches fast, burns, (maybe flares), dies away
        let b = k < 0.15 ? k / 0.15 : k < 0.7 ? 1 : Math.max(0, 1 - (k - 0.7) / 0.3);
        if (m.flare && Math.abs(k - m.flare) < 0.06) b = Math.min(1.8, b + (1 - Math.abs(k - m.flare) / 0.06) * 0.9);
        if (m.flare && k > m.flare && m.sparks.length === 0) {
          for (let s = 0; s < 5; s++) m.sparks.push({ x: m.x, y: m.y, vx: m.vx * (0.55 + R() * 0.3) + (R() - 0.5) * 120, vy: m.vy * (0.55 + R() * 0.3) + (R() - 0.5) * 120, t: 0 });
        }
        if (k < 1) m.trail.push({ x: m.x, y: m.y, t: m.t });
        // the trail is the last ~0.2 s of the path: thick and bright at the head, thin and dim at the tail
        const keep = 0.2;
        while (m.trail.length && m.t - m.trail[0].t > keep) m.trail.shift();
        const n = m.trail.length;
        // drawn over itself plainly (not added), with flat ends, so the joins between pieces show no beads
        g.globalCompositeOperation = 'source-over';
        g.lineCap = 'butt';
        for (let j = 1; j < n; j++) {
          const p0 = m.trail[j - 1], p1 = m.trail[j];
          const f = j / n;   // 0 tail .. 1 head
          g.strokeStyle = `rgba(${m.col},${(f * f * 0.85 * b).toFixed(3)})`;
          g.lineWidth = m.size * (0.2 + f * 1.4);
          g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
        }
        g.globalCompositeOperation = 'lighter';
        // the head: a small hot point with a glow
        if (k < 1 && b > 0) {
          const r = m.size * (3 + b * 3);
          const grd = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, r);
          grd.addColorStop(0, `rgba(255,255,255,${(0.95 * Math.min(1, b)).toFixed(3)})`);
          grd.addColorStop(0.25, `rgba(${m.col},${(0.45 * Math.min(1, b)).toFixed(3)})`);
          grd.addColorStop(1, `rgba(${m.col},0)`);
          g.fillStyle = grd; g.fillRect(m.x - r, m.y - r, r * 2, r * 2);
        }
        // sparks from a flare: they slow, fall and fade
        for (const s of m.sparks) {
          s.t += dt; s.vx *= 0.96; s.vy = s.vy * 0.96 + 60 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
          const a = Math.max(0, 1 - s.t / 0.45);
          g.fillStyle = `rgba(${m.col},${(a * 0.9).toFixed(3)})`;
          g.beginPath(); g.arc(s.x, s.y, 0.9, 0, Math.PI * 2); g.fill();
        }
        if (k >= 1 && n <= 1 && m.sparks.every((s) => s.t > 0.45)) meteors.splice(i, 1);
      }
      g.globalCompositeOperation = 'source-over';
      if (meteors.length) raf = requestAnimationFrame(draw);
      else { raf = 0; last = 0; g.clearRect(0, 0, W, H); }
    };
    // a light timer decides when the next one starts; the canvas only runs frames while one is alight
    const tick = window.setInterval(() => {
      if (performance.now() < spawnT || busy()) return;
      spawn();
      if (R() < 0.15) setTimeout(() => { if (!busy()) { spawn(); if (!raf) raf = requestAnimationFrame(draw); } }, 250 + R() * 500);   // now and then a second close behind
      schedule();
      if (!raf) raf = requestAnimationFrame(draw);
    }, 400);
    const onResize = () => size();
    window.addEventListener('resize', onResize);
    return () => { clearInterval(tick); cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
  }, []);
  return <canvas ref={ref} className="cz-meteors" aria-hidden="true" />;
}
