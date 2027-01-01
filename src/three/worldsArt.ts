/* ------------------------------------------------------------------ *
 *  The four worlds of the home page's "Four corners of the cosmos", each drawn whole by the graphics card (no dots):
 *  - supernova  an old star swells, falls in on itself and explodes; the torn shell of gas flies out, then a new star
 *  - nebula     the Helix Nebula (public/worlds/helix.webp) blown out of its star, its gas streaming
 *  - bigbang    one point bursts into fire, cools, and becomes a universe of threads and galaxies
 *  - orbit      planets, one of them ringed, circling a young blue star
 *  Free of the page (worldsWorker.ts runs it in a thread of its own; worldsHost.ts is the page's side).
 * ------------------------------------------------------------------ */
export type World = 'supernova' | 'nebula' | 'bigbang' | 'orbit';
export type WorldWord = { k: 'size'; w: number; h: number } | { k: 'world'; world: World } | { k: 'run'; on: boolean } | { k: 'scroll' };
export type WorldSetup = { low: boolean; /** the weakest devices: 20 pictures a second, none while the page scrolls */ lite: boolean; still: boolean; base: string; world: World; w: number; h: number };
export type WorldsCore = { hear: (w: WorldWord) => void; dispose: () => void };

const HEAD = `precision highp float; out vec4 seen_;
uniform vec2 res; uniform float t, time, show; uniform sampler2D grain, photo;
float n3(vec3 x) {   // smooth noise in space, one look-up each: the grain picture holds two layers of depth.
                     // Always at a named sharpness (textureLod): without it Windows unrolls every loop and needs minutes to make the shader
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  vec2 g = textureLod(grain, (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0, 0.0).rg;
  return mix(g.x, g.y, f.z);
}
float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * n3(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sq(float x) { return x * x; }
// a boiling star of radius s: light, and in w how much it covers
vec4 sun(vec2 p, float s, vec3 dark, vec3 mid, vec3 hot, float wide) {
  float r = length(p) / s, o = max(r - 0.97, 0.0);
  vec4 c = vec4(0.0);
  if (r < 1.0) {
    vec3 n = vec3(p / s, sqrt(1.0 - r * r)); n.xz *= rot(time * 0.1);
    float g = fbm(n * wide + fbm(n * wide * 0.5 + time * 0.06) * 2.0);
    vec3 k = mix(dark, mid, smoothstep(0.28, 0.52, g)); k = mix(k, hot, smoothstep(0.5, 0.7, g));
    float z = sqrt(1.0 - r * r);
    c = vec4(k * (0.55 + 0.6 * sqrt(z)) + mid * pow(1.0 - z, 2.4) * 0.9, 1.0) * smoothstep(1.0, 0.975, r);
  }
  vec2 d = p / max(length(p), 0.001);
  float ray = n3(vec3(d * 5.0, time * 0.18 + r * 0.3)) * 0.6 + n3(vec3(d * 13.0, time * 0.25 - r * 0.4)) * 0.4;
  c.rgb += mid * (exp(-o * 8.0) * 0.55 + exp(-o * 2.3) * (0.1 + 1.1 * ray * ray)) * (1.0 - c.a);
  return c;
}
vec4 paint(vec2 p);
void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - res) / min(res.x, res.y);
  vec2 e = gl_FragCoord.xy / res; e = min(e, 1.0 - e);
  vec4 c = paint(p);
  c.rgb = 1.0 - exp(-max(c.rgb, 0.0) * 1.25);
  seen_ = c * show * smoothstep(0.0, 0.17, min(e.x, e.y));
}`;

const PAINT: Record<World, string> = {
  supernova: `
const float FALL = 3.6, BOOM = 4.1, LOOP = 19.0;
vec4 paint(vec2 p) {
  float x = mod(t, LOOP), b = x - BOOM, born = smoothstep(LOOP - 4.0, LOOP - 0.5, x), gone = smoothstep(LOOP - 5.0, LOOP - 1.0, x);
  vec4 c = vec4(0.0);
  if (b < 0.0 || born > 0.0) {
    float old = b < 0.0 ? smoothstep(0.8, FALL, x) : 0.0, fell = b < 0.0 ? pow(clamp((x - FALL) / (BOOM - FALL), 0.0, 1.0), 2.4) : 0.0;
    float s = b < 0.0 ? mix(mix(0.40, 0.56, old) + 0.012 * sin(x * 9.0) * old, 0.03, fell) : 0.40 * max(born, 0.02);
    c = sun(p, s, mix(vec3(0.50, 0.17, 0.02), vec3(0.32, 0.03, 0.01), old), mix(vec3(1.0, 0.62, 0.17), vec3(0.95, 0.24, 0.05), old), mix(vec3(1.3, 1.1, 0.8), vec3(1.2, 0.68, 0.26), old), mix(8.0, 4.6, old));
    c.rgb = mix(c.rgb, vec3(1.6, 1.8, 2.2) * (c.a + 0.4 * dot(c.rgb, vec3(0.33))), fell);
    c *= b < 0.0 ? 1.0 : born;
  }
  if (b >= 0.0 && gone < 1.0) {
    float young = exp(-b * 0.75), R = 0.08 + 0.66 * (1.0 - exp(-b * 0.95)) + 0.006 * b, r = length(p);
    vec3 gas = vec3(0.0); float cover = 0.0;
    float half_ = sqrt(max(sq(R * 1.13) - r * r, 0.0));
    if (half_ > 0.0) {
      // through the shell from front to back: threads of torn gas on its skin, glowing haze within
      float jit = 0.5 + 0.3 * (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5);
      float hollow = sqrt(max(sq(R * 0.52) - r * r, 0.0)), dz = 2.0 * (half_ - hollow) / float(STEPS);   // the empty middle is stepped over
      for (int i = 0; i < STEPS; i++) {
        float z = half_ - dz * (float(i) + jit); if (z < hollow) z -= 2.0 * hollow;
        vec3 q = vec3(p, z) / R; q.xz *= rot(time * 0.07);
        float bump = n3(q * 2.3 + 4.0) - 0.5, d = length(q) + bump * 0.42 + (n3(q * 6.5) - 0.5) * 0.16;
        float skin = smoothstep(0.60, 0.84, d) * smoothstep(1.12, 0.92, d);
        vec3 w = q * vec3(3.6) + vec3(bump * 2.4);
        float a = n3(w) * 0.55 + n3(w * 2.1 + 7.0) * 0.28 + n3(w * 4.4 + 3.0) * 0.17;
        float thread = pow(max(1.0 - abs(a * 2.0 - 1.0) * 3.4, 0.0), 3.0), haze = smoothstep(0.46, 0.78, a);
        float hue = n3(q * 1.7 + 20.0);
        vec3 k = mix(vec3(1.0, 0.16, 0.05), vec3(1.0, 0.50, 0.14), smoothstep(0.3, 0.75, n3(w * 1.6 + 15.0)));
        k = mix(k, vec3(0.16, 0.62, 0.74), smoothstep(0.60, 0.74, hue) * 0.85);
        k = mix(k, vec3(0.80, 0.12, 0.34), smoothstep(0.40, 0.26, hue) * 0.8);
        k = mix(k, vec3(1.5, 1.2, 0.85), young);
        gas += k * dz * (skin * (thread * 4.0 + haze * 0.6) ) * (1.0 + 2.6 * young);
      }
      cover = min(0.7, dot(gas, vec3(0.3)));
      // the blast wave at its edge, thin and blue
      vec2 dir = p / max(r, 0.001); float rim = r + (n3(vec3(dir * 2.2, 2.0)) - 0.5) * 0.09 * R;
      gas += vec3(0.30, 0.52, 1.0) * (exp(-sq((rim - R * 1.05) * 60.0)) * 0.5 + exp(-abs(rim - R * 1.03) * 16.0) * 0.16) * (0.15 + 1.5 * sq(n3(vec3(dir * 3.0, 9.0 + time * 0.1)))) * smoothstep(0.0, 0.8, b);
    }
    c.rgb += gas * (1.0 - gone) * mix(1.0, 0.72, smoothstep(5.0, 12.0, b)); c.a = max(c.a, cover * (1.0 - gone));
    float f = smoothstep(0.0, 0.08, b) * exp(-b * 1.7);
    vec3 fl = vec3(1.0, 0.92, 0.80) * f * smoothstep(1.0, 0.25, r) * (exp(-r * r * 5.0) * 3.0 + exp(-r * 2.4) * 0.8 + 1.4 * exp(-abs(p.y) * 70.0) * exp(-abs(p.x) * 1.8) + exp(-abs(p.x) * 70.0) * exp(-abs(p.y) * 2.6));
    // what is left in the middle: a tiny white-hot core
    fl += vec3(0.75, 0.87, 1.0) * (exp(-r * 70.0) * 2.2 + exp(-r * 18.0) * 0.35 * (0.85 + 0.15 * sin(time * 9.0))) * (1.0 - gone);
    c.rgb += fl;
  }
  return c;
}`,
  nebula: `
vec4 paint(vec2 p) {
  p.y -= 0.02; float r = length(p) / 1.12;
  vec3 c = vec3(0.0);
  float open = 1.0 - pow(1.0 - clamp((t - 0.5) / 3.2, 0.0, 1.0), 3.0);
  if (open > 0.0 && r < 1.0) {
    // it opens out of its star: the gas starts small and wound up, and unwinds into its place
    float cloud = fbm(vec3(p * 2.2, time * 0.05)), late = r / max(open * 1.25, 0.01);
    vec2 q = p / 1.12 / mix(0.25, 1.0, open) * rot((1.0 - open) * (2.2 - r) + 0.035 * sin(time * 0.13));
    vec2 u = q * vec2(0.5, -0.5) + 0.5; float deep = dot(textureLod(photo, u, 2.0).rgb, vec3(0.333));
    // bright gas is nearer than dark: a slow sway gives it depth, and it streams a little outwards
    vec2 flow = vec2(n3(vec3(q * 5.0, time * 0.16)), n3(vec3(q * 5.0 + 40.0, time * 0.16))) - 0.5;
    q += vec2(sin(time * 0.35), cos(time * 0.28)) * (deep - 0.3) * 0.030 + flow * 0.012 * smoothstep(0.08, 0.3, r);
    c = textureLod(photo, q * vec2(0.5, -0.5) + 0.5, 0.6).rgb; c = max(c - 0.035, 0.0);
    c = pow(c, vec3(1.35)) * 1.35; c = mix(c, c * vec3(1.22, 1.02, 0.66), smoothstep(0.18, 0.5, c.r));
    vec2 d = p / max(length(p), 0.001);
    c *= 0.78 + 0.6 * n3(vec3(d * 7.0, r * 5.0 - time * 0.28));
    c += vec3(0.20, 0.30, 0.95) * cloud * cloud * exp(-sq((r - 0.52) * 3.4)) * 0.38 + vec3(0.95, 0.42, 0.24) * cloud * cloud * exp(-sq((r - 0.36) * 7.0)) * 0.35;
    c *= smoothstep(1.0, 0.72, late * 0.8) * smoothstep(1.0, 0.66, r);
    c *= 1.0 + 1.6 * (1.0 - open);
  }
  float old = smoothstep(0.6, 3.4, t), m = length(p);
  c += mix(vec3(1.0, 0.86, 0.95), vec3(1.0, 0.45, 0.85), old) * (exp(-m * mix(9.0, 26.0, old)) * mix(2.4, 0.55 + 0.1 * sin(time * 1.4), old)) * smoothstep(0.0, 0.5, t);
  c += vec3(0.7, 0.6, 1.0) * exp(-sq((m - (t - 0.5) * 0.5) * 12.0)) * step(0.5, t) * exp(-(t - 0.5) * 1.5) * 0.8;
  return vec4(c, min(0.85, dot(c, vec3(0.5))));
}`,
  bigbang: `
const float BANG = 1.5, LOOP = 19.0;
vec3 galaxy(vec2 p, float size, float flat_, float an, vec3 tint) {
  p = p * rot(an) / size; p.y /= flat_; float r = length(p);
  if (r > 1.0) return vec3(0.0);
  float a = atan(p.y, p.x), arm = pow(0.5 + 0.5 * cos(2.0 * a + 7.0 * log(r + 0.06) - time * 0.5), 2.0);
  float dust = n3(vec3(p * 7.0, 1.0));
  return (tint * arm * exp(-r * 2.6) * (0.5 + dust) * 1.7 + vec3(1.0, 0.86, 0.68) * exp(-r * r * 46.0) * 1.7 + tint * exp(-r * 4.0) * 0.4) * smoothstep(1.0, 0.5, r);
}
vec4 paint(vec2 p) {
  float x = mod(t, LOOP), b = x - BANG, end = smoothstep(LOOP - 2.2, LOOP - 0.3, x), r = length(p);
  vec3 c = vec3(0.0); float cover = 0.0;
  if (b < 0.0) {
    float s = smoothstep(0.0, 0.5, x), sh = 0.002 * sin(x * 40.0) * smoothstep(0.7, 1.5, x);
    c = vec3(1.0, 0.93, 0.85) * (exp(-(r + sh) * 60.0) * 3.0 + exp(-r * 16.0) * 0.35) * s;
    c += vec3(0.6, 0.5, 1.0) * exp(-sq((r - (BANG - x) * 0.5) * 16.0)) * 0.25 * s;   // everything drawn in, a last breath
    return vec4(c, 0.0);
  }
  float young = exp(-b * 0.8), order = smoothstep(1.4, 5.0, b), R = 0.05 + 0.86 * (1.0 - exp(-b * 0.9)) + 0.004 * b;
  float half_ = sqrt(max(R * R - r * r, 0.0));
  if (half_ > 0.0) {
    float jit = 0.5 + 0.12 * (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5), dz = 2.0 * half_ / float(STEPS);
    for (int i = 0; i < STEPS; i++) {
      vec3 q = vec3(p, half_ - dz * (float(i) + jit)) / R; q.xz *= rot(0.4 + time * 0.05); q.yz *= rot(0.35);
      float d = length(q) + (n3(q * 3.2 + b * 0.25) - 0.5) * 0.55 + (n3(q * 8.0 - b * 0.3) - 0.5) * 0.22;
      // first an even fog of fire; then its own weight draws it into threads, with knots of light where they meet
      vec3 w = q * 3.5 + 9.0; float a = n3(w) - 0.5, e = n3(vec3(rot(0.9) * w.xy, w.z).yzx * 1.13 + 31.0) - 0.5, f = n3(w * 3.1);
      float web = pow(max(1.0 - (a * a + e * e) * mix(9.0, 26.0, order) * (0.6 + 0.8 * f), 0.0), 2.0);
      float fog = 0.08 + 2.6 * pow(n3(w * 1.5 + b * 0.35), 2.2) * (0.4 + f);
      vec3 cold = mix(mix(vec3(0.42, 0.24, 1.0), vec3(0.20, 0.46, 1.0), n3(q * 1.6 + 5.0)), vec3(1.0, 0.45, 0.85), smoothstep(0.5, 0.75, n3(q * 2.0 + 50.0)));
      vec3 hot = mix(vec3(1.0, 0.34, 0.12), vec3(1.0, 0.86, 0.62), smoothstep(0.9, 0.1, d + (1.0 - young) * 0.9));
      vec3 k = mix(hot, cold, smoothstep(1.2, 4.2, b)) + vec3(1.0, 0.85, 0.9) * pow(web, 6.0) * 1.2 * order;
      c += k * dz * smoothstep(1.0, 0.66, d) * mix(fog * (0.9 + 3.0 * young), web * 3.4, order);
    }
    cover = min(0.65, dot(c, vec3(0.3)));
  }
  // galaxies carried apart with it
  if (order > 0.0) for (int i = 0; i < 9; i++) {
    float k = float(i), a = k * 2.39996 + 0.5, far = 0.16 + 0.68 * sqrt((k + 0.4) / 9.0), h = fract(k * 0.618 + 0.3);
    vec2 at = vec2(cos(a), sin(a) * 0.92) * far * R;
    vec3 tint = h < 0.33 ? vec3(0.55, 0.68, 1.0) : h < 0.66 ? vec3(0.95, 0.55, 0.95) : vec3(0.72, 0.52, 1.0);
    c += galaxy(p - at, 0.12 + 0.10 * h, 0.35 + 0.6 * fract(k * 0.37), k * 1.7, tint) * smoothstep(1.6 + h * 2.0, 4.0 + h * 2.0, b);
  }
  float f = smoothstep(0.0, 0.08, b) * exp(-b * 1.6);
  c += vec3(1.0, 0.93, 0.84) * f * smoothstep(1.0, 0.2, r) * (exp(-r * r * 4.0) * 3.0 + exp(-r * 2.0) * 0.9) + vec3(0.8, 0.7, 1.0) * exp(-sq((r - b * 0.75) * 11.0)) * exp(-b * 1.3) * 0.9 * smoothstep(1.0, 0.6, r);
  return vec4(c, cover) * (1.0 - end);
}`,
  orbit: `
// o: how far out, r: its size, s: its speed, a: where it starts
vec4 ball(vec2 p, vec3 at, float r, vec3 one, vec3 two, float kind) {
  vec2 q = (p - at.xy) / r; float d = length(q);
  if (d > 1.0) return vec4(0.0);
  vec3 n = vec3(q, sqrt(1.0 - d * d)), l = normalize(vec3(-at.xy, -at.z + 0.10));
  vec3 s = n; s.xz *= rot(time * 0.35);
  float g = kind < 0.5 ? smoothstep(0.42, 0.58, fbm(s * 2.6 + r * 90.0)) : 0.5 + 0.5 * sin(s.y * 15.0 + fbm(vec3(s.x * 1.5, s.y * 6.0, s.z * 1.5)) * 5.0);
  float day = smoothstep(-0.12, 0.75, dot(n, l));
  vec3 c = mix(one, two, g) * (0.26 + 1.15 * day) + mix(one, vec3(0.6, 0.8, 1.0), 0.6) * pow(1.0 - n.z, 3.0) * (0.12 + day) * 0.8;
  return vec4(c, 1.0) * smoothstep(1.0, 0.93, d);
}
void over(inout vec4 c, vec4 k) { c.rgb = c.rgb * (1.0 - k.a) + k.rgb; c.a = max(c.a, k.a); }
void ring(inout vec4 c, vec2 p, vec3 at, float r, bool near) {
  vec2 q = (p - at.xy) * rot(0.42) / r; q.y /= 0.30; if ((q.y < 0.0) != near) return;
  float d = length(q); if (d < 1.25 || d > 2.3) return;
  float g = (0.55 + 0.45 * sin(d * 34.0)) * smoothstep(1.25, 1.4, d) * smoothstep(2.3, 2.1, d) * (1.0 - 0.85 * exp(-sq((d - 1.88) * 18.0)));
  over(c, vec4(vec3(0.86, 0.80, 0.70), 1.0) * g * 0.8);
}
const vec2 LEAN = vec2(0.42, 0.907);   // how flat the paths look, and how much depth is left
vec3 where(float o, float a) { vec2 v = vec2(cos(a), sin(a)) * o; vec3 w = vec3(v.x, -v.y * LEAN.x, v.y * LEAN.y); w.xy = rot(0.16) * w.xy; return w; }
vec4 paint(vec2 p) {
  float come = 1.0 - pow(1.0 - clamp(t / 2.2, 0.0, 1.0), 3.0);
  vec4 c = vec4(0.0);
  vec4 star = sun(p, 0.19 * come + 0.001, vec3(0.05, 0.20, 0.62), vec3(0.32, 0.66, 1.0), vec3(1.0, 1.15, 1.3), 7.0);
  vec2 v = p * rot(0.16); v.y /= LEAN.x; float d = length(v), an = atan(-v.y, v.x);   // where this point lies on the plane of the paths
  vec3 line = vec3(0.0); vec4 back = vec4(0.0), front = vec4(0.0);
  for (int i = 0; i < 5; i++) {
    float k = float(i), o = (0.34 + 0.146 * k) * come, a = k * 2.2 + 0.7 + time * 0.34 / pow(0.6 + 0.35 * k, 1.5);
    float lag = mod(a - an, 6.28318) / 6.28318, wide = 150.0 / (1.0 + 1.2 * abs(v.y) / max(d, 0.01));
    line += vec3(0.35, 0.62, 1.0) * exp(-sq((d - o) * wide * 0.8)) * (0.20 + 0.95 * pow(1.0 - lag, 4.0)) * come;   // brightest just behind its planet
    vec3 at = where(o, a); float size = (i == 0 ? 0.030 : i == 1 ? 0.048 : i == 2 ? 0.058 : i == 3 ? 0.094 : 0.066) * (1.0 + 0.22 * at.z) * come + 0.0005;
    vec3 one = i == 0 ? vec3(0.62, 0.42, 0.30) : i == 1 ? vec3(0.95, 0.66, 0.34) : i == 2 ? vec3(0.05, 0.24, 0.62) : i == 3 ? vec3(0.82, 0.60, 0.40) : vec3(0.22, 0.52, 0.86);
    vec3 two = i == 0 ? vec3(0.34, 0.20, 0.15) : i == 1 ? vec3(0.66, 0.28, 0.12) : i == 2 ? vec3(0.30, 0.58, 0.30) : i == 3 ? vec3(1.0, 0.88, 0.70) : vec3(0.55, 0.86, 1.0);
    vec4 b = vec4(0.0);
    if (i == 3) ring(b, p, at, size, false);
    over(b, ball(p, at, size, one, two, i == 1 || i > 2 ? 1.0 : 0.0));
    if (i == 3) ring(b, p, at, size, true);
    if (i == 2) { vec3 m = at + vec3(cos(time * 1.3), sin(time * 1.3) * 0.4, 0.0) * size * 1.9; over(b, ball(p, m, size * 0.27, vec3(0.7), vec3(0.45), 0.0)); }
    if (at.z > 0.0) over(front, b); else over(back, b);
  }
  // the belt of ice and rock between the paths
  float belt = n3(vec3(rot(time * 0.05) * v * vec2(60.0), 3.0)), far = exp(-sq((d - 0.705 * come) * 16.0));
  c.rgb = line + vec3(0.45, 0.60, 0.85) * far * pow(belt, 4.0) * 0.7;
  over(c, back); vec3 glow = star.rgb; c.rgb = c.rgb * (1.0 - star.a) + glow; c.a = max(c.a, star.a);
  if (v.y < 0.0) c.rgb += line * star.a;
  over(c, front);
  return c;
}`
};
/** The moment shown when the visitor has asked for no motion. */
const STILL: Record<World, number> = { supernova: 9.5, nebula: 12, bigbang: 9.5, orbit: 6 };
const ORDER: World[] = ['supernova', 'nebula', 'bigbang', 'orbit'];

export function createWorlds(canvas: HTMLCanvasElement | OffscreenCanvas, setup: WorldSetup, shown: () => void): WorldsCore | null {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }) as WebGL2RenderingContext | null;
  if (!gl) return null;
  const { low, lite, still, base } = setup;
  let lag = 0, tired = false;
  type Pen = { pr: WebGLProgram; at: Record<string, WebGLUniformLocation | null> };
  // Asking whether a program is ready makes every page drawing on this graphics card wait for it (up to a second, in the
  // middle of a scroll). With this extension it can be asked without waiting.
  const quiet = gl.getExtension('KHR_parallel_shader_compile');
  let making: Partial<Record<World, { pr: WebGLProgram; f: WebGLShader } | 'bad'>> = {};
  let pens: Partial<Record<World, Pen>> = {}, grain: WebGLTexture | null = null, photo: WebGLTexture | null = null, image: ImageBitmap | null = null;
  let world = setup.world, before: World | null = null, since = -1, leftAt = 0, w = setup.w, h = setup.h, on = false, raf = 0, said = false, alive = true, last = 0, easeTill = 0;
  const born = performance.now();

  const texture = (repeat: boolean) => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    const edge = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, edge); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, edge);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, repeat ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    return x;
  };
  const putPhoto = () => {
    if (!image) return;
    photo = texture(false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  const begin = () => {
    pens = {}; making = {};
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    // random greys; the second channel is the first one step deeper (see n3)
    const N = 256, a = new Uint8Array(N * N * 4); let s = 4711;
    for (let i = 0; i < N * N; i++) { s = (s * 16807) % 2147483647; a[i * 4] = (s >> 8) & 255; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[(y * N + x) * 4 + 1] = a[(((y + 17) % N) * N + ((x + 37) % N)) * 4];
    grain = texture(true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, a);
    putPhoto();
  };
  const make = (k: World) => {
    if (making[k]) return;
    const pr = gl.createProgram()!;
    const add = (type: number, src: string) => { const sh = gl.createShader(type)!; gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh); return sh; };
    add(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }');
    const f = add(gl.FRAGMENT_SHADER, `#version 300 es\n#define STEPS ${low ? 12 : 26}\n` + HEAD + PAINT[k]);
    gl.bindAttribLocation(pr, 0, 'p');
    gl.linkProgram(pr);
    making[k] = { pr, f };
  };
  /** The world's program, or null while it is still being made. */
  const pen = (k: World): Pen | null => {
    if (pens[k]) return pens[k]!;
    make(k);
    const m = making[k]!;
    if (m === 'bad' || (quiet && !gl.isContextLost() && !gl.getProgramParameter(m.pr, quiet.COMPLETION_STATUS_KHR))) return null;
    const { pr, f } = m;
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { making[k] = 'bad'; if (!gl.isContextLost()) console.warn('world', k, gl.getShaderInfoLog(f)); return null; }
    gl.useProgram(pr);
    const at = Object.fromEntries(['res', 't', 'time', 'show', 'grain', 'photo'].map((n) => [n, gl.getUniformLocation(pr, n)]));
    gl.uniform1i(at.grain, 0); gl.uniform1i(at.photo, 1);
    return (pens[k] = { pr, at });
  };
  const draw = (k: World, age: number, show: number, time: number) => {
    const p = pen(k);
    if (!p || (k === 'nebula' && !photo)) return false;
    gl.useProgram(p.pr);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, photo);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, grain);
    gl.uniform2f(p.at.res, canvas.width, canvas.height); gl.uniform1f(p.at.t, age); gl.uniform1f(p.at.time, time); gl.uniform1f(p.at.show, show);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  };
  const LEAVE = 420, soft = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  let ageBefore = 0;
  const frame = (now: number) => {
    raf = on && alive && !still ? requestAnimationFrame(frame) : 0;
    if (gl.isContextLost() || !w || !h) return;
    if (!still && (tired && said && !before && since > 1.5 || now - last < (lite ? (now < easeTill ? 400 : 47) : now < easeTill ? 40 : 14.5))) return;   // sixty a second is plenty for gas; fewer while the page scrolls, which comes first
    if (lite && now > easeTill && now - last < 900) { lag = lag ? lag * 0.92 + (now - last) * 0.08 : now - last; if (lag > 190 && since > 2) tired = true; }   // cannot keep up: each world comes up and then stands still
    const step = Math.min(100, now - last); last = now;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (still) { if (draw(world, STILL[world], 1, 9) && !said) { said = true; shown(); } return; }
    const time = (now - born) / 1000 % 600;
    if (before && !pen(world) && making[world] !== 'bad') leftAt = now;   // the one before stays until the next is ready
    if (before) { const s = 1 - (now - leftAt) / LEAVE; if (s <= 0) before = null; else draw(before, ageBefore, soft(s), time); }
    since = since < 0 ? 0 : since + step / 1000;   // its own clock: it waits while it is off the screen
    if (draw(world, since, soft(since / 0.5), time)) { if (!said) { said = true; shown(); } } else since = -1;
  };
  const wake = () => { if (!raf && (on || still) && alive) { last = performance.now() - 16; raf = requestAnimationFrame(frame); } };
  const size = () => { canvas.width = Math.max(1, Math.round(w)); canvas.height = Math.max(1, Math.round(h)); };

  begin(); size();
  void fetch(`${base}worlds/helix.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' })).then((i) => { if (!alive) return; image = i; putPhoto(); wake(); }, () => {});
  // the shaders are made one after another, before any of them is needed
  let next = ORDER.indexOf(world), left = ORDER.length;
  const prepare = () => {
    if (!alive || !left) return;
    const k = ORDER[next % ORDER.length];
    if (pen(k) || making[k] === 'bad') { next++; left--; if (k === world) wake(); }
    setTimeout(prepare, 40);
  };
  setTimeout(prepare, 0);
  const lost = (e: Event) => e.preventDefault(), back = () => { begin(); wake(); };
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', back);
  return {
    hear: (m) => {
      if (m.k === 'size') { w = m.w; h = m.h; size(); wake(); }
      else if (m.k === 'scroll') easeTill = performance.now() + 180;
      else if (m.k === 'run') { on = m.on; if (on) wake(); }
      else if (m.world !== world) { before = world; ageBefore = since; leftAt = performance.now(); world = m.world; since = -1; wake(); }
    },
    dispose: () => { alive = false; cancelAnimationFrame(raf); canvas.removeEventListener('webglcontextlost', lost); canvas.removeEventListener('webglcontextrestored', back); gl.getExtension('WEBGL_lose_context')?.loseContext(); }
  };
}
