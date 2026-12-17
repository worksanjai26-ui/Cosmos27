import { useEffect, useRef, type RefObject } from 'react';

/* The worlds section's particle swarm. One set of dots follows the scroll: under the section title it is a dotted
   line; as each world comes to the middle of the screen the same dots stream into that world's shape, in its colour,
   in the open half beside its card. Every frame each dot eases towards where the current shape wants it, so a fast
   scroll simply re-aims dots that are still on their way: the swarm never has to finish one shape before the next.
   Plain 2D canvas, about 2 400 dots on strong machines (1 500 on weak ones), and it only runs while on screen. */

type P3 = [number, number, number];
type Shape = 'line' | 'supernova' | 'nebula' | 'bigbang' | 'orbit';
// each shape in two colours: its world colour, and an accent for its details (filaments, the inner glow, the flash
// of the big bang, the satellite)
const COLORS: Record<Shape, [number, number, number]> = {
  line: [226, 232, 248],
  supernova: [245, 185, 66],
  nebula: [224, 82, 156],
  bigbang: [168, 116, 255],
  orbit: [78, 168, 255]
};
const ACCENTS: Record<Shape, [number, number, number]> = {
  line: [226, 232, 248],
  supernova: [255, 104, 168],
  nebula: [96, 196, 255],
  bigbang: [255, 228, 176],
  orbit: [255, 212, 120]
};

// seeded random, so the shapes are the same on every visit
const rng0 = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
// warmed up: with a small seed the first few numbers all come out tiny (every filament / galaxy would land together)
const rng = (seed: number) => { const f = rng0(seed); for (let k = 0; k < 4; k++) f(); return f; };

/* The shapes, drawn after real pictures of each:
   supernova  a supernova remnant (like Cassiopeia A): a clumpy shell of gas with bright knotted filaments, brighter
              at its rim, a jet breaking out of it and a hot point at the heart
   nebula     a ring nebula (like the Ring or the Helix): a glowing ring of gas round a bluer inner glow, a pale star
              at the centre and faint wisps beyond the ring
   bigbang    the universe flying apart from one point: a hot core, matter streaming out in every direction, shock
              fronts rippling outwards and the first galaxies forming at the edge
   orbit      a planet and the dotted path of its orbit */
function buildShape(kind: Shape, n: number): { pts: P3[]; tone: Uint8Array } {
  const r = rng(kind.length * 7919 + 13);
  const pts: P3[] = [];
  const tone = new Uint8Array(n);
  const gauss = () => { let u = 0; for (let k = 0; k < 4; k++) u += r(); return (u - 2) / 2; };
  const onSphere = (i: number, total: number, rad: number): P3 => {
    const y = Math.max(-1, Math.min(1, 1 - (2 * (i + .5)) / total)), s = Math.sqrt(1 - y * y), a = i * 2.399963;
    return [Math.cos(a) * s * rad, y * rad, Math.sin(a) * s * rad];
  };
  const randDirFrom = (q: () => number): P3 => { const u = q() * 2 - 1, a = q() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [Math.cos(a) * s, u, Math.sin(a) * s]; };
  const randDir = (): P3 => { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [Math.cos(a) * s, u, Math.sin(a) * s]; };
  // the remnant's lumpy surface: its radius varies smoothly with direction
  const lump = (d: P3) => 1 + .04 * Math.sin(d[0] * 5.1 + d[1] * 2.3) + .035 * Math.sin(d[1] * 6.7 - d[2] * 3.1) + .025 * Math.sin(d[2] * 8.3 + d[0] * 4.4);
  for (let i = 0; i < n; i++) {
    switch (kind) {
      case 'line': {
        const b = i % 48;
        pts.push([-1.45 + (b / 47) * 2.9, (r() - .5) * .012, 0]);
        break;
      }
      case 'supernova': {
        const f = i / n;
        if (f < .44) {
          // the shell: a thick, lumpy sphere of gas
          const d = randDir(), rad = .74 * lump(d) + gauss() * .045;
          pts.push([d[0] * rad, d[1] * rad, d[2] * rad]);
        } else if (f < .8) {
          // knotted filaments: short bright arcs along the shell, in the accent colour
          const fil = i % 30, rf = rng(fil * 131 + 7);
          const c = [rf() * 2 - 1, rf() * 2 - 1, rf() * 2 - 1], cl = Math.hypot(c[0], c[1], c[2]) || 1;
          const ax = [rf() * 2 - 1, rf() * 2 - 1, rf() * 2 - 1];
          const t = (r() - .5) * 1.3;
          const dx = c[0] / cl + ax[0] * t, dy = c[1] / cl + ax[1] * t, dz = c[2] / cl + ax[2] * t, dl = Math.hypot(dx, dy, dz);
          const d: P3 = [dx / dl, dy / dl, dz / dl], rad = .76 * lump(d) + gauss() * .018;
          pts.push([d[0] * rad, d[1] * rad, d[2] * rad]); tone[i] = 1;
        } else if (f < .88) {
          // the jet breaking out through the shell, up and to the left, and a fainter one opposite
          const back = r() < .3, t = .55 + Math.pow(r(), .7) * (back ? .45 : .75), sp = .05 * (1 - (t - .55));
          const dir: P3 = back ? [.55, .8, .1] : [-.55, -.8, -.1];
          pts.push([dir[0] * t + gauss() * sp, dir[1] * t + gauss() * sp, dir[2] * t + gauss() * sp]); tone[i] = 1;
        } else if (f < .95) {
          // wisps of gas inside the shell
          const d = randDir(), rad = Math.pow(r(), .6) * .6;
          pts.push([d[0] * rad, d[1] * rad, d[2] * rad]);
        } else {
          // the hot point left at the heart
          const d = randDir(), rad = Math.abs(gauss()) * .05;
          pts.push([d[0] * rad, d[1] * rad, d[2] * rad]); tone[i] = 1;
        }
        break;
      }
      case 'nebula': {
        const f = i / n, a = r() * Math.PI * 2;
        if (f < .52) {
          // the ring: thick and bright on its inner edge, thinning outwards, with a clumpy texture
          const rad = .66 + Math.abs(gauss()) * .2 + .03 * Math.sin(a * 9);
          pts.push([Math.cos(a) * rad, Math.sin(a) * rad * .82, gauss() * .06]);
        } else if (f < .8) {
          // the bluer glow filling the ring
          const rad = Math.sqrt(r()) * .64;
          pts.push([Math.cos(a) * rad, Math.sin(a) * rad * .82, gauss() * .04]); tone[i] = 1;
        } else if (f < .9) {
          // faint wisps and loops beyond the ring
          const rad = .92 + Math.pow(r(), 2.2) * .26, w = .03 * Math.sin(a * 5);
          pts.push([Math.cos(a) * (rad + w), Math.sin(a) * (rad + w) * .82, gauss() * .1]);
        } else {
          // the pale star at the centre, and a few more stars of the inner glow
          const rad = r() < .5 ? Math.abs(gauss()) * .035 : Math.sqrt(r()) * .5;
          pts.push([Math.cos(a) * rad, Math.sin(a) * rad, 0]); tone[i] = 1;
        }
        break;
      }
      case 'bigbang': {
        // the universe flying apart from one point: a white-hot core, matter streaming straight out of it in every
        // direction (thick near the core, thinning and spreading as it goes), two shock fronts rippling outwards,
        // and the first galaxies (small spirals) forming at the edge
        const f = i / n;
        if (f < .1) {
          const d = randDir(), rad = Math.pow(r(), 2.2) * .16;
          pts.push([d[0] * rad, d[1] * rad, d[2] * rad]); tone[i] = 1;
        } else if (f < .66) {
          const ray = i % 72, dir = onSphere(ray, 72, 1), len = .72 + ((ray * 37) % 11) / 11 * .5;
          const t = .12 + Math.pow(r(), .7) * (len - .12), sp = .012 + t * .04;
          pts.push([dir[0] * t + gauss() * sp, dir[1] * t + gauss() * sp, dir[2] * t + gauss() * sp]);
          tone[i] = t < .3 ? 1 : 0;
        } else if (f < .86) {
          const d = randDir(), front = r() < .55 ? .5 : .95, rad = front + gauss() * .02;
          pts.push([d[0] * rad, d[1] * rad, d[2] * rad]);
        } else {
          // twelve galaxies, each a small two-armed spiral seen at its own angle
          const g = i % 12, rg = rng(g * 977 + 3), c = randDirFrom(rg), cr = 1.05 + rg() * .2;
          const arm = i % 2, t = r() * 2.4, ang = t * 2.2 + arm * Math.PI + rg() * 6, rr = .015 + t * .03;
          const ux = Math.cos(ang) * rr, uy = Math.sin(ang) * rr * .5;
          pts.push([c[0] * cr + ux, c[1] * cr + uy, c[2] * cr + ux * .5]); tone[i] = 1;
        }
        break;
      }
      case 'orbit': {
        const f = i / n;
        if (f < .6) {
          // the planet, with a few latitude bands picked out
          const p = onSphere(i, n * .6, .48);
          pts.push(p);
        } else if (f < .66) {
          // its thin atmosphere
          const d = randDir(), rad = .52 + r() * .03;
          pts.push([d[0] * rad, d[1] * rad, d[2] * rad]);
        } else {
          // the orbit, a fine dotted path round it
          const t = (Math.floor(r() * 110) / 110) * Math.PI * 2;
          pts.push([Math.cos(t) * .98, gauss() * .004, Math.sin(t) * .98]);
        }
        break;
      }
    }
  }
  return { pts, tone };
}

export function OrbMorph({ sectionRef }: { sectionRef: RefObject<HTMLElement> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current as HTMLCanvasElement | null, section = sectionRef.current as HTMLElement | null;
    if (!canvas || !section) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const html = document.documentElement;
    const N = html.classList.contains('tier-low') ? 1500 : html.classList.contains('tier-mid') ? 1900 : 2400;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const kinds: Shape[] = ['line', 'supernova', 'nebula', 'bigbang', 'orbit'];
    const shapes = Object.fromEntries(kinds.map((k) => [k, buildShape(k, N)])) as Record<Shape, { pts: P3[]; tone: Uint8Array }>;
    // each dot's place on the screen, and how quickly it answers (a little different per dot, so shapes form
    // in a flowing wave rather than all at once)
    const x = new Float32Array(N), y = new Float32Array(N), d = new Float32Array(N), ease = new Float32Array(N);
    const r = rng(99);
    // about twice as quick as before (each frame a dot covers 10 – 16 % of the way left, at 60 fps)
    for (let i = 0; i < N; i++) ease[i] = .1 + r() * .06;
    let inited = false, raf = 0, running = false, w = 0, h = 0, dpr = 1;
    let col = [...COLORS.line], col2 = [...ACCENTS.line];
    let t0 = performance.now(), last = 0;

    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    };
    // where each shape lives on screen right now: the dotted line under the title, each world in its open half
    const anchors = () => {
      const cr = canvas.getBoundingClientRect();
      const list: { kind: Shape; cx: number; cy: number; s: number }[] = [];
      const head = section.querySelector('[data-orb-line]') as HTMLElement | null;
      if (head) { const b = head.getBoundingClientRect(); list.push({ kind: 'line', cx: b.left + b.width / 2 - cr.left, cy: b.top + b.height / 2 - cr.top, s: Math.min(b.width, 520) / 2.9 }); }
      section.querySelectorAll<HTMLElement>('[data-stage-row]').forEach((row) => {
        const slot = row.querySelector<HTMLElement>('.roster-bot');
        const k = row.dataset.stageRow as Shape;
        if (!slot || !COLORS[k]) return;
        const b = slot.getBoundingClientRect();
        if (b.width < 2 || b.height < 2) return;   // a copy that is not shown (the phone list on a laptop)
        list.push({ kind: k, cx: b.left + b.width / 2 - cr.left, cy: b.top + b.height / 2 - cr.top, s: Math.min(b.width, b.height, 440) * .4 });
      });
      return { list, cr };
    };

    const frame = (now: number) => {
      raf = running ? requestAnimationFrame(frame) : 0;
      const { list } = anchors();
      if (!list.length) return;
      // the shape whose place is nearest the middle of the screen wins
      const mid = window.innerHeight * .5 - canvas.getBoundingClientRect().top;
      let best = list[0];
      for (const a of list) if (Math.abs(a.cy - mid) < Math.abs(best.cy - mid)) best = a;
      const { pts, tone } = shapes[best.kind];
      const time = still ? 0 : (now - t0) / 1000;
      // the easing follows real time, so a slow frame does not make the dots lag behind (smooth at any frame rate)
      const dt = last ? Math.min(3, (now - last) / 16.67) : 1;
      last = now;
      // the ring nebula faces you, turning slowly in its own plane; the rest turn about their upright axis
      const flat = best.kind === 'nebula';
      const spin = best.kind === 'line' ? 0 : time * (flat ? .1 : best.kind === 'orbit' ? .45 : .22), tilt = best.kind === 'orbit' ? .38 : flat ? .5 : .3;
      const cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
      const target = COLORS[best.kind], target2 = ACCENTS[best.kind];
      const ck = still ? 1 : 1 - Math.pow(1 - .09, dt);
      for (let c = 0; c < 3; c++) { col[c] += (target[c] - col[c]) * ck; col2[c] += (target2[c] - col2[c]) * ck; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      const rgb = `${col[0] | 0},${col[1] | 0},${col[2] | 0}`, rgb2 = `${col2[0] | 0},${col2[1] | 0},${col2[2] | 0}`;
      // dots in four brightness steps per colour, one path each (eight fills a frame instead of one per dot)
      const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D()], glow = new Path2D();
      for (let i = 0; i < N; i++) {
        const p = pts[i];
        // turn the shape, tip it towards the viewer, then project with perspective
        let rx: number, ry: number, rz2: number;
        if (flat) {
          const ax = p[0] * cs - p[1] * sn, ay = p[0] * sn + p[1] * cs;
          ry = ay * ct - p[2] * st; rz2 = ay * st + p[2] * ct; rx = ax;
        } else {
          rx = p[0] * cs + p[2] * sn; const rz = -p[0] * sn + p[2] * cs;
          ry = p[1] * ct - rz * st; rz2 = p[1] * st + rz * ct;
        }
        const persp = 2.6 / (2.6 + rz2);
        const wob = still ? 0 : Math.sin(time * 1.3 + i) * .6;
        const tx = best.cx + rx * best.s * persp + wob, ty = best.cy + ry * best.s * persp + (still ? 0 : Math.cos(time * 1.1 + i * 1.7) * .6);
        if (!inited || still) { x[i] = tx; y[i] = ty; d[i] = rz2; }
        else { const k = 1 - Math.pow(1 - ease[i], dt); x[i] += (tx - x[i]) * k; y[i] += (ty - y[i]) * k; d[i] += (rz2 - d[i]) * k; }
        const near = Math.max(0, Math.min(.999, (1 - d[i]) / 2));     // 0 far side … 1 near side
        const sz = 1.2 + near * 1.6, bk = ((near * 4) | 0) + (tone[i] ? 4 : 0);
        paths[bk].rect(x[i] - sz / 2, y[i] - sz / 2, sz, sz);
        // the nearer dots carry a faint halo, so the shape glows a little like real light
        if ((bk & 3) >= 2) glow.rect(x[i] - sz * 1.6, y[i] - sz * 1.6, sz * 3.2, sz * 3.2);
      }
      ctx.fillStyle = `rgba(${rgb},.07)`; ctx.fill(glow);
      for (let b = 0; b < 8; b++) { ctx.fillStyle = `rgba(${b < 4 ? rgb : rgb2},${(.3 + (b & 3) * .22).toFixed(2)})`; ctx.fill(paths[b]); }
      ctx.globalCompositeOperation = 'source-over';
      inited = true;
    };

    // the swarm is only shown on laptops and up: on a phone its canvas has no size, so it never runs there
    const start = () => { if (running || !canvas.clientWidth) return; running = true; t0 = performance.now() - 0; last = 0; raf = requestAnimationFrame(frame); };
    const stop = () => { running = false; cancelAnimationFrame(raf); raf = 0; };
    size();
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), { rootMargin: '100px 0px' });
    io.observe(section);
    const onResize = () => { size(); if (!running && canvas.clientWidth) requestAnimationFrame(frame); };
    window.addEventListener('resize', onResize);
    return () => { stop(); io.disconnect(); window.removeEventListener('resize', onResize); };
  }, [sectionRef]);
  return (
    <div className="orb-layer absolute inset-0 pointer-events-none hidden lg:block" aria-hidden="true">
      <canvas ref={canvasRef} className="sticky top-0 block w-full h-screen" />
    </div>
  );
}

/* ======================================================================================================== *
 *  EventSwarm: the world page's particle stage. One set of dots on the left of the event briefing that
 *  streams into the shape of the event being read (a rocket for the pitch, a lens for photography …) and
 *  re-forms as the visitor scrolls to the next one. The dots ease towards the new shape, so a quick scroll
 *  just re-aims dots still on their way. Runs only while on screen.
 * ======================================================================================================== */
type Spin = 'spin' | 'sway';
type EvShape = { pts: P3[]; mode: Spin; tilt: number };

function textPoints(txt: string, n: number, r: () => number): P3[] {
  const W = 260, H = 150, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) return [];
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 128px Oxanium, Manrope, sans-serif';
  g.fillText(txt, W / 2, H / 2 + 6);
  const data = g.getImageData(0, 0, W, H).data, on: number[] = [];
  for (let i = 0; i < W * H; i++) if (data[i * 4 + 3] > 140) on.push(i);
  const out: P3[] = [];
  for (let k = 0; k < n && on.length; k++) {
    const p = on[Math.floor(r() * on.length)], px = p % W, py = Math.floor(p / W);
    out.push([((px - W / 2) / (W / 2)) * 1.25, (-(py - H / 2) / (W / 2)) * 1.25, ((k % 3) - 1) * .09]);
  }
  return out;
}

function buildEvent(id: string, n: number): EvShape {
  const r = rng([...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) % 2147483646 + 1);
  const gauss = () => { let u = 0; for (let k = 0; k < 4; k++) u += r(); return (u - 2) / 2; };
  const pts: P3[] = [];
  const seg = (a: P3, b: P3, t = r()): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const sphere = (rad: number): P3 => { const y = r() * 2 - 1, s = Math.sqrt(1 - y * y), a = r() * Math.PI * 2; return [Math.cos(a) * s * rad, y * rad, Math.sin(a) * s * rad]; };
  const circle = (rad: number, z = 0, cx = 0, cy = 0, a = r() * Math.PI * 2): P3 => [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, z];
  let mode: Spin = 'spin', tilt = .3;
  switch (id) {
    case 'hackathon': {   // code brackets, in depth
      mode = 'sway'; tilt = .1;
      pts.push(...textPoints('</>', n, r));
      if (!pts.length) return buildEvent('', n);   // no canvas text: the wire globe
      break;
    }
    case 'poster': {      // a poster on an easel: frame, picture, title bar and lines of text, two legs
      mode = 'sway'; tilt = .08;
      const W = .62, H = .82;
      const edges: [P3, P3][] = [[[-W, H, 0], [W, H, 0]], [[W, H, 0], [W, -H, 0]], [[W, -H, 0], [-W, -H, 0]], [[-W, -H, 0], [-W, H, 0]]];
      for (let i = 0; i < n; i++) {
        const f = i / n;
        if (f < .3) { const [a, b] = pick(edges); pts.push(seg(a, b)); }
        else if (f < .45) pts.push(circle(.26 + gauss() * .01, 0, 0, .3));
        else if (f < .55) pts.push([(r() - .5) * .9, .66 + (r() - .5) * .07, 0]);
        else if (f < .88) { const line = Math.floor(r() * 5), len = [.95, .8, .9, .6, .75][line]; pts.push([-.45 + r() * len * .95, -.18 - line * .13, 0]); }
        else { const leg = i % 3; const a: P3 = leg === 0 ? [-.35, -H, 0] : leg === 1 ? [.35, -H, 0] : [0, -.2, -.05]; const b: P3 = leg === 0 ? [-.62, -1.25, .15] : leg === 1 ? [.62, -1.25, .15] : [0, -1.25, -.5]; pts.push(seg(a, b)); }
      }
      break;
    }
    case 'presentation-4': {   // a rocket lifting off: body, nose, three fins, a window and its flame
      tilt = .25;
      for (let i = 0; i < n; i++) {
        const f = i / n, a = r() * Math.PI * 2;
        if (f < .38) { const y = -.55 + r() * 1.05; pts.push([Math.cos(a) * .27, y, Math.sin(a) * .27]); }
        else if (f < .52) { const t = Math.pow(r(), .7), y = .5 + t * .5, rad = .27 * (1 - t) * (1 - t * .2); pts.push([Math.cos(a) * rad, y, Math.sin(a) * rad]); }
        else if (f < .68) { const fin = (i % 3) * (Math.PI * 2 / 3), u = r(), v = r() * (1 - u); const x = .27 + u * .3, y = -.55 + v * .5 - u * .12; pts.push([Math.cos(fin) * x, y, Math.sin(fin) * x]); }
        else if (f < .73) { const b = r() * Math.PI * 2; pts.push([Math.cos(b) * .1, .22 + Math.sin(b) * .1, .28]); }
        else { const t = Math.pow(r(), .8), rad = .05 + t * .3; pts.push([Math.cos(a) * rad * r(), -.6 - t * .75, Math.sin(a) * rad * r()]); }
      }
      break;
    }
    case 'paper': {       // an open book: two curved pages with lines of text, and the spine
      mode = 'sway'; tilt = .55;
      for (let i = 0; i < n; i++) {
        const f = i / n, side = i % 2 ? 1 : -1;
        const page = (u: number, v: number): P3 => [side * u * 1.0, v, .32 * Math.sin(u * Math.PI) * .7 - u * .05];
        if (f < .3) { const e = Math.floor(r() * 3); const u = e === 0 ? r() : e === 1 ? 1 : r(), v = e === 0 ? .65 : e === 1 ? (r() - .5) * 1.3 : -.65; pts.push(page(u, v)); }
        else if (f < .92) { const line = Math.floor(r() * 9); pts.push(page(.1 + r() * .78, .5 - line * .12)); }
        else pts.push([0, (r() - .5) * 1.3, 0]);
      }
      break;
    }
    case 'project': {     // a prototype: a wire cube holding a turned cube, corners joined
      tilt = .42;
      const cube = (s: number, rot = 0) => {
        const c: P3[] = [];
        for (const x of [-s, s]) for (const y of [-s, s]) for (const z of [-s, s]) c.push([x * Math.cos(rot) - z * Math.sin(rot), y, x * Math.sin(rot) + z * Math.cos(rot)]);
        const e: [P3, P3][] = [];
        for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) { const d = (a ^ b); if (d === 1 || d === 2 || d === 4) e.push([c[a], c[b]]); }
        return { c, e };
      };
      const O = cube(.68), I = cube(.32, Math.PI / 4);
      for (let i = 0; i < n; i++) {
        const f = i / n;
        if (f < .58) { const [a, b] = pick(O.e); pts.push(seg(a, b)); }
        else if (f < .84) { const [a, b] = pick(I.e); pts.push(seg(a, b)); }
        else { const k = Math.floor(r() * 8); pts.push(seg(I.c[k], O.c[k])); }
      }
      break;
    }
    case 'workshop-core': {   // a padlock: shackle arc, solid body, keyhole
      tilt = .15;
      for (let i = 0; i < n; i++) {
        const f = i / n;
        if (f < .3) {
          const t = r(), b = r() * Math.PI * 2, tube = .07;
          let cx: number, cy: number, dx: number, dy: number;
          if (t < .6) { const a = (t / .6) * Math.PI; cx = Math.cos(a) * .36; cy = .1 + Math.sin(a) * .36; dx = Math.cos(a); dy = Math.sin(a); }
          else { const side = t < .8 ? -1 : 1; cx = side * .36; cy = .1 - ((t - (side < 0 ? .6 : .8)) / .2) * .15; dx = side; dy = 0; }
          pts.push([cx + dx * Math.cos(b) * tube, cy + dy * Math.cos(b) * tube, Math.sin(b) * tube]);
        } else {
          let p: P3;
          for (;;) {
            const face = r();
            if (face < .7) { const z = r() < .5 ? .2 : -.2; p = [(r() - .5) * 1.1, -.05 - r() * .78, z]; }
            else if (face < .85) { const x = r() < .5 ? .55 : -.55; p = [x, -.05 - r() * .78, (r() - .5) * .4]; }
            else { const y = r() < .5 ? -.05 : -.83; p = [(r() - .5) * 1.1, y, (r() - .5) * .4]; }
            const kx = p[0], ky = p[1] + .4;
            const hole = p[2] > .19 && (kx * kx + ky * ky < .012 || (Math.abs(kx) < .035 && ky < 0 && ky > -.2));
            if (!hole) break;
          }
          pts.push(p);
        }
      }
      break;
    }
    case 'workshop-track-2': {   // a 3D bar chart: a floor grid and sixteen columns of different heights
      tilt = .5;
      const hts = [.4, .9, .6, 1.2, .7, 1.0, .5, .8, 1.3, .55, .95, .65, .75, 1.1, .45, .85];
      for (let i = 0; i < n; i++) {
        const f = i / n;
        if (f < .14) { const line = Math.floor(r() * 5), t = (r() - .5) * 1.6, at = -.8 + line * .4; pts.push(r() < .5 ? [at, -.7, t] : [t, -.7, at]); }
        else {
          const k = Math.floor(r() * 16), cx = -.6 + (k % 4) * .4, cz = -.6 + Math.floor(k / 4) * .4, h = hts[k], w = .11;
          const e = r();
          if (e < .62) { const sx = r() < .5 ? -w : w, sz = r() < .5 ? -w : w; pts.push([cx + sx, -.7 + r() * h, cz + sz]); }
          else { const t = (r() - .5) * 2 * w, s = r() < .5 ? -w : w; pts.push(r() < .5 ? [cx + t, -.7 + h, cz + s] : [cx + s, -.7 + h, cz + t]); }
        }
      }
      break;
    }
    case 'photography': {   // a camera lens seen from the front: barrel rings, a six-blade aperture, glass
      mode = 'sway'; tilt = .2;
      for (let i = 0; i < n; i++) {
        const f = i / n;
        if (f < .4) { const ring = Math.floor(r() * 4); pts.push(circle([.95, .86, .76, .66][ring] + gauss() * .006, [-.3, -.1, .05, .15][ring])); }
        else if (f < .55) { const a = r() * Math.PI * 2; pts.push([Math.cos(a) * .95, Math.sin(a) * .95, -.3 + r() * .45]); }
        else if (f < .85) { const k = Math.floor(r() * 6), a0 = k * Math.PI / 3, a1 = a0 + Math.PI / 3; const A: P3 = [Math.cos(a0) * .34, Math.sin(a0) * .34, .12], B: P3 = [Math.cos(a1 + .5) * .66, Math.sin(a1 + .5) * .66, .12]; pts.push(seg(A, B)); }
        else { const rad = Math.sqrt(r()) * .3; pts.push(circle(rad, .1)); }
      }
      break;
    }
    case 'quiz-fun': {   // a cricket ball: the leather and its raised, stitched seam
      tilt = .35;
      const R = .78;
      for (let i = 0; i < n; i++) {
        const f = i / n;
        if (f < .55) pts.push(sphere(R));
        else if (f < .8) { const a = r() * Math.PI * 2, off = r() < .5 ? -.07 : .07; pts.push([Math.cos(a) * R * Math.cos(off), Math.sin(off) * R, Math.sin(a) * R * Math.cos(off)]); }
        else { const st = Math.floor(r() * 56), a = (st / 56) * Math.PI * 2, t = (r() - .5) * .22; pts.push([Math.cos(a) * R * Math.cos(t), Math.sin(t) * R, Math.sin(a) * R * Math.cos(t)]); }
      }
      break;
    }
    case 'gaming': {   // a crosshair: rings, cross hairs with a gap at the centre, ticks, a red-dot centre
      mode = 'sway'; tilt = .1;
      for (let i = 0; i < n; i++) {
        const f = i / n;
        if (f < .3) pts.push(circle(.92 + gauss() * .006));
        else if (f < .5) { let a: number; do a = r() * Math.PI * 2; while (Math.abs(Math.sin(2 * a)) < .18); pts.push(circle(.55, 0, 0, 0, a)); }
        else if (f < .85) { const d = i % 4, t = .2 + r() * .95, a = d * Math.PI / 2; pts.push([Math.cos(a) * t, Math.sin(a) * t, 0]); }
        else if (f < .93) { const k = Math.floor(r() * 24), a = k * Math.PI / 12, t = .92 + r() * .1; pts.push([Math.cos(a) * t, Math.sin(a) * t, 0]); }
        else pts.push(circle(Math.sqrt(r()) * .07));
      }
      break;
    }
    default: {   // a wire globe
      for (let i = 0; i < n; i++) {
        const ring = i % 12, t = r() * Math.PI * 2;
        if (ring < 6) { const lon = (ring / 6) * Math.PI; pts.push([Math.cos(t) * Math.cos(lon) * .8, Math.sin(t) * .8, Math.cos(t) * Math.sin(lon) * .8]); }
        else { const lat = ((ring - 6) / 5 - .5) * 2.2, rr = Math.cos(lat) * .8; pts.push([Math.cos(t) * rr, Math.sin(lat) * .8, Math.sin(t) * rr]); }
      }
    }
  }
  while (pts.length < n) pts.push(pts[pts.length % Math.max(1, pts.length)] ?? [0, 0, 0]);
  return { pts, mode, tilt };
}

export function EventSwarm({ shape, rgb }: { shape: string; rgb: [number, number, number] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const want = useRef({ shape, rgb });
  want.current = { shape, rgb };
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const html = document.documentElement;
    const N = html.classList.contains('tier-low') ? 1200 : html.classList.contains('tier-mid') ? 1600 : 2000;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cache = new Map<string, EvShape>();
    const get = (id: string) => { let s = cache.get(id); if (!s) { s = buildEvent(id, N); cache.set(id, s); } return s; };
    const x = new Float32Array(N), y = new Float32Array(N), d = new Float32Array(N), ease = new Float32Array(N);
    const rr = rng(4242);
    for (let i = 0; i < N; i++) ease[i] = .05 + rr() * .05;
    let inited = false, raf = 0, running = false, w = 0, h = 0, dpr = 1, cur = '', since = 0;
    const col = [...want.current.rgb];
    const t0 = performance.now();
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    };
    const frame = (now: number) => {
      raf = running ? requestAnimationFrame(frame) : 0;
      if (!w || !h) return;
      const { shape: id, rgb } = want.current;
      if (id !== cur) { cur = id; since = now; }
      const S = get(id);
      const time = still ? 0 : (now - t0) / 1000;
      const ang = S.mode === 'spin' ? time * .32 : Math.sin(time * .45) * .5;
      const cs = Math.cos(ang), sn = Math.sin(ang), ct = Math.cos(S.tilt), st = Math.sin(S.tilt);
      for (let c = 0; c < 3; c++) col[c] += (rgb[c] - col[c]) * (still ? 1 : .06);
      const cx = w / 2, cy = h / 2, sc = Math.min(w, h) * .36;
      // right after a change the dots race a little faster, then settle into the gentle drift
      const boost = Math.max(0, 1 - (now - since) / 900) * .05;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()], glow = new Path2D();
      for (let i = 0; i < N; i++) {
        const p = S.pts[i];
        const rx = p[0] * cs + p[2] * sn, rz = -p[0] * sn + p[2] * cs;
        const ry = p[1] * ct - rz * st, rz2 = p[1] * st + rz * ct;
        const persp = 2.8 / (2.8 + rz2);
        const tx = cx + rx * sc * persp + (still ? 0 : Math.sin(time * 1.3 + i) * .5);
        const ty = cy - ry * sc * persp + (still ? 0 : Math.cos(time * 1.1 + i * 1.7) * .5);
        if (!inited || still) { x[i] = tx; y[i] = ty; d[i] = rz2; }
        else { const k = ease[i] + boost; x[i] += (tx - x[i]) * k; y[i] += (ty - y[i]) * k; d[i] += (rz2 - d[i]) * k; }
        const near = Math.max(0, Math.min(.999, (1 - d[i]) / 2));
        const sz = 1.1 + near * 1.5, bk = (near * 4) | 0;
        paths[bk].rect(x[i] - sz / 2, y[i] - sz / 2, sz, sz);
        if (bk >= 2) glow.rect(x[i] - sz * 1.6, y[i] - sz * 1.6, sz * 3.2, sz * 3.2);
      }
      const c = `${col[0] | 0},${col[1] | 0},${col[2] | 0}`;
      ctx.fillStyle = `rgba(${c},.07)`; ctx.fill(glow);
      for (let b = 0; b < 4; b++) { ctx.fillStyle = `rgba(${c},${(.3 + b * .22).toFixed(2)})`; ctx.fill(paths[b]); }
      ctx.globalCompositeOperation = 'source-over';
      inited = true;
    };
    const start = () => { if (running) return; running = true; raf = requestAnimationFrame(frame); };
    const stop = () => { running = false; cancelAnimationFrame(raf); raf = 0; };
    size();
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()));
    io.observe(canvas);
    const ro = new ResizeObserver(() => size());
    ro.observe(canvas);
    return () => { stop(); io.disconnect(); ro.disconnect(); };
  }, []);
  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" aria-hidden="true" />;
}
