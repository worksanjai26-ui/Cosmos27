/* The prize pool: a gold cup on a walnut base, with a solid gold star turning above it. */
import * as THREE from 'three';
import { block, canvasTexture, group, lacquer, mesh, metal, woodTexture, SceneBuilder } from '../kit';

/** A five-pointed star with bevelled edges, standing upright. */
export function starSolid(radius: number, depth: number, material: THREE.Material) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? radius * 0.46 : radius;
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r); else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: radius * 0.1, bevelThickness: depth * 0.9, bevelSegments: 2, steps: 1 });
  geo.center();
  return new THREE.Mesh(geo, material);
}

export const trophy: SceneBuilder = () => {
  const root = new THREE.Group();
  const gold = metal(0xf0b53c, 0.2);
  const pale = metal(0xffdf8e, 0.16);
  gold.envMapIntensity = pale.envMapIntensity = 1.8;
  const walnut = lacquer(0xffffff, { map: woodTexture('#4a2a15', '#190c04', 4), roughness: 0.3 });
  const lathe = (points: [number, number][], material: THREE.Material, parent: THREE.Object3D) =>
    mesh(new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(90), 72), material, { parent });

  const cup = group(root);
  block(0.78, 0.2, 0.78, 0.03, walnut, { at: [0, 0.1, 0], parent: cup });
  block(0.62, 0.09, 0.62, 0.025, walnut, { at: [0, 0.245, 0], parent: cup });
  const plate = canvasTexture(384, 96, (g, w, h) => {
    const sheen = g.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, '#f7d98d'); sheen.addColorStop(0.5, '#d9a441'); sheen.addColorStop(1, '#f3cf7c');
    g.fillStyle = sheen; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a2408'; g.font = '800 50px "Segoe UI", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText("COSMOS'27", w / 2, h / 2 + 3);
  }).texture;
  for (const side of [0, 1]) mesh(new THREE.PlaneGeometry(0.52, 0.13), new THREE.MeshStandardMaterial({ map: plate, metalness: 0.55, roughness: 0.35 }),
    { at: [0, 0.1, side ? -0.392 : 0.392], rot: [0, side * Math.PI, 0], parent: cup, cast: false });

  // foot and stem, then the bowl with its rolled lip and hollow inside
  lathe([[0.27, 0.29], [0.26, 0.33], [0.16, 0.37], [0.07, 0.44], [0.055, 0.52], [0.1, 0.57], [0.055, 0.62], [0.08, 0.69], [0.2, 0.75]], gold, cup);
  lathe([[0.2, 0.75], [0.34, 0.85], [0.42, 1.0], [0.445, 1.16], [0.47, 1.3], [0.49, 1.33], [0.465, 1.345], [0.43, 1.3], [0.4, 1.1], [0.3, 0.9], [0, 0.82]], gold, cup);
  for (const [y, r] of [[1.2, 0.455], [0.9, 0.375]]) mesh(new THREE.TorusGeometry(r, 0.012, 10, 72), pale, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], parent: cup });
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3(([[0.44, 1.22], [0.6, 1.29], [0.72, 1.18], [0.68, 1.0], [0.52, 0.9], [0.36, 0.88]] as const).map(([x, y]) => new THREE.Vector3(x * side, y, 0)));
    mesh(new THREE.TubeGeometry(curve, 48, 0.03, 12), pale, { parent: cup });
  }

  const star = starSolid(0.26, 0.03, metal(0xffca4d, 0.14));
  star.castShadow = true;
  root.add(star);

  return {
    root,
    view: { target: [0, 0.98, 0], radius: 1.36, yaw: 0.12, pitch: 0.12, sway: 0.08, stand: 0 },
    stillAt: 1,
    update: ({ t }) => {
      cup.rotation.y = t * 0.45;
      star.rotation.y = Math.sin(t * 0.9) * 0.5;       // never quite edge-on, so it always reads as a star
      star.position.y = 1.66 + Math.sin(t * 1.4) * 0.035;
    }
  };
};
