/* Poster presentation: a gallery corner. The featured poster stands on a wooden easel, two more on stands
   behind it, and two lamps light it. The lamps follow the pointer, the way a judge leans in to look. */
import * as THREE from 'three';
import { block, canvasTexture, cylinder, group, lacquer, mesh, metal, rng, rod, std, woodTexture, SceneBuilder } from '../kit';

/** A technical poster: heading, a system diagram, results and columns of text. */
const poster = (seed: number, ink: string, grow = 1) => (g: CanvasRenderingContext2D, w: number) => {
  const r = rng(seed);
  g.fillStyle = '#f4f1ea';
  g.fillRect(0, 0, w, 720);
  g.fillStyle = '#141a2b';
  g.fillRect(0, 0, w, 118);
  g.fillStyle = '#f4f1ea';
  g.font = '800 40px "Segoe UI", sans-serif';
  g.fillText(['EDGE VISION', 'SOLAR GRID', 'SAFE ROADS'][seed % 3], 34, 62);
  g.font = '500 17px "Segoe UI", sans-serif';
  g.fillStyle = ink;
  g.fillText('PROBLEM  ·  METHOD  ·  RESULT', 34, 94);

  const node = (x: number, y: number, label: string) => {
    g.fillStyle = '#fff';
    g.strokeStyle = '#141a2b';
    g.lineWidth = 3;
    g.fillRect(x, y, 108, 58);
    g.strokeRect(x, y, 108, 58);
    g.fillStyle = '#141a2b';
    g.font = '700 16px "Segoe UI", sans-serif';
    g.textAlign = 'center';
    g.fillText(label, x + 54, y + 35);
    g.textAlign = 'left';
  };
  g.strokeStyle = ink;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(88, 183); g.lineTo(432, 183); g.moveTo(260, 183); g.lineTo(260, 290);
  g.stroke();
  node(34, 154, 'SENSE'); node(206, 154, 'MODEL'); node(378, 154, 'ACT'); node(206, 266, 'LEARN');

  g.fillStyle = '#141a2b';
  g.font = '800 20px "Segoe UI", sans-serif';
  g.fillText('RESULTS', 34, 378);
  for (let i = 0; i < 7; i++) {
    const v = (36 + i * 11 + r() * 40) * Math.min(1, Math.max(0, grow * 1.6 - i * 0.1));
    g.fillStyle = i === 6 ? ink : '#46506e';
    g.fillRect(40 + i * 32, 520 - v, 20, v);
  }
  g.beginPath();
  g.arc(398, 454, 62, 0, Math.PI * 2);
  g.fillStyle = '#d7d3c8';
  g.fill();
  g.beginPath();
  g.moveTo(398, 454);
  g.arc(398, 454, 62, -1.57, -1.57 + 4.3 * grow);
  g.fillStyle = ink;
  g.fill();
  g.beginPath();
  g.arc(398, 454, 30, 0, Math.PI * 2);
  g.fillStyle = '#f4f1ea';
  g.fill();

  for (let c = 0; c < 2; c++) for (let i = 0; i < 11; i++) {
    g.fillStyle = '#5a5f70';
    g.fillRect(34 + c * 236, 556 + i * 13, 216 * (i === 10 ? 0.5 : 0.85 + r() * 0.15), 5);
  }
};

export const posterScene: SceneBuilder = ({ accent, tier }) => {
  const root = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: woodTexture('#6e4a2c', '#2e1c0f', 3), roughness: 0.55 });
  const steel = metal(0x3a3f4e, 0.4);
  const ink = '#' + accent.clone().multiplyScalar(0.72).getHexString();
  const sheet = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, roughness: 0.8 });

  const featured = canvasTexture(520, 720, poster(0, ink));
  const easel = group(root, [0, 0, 0.1]);
  const board = group(easel, [0, 1.07, 0.02], [-0.11, 0, 0]);
  block(1.12, 1.52, 0.04, 0.012, std(0xe9e6df, { roughness: 0.7 }), { parent: board });
  mesh(new THREE.PlaneGeometry(1.05, 1.454), sheet(featured.texture), { at: [0, 0, 0.022], parent: board, cast: false });
  block(1.22, 0.06, 0.12, 0.012, wood, { at: [0, -0.8, 0.04], parent: board });
  // the front legs run just behind the board, so they never cross the poster
  rod([-0.62, 0, 0.05], [-0.16, 1.98, -0.17], 0.028, wood, easel);
  rod([0.62, 0, 0.05], [0.16, 1.98, -0.17], 0.028, wood, easel);
  rod([0, 0, -0.78], [0, 1.95, -0.13], 0.028, wood, easel);
  rod([-0.16, 1.88, -0.11], [0.16, 1.88, -0.11], 0.025, wood, easel);

  const stands = [-1, 1].map((side) => {
    const stand = group(root, [side * 1.14, 0, -0.62], [0, -side * 0.45, 0]);
    cylinder(0.19, 0.21, 0.035, steel, { at: [0, 0.018, 0], parent: stand });
    cylinder(0.018, 0.018, 0.75, steel, { at: [0, 0.39, 0], parent: stand }, 12);
    block(0.62, 0.84, 0.03, 0.01, std(0xdedbd3), { at: [0, 1.06, 0], parent: stand });
    mesh(new THREE.PlaneGeometry(0.575, 0.796), sheet(canvasTexture(520, 720, poster(side < 0 ? 1 : 2, ink)).texture), { at: [0, 1.06, 0.017], parent: stand, cast: false });
    return stand;
  });

  // two gallery lamps on floor stalks, aimed at the poster
  const aim = new THREE.Object3D();
  aim.position.set(0, 1.05, 0);
  root.add(aim);
  const lamps = [-1, 1].map((side) => {
    const x = side * 0.98, y = 2.02, z = 0.78;
    cylinder(0.12, 0.14, 0.03, steel, { at: [x * 1.25, 0.015, z * 0.8], parent: root });
    rod([x * 1.25, 0, z * 0.8], [x, y, z], 0.012, steel, root);
    const head = group(root, [x, y, z]);
    cylinder(0.07, 0.105, 0.19, lacquer(0x161a26), { rot: [-Math.PI / 2, 0, 0], parent: head });
    mesh(new THREE.CircleGeometry(0.082, 28), std(0xfff1d5, { emissive: 0xffe2ac, emissiveIntensity: 1.5 }), { at: [0, 0, 0.097], parent: head, cast: false });
    const light = new THREE.SpotLight(0xffe6bd, 5.5, 6, 0.42, 0.65, 1.2);
    light.position.set(x, y, z);
    light.target = aim;
    light.castShadow = tier === 'high' && side < 0;
    root.add(light);
    return head;
  });

  let drawn = 1;
  return {
    root,
    stillAt: 4,
    view: { target: [0, 1.0, 0], radius: 1.62, yaw: 0.14, pitch: 0.16, sway: 0.24 },
    update: ({ t, ray }) => {
      let x = Math.sin(t * 0.55) * 0.3, y = 1.08 + Math.sin(t * 0.8) * 0.22;
      if (ray) {
        const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.12), new THREE.Vector3());
        if (hit) { x = THREE.MathUtils.clamp(hit.x, -0.55, 0.55); y = THREE.MathUtils.clamp(hit.y, 0.45, 1.75); }
      }
      aim.position.x += (x - aim.position.x) * 0.08;
      aim.position.y += (y - aim.position.y) * 0.08;
      lamps.forEach((head) => head.lookAt(aim.position));
      // the results draw themselves on the featured poster, and the two behind turn to be read
      const k = t % 7;
      const grow = Math.round(Math.min(1, Math.max(0, (k - 0.6) / 1.8)) * 24) / 24;
      if (grow !== drawn) { drawn = grow; featured.paint(poster(0, ink, 1 - (1 - grow) ** 3)); }
      stands.forEach((s, i) => { s.rotation.y = (i ? -0.45 : 0.45) + Math.sin(t * 0.6 + i * 2) * 0.22; });
    }
  };
};
