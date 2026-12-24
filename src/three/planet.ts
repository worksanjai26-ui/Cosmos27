/* ------------------------------------------------------------------ *
 *  An arena's world, lit in real 3D, for the top of its page.
 *  SuperNova is a star, Nebula a banded gas giant, BigBang a cracked young
 *  rock and Orbit a ringed ice giant.
 *
 *  The surface is painted once on the GPU into a texture when the page opens;
 *  after that each frame only lights it, which is cheap enough for phones.
 *  The sphere has exactly the size of the SVG planet it replaces (58% of the
 *  box), so the planet flying in from the home page still lands on it.
 * ------------------------------------------------------------------ */
import * as THREE from 'three';
import { keepShaders } from './kit';
import { idleMoment, view } from '../pageSwitch';

export type World = 'supernova' | 'nebula' | 'bigbang' | 'orbit';

const LOOK: Record<World, { kind: number; a: number; b: number; c: number; air: number; tilt: number; spin: number; ring?: boolean }> = {
  supernova: { kind: 0, a: 0x8a3d08, b: 0xf5b942, c: 0xfff1c4, air: 0xffb545, tilt: 0.15, spin: 0.035 },
  nebula: { kind: 1, a: 0x24131f, b: 0x8c5670, c: 0xdcc2b8, air: 0xd79ab6, tilt: 0.28, spin: 0.05 },
  bigbang: { kind: 2, a: 0x1d1630, b: 0x5d4b86, c: 0xc9a6ff, air: 0xa874ff, tilt: -0.2, spin: 0.04 },
  orbit: { kind: 3, a: 0x14304f, b: 0x568bb8, c: 0xdce9f0, air: 0x86bfec, tilt: 0.42, spin: 0.045, ring: true }
};

const NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
`;

// paints the surface: the texture's x is longitude and y latitude
const BAKE = `
  uniform vec3 ca, cb, cc; varying vec2 vUv;          // KIND picks one world, so only its own noise is compiled
  ${NOISE}
  void main() {
    float lon = vUv.x * 6.2831853, lat = (vUv.y - 0.5) * 3.14159265;
    vec3 p = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
    vec3 col; float glow = 0.0;
    #if KIND == 0              // star: boiling granules and darker spots
      float g = fbm(p * 9.0 + fbm(p * 4.0) * 2.0);
      col = mix(ca, cb, smoothstep(0.28, 0.58, g));
      col = mix(col, cc, smoothstep(0.56, 0.74, g));
      col *= 1.0 - 0.45 * smoothstep(0.62, 0.8, fbm(p * 2.4 + 5.0));
      glow = 1.0;
    #elif KIND == 1            // gas giant: bands dragged by storms
      vec3 q = p + 0.28 * vec3(fbm(p * 2.6), fbm(p * 2.6 + 7.0), fbm(p * 2.6 + 13.0));
      float band = fbm(vec3(q.y * 7.0, q.y * 2.0, 0.0) + q * 0.9);
      col = mix(ca, cb, smoothstep(0.3, 0.55, band));
      col = mix(col, cc, smoothstep(0.55, 0.7, band));
      float eye = length((p - normalize(vec3(0.55, -0.32, 0.77))) * vec3(1.0, 2.1, 1.0));
      col = mix(cc, col, smoothstep(0.1, 0.34, eye + 0.1 * fbm(p * 14.0)));
    #elif KIND == 2            // young rock: plains, craters and glowing fissures
      float h = fbm(p * 3.2 + fbm(p * 2.0));
      col = mix(ca, cb, smoothstep(0.32, 0.68, h));
      col *= 0.75 + 0.5 * fbm(p * 16.0);
      float crack = 1.0 - smoothstep(0.0, 0.035, abs(fbm(p * 4.5 + 3.0) - 0.5));
      crack *= smoothstep(0.45, 0.6, fbm(p * 1.8 + 9.0));
      col = mix(col, cc, crack); glow = crack;
    #else                      // ice giant: soft calm bands
      float band = fbm(vec3(p.y * 9.0, 0.0, 0.0) + p * 0.45 + 0.12 * fbm(p * 4.0));
      col = mix(ca, cb, smoothstep(0.28, 0.58, band));
      col = mix(col, cc, smoothstep(0.6, 0.76, band));
    #endif
    gl_FragColor = vec4(col, glow);
  }
`;

const VERT = `
  varying vec2 vUv; varying vec3 vN;
  void main() { vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const SURFACE = `
  uniform sampler2D map; uniform vec3 sun, air; uniform float star, time;
  varying vec2 vUv; varying vec3 vN;
  void main() {
    vec4 t = texture2D(map, vec2(vUv.x, vUv.y));
    float facing = clamp(vN.z, 0.0, 1.0), rim = pow(1.0 - facing, 2.6);
    vec3 col;
    if (star > 0.5) {
      col = t.rgb * (0.62 + 0.55 * pow(facing, 0.5)) + air * rim * 0.9;
    } else {
      float lit = smoothstep(-0.22, 0.65, dot(vN, sun));
      col = t.rgb * (0.07 + 1.08 * lit) + air * rim * (0.12 + 0.8 * lit);
      col += t.rgb * t.a * (1.0 - lit) * (0.75 + 0.25 * sin(time * 1.4));     // fissures glow on the night side
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

const HALO = `
  uniform vec3 sun, air; uniform float time; varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 p = (vUv - 0.5) * 3.4;                // in world units: the planet's radius is 0.58
    float r = length(p), out_ = max(r - 0.575, 0.0);
    float a;
    #if STAR
      float an = atan(p.y, p.x);
      float ray = fbm(vec3(cos(an) * 5.0, sin(an) * 5.0, r * 2.2 - time * 0.16));
      a = exp(-out_ * 7.0) * 0.55 + exp(-out_ * 3.2) * smoothstep(0.42, 0.75, ray) * 0.5;
    #else
      float side = smoothstep(-0.5, 0.9, dot(normalize(vec3(p, 0.15)), sun));
      a = exp(-out_ * 17.0) * (0.12 + 0.7 * side);
    #endif
    a *= smoothstep(0.55, 0.585, r) * smoothstep(1.55, 1.0, r);
    gl_FragColor = vec4(air * a, a);
  }
`;

const RING = `
  uniform vec3 sun, cb, cc; varying vec3 vPos;
  ${NOISE}
  void main() {
    float r = length(vPos.xy);                 // ring's own plane
    float k = (r - 0.74) / 0.5;
    float band = noise(vec3(k * 34.0, 0.5, 0.5)) * 0.6 + noise(vec3(k * 9.0, 2.5, 0.5)) * 0.4;
    float gap = 1.0 - smoothstep(0.0, 0.05, abs(k - 0.62));
    float a = smoothstep(0.0, 0.08, k) * smoothstep(1.0, 0.85, k) * (0.25 + 0.75 * band) * (1.0 - gap);
    gl_FragColor = vec4(mix(cb, cc, band), a * 0.85);
  }
`;

let renderer: THREE.WebGLRenderer | null | undefined;
const getRenderer = () => {
  if (renderer === undefined) {
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.debug.checkShaderErrors = false;   // asking for errors makes the page wait for the graphics card
      renderer.domElement.className = 'wp-canvas';
    } catch {
      renderer = null;
    }
  }
  return renderer;
};

/** Build every world once out of sight, one after another, so the browser has their shaders ready when one is opened. */
export async function warmPlanets() {
  for (const w of ['orbit'] as World[]) {      // the other three are drawn in space itself (lives.ts)
    await idleMoment();
    if (current) return;                       // one is on screen already: leave it alone
    const box = document.createElement('div');
    await new Promise<void>((done) => { const h = mountPlanet(box, w, done); if (!h) done(); else setTimeout(done, 4000); });
    if (current && box.contains(renderer?.domElement ?? null)) current.dispose();
  }
}

/** `shown` runs once the planet is on screen (its shaders are compiled in the background first). */
export type PlanetHandle = { setVisible: (on: boolean) => void; dispose: () => void };
let current: PlanetHandle | null = null;

export function mountPlanet(host: HTMLElement, world: World, shown: () => void): PlanetHandle | null {
  const look = LOOK[world];
  const low = document.documentElement.classList.contains('tier-low');
  const gl = getRenderer();
  if (!gl || gl.getContext().isContextLost()) return null;
  current?.dispose();

  // paint the surface once
  const target = new THREE.WebGLRenderTarget(low ? 768 : 1536, low ? 384 : 768, { depthBuffer: false });
  target.texture.wrapS = THREE.RepeatWrapping;
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const paintMat = new THREE.ShaderMaterial({
    defines: { KIND: look.kind },
    uniforms: { ca: { value: new THREE.Color(look.a).convertLinearToSRGB() }, cb: { value: new THREE.Color(look.b).convertLinearToSRGB() }, cc: { value: new THREE.Color(look.c).convertLinearToSRGB() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: BAKE,
    blending: THREE.NoBlending
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paintMat);
  const bake = new THREE.Scene();
  bake.add(quad);
  const paintSurface = () => { gl.setRenderTarget(target); gl.render(bake, flat); gl.setRenderTarget(null); };
  // a phone may drop the graphics memory while the page is in the background: paint the surface again
  const onRestored = () => setTimeout(() => { if (alive && ready) paintSurface(); });
  gl.domElement.addEventListener('webglcontextrestored', onRestored);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1.7, 1.7, 1.7, -1.7, 0.1, 20);
  camera.position.z = 6;
  const sun = new THREE.Vector3(-0.62, 0.45, 0.64).normalize();
  const air = new THREE.Color(look.air).convertLinearToSRGB();
  const shared = { sun: { value: sun }, air: { value: air }, star: { value: look.kind === 0 ? 1 : 0 }, time: { value: 0 } };

  const body = new THREE.Group();
  body.rotation.z = look.tilt;
  scene.add(body);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(0.58, low ? 48 : 96, low ? 32 : 64), new THREE.ShaderMaterial({ uniforms: { ...shared, map: { value: target.texture } }, vertexShader: VERT, fragmentShader: SURFACE }));
  body.add(planet);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.ShaderMaterial({ defines: { STAR: look.kind === 0 ? 1 : 0 }, uniforms: shared, vertexShader: VERT, fragmentShader: HALO, transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true }));
  halo.position.z = -1.5;
  halo.renderOrder = -1;
  scene.add(halo);
  if (look.ring) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.74, 1.24, 128, 1), new THREE.ShaderMaterial({
      uniforms: { sun: { value: sun }, cb: { value: new THREE.Color(look.b).convertLinearToSRGB() }, cc: { value: new THREE.Color(look.c).convertLinearToSRGB() } },
      vertexShader: 'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: RING, transparent: true, side: THREE.DoubleSide, depthWrite: false
    }));
    ring.rotation.x = -1.32;
    body.add(ring);
  }

  const canvas = gl.domElement as HTMLCanvasElement & { snap?: () => HTMLCanvasElement };
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
  const gap = 1000 / (low && !phone ? 30 : 60);
  let alive = true, ready = false, visible = true, raf = 0, last = 0, t = 0, turned = 0, mx = 0, my = 0, ex = 0, ey = 0;

  const draw = () => {
    shared.time.value = t;
    // scrolling turns the world too
    turned += (view.y * 0.0022 - turned) * 0.1;
    planet.rotation.y = 1.2 + t * look.spin * Math.PI * 2 * 0.6 + turned;
    if (phone) { mx = Math.sin(t * 0.4) * 0.7; my = Math.cos(t * 0.31) * 0.6; }
    ex += (mx - ex) * 0.04;
    ey += (my - ey) * 0.04;
    body.rotation.x = 0.18 + ey * 0.12;
    body.rotation.y = ex * 0.16;
    gl.render(scene, camera);
  };
  canvas.snap = () => {
    draw();
    const copy = document.createElement('canvas');
    copy.width = canvas.width; copy.height = canvas.height;
    copy.getContext('2d')?.drawImage(canvas, 0, 0);
    return copy;
  };
  const size = () => {
    const w = canvas.parentElement?.clientWidth ?? 0;
    if (!w || !ready) return;
    const sharp = Math.min(window.devicePixelRatio || 1, low && !phone ? 1 : phone ? 2.25 : 1.75), side = Math.round(w * 1.7);
    // giving a canvas its size again makes the browser build it again, even when nothing changed
    if (gl.getPixelRatio() !== sharp) gl.setPixelRatio(sharp);
    if (gl.getSize(new THREE.Vector2()).x !== side) gl.setSize(side, side, false);
    draw();
  };
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    const dt = last ? now - last : gap;
    if (dt < gap - 2) return;
    last = now;
    // while a stand-in is still flying here, the planet waits in the pose the stand-in shows
    if ((host.parentElement as HTMLElement | null)?.style.opacity !== '0') t += Math.min(dt, 100) / 1000;
    draw();
  };
  const run = () => {
    const should = alive && ready && visible && !document.hidden && !still;
    if (should && !raf) { last = 0; raf = requestAnimationFrame(loop); }
    if (!should && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  const onPointer = (e: PointerEvent) => { mx = (e.clientX / window.innerWidth) * 2 - 1; my = (e.clientY / window.innerHeight) * 2 - 1; };
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', run);
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(size);
  observer?.observe(host);
  // compile without holding the page up, then show
  gl.setRenderTarget(target);
  const painting = gl.compileAsync(bake, flat);
  gl.setRenderTarget(null);
  const compiled = Promise.all([painting, gl.compileAsync(scene, camera)]).then(() => {
    if (!alive) return;
    ready = true;
    keepShaders(gl);
    paintSurface();
    host.appendChild(canvas);
    size();
    run();
    shown();
  });

  const handle: PlanetHandle = {
    setVisible: (on) => { visible = on; run(); },
    dispose: () => {
      if (!alive) return;
      alive = false;
      run();
      observer?.disconnect();
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', run);
      gl.domElement.removeEventListener('webglcontextrestored', onRestored);
      compiled.finally(() => {      // not while its shaders are still being compiled
        scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); });
        quad.geometry.dispose();
        paintMat.dispose();
        target.dispose();
      });
      if (canvas.parentNode === host) host.removeChild(canvas);
      if (current === handle) current = null;
    }
  };
  current = handle;
  return handle;
}
