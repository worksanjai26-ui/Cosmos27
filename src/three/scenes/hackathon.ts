/* CosmoHack, the 24-hour build: a laptop mid-way through the night's code, a development board on the desk
   beside it, and a clock counting the 24 hours down. */
import * as THREE from 'three';
import { block, canvasTexture, cylinder, group, lacquer, mesh, metal, screenMaterial, std, steam, SceneBuilder } from '../kit';

const CODE: [string, string][] = [
  ['#c792ea', 'import { sensors, deploy } from "./lab";'],
  ['#5c6370', '// hour 14: the prototype reads live data'],
  ['#82aaff', 'async function monitor(rig) {'],
  ['#d6deeb', '  const feed = await sensors.open(rig.port);'],
  ['#d6deeb', '  for await (const sample of feed) {'],
  ['#c3e88d', '    const risk = model.score(sample);'],
  ['#d6deeb', '    if (risk > rig.limit) alert(sample);'],
  ['#d6deeb', '    dashboard.push({ sample, risk });'],
  ['#d6deeb', '  }'],
  ['#82aaff', '}'],
  ['#c3e88d', 'await monitor({ port: 3, limit: 0.8 });'],
  ['#c792ea', 'await deploy("cosmohack");']
];
const LENGTH = CODE.reduce((n, [, s]) => n + s.length, 0);

const editor = (typed: number) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = '#0b0f1a';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#151b2b';
  g.fillRect(0, 0, w, 30);
  g.fillRect(0, 30, 110, h);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(16 + i * 18, 15, 5, 0, 7); g.fill(); });
  g.font = '13px Consolas, monospace';
  g.fillStyle = '#7f8aa8';
  ['src', ' monitor.ts', ' sensors.ts', ' model.ts', ' alert.ts', 'README.md'].forEach((f, i) => g.fillText(f, 10, 54 + i * 22));
  g.font = '15px Consolas, monospace';
  let left = typed;
  let cursor: [number, number] = [150, 58];
  CODE.forEach(([color, line], i) => {
    const y = 58 + i * 21;
    g.fillStyle = '#3b4563';
    g.fillText(String(i + 1).padStart(2, ' '), 120, y);
    if (left <= 0) return;
    const part = line.slice(0, left);
    left -= line.length;
    g.fillStyle = color;
    g.fillText(part, 150, y);
    cursor = [150 + g.measureText(part).width + 2, y];
  });
  g.fillStyle = '#d6deeb';
  g.fillRect(cursor[0], cursor[1] - 13, 8, 16);
  g.fillStyle = '#05070d';
  g.fillRect(110, h - 62, w - 110, 62);
  g.font = '13px Consolas, monospace';
  g.fillStyle = '#7f8aa8';
  g.fillText('TERMINAL', 124, h - 42);
  g.fillStyle = typed >= LENGTH ? '#28c840' : '#febc2e';
  g.fillText(typed >= LENGTH ? '✓ build passed · deployed' : '› watching for changes…', 124, h - 18);
};

const clock = (left: number) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = '#05070c';
  g.fillRect(0, 0, w, h);
  const hh = Math.floor(left / 3600), mm = Math.floor((left % 3600) / 60), ss = Math.floor(left % 60);
  g.textAlign = 'center';
  g.fillStyle = '#ffd98a';
  g.font = '700 46px Consolas, monospace';
  g.fillText([hh, mm, ss].map((n) => String(n).padStart(2, '0')).join(':'), w / 2, 68);
  g.font = '600 15px Consolas, monospace';
  g.fillStyle = '#8b7a55';
  g.fillText('HOURS LEFT TO SHIP', w / 2, 98);
};

export const hackathon: SceneBuilder = ({ accent }) => {
  const root = new THREE.Group();
  const shell = metal(0x9aa0ae, 0.38);
  const dark = std(0x11141c, { roughness: 0.5 });

  // laptop
  const laptop = group(root, [0.02, 0, -0.05], [0, -0.12, 0]);
  block(1.8, 0.075, 1.18, 0.03, shell, { at: [0, 0.04, 0], parent: laptop });
  const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.096, 0.016, 0.092), dark, 14 * 5);
  const m = new THREE.Matrix4();
  for (let row = 0; row < 5; row++) for (let col = 0; col < 14; col++) {
    m.makeTranslation(-0.73 + col * 0.112, 0.083, -0.4 + row * 0.11);
    keys.setMatrixAt(row * 14 + col, m);
  }
  laptop.add(keys);
  block(0.56, 0.006, 0.34, 0.003, metal(0x7d8393, 0.5), { at: [0, 0.079, 0.34], parent: laptop });
  const lid = group(laptop, [0, 0.085, -0.57], [-0.24, 0, 0]);
  block(1.8, 1.14, 0.045, 0.02, shell, { at: [0, 0.57, 0], parent: lid });
  block(1.74, 1.08, 0.008, 0.002, dark, { at: [0, 0.57, 0.024], parent: lid });
  const screen = canvasTexture(640, 400, editor(0));
  mesh(new THREE.PlaneGeometry(1.67, 1.02), screenMaterial(screen.texture), { at: [0, 0.57, 0.03], parent: lid, cast: false });

  // development board on standoffs
  const board = group(root, [1.12, 0.02, 0.6], [0, -0.5, 0]);
  block(0.62, 0.03, 0.42, 0.012, lacquer(0x0d4d3a), { at: [0, 0.06, 0], parent: board });
  for (const x of [-0.27, 0.27]) for (const z of [-0.17, 0.17]) cylinder(0.018, 0.018, 0.06, shell, { at: [x, 0.025, z], parent: board }, 10);
  block(0.17, 0.045, 0.17, 0.008, dark, { at: [-0.02, 0.095, 0], parent: board });
  block(0.11, 0.07, 0.13, 0.008, metal(0xc7ccd6, 0.25), { at: [-0.27, 0.105, 0.04], parent: board });
  const pins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 6), metal(0xd9ae52, 0.3), 36);
  for (let i = 0; i < 36; i++) {
    m.makeTranslation(-0.2 + (i % 18) * 0.026, 0.1, i < 18 ? -0.18 : 0.18);
    pins.setMatrixAt(i, m);
  }
  board.add(pins);
  for (let i = 0; i < 4; i++) cylinder(0.024, 0.024, 0.06, metal(0x3c4152, 0.45), { at: [0.17, 0.105, -0.1 + i * 0.065], parent: board }, 16);
  const leds = [0x55ff9a, 0xffb545, 0x56b6ff].map((c, i) => {
    const mat = std(0x1a1d26, { emissive: c, emissiveIntensity: 0.2 });
    mesh(new THREE.SphereGeometry(0.015, 10, 8), mat, { at: [0.1 + i * 0.06, 0.085, 0.11], parent: board, cast: false });
    return mat;
  });

  // countdown clock
  const timer = group(root, [-1.1, 0, 0.55], [0, 0.45, 0]);
  block(0.64, 0.32, 0.14, 0.035, lacquer(0x141824), { at: [0, 0.19, 0], parent: timer });
  for (const x of [-0.22, 0.22]) cylinder(0.025, 0.035, 0.04, shell, { at: [x, 0.02, 0], parent: timer }, 12);
  const face = canvasTexture(320, 128, clock(86400));
  mesh(new THREE.PlaneGeometry(0.56, 0.224), screenMaterial(face.texture), { at: [0, 0.19, 0.072], parent: timer, cast: false });

  // the mug that keeps the team going
  const mug = group(root, [-1.1, 0, -0.5]);
  const glaze = lacquer(accent.clone().lerp(new THREE.Color(0xf3ede2), 0.7).getHex());
  const profile = [[0, 0.01], [0.15, 0.01], [0.165, 0.04], [0.165, 0.36], [0.15, 0.36], [0.148, 0.06], [0, 0.06]].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(profile, 40), glaze, { parent: mug });
  cylinder(0.147, 0.147, 0.01, std(0x2a1709, { roughness: 0.2 }), { at: [0, 0.31, 0], parent: mug });
  mesh(new THREE.TorusGeometry(0.09, 0.025, 10, 28, Math.PI), glaze, { at: [-0.16, 0.2, 0], rot: [0, 0, Math.PI / 2], parent: mug });

  // steam off the coffee
  const vapour = steam(group(mug, [0, 0.36, 0]));

  let painted = -1, second = -1, pressed = -1;
  const press = (key: number, down: number) => {
    m.makeTranslation(-0.73 + (key % 14) * 0.112, 0.083 - down, -0.4 + Math.floor(key / 14) * 0.11);
    keys.setMatrixAt(key, m);
    keys.instanceMatrix.needsUpdate = true;
  };
  return {
    root,
    view: { target: [0, 0.52, 0], radius: 1.75, yaw: 0.28, pitch: 0.34 },
    stillAt: 9,
    update: ({ t }) => {
      const typed = Math.min(LENGTH, Math.floor(((t * 26) % (LENGTH + 120))));
      const step = Math.floor(typed / 3);
      if (step !== painted) {
        painted = step;
        screen.paint(editor(typed));
        // the keys go down as the code is typed
        if (pressed >= 0) press(pressed, 0);
        pressed = typed < LENGTH ? (step * 37 + ((step * step) % 11)) % 70 : -1;
        if (pressed >= 0) press(pressed, 0.014);
      }
      vapour(t);
      if (Math.floor(t) !== second) { second = Math.floor(t); face.paint(clock(86400 - second)); }
      leds.forEach((l, i) => { l.emissiveIntensity = Math.sin(t * (2.2 + i) + i * 2) > 0 ? 1.6 : 0.15; });
    }
  };
};
