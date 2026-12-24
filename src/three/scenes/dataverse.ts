/* DataVerse, hands-on data visualisation: a dataset standing up as a 3D chart on a glass table, re-shaping
   itself from one view of the data to the next. Point at a column to pick it out. */
import * as THREE from 'three';
import { block, cylinder, group, lacquer, mesh, metal, rod, smooth, SceneBuilder } from '../kit';

const NX = 9, NZ = 6, STEP = 0.205, TOP = 0.4;

const DATA: ((x: number, z: number) => number)[] = [
  (x, z) => 0.12 + 0.95 * Math.exp(-(((x - 0.68) ** 2) * 9 + ((z - 0.4) ** 2) * 7)) + 0.38 * Math.exp(-(((x - 0.2) ** 2) * 18 + ((z - 0.75) ** 2) * 14)),
  (x, z) => 0.42 + 0.3 * Math.sin(x * 6.4 + z * 2.2) + 0.14 * Math.cos(z * 5),
  (x, z) => 0.1 + 0.82 * x * x + 0.22 * z * (1 - x)
];

export const dataverse: SceneBuilder = ({ accent }) => {
  const root = new THREE.Group();
  const steel = metal(0x8a91a5, 0.3);
  const width = NX * STEP + 0.24, depth = NZ * STEP + 0.24;

  // glass table
  block(width, 0.045, depth, 0.015, new THREE.MeshPhysicalMaterial({ color: 0x9fb4d8, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false }),
    { at: [0, TOP - 0.025, 0], parent: root, cast: false });
  for (const x of [-width / 2 + 0.08, width / 2 - 0.08]) for (const z of [-depth / 2 + 0.08, depth / 2 - 0.08]) cylinder(0.022, 0.022, TOP - 0.05, steel, { at: [x, (TOP - 0.05) / 2, z], parent: root }, 14);
  for (const z of [-depth / 2, depth / 2]) rod([-width / 2, TOP - 0.03, z], [width / 2, TOP - 0.03, z], 0.012, steel, root);
  for (const x of [-width / 2, width / 2]) rod([x, TOP - 0.03, -depth / 2], [x, TOP - 0.03, depth / 2], 0.012, steel, root);

  // the columns
  const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(STEP * 0.66, 1, STEP * 0.66), lacquer(0xffffff, { roughness: 0.32, metalness: 0.2 }), NX * NZ);
  bars.castShadow = true;
  bars.receiveShadow = true;
  bars.frustumCulled = false;
  root.add(bars);
  const xOf = (i: number) => (i - (NX - 1) / 2) * STEP, zOf = (j: number) => (j - (NZ - 1) / 2) * STEP;

  // back walls of the chart
  const grid: number[] = [];
  const back = -depth / 2, side = -width / 2;
  for (let k = 0; k <= 4; k++) {
    const y = TOP + k * 0.3;
    grid.push(-width / 2, y, back, width / 2, y, back, side, y, -depth / 2, side, y, depth / 2);
  }
  for (let i = 0; i <= NX; i += 3) grid.push(-width / 2 + (i / NX) * width, TOP, back, -width / 2 + (i / NX) * width, TOP + 1.2, back);
  for (let j = 0; j <= NZ; j += 2) grid.push(side, TOP, -depth / 2 + (j / NZ) * depth, side, TOP + 1.2, -depth / 2 + (j / NZ) * depth);
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(grid, 3));
  root.add(new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: 0x7d8bb3, transparent: true, opacity: 0.3 })));

  // a trend over the middle row
  const gold = metal(0xf2d48a, 0.25);
  const points = Array.from({ length: NX }, () => mesh(new THREE.SphereGeometry(0.028, 16, 12), gold, { parent: root }));
  const links = Array.from({ length: NX - 1 }, () => mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 8), gold, { parent: root }));

  // a share-of-total ring standing beside the table
  const ring = group(root, [width / 2 + 0.3, 0, 0.22], [0, -0.5, 0]);
  cylinder(0.14, 0.17, 0.05, lacquer(0x161a28), { at: [0, 0.025, 0], parent: ring });
  cylinder(0.012, 0.012, 0.36, steel, { at: [0, 0.22, 0], parent: ring }, 10);
  const donut = group(ring, [0, 0.66, 0]);
  let from = 0;
  [[0.46, accent.getHex()], [0.31, 0xf2d48a], [0.23, 0xaab3cc]].forEach(([share, color]) => {
    mesh(new THREE.TorusGeometry(0.21, 0.065, 18, 48, share * Math.PI * 2 - 0.07), lacquer(color, { roughness: 0.3 }), { rot: [0, 0, from], parent: donut });
    from += share * Math.PI * 2;
  });

  const low = new THREE.Color(0x3b4670), high = accent.clone().lerp(new THREE.Color(0xffffff), 0.18);
  const color = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);

  return {
    root,
    view: { target: [0.1, 0.72, 0], radius: 1.68, yaw: 0.5, pitch: 0.42, sway: 0.28 },
    update: ({ t, ray }) => {
      const at = Math.floor(t / 4) % DATA.length;
      const blend = smooth(((t % 4) - 2.6) / 1.4);
      const rise = smooth(t / 1.4);
      const hit = ray ? ray.intersectObject(bars, false)[0]?.instanceId : undefined;
      if (hit !== undefined) bars.boundingSphere = null;
      for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
        const x = i / (NX - 1), z = j / (NZ - 1);
        const v = DATA[at](x, z) * (1 - blend) + DATA[(at + 1) % DATA.length](x, z) * blend;
        const h = Math.max(0.025, v * rise);
        const n = i * NZ + j;
        const picked = n === hit;
        m.makeScale(1, h + (picked ? 0.04 : 0), 1).setPosition(xOf(i), TOP + (h + (picked ? 0.04 : 0)) / 2, zOf(j));
        bars.setMatrixAt(n, m);
        bars.setColorAt(n, picked ? color.set(0xfff2c9) : color.copy(low).lerp(high, Math.min(1, v)));
        if (j === 2) points[i].position.set(xOf(i), TOP + h + 0.16, zOf(j));
      }
      bars.instanceMatrix.needsUpdate = true;
      if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
      links.forEach((link, i) => {
        const a = points[i].position, b = points[i + 1].position;
        link.position.copy(a).add(b).multiplyScalar(0.5);
        link.scale.y = a.distanceTo(b);
        link.quaternion.copy(q.setFromUnitVectors(up, b.clone().sub(a).normalize()));
      });
      donut.rotation.z = t * 0.35;
    }
  };
};
