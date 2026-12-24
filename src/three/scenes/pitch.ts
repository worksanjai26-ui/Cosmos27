/* Pitch It Up: the stage a founder stands on. The deck plays on the screen, the traction columns rise on the
   table in front of it, a growth line climbs over them and the microphone waits. */
import * as THREE from 'three';
import { block, canvasTexture, cylinder, group, lacquer, mesh, metal, screenMaterial, span, std, SceneBuilder } from '../kit';

const SLIDES = ['THE PROBLEM', 'THE PRODUCT', 'THE MARKET', 'THE ASK'];

const slide = (at: number, grow: number, ink: string) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#151a2e');
  sky.addColorStop(1, '#0a0d18');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = ink;
  g.fillRect(40, 34, 46, 6);
  g.fillStyle = '#f4f6fb';
  g.font = '800 38px "Segoe UI", sans-serif';
  g.fillText(SLIDES[at], 40, 90);
  g.strokeStyle = '#2b3350';
  g.lineWidth = 2;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(40, 135 + i * 55); g.lineTo(w - 40, 135 + i * 55); g.stroke(); }
  g.beginPath();
  g.strokeStyle = ink;
  g.lineWidth = 7;
  g.lineJoin = 'round';
  const points = [280, 262, 270, 228, 214, 168, 128];
  const reach = grow * (points.length - 1);
  for (let i = 0; i <= Math.floor(reach); i++) g.lineTo(52 + i * 88, points[i]);
  const i = Math.floor(reach);
  if (i < points.length - 1) g.lineTo(52 + reach * 88, points[i] + (points[i + 1] - points[i]) * (reach - i));
  g.stroke();
  SLIDES.forEach((_, k) => { g.fillStyle = k === at ? '#f4f6fb' : '#3a4263'; g.fillRect(w / 2 - 66 + k * 34, h - 20, 26, 5); });
};

export const pitch: SceneBuilder = ({ accent }) => {
  const root = new THREE.Group();
  const frame = lacquer(0x0e1018);
  const steel = metal(0x7f869a, 0.34);
  const ink = '#' + accent.getHexString();

  // the screen
  const screen = group(root, [0, 0, -0.78]);
  block(2.14, 1.3, 0.07, 0.025, frame, { at: [0, 1.28, 0], parent: screen });
  const deck = canvasTexture(640, 376, slide(0, 0, ink));
  mesh(new THREE.PlaneGeometry(2.04, 1.2), screenMaterial(deck.texture), { at: [0, 1.28, 0.037], parent: screen, cast: false });
  for (const x of [-0.72, 0.72]) {
    cylinder(0.022, 0.022, 0.65, steel, { at: [x, 0.33, -0.02], parent: screen }, 14);
    block(0.12, 0.03, 0.42, 0.012, steel, { at: [x, 0.015, 0], parent: screen });
  }

  // traction columns on a low dais, with the growth line over them
  const table = group(root, [-0.28, 0, 0.38]);
  block(1.42, 0.08, 0.6, 0.02, lacquer(0x171b29), { at: [0, 0.04, 0], parent: table });
  const heights = [0.2, 0.31, 0.45, 0.64, 0.88];
  const brushed = metal(0xaab1c4, 0.36);
  const hero = metal(accent, 0.28);
  const columns = heights.map((h, i) => {
    const c = block(0.17, h, 0.2, 0.022, i === heights.length - 1 ? hero : brushed, { parent: table });
    c.position.set(-0.52 + i * 0.26, 0.08, 0);
    return c;
  });
  const curve = new THREE.CatmullRomCurve3(heights.map((h, i) => new THREE.Vector3(-0.52 + i * 0.26, 0.2 + h, 0)));
  const lineGeo = new THREE.TubeGeometry(curve, 80, 0.014, 8);
  mesh(lineGeo, metal(0xf2d48a, 0.25), { parent: table });
  const tip = mesh(new THREE.ConeGeometry(0.045, 0.12, 20), metal(0xf2d48a, 0.25), { parent: table });
  const up = new THREE.Vector3(0, 1, 0);

  // microphone
  const mic = group(root, [0.95, 0, 0.55], [0, -0.3, 0]);
  cylinder(0.2, 0.22, 0.04, frame, { at: [0, 0.02, 0], parent: mic });
  cylinder(0.014, 0.018, 0.78, steel, { at: [0, 0.42, 0], parent: mic }, 14);
  const hand = group(mic, [0, 0.86, 0], [0.5, 0, 0]);
  cylinder(0.05, 0.03, 0.3, lacquer(0x141722), { parent: hand });
  cylinder(0.056, 0.056, 0.022, steel, { at: [0, 0.155, 0], parent: hand }, 28);
  const headAt: [number, number, number] = [0, 0.232, 0];
  mesh(new THREE.SphereGeometry(0.078, 24, 18), metal(0x3b4050, 0.5), { at: headAt, parent: hand });
  mesh(new THREE.SphereGeometry(0.082, 16, 12), new THREE.MeshStandardMaterial({ color: 0xc4cad8, metalness: 0.9, roughness: 0.35, wireframe: true }), { at: headAt, parent: hand, cast: false });

  let painted = '';
  return {
    root,
    view: { target: [0, 0.82, -0.05], radius: 1.72, yaw: -0.24, pitch: 0.18, sway: 0.2 },
    stillAt: 4,
    update: ({ t }) => {
      const k = t % 6;
      columns.forEach((c, i) => {
        const grow = Math.max(0.04, span(k, 0.2 + i * 0.32, 1.1 + i * 0.32) - span(k, 5.5, 6) * 0.96);
        c.scale.y = grow;
        c.position.y = 0.08 + (heights[i] * grow) / 2;
      });
      const line = span(k, 1.8, 3.6) - span(k, 5.5, 6);
      const reach = Math.max(0.001, line);
      lineGeo.setDrawRange(0, Math.floor((lineGeo.index!.count / 3) * reach) * 3);
      tip.visible = reach > 0.03;
      tip.position.copy(curve.getPointAt(reach));
      tip.quaternion.setFromUnitVectors(up, curve.getTangentAt(reach));
      const at = Math.floor(t / 3) % SLIDES.length;
      const grow = Math.min(1, (t % 3) / 1.8);
      const key = `${at}:${Math.round(grow * 30)}`;
      if (key !== painted) { painted = key; deck.paint(slide(at, grow, ink)); }
    }
  };
};
