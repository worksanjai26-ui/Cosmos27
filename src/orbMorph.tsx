import { useEffect, useRef, type RefObject } from 'react';

/* The worlds section's particle swarm. One set of dots follows the scroll: under the section title it is a dotted
   line; as each world comes to the middle of the screen the same dots stream into that world's shape, in its colour,
   in the open half beside its card. Every frame each dot eases towards where the current shape wants it, so a fast
   scroll simply re-aims dots that are still on their way: the swarm never has to finish one shape before the next.
   Drawn by the graphics card in one call (WebGL points; plain canvas where there is none), about 6 000 dots on strong
   machines (1 800 on weak ones), and it only runs while on screen. */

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
  supernova: [120, 150, 255],   // the blue shock front, as in the X-ray pictures
  nebula: [96, 196, 255],
  bigbang: [255, 228, 176],
  orbit: [255, 212, 120]
};

// seeded random, so the shapes are the same on every visit
const rng0 = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
// warmed up: with a small seed the first few numbers all come out tiny (every filament / galaxy would land together)
const rng = (seed: number) => { const f = rng0(seed); for (let k = 0; k < 4; k++) f(); return f; };

/* The shapes:
   supernova  a star blowing apart: a white-hot star with long rays of light, its matter streaming out of it (white,
              then gold, then rose as it cools) and the round blue blast wave it drives ahead
   nebula     a ring nebula (like the Ring or the Helix): a glowing ring of gas round a bluer inner glow, a pale star
              at the centre and faint wisps beyond the ring
   bigbang    the picture every textbook uses: a flash at one point on the left, opening like a trumpet into the
              universe, with the first galaxies forming and drifting towards its wide end
   orbit      a planet and the dotted path of its orbit
   `move` marks dots that travel: 1 out of the exploding star, 2 its blast wave, 3 along the trumpet; `fixed` ones do
   not turn with the shape. */
type Built = { pts: P3[]; rgb: Float32Array; size: Float32Array; move: Uint8Array; phase: Float32Array; fixed: Uint8Array; side: Float32Array; glow: Float32Array };
const HORN = (u: number) => .36 * (1 - Math.exp(-u / .055)) + .1 * u + .26 * u * u * u * u;   // the trumpet's radius along its length
const HORN_X = (u: number) => -1.2 + 2.4 * u;
const mix = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const WHITE: P3 = [255, 250, 236], GOLD: P3 = [255, 190, 70], ROSE: P3 = [255, 84, 110], BLUE: P3 = [96, 150, 255], VIOLET: P3 = [168, 116, 255], PINK: P3 = [255, 130, 205];
function buildShape(kind: Shape, n: number): Built {
  const r = rng(kind.length * 7919 + 13);
  const pts: P3[] = [], rgb = new Float32Array(n * 3), size = new Float32Array(n).fill(1), move = new Uint8Array(n), phase = new Float32Array(n), fixed = new Uint8Array(n), side = new Float32Array(n), glow = new Float32Array(n);
  const paint = (i: number, c: readonly number[], sz = 1) => { rgb[i * 3] = c[0]; rgb[i * 3 + 1] = c[1]; rgb[i * 3 + 2] = c[2]; size[i] = sz; };
  const gauss = () => { let u = 0; for (let k = 0; k < 4; k++) u += r(); return (u - 2) / 2; };
  const onSphere = (i: number, total: number, rad: number): P3 => {
    const y = Math.max(-1, Math.min(1, 1 - (2 * (i + .5)) / total)), s = Math.sqrt(1 - y * y), a = i * 2.399963;
    return [Math.cos(a) * s * rad, y * rad, Math.sin(a) * s * rad];
  };
  const randDir = (): P3 => { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [Math.cos(a) * s, u, Math.sin(a) * s]; };
  const main = COLORS[kind], accent = ACCENTS[kind];
  // the last few are not dots but big soft puffs of light, which give the explosions their glow (tiny and dark elsewhere)
  const puffs = 90;
  for (let i = 0; i < n; i++) {
    const f = i / (n - puffs);
    paint(i, main);
    if (f >= 1) {
      const k = i - (n - puffs), q = k / puffs, a = r() * Math.PI * 2;
      if (kind === 'supernova') {
        const rad = q < .2 ? r() * .08 : q < .65 ? .2 + r() * .4 : .8 + r() * .14;
        pts.push([Math.cos(a) * rad, Math.sin(a) * rad, 0]); paint(i, q < .2 ? mix(GOLD, WHITE, .4) : q < .65 ? mix(GOLD, ROSE, rad * 1.7) : mix(BLUE, VIOLET, r()), q < .2 ? 38 : 46);
        glow[i] = q < .2 ? .03 : q < .65 ? .022 : .02; fixed[i] = 1;
      } else if (kind === 'bigbang') {
        const u = q < .25 ? 0 : r(), rad = u ? Math.sqrt(r()) * HORN(u) * .8 : 0;
        pts.push([HORN_X(u) + (u ? 0 : gauss() * .08), Math.cos(a) * rad, Math.sin(a) * rad]); paint(i, u ? mix(PINK, VIOLET, u) : mix(GOLD, WHITE, .4), u ? 40 : 32); glow[i] = u ? .014 : .028;
      } else { pts.push([Math.cos(a) * .3, Math.sin(a) * .3, 0]); size[i] = 5; glow[i] = .0001; }
      continue;
    }
    switch (kind) {
      case 'line': {
        pts.push([-1.45 + ((i % 48) / 47) * 2.9, (r() - .5) * .012, 0]);
        break;
      }
      case 'supernova': {
        if (f < .1) {
          // the star itself
          const d = randDir(), rad = Math.pow(r(), 1.4) * .15;
          pts.push([d[0] * rad, d[1] * rad, d[2] * rad]); paint(i, rad < .09 ? WHITE : mix(WHITE, GOLD, .5), 1.5); fixed[i] = 1;
        } else if (f < .24) {
          // its rays of light, as a telescope shows a very bright star: four long ones and four short between them
          const k = i % 12, long = k < 8, a = (long ? (k % 4) * 90 : (k % 4) * 90 + 45) * Math.PI / 180, len = long ? 1.22 : .62, t = Math.pow(r(), 1.5), w = gauss() * .03 * (1 - t);
          pts.push([Math.cos(a) * t * len - Math.sin(a) * w, Math.sin(a) * t * len + Math.cos(a) * w, 0]); paint(i, mix(WHITE, GOLD, t * .8), 1.35 - t * .6); fixed[i] = 1;
        } else if (f < .72) {
          // the matter thrown out: streaks in every direction, each dot flying outwards along its own (see `place`)
          const ray = i % 150, d = onSphere(ray, 150, 1), sp = .04;
          pts.push([d[0] + gauss() * sp, d[1] + gauss() * sp, d[2] + gauss() * sp]); move[i] = 1; phase[i] = (ray * .381966 + r() * .34) % 1; size[i] = 1.1;
        } else if (f < .9) {
          // the blast wave: a thin lumpy shell, thickest where you look along its edge
          const a = r() * Math.PI * 2, z = gauss() * .5, q = Math.sqrt(Math.max(0, 1 - z * z)), rad = .98 + .035 * Math.sin(a * 7) + .02 * Math.sin(a * 13 + 2) + gauss() * .014;
          pts.push([Math.cos(a) * q * rad, Math.sin(a) * q * rad, z * rad]); paint(i, mix(BLUE, VIOLET, Math.max(0, Math.sin(a * 3)) * .7), 1.05); fixed[i] = 1;
        } else {
          // a ring of light that runs out from the star again and again
          const a = r() * Math.PI * 2;
          pts.push([Math.cos(a), Math.sin(a), gauss() * .06]); move[i] = 2; fixed[i] = 1; size[i] = 1.1;
        }
        break;
      }
      case 'nebula': {
        const a = r() * Math.PI * 2;
        if (f < .52) {
          // the ring: thick and bright on its inner edge, thinning outwards, with a clumpy texture
          const rad = .66 + Math.abs(gauss()) * .2 + .03 * Math.sin(a * 9);
          pts.push([Math.cos(a) * rad, Math.sin(a) * rad * .82, gauss() * .06]);
        } else if (f < .8) {
          // the bluer glow filling the ring
          const rad = Math.sqrt(r()) * .64;
          pts.push([Math.cos(a) * rad, Math.sin(a) * rad * .82, gauss() * .04]); paint(i, accent);
        } else if (f < .9) {
          // faint wisps and loops beyond the ring
          const rad = .92 + Math.pow(r(), 2.2) * .26, w = .03 * Math.sin(a * 5);
          pts.push([Math.cos(a) * (rad + w), Math.sin(a) * (rad + w) * .82, gauss() * .1]);
        } else {
          // the pale star at the centre, and a few more stars of the inner glow
          const rad = r() < .5 ? Math.abs(gauss()) * .035 : Math.sqrt(r()) * .5;
          pts.push([Math.cos(a) * rad, Math.sin(a) * rad, 0]); paint(i, accent);
        }
        break;
      }
      case 'bigbang': {
        if (f < .1) {
          // the flash everything came from
          const d = randDir(), spark = i % 3 === 0, rad = spark ? .08 + Math.pow(r(), 1.5) * .24 : Math.pow(r(), 1.6) * .1;
          pts.push([HORN_X(0) + d[0] * rad, d[1] * rad, d[2] * rad]); paint(i, spark ? mix(WHITE, GOLD, .6) : WHITE, spark ? .9 : 1.7);
        } else if (f < .4) {
          // the trumpet: hoops round it, closer together where it opens so suddenly
          const hoops = [.03, .075, .15, .26, .39, .53, .67, .8, .91], k = i % hoops.length, u = hoops[k], per = Math.max(1, Math.round(n * .3 / hoops.length)), a = (Math.floor(i / hoops.length) / per) * Math.PI * 2;
          pts.push([HORN_X(u), Math.cos(a) * HORN(u), Math.sin(a) * HORN(u)]); paint(i, mix(GOLD, VIOLET, Math.min(1, u * 3.4)), .82);
        } else if (f < .6) {
          // and the lines running along it
          const a = (i % 14) / 14 * Math.PI * 2, u = Math.pow(r(), 1.15);
          pts.push([HORN_X(u), Math.cos(a) * HORN(u), Math.sin(a) * HORN(u)]); paint(i, mix(GOLD, VIOLET, Math.min(1, u * 3.4)), .74);
        } else if (f < .69) {
          // its open end: the universe today
          const a = r() * Math.PI * 2, rad = HORN(1) + gauss() * .012;
          pts.push([HORN_X(1), Math.cos(a) * rad, Math.sin(a) * rad]); paint(i, mix(VIOLET, WHITE, .45), 1.25);
        } else {
          // galaxies, each a little two-armed spiral, forming as they drift from the flash to the open end (see `place`)
          const g = i % 22, rg = rng(g * 977 + 3), a = rg() * Math.PI * 2, q = Math.sqrt(rg()) * .74, t = Math.pow(r(), .8) * 2.6, ang = t * 2 + (i % 2) * Math.PI, rr = .012 + t * .036;
          pts.push([Math.cos(ang) * rr * .55, Math.cos(a) * q, Math.sin(a) * q]); move[i] = 3; phase[i] = g / 22;
          side[i] = Math.sin(ang) * rr;
          paint(i, t < .5 ? WHITE : [PINK, GOLD, BLUE][g % 3], t < .5 ? 1.3 : 1);
        }
        break;
      }
      case 'orbit': {
        if (f < .6) pts.push(onSphere(i, (n - puffs) * .6, .48));                       // the planet
        else if (f < .66) { const d = randDir(), rad = .52 + r() * .03; pts.push([d[0] * rad, d[1] * rad, d[2] * rad]); }   // its thin atmosphere
        else {
          // the orbit, a fine dotted path round it
          const t = (Math.floor(r() * 110) / 110) * Math.PI * 2;
          pts.push([Math.cos(t) * .98, gauss() * .004, Math.sin(t) * .98]);
        }
        break;
      }
    }
  }
  return { pts, rgb, size, move, phase, fixed, side, glow };
}

// colours along a flight, looked up: hot matter cooling from white through gold to rose; the ring of light, white to blue
const ramp = (stops: P3[]) => { const out = new Float32Array(192); for (let i = 0; i < 64; i++) { const t = (i / 63) * (stops.length - 1), k = Math.min(stops.length - 2, t | 0), c = mix(stops[k], stops[k + 1], t - k); out.set(c, i * 3); } return out; };
const COOLING = ramp([WHITE, GOLD, GOLD, ROSE, ROSE]), FLASHING = ramp([WHITE, BLUE, BLUE]);

const VERT = 'attribute vec3 p;attribute vec4 c;uniform vec2 res;uniform float dpr;varying vec4 v;varying float k;void main(){k=step(9.,p.z);vec2 q=p.xy/res*2.-1.;gl_Position=vec4(q.x,-q.y,0.,1.);gl_PointSize=p.z*3.4*dpr;v=c;}';
// a round dot with a soft halo; added to what is behind it, like light
const FRAG = 'precision mediump float;varying vec4 v;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;float h=pow(max(0.,1.-d),2.);float a=mix((1.-smoothstep(.26,.38,d))+.2*h,h,k);gl_FragColor=vec4(v.rgb*v.a*a,0.);}';

export function OrbMorph({ sectionRef }: { sectionRef: RefObject<HTMLElement> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current as HTMLCanvasElement | null, section = sectionRef.current as HTMLElement | null;
    if (!canvas || !section) return;
    const html = document.documentElement;
    const N = html.classList.contains('tier-low') ? 1800 : html.classList.contains('tier-mid') ? 4200 : 6000;
    const F = 7, buf = new Float32Array(N * F);   // per dot: x, y, size, r, g, b, strength
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false });
    const ctx = gl ? null : canvas.getContext('2d');
    if (!gl && !ctx) return;
    let uRes: WebGLUniformLocation | null = null, uDpr: WebGLUniformLocation | null = null;
    const setup = () => {
      if (!gl) return;
      const pr = gl.createProgram()!;
      ([[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const).forEach(([type, src]) => { const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh); });
      gl.bindAttribLocation(pr, 0, 'p'); gl.bindAttribLocation(pr, 1, 'c');
      gl.linkProgram(pr); gl.useProgram(pr);
      uRes = gl.getUniformLocation(pr, 'res'); uDpr = gl.getUniformLocation(pr, 'dpr');
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, F * 4, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, F * 4, 12);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(0, 0, 0, 0);
    };
    setup();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const kinds: Shape[] = ['line', 'supernova', 'nebula', 'bigbang', 'orbit'];
    const shapes = Object.fromEntries(kinds.map((k) => [k, buildShape(k, N)])) as Record<Shape, Built>;
    // each dot's depth, and how quickly it answers (a little different per dot, so shapes form in a flowing wave
    // rather than all at once); `ph` is how far along its flight a travelling dot was in the last frame
    const d = new Float32Array(N), ease = new Float32Array(N), ph = new Float32Array(N);
    const r = rng(99);
    // each frame a dot covers 10 – 16 % of the way left, at 60 fps
    for (let i = 0; i < N; i++) ease[i] = .1 + r() * .06;
    let inited = false, raf = 0, running = false, w = 0, h = 0, dpr = 1, kind: Shape = 'line', since = 0;
    const t0 = performance.now(); let last = 0;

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
        const base = Math.min(b.width, b.height, 440) * .4;
        list.push({ kind: k, cx: b.left + b.width / 2 - cr.left, cy: b.top + b.height / 2 - cr.top, s: k === 'bigbang' ? Math.min(base * 1.4, b.width / 2.95) : k === 'supernova' ? Math.min(base * 1.3, b.width / 2.6) : base });
      });
      return { list, top: cr.top };
    };

    const frame = (now: number) => {
      raf = running ? requestAnimationFrame(frame) : 0;
      const { list, top } = anchors();
      if (!list.length || !w) return;
      // the shape whose place is nearest the middle of the screen wins
      const mid = window.innerHeight * .5 - top;
      let best = list[0];
      for (const a of list) if (Math.abs(a.cy - mid) < Math.abs(best.cy - mid)) best = a;
      if (best.kind !== kind) { kind = best.kind; since = now; }
      const S = shapes[kind], { pts, rgb, move, phase, fixed } = S;
      const time = still ? 1.4 : (now - t0) / 1000;
      // the easing follows real time, so a slow frame does not make the dots lag behind (smooth at any frame rate)
      const dt = last ? Math.min(3, (now - last) / 16.67) : 1;
      last = now;
      const settled = now - since > 1100;   // the shape has formed: a dot starting its flight again may jump back
      // the ring nebula faces you, turning slowly in its own plane; the trumpet turns about its own length and is seen a
      // little from its open end; the rest turn about their upright axis
      const flat = kind === 'nebula', horn = kind === 'bigbang';
      const spin = kind === 'line' ? 0 : horn ? -.5 + Math.sin(time * .35) * .1 : time * (flat ? .1 : kind === 'orbit' ? .45 : .14);
      const tilt = kind === 'orbit' ? .38 : kind === 'supernova' ? 0 : flat ? .5 : horn ? .14 : .3;
      const cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt), rc = Math.cos(time * .16), rs = Math.sin(time * .16);
      const beat = 1 + .08 * Math.sin(time * 5) + .05 * Math.sin(time * 13);
      const ck = still ? 1 : 1 - Math.pow(1 - .09, dt);
      for (let i = 0; i < N; i++) {
        const p = pts[i], o = i * F;
        let px = p[0], py = p[1], pz = p[2], cr = rgb[i * 3], cg = rgb[i * 3 + 1], cb = rgb[i * 3 + 2], bright = 1, jump = false;
        const mv = move[i];
        if (mv) {
          const u = mv === 2 ? (time * .3) % 1 : (phase[i] + time * (mv === 1 ? .17 : .035)) % 1;
          jump = settled && u < ph[i] - .5; ph[i] = u;
          if (mv === 1) {
            const rad = .1 + .82 * Math.pow(u, .72), c = (u * 63 | 0) * 3;
            px *= rad; py *= rad; pz *= rad; cr = COOLING[c]; cg = COOLING[c + 1]; cb = COOLING[c + 2]; bright = Math.min(1, u * 9) * Math.min(1, (1 - u) * 5);
          } else if (mv === 2) {
            const rad = .12 + 1.12 * u, c = (u * 63 | 0) * 3;
            px *= rad; py *= rad; pz *= rad; cr = FLASHING[c]; cg = FLASHING[c + 1]; cb = FLASHING[c + 2]; bright = Math.min(1, u * 8) * (1 - u);
          } else {
            const grow = .35 + 1.15 * u, R = HORN(u);
            px = HORN_X(u) + p[0] * grow; py = p[1] * R; pz = p[2] * R + S.side[i] * grow; py += p[0] * grow * .8;
            bright = Math.min(1, u * 8) * Math.min(1, (1 - u) * 9);
          }
        }
        if (horn && mv !== 3) { const a = py * rc - pz * rs; pz = py * rs + pz * rc; py = a; }
        if (kind === 'supernova' && i < N * .098) { px *= beat; py *= beat; }
        // turn the shape, tip it towards the viewer, then project with perspective
        let rx = px, ry = py, rz = pz;
        if (!fixed[i]) {
          if (flat) { const ax = px * cs - py * sn, ay = px * sn + py * cs; rx = ax; ry = ay * ct - pz * st; rz = ay * st + pz * ct; }
          else { const z1 = -px * sn + pz * cs; rx = px * cs + pz * sn; ry = py * ct - z1 * st; rz = py * st + z1 * ct; }
        }
        const persp = 2.6 / (2.6 + rz), wob = still ? 0 : .6;
        const tx = best.cx + rx * best.s * persp + Math.sin(time * 1.3 + i) * wob, ty = best.cy + ry * best.s * persp + Math.cos(time * 1.1 + i * 1.7) * wob;
        const near = Math.max(0, Math.min(1, (1 - rz) / 2));     // 0 far side … 1 near side
        const sz = (1.3 + near * 1.6) * S.size[i], str = S.glow[i] || (.36 + near * .62) * bright;
        if (!inited || still || jump) { buf[o] = tx; buf[o + 1] = ty; if (!inited || still) { buf[o + 3] = cr / 255; buf[o + 4] = cg / 255; buf[o + 5] = cb / 255; } d[i] = str; buf[o + 2] = sz; }
        else {
          const k = 1 - Math.pow(1 - ease[i], dt);
          buf[o] += (tx - buf[o]) * k; buf[o + 1] += (ty - buf[o + 1]) * k; buf[o + 2] += (sz - buf[o + 2]) * k; d[i] += (str - d[i]) * k;
          buf[o + 3] += (cr / 255 - buf[o + 3]) * ck; buf[o + 4] += (cg / 255 - buf[o + 4]) * ck; buf[o + 5] += (cb / 255 - buf[o + 5]) * ck;
        }
        buf[o + 6] = d[i];
      }
      inited = true;
      if (gl) {
        gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uRes, w, h); gl.uniform1f(uDpr, dpr);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf); gl.drawArrays(gl.POINTS, 0, N);
      } else if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h); ctx.globalCompositeOperation = 'lighter';
        for (let o = 0; o < buf.length; o += F) { ctx.fillStyle = `rgba(${buf[o + 3] * 255 | 0},${buf[o + 4] * 255 | 0},${buf[o + 5] * 255 | 0},${buf[o + 6].toFixed(2)})`; ctx.fillRect(buf[o] - buf[o + 2] / 2, buf[o + 1] - buf[o + 2] / 2, buf[o + 2], buf[o + 2]); }
        ctx.globalCompositeOperation = 'source-over';
      }
    };

    // the swarm is only shown on laptops and up: on a phone its canvas has no size, so it never runs there
    const start = () => { if (running || !canvas.clientWidth) return; if (canvas.clientWidth !== w || canvas.clientHeight !== h) size(); running = true; last = 0; raf = requestAnimationFrame(frame); };
    const stop = () => { running = false; cancelAnimationFrame(raf); raf = 0; };
    size();
    frame(performance.now());   // one frame now, far off screen, so the graphics card has it ready before it is needed
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), { rootMargin: '100px 0px' });
    io.observe(section);
    const onResize = () => { size(); if (!running && canvas.clientWidth) requestAnimationFrame(frame); };
    // the graphics card may drop the canvas (a sleeping laptop, a driver restart): set it up again when it is back
    const onLost = (e: Event) => { e.preventDefault(); };
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', setup);
    window.addEventListener('resize', onResize);
    return () => { stop(); io.disconnect(); window.removeEventListener('resize', onResize); canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', setup); };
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
  g.font = "600 118px 'Cosmos Title', 'Mona Sans', Geist, sans-serif";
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
