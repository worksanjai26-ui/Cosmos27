/* ------------------------------------------------------------------ *
 *  Four places in space that tell a story from the moment a visitor arrives:
 *  - supernova  an old star swallows the planet circling it, swells into a red giant, falls in on itself and
 *               explodes; the torn shell flies out and glows until a new star gathers in it, and it begins again
 *  - nebula     a dying star blows off its shells, which settle into the Helix Nebula (public/worlds/helix.webp)
 *  - bigbang    one tiny point in the dark bursts into fire, cools, and becomes a universe of threads and galaxies;
 *               then other universes burst open round it, each with a colour of its own
 *  - orbit      planets, moons and a belt of rock circling a young blue star along their paths
 *  The points are moved on the graphics card; each frame only sets a few numbers (userData.step).
 * ------------------------------------------------------------------ */
import * as THREE from 'three';
import { add, FACING, FLAT, onBall, seeded, sheet, stars, type PlaceMaker, type Step, type Uniforms } from './placeKit';

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const NOISE = `
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
    return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
               mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
`;

/** A burning star's face; `red` ages it, `white` heats it. `blue`: a young, hot one. */
const starFace = (uniforms: Uniforms, blue = false) => {
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, vertexShader: FACING, transparent: true, depthWrite: false, depthTest: false,
    fragmentShader: `
      uniform float on, time, red, white, bright; varying vec2 vP;
      ${NOISE}
      void main() {
        float r = length(vP); if (r > 1.0) discard;
        vec3 n = vec3(vP, sqrt(1.0 - r * r));
        float c = cos(time * 0.09), s = sin(time * 0.09); vec3 p = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
        // boiling granules, slower and coarser as the star grows old
        float wide = mix(10.5, 5.4, red), g = fbm(p * wide + fbm(p * wide * 0.45 + time * 0.05) * 2.2 - time * 0.035);
        float spots = smoothstep(0.6, 0.8, fbm(p * 2.4 + 5.0 + time * 0.012));
        vec3 dark = mix(${blue ? 'vec3(0.10, 0.30, 0.74)' : 'vec3(0.54, 0.22, 0.03)'}, vec3(0.34, 0.035, 0.01), red), mid = mix(${blue ? 'vec3(0.42, 0.72, 1.0)' : 'vec3(0.97, 0.68, 0.22)'}, vec3(0.93, 0.24, 0.05), red), hot = mix(${blue ? 'vec3(0.93, 0.98, 1.0)' : 'vec3(1.0, 0.95, 0.77)'}, vec3(1.0, 0.66, 0.28), red);
        vec3 col = mix(dark, mid, smoothstep(0.28, 0.56, g)); col = mix(col, hot, smoothstep(0.55, 0.73, g));
        col *= 1.0 - 0.5 * spots;
        float rim = pow(1.0 - n.z, 2.4);
        col = col * (0.6 + 0.56 * sqrt(n.z)) + mix(${blue ? 'vec3(0.45, 0.75, 1.0)' : 'vec3(1.0, 0.66, 0.24)'}, vec3(1.0, 0.26, 0.07), red) * rim * 0.85;
        col = mix(col, vec3(0.86, 0.93, 1.0) * (1.05 + 0.3 * g), white);
        gl_FragColor = vec4(col, on * bright * smoothstep(1.0, 0.975, r));
      }`
  }));
  face.frustumCulled = false;
  face.renderOrder = 0;
  return face;
};
const starCrown = (uniforms: Uniforms, blue = false) => sheet(9, 9, FACING, `
    uniform sampler2D map; uniform float on, time, red, white, bright; varying vec2 vP;
    float ray(float a, float d) { return dot(texture2D(map, vec2(a, d)).rgb, vec3(0.75)); }
    void main() {
      float r = length(vP), an = atan(vP.y, vP.x) * 0.31831, o = max(r - 0.96, 0.0);
      float k = ray(an + 0.5, 0.35 + r * 0.012 - time * 0.004) * 0.7 + ray(an * 2.0 + 0.2, 0.6 + r * 0.03 - time * 0.009) * 0.5;
      float g = exp(-o * 7.0) * 0.6 + exp(-o * 1.9) * (0.12 + 0.75 * k * k) * smoothstep(4.4, 1.2, r);
      vec3 c = mix(mix(${blue ? 'vec3(0.42, 0.70, 1.0)' : 'vec3(1.0, 0.66, 0.24)'}, vec3(1.0, 0.27, 0.09), red), vec3(0.72, 0.85, 1.0), white);
      gl_FragColor = vec4(c * g * on * bright * (1.0 + white * 0.8), 1.0);
    }`, uniforms, -5);

/* ---------------- SuperNova ---------------- */
const SWALLOW = 5.2, FALL = 7.3, BOOM = 8.0, GATHER = 25, NOVA_LOOP = 32, STAR = 0.385;

export const supernova: PlaceMaker = ({ u, on, sky, many }) => {
  const R = seeded(1054);
  const t = { value: 0 }, boom = { value: -1 }, red = { value: 0 }, white = { value: 0 }, pull = { value: 0 }, bright = { value: 1 };
  const uniforms = { ...u, on, map: { value: sky }, t, boom, red, white, pull, bright };

  // --- the star
  const star = starFace(uniforms);
  const crown = starCrown(uniforms);

  // --- the planet that comes too close, and what is torn from it. One path for both: \`way\` in GLSL, \`path\` here
  const plane = new THREE.Group();
  plane.rotation.set(0.42, 0, 0.1);
  const path = (x: number) => { const f = clamp(x / SWALLOW), d = mix(1.02, 0.3, Math.pow(f, 2.1)), a = 2.2 + x * 0.95 + Math.pow(f, 3) * 3.6; return [Math.cos(a) * d, 0, Math.sin(a) * d] as const; };
  const PATH = `vec3 way(float x) { float f = clamp(x / ${SWALLOW.toFixed(2)}, 0.0, 1.0), d = mix(1.02, 0.3, pow(f, 2.1)), a = 2.2 + x * 0.95 + f * f * f * 3.6; return vec3(cos(a) * d, 0.0, sin(a) * d); }`;
  const heat = { value: 0 };
  const lost = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, heat, sun: { value: new THREE.Vector3(1, 0, 0) } }, vertexShader: FACING, transparent: true, depthWrite: false, depthTest: false,
    fragmentShader: `
      uniform float on, time, heat; uniform vec3 sun; varying vec2 vP;
      ${NOISE}
      void main() {
        float r = length(vP); if (r > 1.0) discard;
        vec3 n = vec3(vP, sqrt(1.0 - r * r)); float c = cos(time * 0.5), s = sin(time * 0.5);
        vec3 p = vec3(n.x * c - n.z * s, n.y, n.x * s + n.z * c);
        float land = smoothstep(0.46, 0.54, fbm(p * 2.6 + 3.0)), l = smoothstep(-0.15, 0.8, dot(n, sun));
        vec3 col = mix(vec3(0.10, 0.30, 0.52), vec3(0.42, 0.36, 0.24), land) + smoothstep(0.55, 0.7, fbm(p * 4.0 + time * 0.05)) * 0.4;
        col = col * (0.05 + 1.15 * l) + vec3(0.4, 0.65, 1.0) * pow(1.0 - n.z, 3.0) * l * 0.7;
        // close to the star its crust melts
        float melt = smoothstep(0.62 - heat * 0.4, 0.4 - heat * 0.4, abs(fbm(p * 4.2) - 0.5) * 5.0) * heat;
        col = mix(col, vec3(1.0, 0.45, 0.12) * (0.7 + 0.7 * l), clamp(melt + heat * heat * 0.6, 0.0, 1.0));
        gl_FragColor = vec4(col, on * smoothstep(1.0, 0.94, r));
      }`
  }));
  lost.frustumCulled = false;
  plane.add(lost);
  // gas and rubble falling in. Drawn twice, the far half behind the star and the near half before it
  const fall = (near: boolean) => {
    const m = stars(Math.round(16000 * many), (i, p) => { p.set(R(), R() - 0.5, R() - 0.5); return [0.2 + R() * R() * 0.9, i % 3 ? 0xffa95e : R() > 0.5 ? 0xffe2b0 : 0x9cc4ff, 0.75]; }, `
      vec3 own = position; float age = t;
      if (own.x < 0.7) {                                    // torn off the planet, trailing behind it along its path
        float lag = r * r * 2.6, x = age - lag; p = way(x); float wide = 0.03 + 0.075 * lag;
        p += vec3(own.y, own.z * 0.5, fract(r * 91.7) - 0.5) * wide;
        a = step(0.0, x) * smoothstep(${SWALLOW.toFixed(2)}, ${(SWALLOW - 0.5).toFixed(2)}, x) * (1.0 - r * 0.7) * smoothstep(1.2, 3.4, age);
      } else {                                               // a thin disc winding into the star
        float f = fract(r * 7.3 + age * 0.13), d = mix(1.15, 0.34, f), an = r * 71.0 + 4.5 / (0.25 + d) + age * 0.5;
        p = vec3(cos(an) * d, own.y * 0.05 * d, sin(an) * d); a = sin(f * 3.1416) * 0.8 * smoothstep(${FALL.toFixed(2)}, ${SWALLOW.toFixed(2)}, age);
      }
      a *= ${near ? 'step(0.0, p.z)' : 'step(p.z, 0.0)'} * step(boom, 0.0);`.replace(/\n\s*\/\/.*$/gm, ''), uniforms, R);
    const mat = m.material as THREE.ShaderMaterial;
    mat.vertexShader = mat.vertexShader.replace('void main()', `uniform float t, boom; ${PATH}\n  void main()`);
    m.renderOrder = near ? 2 : -2;
    plane.add(m);
  };
  fall(false); fall(true);

  // --- the explosion: filaments, long crooked threads lying on the torn shell
  const GO = `uniform float boom, pull;
    float out_(float q) { return (1.0 - exp(-boom * q)) * (1.0 + boom * 0.012); }`;
  const threads = Array.from({ length: 170 }, () => {
    const at = onBall(R, new THREE.Vector3()).clone(), way = onBall(R, new THREE.Vector3()).clone().cross(at).normalize();
    return { at, way, depth: 0.62 + R() * 0.38, len: 0.35 + R() * 0.8, bend: R() * 6.28, hex: [0xff8a4a, 0xffb060, 0xff5f4a, 0xffd9a0, 0x6fd0d8][Math.floor(R() * 5)] };
  });
  const side = new THREE.Vector3();
  const burst = (m: THREE.Points) => {
    const mat = m.material as THREE.ShaderMaterial;
    mat.vertexShader = mat.vertexShader.replace('void main()', `${GO}\n  void main()`);
    m.renderOrder = 3;
    return m;
  };
  const shell = burst(stars(Math.round(52000 * many), (i, p) => {
    const th = threads[i % threads.length], k = R() - 0.5, w = 0.006 + 0.03 * R() * R();
    side.crossVectors(th.at, th.way);
    p.copy(th.at).addScaledVector(th.way, k * th.len).addScaledVector(side, Math.sin(k * 9 + th.bend) * 0.07 + Math.sin(k * 23 + th.bend * 2) * 0.022 + (R() - 0.5) * w).normalize()
      .multiplyScalar(th.depth + Math.sin(k * 14 + th.bend) * 0.035 + (R() - 0.5) * w);
    return [0.2 + R() * R() * 2.2, th.hex, 0.34 * (1 - Math.abs(k) * 1.2)];
  }, `
    float e = out_(0.75 + r * 0.5) * 1.12, back = pull * pull * (0.6 + 0.4 * r);
    p = turn(p, time * 0.018 + back * 3.0) * e * mix(1.0, 0.25, back);
    float young = exp(-boom * 0.8);
    a = step(0.0, boom) * (0.72 + 0.28 * sin(time * 0.8 + r * 40.0)) * (1.0 + young * 1.2) * (1.0 - smoothstep(0.55, 1.0, pull));
    tint = mix(vec3(1.0), vec3(1.5, 1.35, 1.2), young);`, uniforms, R));
  // sparks thrown out ahead of it, straight and fast, some of them past the visitor
  const sparks = burst(stars(Math.round(9000 * many), (_, p) => { onBall(R, p); return [0.15 + R() * R() * 0.9, R() > 0.6 ? 0xfff0d0 : R() > 0.5 ? 0xffb066 : 0xff7a4c, 1]; }, `
    float fast = 0.35 + 2.1 * r * r; p *= out_(0.5) * fast; a = step(0.0, boom) * exp(-boom * (0.16 + 0.3 * r)) * (0.6 + 0.4 * sin(time * 6.0 + r * 90.0)) * (1.0 - pull);`, uniforms, R));
  const haze = sheet(3.4, 3.4, FACING, `
    uniform sampler2D map; uniform float on, time, boom, pull; varying vec2 vP;
    void main() {
      if (boom < 0.0) discard;
      float e = (1.0 - exp(-boom * 0.85)) * (1.0 + boom * 0.012) * (1.0 - 0.5 * pull * pull) + 0.02; vec2 q = vP / e;
      float r = length(q), th = atan(q.y, q.x);
      float n = dot(texture2D(map, q * 0.21 + vec2(time * 0.0012, 0.4)).rgb, vec3(0.75)), n2 = dot(texture2D(map, q.yx * 0.5 + 0.7).rgb, vec3(0.75));
      float edge = r + (n - 0.35) * 0.55, s = smoothstep(0.42, 0.9, edge) * smoothstep(1.22, 0.92, edge), young = exp(-boom * 0.9);
      vec3 c = mix(vec3(1.0, 0.42, 0.20), vec3(0.24, 0.46, 0.55), smoothstep(0.6, 1.15, n2 + 0.25 * sin(th * 3.0)) * (1.0 - young));
      float inside = exp(-r * r * 3.2) * (0.3 + n);
      // torn threads: where two fields of the painted clouds cross their middle value, drawn out along the blast
      vec2 dir = q / max(r, 0.001); float bend = (n - 0.35) * 0.5;
      float a1 = dot(texture2D(map, q * 0.62 + bend * 0.35 + 0.15).rgb, vec3(0.75)), a2 = dot(texture2D(map, dir * (0.55 + r * 0.16) + bend * 0.25).rgb, vec3(0.75)), a3 = dot(texture2D(map, q.yx * 1.25 - bend * 0.4).rgb, vec3(0.75));
      float th1 = pow(max(1.0 - abs(a1 - 0.36) * 9.0, 0.0), 2.0), th2 = pow(max(1.0 - abs(a2 - 0.36) * 8.0, 0.0), 2.0), th3 = pow(max(1.0 - abs(a3 - 0.36) * 9.0, 0.0), 2.0);
      float torn = (th1 * 0.8 + th2 * 0.7 + th3 * 0.6) * smoothstep(0.22, 0.62, edge) * smoothstep(1.24, 0.95, edge);
      vec3 col = c * s * (0.05 + n * n2 * 0.85) * (1.0 + 2.6 * young) + mix(c, vec3(1.0, 0.60, 0.26), 0.45) * torn * (0.30 + 1.3 * young) + vec3(0.95, 0.42, 0.16) * inside * (0.3 + 1.6 * young);
      col *= mix(0.42, 1.0, max(smoothstep(1.15, 0.6, abs(vP.x)), young));   // dimmer at the sides, where the words are
      gl_FragColor = vec4(col * smoothstep(1.4, 1.1, r) * smoothstep(1.7, 1.45, length(vP)) * on * (1.0 - smoothstep(0.5, 1.0, pull)), 1.0);
    }`, uniforms, -4);
  // the flash, with its cross of light, and the shock wave running out through space
  const flash = sheet(7, 7, FACING, `
    uniform sampler2D map; uniform float on, boom, pull, time; varying vec2 vP;
    void main() {
      float r = length(vP), g = 0.0; vec3 c = vec3(1.0, 0.93, 0.82);
      if (boom >= 0.0) {
        float f = smoothstep(0.0, 0.12, boom) * exp(-boom * 1.5);
        g = (exp(-r * r * 5.0) * 1.1 + exp(-r * 1.7) * 0.55) * f;
        g += (exp(-abs(vP.y) * 60.0) * exp(-abs(vP.x) * 1.1) + exp(-abs(vP.x) * 60.0) * exp(-abs(vP.y) * 2.0) * 0.7) * f;
        float w = boom * 1.25 * exp(-boom * 0.12), n = dot(texture2D(map, vP * 0.16 + 0.3).rgb, vec3(0.75));
        g += exp(-pow((r - w + (n - 0.35) * 0.08) * mix(26.0, 9.0, min(1.0, boom * 0.5)), 2.0)) * exp(-boom * 0.95) * 0.75;
        g += (exp(-r * 42.0) * 1.4 + exp(-r * 13.0) * 0.22 * (0.8 + 0.2 * sin(time * 9.0))) * (1.0 - smoothstep(0.25, 0.6, pull));     // what is left: a tiny, spinning, white-hot core
        c = mix(vec3(0.75, 0.87, 1.0), c, f);
      }
      gl_FragColor = vec4(c * g * smoothstep(3.5, 2.4, r) * on, 1.0);
    }`, uniforms, 4);

  const root = new THREE.Group();
  root.add(haze, crown, star, plane, shell, sparks, flash);
  const step: Step = (age) => {
    const x = age % NOVA_LOOP;
    t.value = x;
    boom.value = x >= BOOM ? x - BOOM : -1;
    pull.value = ease(GATHER - 3, NOVA_LOOP - 2, x);
    const gulp = x > SWALLOW ? Math.exp(-(x - SWALLOW) * 2.2) * Math.sin((x - SWALLOW) * 11) * 0.05 : 0;
    const fell = Math.pow(clamp((x - FALL) / (BOOM - FALL)), 2.4), born = ease(GATHER, NOVA_LOOP, x);
    const size = x < BOOM ? mix(mix(STAR, 0.58, ease(SWALLOW - 0.3, FALL, x)) + gulp + ease(SWALLOW, FALL, x) * Math.sin(x * 9) * 0.012, 0.035, fell) : STAR * born;
    red.value = x < BOOM ? ease(SWALLOW - 1, FALL, x) : 1 - ease(GATHER + 2, NOVA_LOOP, x);
    white.value = x < BOOM ? fell : 0;
    bright.value = x < BOOM ? 1 : born;
    star.visible = crown.visible = size > 0.004;
    star.scale.setScalar(Math.max(size, 0.001)); crown.scale.setScalar(Math.max(size, 0.001));
    // the planet: round behind the star, then before it, stretched and glowing at the end
    const [px, , pz] = path(x);
    const close = clamp(x / SWALLOW);
    lost.visible = x < SWALLOW;
    lost.position.set(px, 0, pz);
    lost.scale.setScalar(0.1 * (1 - 0.5 * ease(0.86, 1, close)));
    lost.renderOrder = pz > 0 ? 1 : -1;
    heat.value = ease(0.55, 0.97, close);
    (lost.material as THREE.ShaderMaterial).uniforms.sun.value.set(-px, 0.15, -pz + 0.35).normalize();
  };
  root.userData.step = step;
  step(0);
  return [root];
};

/* ---------------- Nebula ---------------- */
export const nebula: PlaceMaker = ({ u, on, sky, many, photo }) => {
  const R = seeded(1656), t = { value: 0 }, uniforms = { ...u, on, t, map: { value: sky }, photo: { value: photo } };
  // read the photo small, to know where its light is; every point takes its place and its colour from it
  const N = 300, c = typeof document === 'undefined' ? new OffscreenCanvas(N, N) : Object.assign(document.createElement('canvas'), { width: N, height: N });
  const pen = c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  if (!photo!.flipY) { pen.translate(0, N); pen.scale(1, -1); }   // read upside down already for the graphics card
  pen.drawImage(photo!.image as CanvasImageSource, 0, 0, N, N);
  const px = pen.getImageData(0, 0, N, N).data, sum = new Float32Array(N * N);
  let total = 0;
  for (let i = 0; i < N * N; i++) {
    const x = (i % N) / N - 0.5, y = Math.floor(i / N) / N - 0.5, light = (px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 765;
    total += Math.pow(light, 1.3) * clamp((0.5 - Math.hypot(x, y)) * 8);
    sum[i] = total;
  }
  const pick = () => { const v = R() * total; let a = 0, b = N * N - 1; while (a < b) { const m = (a + b) >> 1; if (sum[m] < v) a = m + 1; else b = m; } return a; };
  const dust = stars(Math.round(62000 * many), (_, p) => {
    const i = pick(), r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2], up = 255 / Math.max(r, g, b, 90);
    p.set((((i % N) + R()) / N - 0.5) * 2, -((Math.floor(i / N) + R()) / N - 0.5) * 2, (R() - 0.5) * 0.16);
    return [0.14 + R() * R() * 0.6, (Math.round(r * up) << 16) | (Math.round(g * up) << 8) | Math.round(b * up), 0.6];
  }, `
    // blown out of the star in the middle, turning as it goes, shell after shell, then settling into place
    float d = length(p.xy), f = clamp((t - 1.0 - d * 1.5 - r * 0.9) / 3.4, 0.0, 1.0); f = 1.0 - pow(1.0 - f, 3.0);
    float an = (1.0 - f) * (2.4 + r), cs = cos(an), sn = sin(an); vec3 q = p;
    p.xy = mat2(cs, sn, -sn, cs) * p.xy * f; p.z += sin(f * 3.1416) * (fract(r * 57.3) - 0.35) * 0.9;
    // settled, it still streams a little way out from the pupil
    p.xy += normalize(q.xy + 0.0001) * 0.012 * sin(time * 0.5 + r * 40.0) * f;
    float done = smoothstep(3.6, 6.2, t); a = smoothstep(0.0, 0.05, f) * mix(0.75, 0.05 + 0.06 * sin(time * (0.7 + r) + r * 70.0), done);
    tint = mix(vec3(1.5, 1.25, 1.35), vec3(1.0), f);`, uniforms, R);
  const m1 = dust.material as THREE.ShaderMaterial;
  m1.vertexShader = m1.vertexShader.replace('void main()', 'uniform float t;\n  void main()');
  // the same field of green, teal and blue stars, carried on past the edges of the photo
  const field = stars(Math.round(5200 * many), (i, p) => {
    p.set((R() - 0.5) * 6.4, (R() - 0.5) * 3.4, -0.1);
    const near = clamp(1 - (Math.hypot(p.x, p.y) - 0.7) * 3);
    const big = i % 70 === 0;
    return [big ? 0.9 + R() * 0.5 : 0.1 + R() * 0.26, [0x4fe07a, 0x3fc8b4, 0x3f7dff, 0x2f56d8, 0x57d8ff, 0xffb27a, 0xf0a8e0][Math.floor(R() * R() * 7)], (big ? 0.9 : 0.6) * (1 - near)];
  }, 'a = 0.72 + 0.28 * sin(time * (0.5 + r) + r * 50.0);', uniforms, R);
  // the photo itself, clearing from the middle outwards as the dust arrives
  const eye = sheet(2, 2, FLAT, `
    uniform sampler2D photo, map; uniform float on, time, t; varying vec2 vP;
    void main() {
      float r = length(vP); if (r > 1.0) discard;
      float an = atan(vP.y, vP.x), soft = dot(texture2D(map, vP * 0.22 + 0.4).rgb, vec3(0.75));
      float front = (t - 1.5) * 0.36, seen = smoothstep(0.0, 0.34, front - r * 0.85 - soft * 0.25);
      if (seen <= 0.0) discard;
      // the gas breathes: it is pushed about by less than its own detail, and light runs out through it
      vec2 q = vP + vec2(sin(vP.y * 9.0 + time * 0.35), cos(vP.x * 8.0 - time * 0.3)) * 0.0035 * smoothstep(0.05, 0.3, r);
      float twist = (1.0 - seen) * 0.5, cs = cos(twist), sn = sin(twist); q = mat2(cs, sn, -sn, cs) * q;
      vec3 c = texture2D(photo, q * 0.5 + 0.5).rgb;
      c = max(c - 0.03, 0.0) * 1.04; c = mix(c, c * vec3(1.10, 1.03, 0.88), smoothstep(0.25, 0.6, c.r));
      float run = dot(texture2D(map, vec2(an * 0.6366, r * 0.16 - time * 0.006)).rgb, vec3(0.75));
      c *= 1.0 + (run - 0.35) * 0.4 * smoothstep(0.8, 0.45, r);
      c += vec3(0.85, 0.16, 0.62) * exp(-r * r * 90.0) * (0.03 + 0.05 * sin(time * 1.1));
      c *= 1.0 + 0.9 * exp(-pow((front - r) * 5.0, 2.0)) * (1.0 - smoothstep(5.0, 8.0, t));
      gl_FragColor = vec4(c * seen * smoothstep(1.0, 0.72, r) * on, 1.0);
    }`, uniforms, -5);
  // the star that sheds it all: bright before, a small hot ember after
  const heart = sheet(1.6, 1.6, FACING, `
    uniform float on, t, time; varying vec2 vP;
    void main() {
      float r = length(vP), old = smoothstep(0.8, 4.0, t), swell = smoothstep(0.0, 1.1, t);
      float g = exp(-r * mix(14.0, 34.0, old)) * mix(1.5, 0.22, old) * swell + exp(-r * r * 9.0) * 0.5 * swell * (1.0 - old);
      g += exp(-pow((r - (t - 1.0) * 0.4) * 14.0, 2.0)) * step(1.0, t) * exp(-(t - 1.0) * 1.7) * 0.7;
      gl_FragColor = vec4(mix(vec3(1.0, 0.86, 0.95), vec3(1.0, 0.5, 0.9), old) * g * smoothstep(0.8, 0.55, r) * on, 1.0);
    }`, uniforms, 1);
  const root = new THREE.Group();
  root.add(eye, field, dust, heart);
  root.userData.step = ((age) => { t.value = age; }) as Step;
  return [root];
};

/* ---------------- BigBang ---------------- */
const BANG = 2.6, END = 29, BANG_LOOP = 33;
/** How much of the sky there is yet: nothing before the bang, all of it once the universe has spread. */
export const skyAt = (age: number) => { const x = age % BANG_LOOP; return Math.max(0.02, ease(BANG + 0.6, BANG + 6, x) * (1 - ease(END, BANG_LOOP - 0.6, x))); };

export const bigbang: PlaceMaker = ({ u, on, sky, many }) => {
  const R = seeded(1380), t = { value: 0 }, boom = { value: -1 }, end = { value: 0 }, uniforms = { ...u, on, t, boom, end };
  // knots of matter, each tied to its nearest neighbours by a sagging thread
  const knots = Array.from({ length: 130 }, () => onBall(R, new THREE.Vector3()).clone().multiplyScalar(0.12 + Math.cbrt(R()) * 1.2));
  const ties: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
  knots.forEach((a, i) => {
    knots.map((b, j) => ({ b, j, d: a.distanceToSquared(b) })).sort((x, y) => x.d - y.d).slice(1, 4).forEach(({ b, j }) => {
      if (j > i || R() > 0.5) ties.push([a, b, a.clone().lerp(b, 0.5).multiplyScalar(0.9 + R() * 0.12)]);
    });
  });
  const HOT = `uniform float boom, end;
    // white, then gold, then red, as it spreads and cools
    vec3 cool(float x) { return mix(mix(vec3(1.5, 1.45, 1.4), vec3(1.6, 0.95, 0.42), smoothstep(0.0, 1.4, x)), mix(vec3(1.45, 0.5, 0.45), vec3(1.0), smoothstep(3.0, 6.5, x)), smoothstep(1.0, 3.4, x)); }
    float rnd(float s, float k) { return fract(sin(s * k) * 43758.5453); }
    vec3 dir(float s) { float y = rnd(s, 127.1) * 2.0 - 1.0, an = rnd(s, 311.7) * 6.2832, k = sqrt(1.0 - y * y); return vec3(cos(an) * k, y, sin(an) * k); }`;
  const hot = (m: THREE.Points, order: number) => {
    const mat = m.material as THREE.ShaderMaterial;
    mat.vertexShader = mat.vertexShader.replace('void main()', `${HOT}\n  void main()`);
    m.renderOrder = order;
    return m;
  };
  const q = new THREE.Vector3();
  const web = hot(stars(Math.round(90000 * many), (i, p) => {
    if (i % 5 === 0) {
      const k = knots[(i / 5) % knots.length | 0], r = Math.pow(R(), 2.2) * 0.06;
      onBall(R, p).multiplyScalar(r).add(k);
      if (i / 5 < knots.length) { p.copy(k); return [5 + R() * 7, R() > 0.35 ? 0xd8c4ff : 0xffd2a8, 0.5]; }
      return [0.2 + R() * 1.2, R() > 0.35 ? 0xf0e4ff : 0xffdcb4, 0.8];
    }
    const [a, b, m] = ties[i % ties.length], s = R();
    p.copy(a).lerp(m, s); q.copy(m).lerp(b, s); p.lerp(q, s);
    const w = 0.014 + 0.07 * R() * R() + 0.05 * Math.pow(Math.abs(s - 0.5) * 2, 3);
    p.x += (R() - 0.5) * w; p.y += (R() - 0.5) * w; p.z += (R() - 0.5) * w;
    return [0.3 + R() * 1.4, R() > 0.45 ? 0xa98aff : R() > 0.4 ? 0x7fa6ff : 0xe6b6ff, 0.8];
  }, `
    // first an even fog of fire, thrown out from one point; then its own weight draws it into threads
    float order = smoothstep(2.2, 8.0, boom), e = 1.0 - exp(-boom * (0.5 + 0.35 * r)); vec3 fog = dir(r) * pow(rnd(r, 74.7), 0.45) * 1.25;
    p = mix(fog, p, order * (0.72 + 0.28 * step(0.3, fract(r * 9.7)))) * e * (1.0 + 0.011 * boom); p = turn(p, time * 0.03);
    float beat = exp(-pow((length(position) - fract(time * 0.085) * 1.9 + 0.15) * 9.0, 2.0)) * order;
    a = step(0.0, boom) * (mix(0.85, 0.72, order) + beat * 1.8) * (1.0 - end); tint = cool(boom - r);`, uniforms, R), -2);
  // the rest of creation, flying out in every direction and past the visitor
  const flying = hot(stars(Math.round(15000 * many), (_, p) => { onBall(R, p); return [0.14 + R() * R() * 0.9, R() > 0.5 ? 0xffffff : R() > 0.5 ? 0xcdb4ff : 0xffd2a0, 0.95]; }, `
    float fast = 0.25 + 3.2 * pow(fract(r * 43.3), 1.6); p *= (1.0 - exp(-boom * 0.42)) * fast * (1.0 + boom * 0.01);
    a = step(0.0, boom) * (0.35 + 0.65 * exp(-boom * 0.35)) * (0.75 + 0.25 * sin(time * 2.0 + r * 60.0)) * (1.0 - end); tint = cool(boom - r * 1.5);`, uniforms, R), 1);

  // the fireball
  const fire = sheet(6, 6, FACING, `
    uniform float on, boom, time; varying vec2 vP;
    ${NOISE}
    void main() {
      if (boom < 0.0 || boom > 11.0) discard;
      float size = 0.05 + 2.0 * (1.0 - exp(-boom * 0.62)), r = length(vP) / size; if (r > 1.35) discard;
      vec3 p = vec3(vP / size * 2.6, boom * 0.55);
      float n = fbm(p + fbm(p * 1.4) * 1.7), life = exp(-boom * 0.62), late = exp(-boom * 0.3) * 0.55 * smoothstep(11.0, 8.0, boom);
      float ball = smoothstep(1.25, 0.25, r + (n - 0.5) * 0.9), veins = pow(n * 1.35, 2.6);
      vec3 c = mix(vec3(0.36, 0.12, 0.62), vec3(1.0, 0.36, 0.12), smoothstep(0.15, 0.6, life + n * 0.3 - 0.1)); c = mix(c, vec3(1.0, 0.88, 0.66), smoothstep(0.45, 1.0, life + n * 0.25));
      gl_FragColor = vec4(c * ball * (mix(veins * 1.3, 0.85, life * life) * life + veins * late) * smoothstep(3.0, 2.5, length(vP)) * on, 1.0);
    }`, uniforms, -3);
  // the point it all comes from, its flash and its wave of light
  const seed = sheet(8, 8, FACING, `
    uniform float on, t, boom, time; varying vec2 vP;
    void main() {
      float r = length(vP), g; vec3 c = vec3(1.0, 0.87, 0.70);
      if (boom < 0.0) {
        float k = smoothstep(0.1, 1.2, t), wait = smoothstep(1.3, ${BANG.toFixed(2)}, t), shake = 0.86 + 0.14 * sin(t * t * 9.0);
        g = (exp(-r * mix(150.0, 85.0, wait)) * 2.2 + exp(-r * 26.0) * (0.10 + 0.4 * wait) * shake) * k;
        // light and space being drawn into it
        float ring = fract(t * 0.55); g += exp(-pow((r - (1.0 - ring) * 0.42) * 46.0, 2.0)) * ring * 0.12 * k;
        c = mix(vec3(0.80, 0.72, 1.0), vec3(1.0, 0.96, 0.92), wait);
      } else {
        float f = smoothstep(0.0, 0.10, boom) * exp(-boom * 1.35);
        g = (exp(-r * r * 3.4) * 0.9 + exp(-r * 1.5) * 0.4) * f + exp(-abs(vP.y) * 46.0) * exp(-abs(vP.x) * 0.8) * f;
        g += exp(-pow((r - boom * 1.5) * 5.5, 2.0)) * exp(-boom * 0.9) * 0.55;
        g += exp(-r * 11.0) * 0.4 * smoothstep(0.5, 3.0, boom) * exp(-boom * 0.09);
      }
      gl_FragColor = vec4(c * g * smoothstep(4.0, 3.0, r) * on, 1.0);
    }`, uniforms, 3);

  // young galaxies lighting up where the threads meet
  const n = Math.round(90 + 60 * many), pos = new Float32Array(n * 3), look = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    onBall(R, q).multiplyScalar(0.3 + R() * 1.25).toArray(pos, i * 3);
    look.set([R(), 0.35 + R() * 0.65, R() * 6.28, 0.9 + R() * R() * R() * 4.2], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('look', new THREE.BufferAttribute(look, 4));
  const galaxies = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, ...add,
    vertexShader: `
      uniform float time, px, boom, end; attribute vec4 look; varying vec4 vL; varying float vA;
      void main() {
        float a = time * 0.03, c = cos(a), s = sin(a); vec3 p = position * (1.0 - exp(-boom * 0.4)) * (1.0 + 0.011 * boom);
        vec4 v = modelViewMatrix * vec4(p.x * c - p.z * s, p.y, p.x * s + p.z * c, 1.0);
        gl_Position = projectionMatrix * v; gl_PointSize = clamp(look.w * px * 1500.0 / max(-v.z, 1.0), 5.0, 150.0 * px);
        vL = look; vA = step(0.0, boom) * smoothstep(3.0 + look.x * 4.5, 6.0 + look.x * 4.5, boom) * (1.0 - end) * smoothstep(3.0, 14.0, -v.z);
      }`,
    fragmentShader: `
      uniform float on, time; varying vec4 vL; varying float vA;
      void main() {
        vec2 p = (gl_PointCoord - 0.5) * 2.0; float c = cos(vL.z), s = sin(vL.z); p = mat2(c, -s, s, c) * p; p.y /= vL.y;
        float r = length(p); if (r > 1.0) discard;
        float arm = pow(0.5 + 0.5 * cos(atan(p.y, p.x) * 2.0 - log(r + 0.08) * 5.0 + time * 0.12), 1.6);
        vec3 k = mix(vec3(1.0, 0.86, 0.68), mix(vec3(0.5, 0.62, 1.0), vec3(0.86, 0.5, 0.95), vL.x), smoothstep(0.05, 0.45, r));
        gl_FragColor = vec4(k * (exp(-r * 8.0) * 1.5 + arm * exp(-r * 2.9) * 1.25) * smoothstep(1.0, 0.6, r) * vA * on, 1.0);
      }`
  }));
  galaxies.frustumCulled = false;
  galaxies.renderOrder = 2;

  // and in the middle a great spiral, wound up out of the cooling gas
  const spiral = sheet(2, 2, FLAT, `
    uniform sampler2D map; uniform float on, time, boom, end; varying vec2 vP;
    void main() {
      float r = length(vP), made = smoothstep(4.0, 11.0, boom); if (r > 1.0 || made <= 0.0) discard;
      float turned = time * 0.02 / (0.35 + r) + (1.0 - made) * 2.2, c = cos(turned), s = sin(turned); vec2 q = mat2(c, -s, s, c) * vP;
      float n = dot(texture2D(map, q * 0.23 + 0.5).rgb, vec3(0.62)), n2 = dot(texture2D(map, q.yx * 0.55 + 0.31).rgb, vec3(0.62));
      float th = atan(q.y, q.x) * 2.0 - log(r + 0.06) * 4.6 + (n - 0.3) * 1.7;
      float arm = pow(0.5 + 0.5 * cos(th), 1.8), lane = pow(0.5 + 0.5 * cos(th + 1.1), 5.0);
      float d = exp(-r * 11.0) * 1.25 + arm * exp(-r * 2.5) * smoothstep(0.02, 0.2, r) * (0.3 + 2.1 * n2) + exp(-r * 4.6) * 0.2;
      d *= (1.0 - 0.72 * lane * smoothstep(0.05, 0.2, r)) * smoothstep(1.0, 0.55, r);
      vec3 k = mix(vec3(1.0, 0.85, 0.66), vec3(0.52, 0.56, 1.0), smoothstep(0.04, 0.4, r));
      k = mix(k, vec3(0.95, 0.42, 0.78), smoothstep(0.4, 0.62, n2) * arm * smoothstep(0.12, 0.3, r) * 0.8);
      gl_FragColor = vec4(k * d * made * (1.0 - end) * on * 1.05, 1.0);
    }`, { ...uniforms, map: { value: sky } }, -1);
  spiral.scale.setScalar(0.86);
  spiral.rotation.x = -Math.PI / 2;
  const suns = hot(stars(Math.round(26000 * many), (i, p) => {
    const d = 0.05 + Math.pow(R(), 1.4) * 0.8, wide = (R() + R() + R() - 1.5) * 0.7;
    const a = (Math.log(d / 0.86 + 0.06) * 4.6) / 2 + (i % 2) * Math.PI + wide;
    p.set(Math.cos(a) * d, (R() + R() - 1) * 0.03, -Math.sin(a) * d);
    return [0.08 + R() * R() * 0.5, R() > 0.94 ? 0xff86bc : d < 0.2 ? 0xffe6c4 : R() > 0.3 ? 0xb4c2ff : 0xffffff, 0.85 * (1.1 - d * 0.6)];
  }, `
    float made = smoothstep(3.0 + r * 2.0, 9.0 + r * 2.0, boom), d = length(p.xz); vec3 home = turn(p, -time * 0.02 / (0.35 + d) + (1.0 - made) * 2.2);
    p = mix(dir(r) * 1.3, home, made); a = smoothstep(0.0, 0.5, made) * (0.75 + 0.25 * sin(time + r * 60.0)) * (1.0 - end);`, uniforms, R), 0);
  const great = new THREE.Group();
  great.add(spiral, suns);
  great.rotation.set(0.72, 0, -0.3);

  // Then other universes, each its own small bang and its own spiral. [across, up, near, size, when, tilt, turn, colours]
  const others = new THREE.Group();
  const OTHERS: [number, number, number, number, number, number, number, number, number][] = [
    [-0.52, 0.5, -0.1, 0.30, 4.2, 0.9, 0.5, 0xffd9a0, 0xff6f5a], [0.5, 0.47, -0.2, 0.27, 5.0, 1.0, -0.7, 0xd8fff2, 0x35c9c0],
    [-0.42, -0.5, 0.1, 0.25, 5.7, 0.6, -0.4, 0xffe2f2, 0xf05fb4], [0.42, -0.53, 0, 0.32, 6.4, 0.75, 0.6, 0xfff0c8, 0xf2a53c],
    [-1.32, 0.52, -0.3, 0.34, 7.0, 0.8, -0.2, 0xe4e0ff, 0x8a7bff], [1.12, 0.36, -0.2, 0.30, 7.6, 1.1, 0.3, 0xffe0d0, 0xff5f7e],
    [-1.0, -0.62, 0, 0.30, 8.2, 0.7, 0.9, 0xd6f0ff, 0x3f9dff], [1.2, -0.5, 0.1, 0.34, 8.8, 0.65, -0.5, 0xe8ffe0, 0x4fd08a],
    [0.24, 0.98, -0.2, 0.30, 7.3, 0.8, 0.4, 0xffe6c4, 0xc48aff], [-0.2, -1.02, 0, 0.32, 8.5, 0.9, -0.6, 0xe0f4ff, 0x58b8ff],
    [-0.86, 0.06, -0.5, 0.17, 9.4, 1.0, 0.2, 0xffe8f4, 0xff7ab0], [0.84, -0.12, -0.5, 0.18, 9.9, 0.9, 1.1, 0xf0ecff, 0x9a86ff]
  ];
  const tone = (hex: number) => ({ value: new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace) });
  OTHERS.forEach(([x, y, z, size, when, tilt, roll, core, rim], i) => {
    const own = { ...uniforms, map: { value: sky }, when: { value: when }, own: { value: i * 0.37 }, core: tone(core), rim: tone(rim) };
    const disc = sheet(2, 2, FLAT, `
      uniform sampler2D map; uniform float on, time, boom, end, when, own; uniform vec3 core, rim; varying vec2 vP;
      void main() {
        float age = boom - when, r = length(vP); if (age <= 0.0 || r > 1.0) discard;
        float made = smoothstep(0.2, 4.5, age), open_ = 0.12 + 0.88 * (1.0 - exp(-age * 0.8)); r /= open_; if (r > 1.0) discard;
        float turned = time * 0.03 / (0.35 + r) + (1.0 - made) * 2.6 + own * 9.0, c = cos(turned), s = sin(turned); vec2 q = mat2(c, -s, s, c) * vP / open_;
        float n = dot(texture2D(map, q * 0.2 + own).rgb, vec3(0.62)), n2 = dot(texture2D(map, q.yx * 0.45 + own * 1.7).rgb, vec3(0.62));
        float arm = pow(0.5 + 0.5 * cos(atan(q.y, q.x) * 2.0 - log(r + 0.07) * (3.6 + 2.0 * fract(own * 3.1)) + (n - 0.3) * 1.5), 1.7);
        float d = exp(-r * 10.0) * 1.3 + mix(0.5, arm, made) * exp(-r * 2.7) * (0.35 + 1.9 * n2) + exp(-r * 4.5) * 0.2;
        vec3 k = mix(core, rim, smoothstep(0.03, 0.42, r)); k = mix(k, vec3(0.55, 0.62, 1.0), smoothstep(0.4, 0.95, r) * 0.45);
        gl_FragColor = vec4(k * d * smoothstep(1.0, 0.5, r) * smoothstep(0.0, 0.5, age) * (1.0 + 1.2 * exp(-age * 1.1)) * (1.0 - end) * on * 1.1, 1.0);
      }`, own, 1);
    disc.rotation.x = -tilt * 0.62;
    // its own small bang: a spark, and a thin bubble of light opening round it
    const pop = sheet(2.6, 2.6, FACING, `
      uniform float on, boom, when; uniform vec3 rim, core; varying vec2 vP;
      void main() {
        float age = boom - when, r = length(vP); if (age < -0.8 || age > 6.0) discard;
        float point = exp(-r * 40.0) * smoothstep(-0.8, 0.0, age) * exp(-max(age, 0.0) * 1.2) * 1.3, g = 0.0;
        if (age > 0.0) { g = exp(-r * r * 9.0) * exp(-age * 1.8) * 0.6; float w = 1.15 * (1.0 - exp(-age * 0.7)); g += exp(-pow((r - w) * 16.0, 2.0)) * exp(-age * 0.75) * 0.6 + smoothstep(w, w * 0.5, r) * smoothstep(0.0, w, r) * exp(-age * 0.8) * 0.12; }
        gl_FragColor = vec4((core * point + rim * g) * smoothstep(1.3, 1.15, r) * on, 1.0);
      }`, own, 2);
    const one = new THREE.Group();
    one.add(disc, pop);
    one.position.set(x, y * 0.9, z); one.rotation.z = roll; one.scale.setScalar(size * 1.12);
    others.add(one);
  });

  const root = new THREE.Group();
  root.add(fire, web, flying, great, others, galaxies, seed);
  root.userData.step = ((age) => {
    const x = age % BANG_LOOP;
    t.value = x; boom.value = x >= BANG ? x - BANG : -1; end.value = ease(END, BANG_LOOP - 0.6, x);
    // the old universe fades as the next point begins to shine
    web.visible = flying.visible = galaxies.visible = great.visible = x >= BANG;
    others.children.forEach((o, i) => { o.visible = boom.value > OTHERS[i][4] - 0.8; });
    fire.visible = boom.value >= 0 && boom.value < 11;
  }) as Step;
  return [root];
};

/* ---------------- Orbit ---------------- */
type World = { at: number; size: number; from: number; look: number; a: number; b: number; c: number; air: number; ring?: boolean; moons?: [far: number, size: number, speed: number][] };
// from the star outwards: how far, how big, where it starts, its surface (0 rock, 1 land and sea, 2 bands) and colours
const WORLDS: World[] = [
  { at: 0.275, size: 0.017, from: 0.6, look: 0, a: 0x4a3b34, b: 0x9a8472, c: 0xd8c3a8, air: 0xc9b8a8 },
  { at: 0.37, size: 0.028, from: 3.4, look: 2, a: 0x8a5a2a, b: 0xd9a860, c: 0xf8e2b0, air: 0xffd998 },
  { at: 0.485, size: 0.033, from: 5.4, look: 1, a: 0x0d3560, b: 0x3f6b45, c: 0xf2f7ff, air: 0x74b4ff, moons: [[0.066, 0.0085, 1.5]] },
  { at: 0.6, size: 0.024, from: 1.9, look: 0, a: 0x5a2114, b: 0xb4532c, c: 0xe8a070, air: 0xff9a6a },
  { at: 0.755, size: 0.066, from: 4.3, look: 2, a: 0x14304f, b: 0x568bb8, c: 0xdce9f0, air: 0x86bfec, ring: true, moons: [[0.178, 0.010, 0.75], [0.21, 0.007, -0.55]] },
  { at: 0.92, size: 0.046, from: 0.1, look: 2, a: 0x2a1c56, b: 0x6d58b8, c: 0xcbbcff, air: 0xa28cff, moons: [[0.088, 0.008, 0.9]] }
];
const TILT = 0.5;

/** `belt`: the rocks circling outside the last planet (places.ts). */
export const orbitSystem = (o: Parameters<PlaceMaker>[0], belt: THREE.Object3D[]) => {
  const { u, on, sky } = o, t = { value: 0 }, zero = { value: 0 }, full = { value: 1 };
  const uniforms = { ...u, on, t, map: { value: sky } };
  const lean = new THREE.Group(), root = new THREE.Group();
  lean.rotation.set(TILT, 0, -0.16);
  root.add(lean);

  const lit = { ...uniforms, red: zero, white: zero, bright: full };
  const face = starFace(lit, true), crown = starCrown(lit, true);
  lean.add(face, crown);

  // the paths: a fine line each, and a tail of light drawn along it behind its planet. The far half lies behind the star
  const n = WORLDS.length, far = { value: WORLDS.map((w) => w.at) }, turn = { value: WORLDS.map((w) => w.from) }, open = { value: WORLDS.map(() => 0) };
  for (const near of [false, true]) {
    const paths = sheet(2.2, 2.2, FLAT, `
      uniform float on, far[${n}], turn[${n}], open_[${n}]; varying vec2 vP;
      void main() {
        if (vP.y ${near ? '>' : '<='} 0.0) discard;
        float r = length(vP), an = atan(-vP.y, vP.x), px = max(length(vec2(dFdx(r), dFdy(r))), 0.0002); vec3 c = vec3(0.0);
        for (int i = 0; i < ${n}; i++) {
          float d = abs(r - far[i]) / px; if (d > 26.0) continue;
          float behind = mod(turn[i] - an, 6.28318), tail = exp(-behind * 1.35), drawn = smoothstep(0.0, 0.12, open_[i] * 6.6 - behind);
          float line = exp(-d * d * 0.7), soft = exp(-d * 0.26);
          c += (vec3(0.30, 0.52, 0.92) * line * 0.55 + vec3(0.62, 0.86, 1.0) * (line * 1.1 + soft * 0.3) * tail) * drawn;
        }
        gl_FragColor = vec4(c * on, 1.0);
      }`, { on, far, turn, open_: open }, near ? 1 : -3);
    paths.rotation.x = -Math.PI / 2;
    lean.add(paths);
  }

  const ball = (size: number, look: number, w: { a: number; b: number; c: number; air: number }, ring = false) => {
    const own = (hex: number) => ({ value: new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace) }), sun = { value: new THREE.Vector3(0, 0, 1) };
    const half = ring ? 2.4 : 1.35;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, half * 2), new THREE.ShaderMaterial({
      defines: { LOOK: look, RING: ring ? 1 : 0 }, uniforms: { on, time: u.time, sun, ca: own(w.a), cb: own(w.b), cc: own(w.c), air: own(w.air) },
      vertexShader: FACING, transparent: true, depthWrite: false, depthTest: false,
      fragmentShader: `
        uniform float on, time; uniform vec3 sun, ca, cb, cc, air; varying vec2 vP;
        ${NOISE}
        void main() {
          float r = length(vP); vec4 o = vec4(0.0); vec3 n = vec3(vP, sqrt(max(1.0 - r * r, 0.0)));
          float edge = fwidth(r) * 1.2;
          if (r < 1.0) {
            float an = time * 0.35, c = cos(an), s = sin(an); vec3 p = vec3(n.x, n.y * 0.94 - n.z * 0.34, n.y * 0.34 + n.z * 0.94); p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
            vec3 col;
            #if LOOK == 0
              float h = fbm(p * 3.4 + fbm(p * 2.2)); col = mix(ca, cb, smoothstep(0.32, 0.6, h)); col = mix(col, cc, smoothstep(0.58, 0.72, h)) * (0.7 + 0.6 * fbm(p * 13.0));
            #elif LOOK == 1
              float land = smoothstep(0.48, 0.53, fbm(p * 2.5 + 3.0)); col = mix(ca, cb, land); col = mix(col, cc, smoothstep(0.52, 0.68, fbm(p * 3.6 + vec3(time * 0.03, 2.0, 0.0)))); col = mix(col, cc, smoothstep(0.82, 0.92, abs(p.y)));
            #else
              vec3 q = p + 0.16 * vec3(fbm(p * 2.6), fbm(p * 2.6 + 7.0), 0.0); float band = fbm(vec3(q.y * 6.5, q.y * 2.0, 0.0) + q * 0.6);
              col = mix(ca, cb, smoothstep(0.28, 0.54, band)); col = mix(col, cc, smoothstep(0.55, 0.72, band));
            #endif
            float l = smoothstep(-0.2, 0.75, dot(n, sun)), rim = pow(1.0 - n.z, 2.6);
            col = col * (0.14 + 1.25 * l) + air * rim * (0.14 + 0.95 * l);
            o = vec4(col, smoothstep(1.0, 1.0 - edge, r));
          }
          float halo = exp(-max(r - 1.0, 0.0) * 13.0) * smoothstep(1.35, 1.1, r) * step(1.0 - edge, r) * (0.15 + 0.6 * smoothstep(-0.4, 0.9, dot(normalize(vec3(vP, 0.2)), sun)));
          o.rgb = mix(air, o.rgb, o.a); o.a = max(o.a, halo * 0.55);
          #if RING
            vec3 up = normalize(vec3(-0.22, 0.90, 0.40)); float z = -(up.x * vP.x + up.y * vP.y) / up.z, d = length(vec3(vP, z));
            if (d > 1.3 && d < 2.3 && (r > 1.0 || z > 0.0)) {
              float k = d - 1.3, band = 0.55 + 0.45 * noise(vec3(k * 26.0, 0.5, 0.5)) * noise(vec3(k * 9.0, 2.5, 0.5)) * 2.0;
              float a = smoothstep(0.0, 0.07, k) * smoothstep(1.0, 0.86, k) * (1.0 - 0.85 * exp(-pow((k - 0.62) * 26.0, 2.0))) * 0.8;
              // the planet's own shadow lies across its ring
              vec3 at = vec3(vP, z); float along = dot(at, sun), dark = along < 0.0 ? smoothstep(0.92, 1.05, length(at - sun * along)) : 1.0;
              vec3 ice = mix(cb, cc, band) * (0.22 + 0.85 * dark); o.rgb = mix(o.rgb, ice, a); o.a = max(o.a, a);
            }
          #endif
          gl_FragColor = vec4(o.rgb, o.a * on);
        }`
    }));
    m.frustumCulled = false;
    m.scale.setScalar(size * 1.28);
    lean.add(m);
    return { m, sun: sun.value };
  };
  const worlds = WORLDS.map((w) => ({ w, ...ball(w.size, w.look, w, w.ring), moons: (w.moons ?? []).map(([d, size, speed]) => ({ d, size, speed, ...ball(size, 0, { a: 0x4a4e5a, b: 0x9aa2b0, c: 0xe4e8f0, air: 0xaab4c8 }) })) }));

  const rocks = new THREE.Group();
  rocks.add(...belt);
  rocks.scale.setScalar(1.14);
  lean.add(rocks);

  const back = new THREE.Vector3(), tilt = new THREE.Euler(TILT, 0, -0.16);
  const light = (sun: THREE.Vector3, p: THREE.Vector3) => { back.copy(p).negate().normalize().applyEuler(tilt); back.z += 1.05; sun.copy(back.normalize()); };
  root.userData.step = ((age) => {
    t.value = age;
    const born = ease(0, 1.6, age);
    face.scale.setScalar(0.15 * born + 0.001); crown.scale.setScalar(0.15 * born + 0.001);
    worlds.forEach(({ w, m, sun, moons }, i) => {
      // thrown out from the star one after another as the page opens, then round and round: the inner ones faster
      const out = ease(0.5 + i * 0.28, 2.6 + i * 0.32, age), a = w.from + age * 0.085 / Math.pow(w.at, 1.5) + (1 - out) * -2.2, d = w.at * out;
      turn.value[i] = a % (Math.PI * 2); far.value[i] = Math.max(d, 0.001); open.value[i] = ease(0.8 + i * 0.28, 3.4 + i * 0.32, age);
      m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
      m.visible = out > 0.02;
      m.renderOrder = (m.position.z > 0 ? 4 : -2) + m.position.z * 0.9;
      light(sun, m.position);
      moons.forEach((k, j) => {
        const b = age * k.speed + j * 2 + i;
        k.m.position.set(m.position.x + Math.cos(b) * k.d * out, Math.sin(b) * k.d * 0.25 * out, m.position.z + Math.sin(b) * k.d * out);
        k.m.visible = m.visible; k.m.renderOrder = m.renderOrder + (Math.sin(b) > 0 ? 0.05 : -0.05);
        light(k.sun, k.m.position);
      });
    });
  }) as Step;
  root.userData.step(0);
  return [root];
};
