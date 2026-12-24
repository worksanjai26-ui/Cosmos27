/* Free Fire battle royale: the battleground island from above, the safe zone closing in and a supply drop
   coming down under its parachute. */
import * as THREE from 'three';
import { block, clamp01, cylinder, group, lacquer, mesh, metal, rng, rod, smooth, std, SceneBuilder } from '../kit';

const noise = (x: number, z: number) =>
  Math.sin(x * 3.1 + z * 1.7) * 0.5 + Math.sin(x * 1.3 - z * 4.2 + 2) * 0.3 + Math.sin(x * 7.1 + z * 6.3 + 1) * 0.2;

/** height of the land at a point; the middle is kept flat for the village */
const ground = (x: number, z: number) => {
  const d = Math.hypot(x, z) + Math.sin(Math.atan2(z, x) * 5) * 0.07;
  const shore = clamp01((1.42 - d) / 0.36);
  const hills = (0.12 + Math.max(0, noise(x, z)) * 0.34) * clamp01((d - 0.3) / 0.4);
  return -0.03 + smooth(shore) * (0.1 + hills);
};

export const freefire: SceneBuilder = ({ accent, tier }) => {
  const root = new THREE.Group();

  // laid out in rings, so the shoreline runs along the mesh instead of stepping across it
  const land = new THREE.RingGeometry(0.001, 1.6, tier === 'low' ? 80 : 168, tier === 'low' ? 30 : 64);
  land.rotateX(-Math.PI / 2);
  const pos = land.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const sand = new THREE.Color(0x9c8458), grass = new THREE.Color(0x45532f), dark = new THREE.Color(0x2e3a23), rock = new THREE.Color(0x6b6a66), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = ground(x, z);
    pos.setY(i, y);
    if (y < 0.07) c.copy(sand);
    else if (y < 0.26) c.copy(grass).lerp(dark, clamp01(noise(z * 2, x * 2) + 0.5));
    else c.copy(dark).lerp(rock, clamp01((y - 0.26) / 0.14));
    colors.push(c.r, c.g, c.b);
  }
  land.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  land.computeVertexNormals();
  mesh(land, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), { parent: root });
  mesh(new THREE.CircleGeometry(1.63, 72), lacquer(0x103a52, { roughness: 0.12, metalness: 0.25 }), { at: [0, 0.018, 0], rot: [-Math.PI / 2, 0, 0], parent: root, cast: false });

  // pines
  const r = rng(77);
  const spots: [number, number, number, number][] = [];
  for (let tries = 0; tries < 600 && spots.length < (tier === 'low' ? 60 : 120); tries++) {
    const x = (r() - 0.5) * 2.6, z = (r() - 0.5) * 2.6, y = ground(x, z);
    if (y > 0.085 && y < 0.3 && Math.hypot(x, z) > 0.42) spots.push([x, y, z, 0.65 + r() * 0.7]);
  }
  const needles = std(0x1f3422, { roughness: 0.95 });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  ([[0.042, 0.1, 0.06], [0.031, 0.085, 0.105]] as const).forEach(([radius, height, lift]) => {
    const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(radius, height, 8), needles, spots.length);
    spots.forEach(([x, y, z, k], i) => trees.setMatrixAt(i, m.compose(p.set(x, y + lift * k, z), q, s.set(k, k, k))));
    trees.castShadow = true;
    root.add(trees);
  });

  // the village in the middle
  const walls = [0x9b9384, 0x7e8794, 0x8c7563].map((col) => std(col, { roughness: 0.85 }));
  const roof = std(0x5a3128, { roughness: 0.7 });
  [[-0.2, -0.08, 0.3], [0.12, -0.2, -0.4], [0.24, 0.12, 0.9], [-0.06, 0.24, -0.1], [-0.32, 0.2, 1.3]].forEach(([x, z, turn], i) => {
    const h = group(root, [x, ground(x, z), z], [0, turn, 0]);
    block(0.17, 0.1, 0.12, 0.006, walls[i % 3], { at: [0, 0.05, 0], parent: h });
    cylinder(0.082, 0.082, 0.19, roof, { at: [0, 0.125, 0], rot: [0, 0, Math.PI / 2], parent: h }, 3).scale.z = 1.05;
  });
  // the watch tower
  const tower = group(root, [-0.62, ground(-0.62, -0.5), -0.5]);
  const steel = metal(0x6e7484, 0.45);
  for (const x of [-0.06, 0.06]) for (const z of [-0.06, 0.06]) rod([x, 0, z], [x * 0.6, 0.42, z * 0.6], 0.008, steel, tower, 6);
  block(0.14, 0.07, 0.14, 0.008, walls[1], { at: [0, 0.45, 0], parent: tower });

  // the safe zone
  const zone = group(root);
  mesh(new THREE.CylinderGeometry(1, 1, 0.62, 72, 1, true), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }),
    { at: [0, 0.33, 0], parent: zone, cast: false, receive: false });
  const edge = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.9 });
  for (const y of [0.04, 0.64]) mesh(new THREE.TorusGeometry(1, y < 0.1 ? 0.009 : 0.004, 6, 96), edge, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], parent: zone, cast: false });

  // supply drop
  const drop = group(root);
  const crate = group(drop);
  block(0.17, 0.14, 0.17, 0.014, std(0x7d5a2e, { roughness: 0.75 }), { parent: crate });
  block(0.178, 0.025, 0.178, 0.006, metal(0x2f333d, 0.5), { parent: crate });
  block(0.025, 0.148, 0.178, 0.006, metal(0x2f333d, 0.5), { parent: crate });
  const chute = group(drop, [0, 0.44, 0]);
  const cloth = [0xb4462f, 0xd9d2c0].map((col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, side: THREE.DoubleSide }));
  for (let i = 0; i < 10; i++) mesh(new THREE.SphereGeometry(0.26, 4, 8, (i / 10) * Math.PI * 2, Math.PI / 5, 0, Math.PI / 2.4), cloth[i % 2], { parent: chute }).scale.y = 0.7;
  const cord = std(0xc9ccd4, { roughness: 0.8 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    rod([Math.cos(a) * 0.07, 0.06, Math.sin(a) * 0.07], [Math.cos(a) * 0.248, 0.49, Math.sin(a) * 0.248], 0.0025, cord, drop, 4);
  }
  const cords = drop.children.slice(2);

  // the transport plane that brings it
  const plane = group(root);
  const hull = std(0x59624a, { roughness: 0.55, metalness: 0.35 });
  cylinder(0.05, 0.05, 0.42, hull, { rot: [0, 0, Math.PI / 2], parent: plane }, 20);
  mesh(new THREE.SphereGeometry(0.05, 20, 14), hull, { at: [0.21, 0, 0], parent: plane }).scale.x = 1.5;
  mesh(new THREE.ConeGeometry(0.05, 0.2, 20), hull, { at: [-0.31, 0.012, 0], rot: [0, 0, Math.PI / 2], parent: plane });
  block(0.13, 0.014, 0.92, 0.006, hull, { at: [0.04, 0.045, 0], parent: plane });
  block(0.08, 0.01, 0.32, 0.004, hull, { at: [-0.34, 0.03, 0], parent: plane });
  block(0.09, 0.13, 0.012, 0.004, hull, { at: [-0.35, 0.085, 0], parent: plane });
  const props = [-0.28, -0.14, 0.14, 0.28].map((z) => {
    cylinder(0.018, 0.022, 0.11, steel, { at: [0.11, 0.03, z], rot: [0, 0, -Math.PI / 2], parent: plane }, 14);
    return block(0.006, 0.13, 0.013, 0.002, steel, { at: [0.172, 0.03, z], parent: plane, cast: false });
  });

  return {
    root,
    view: { target: [0, 0.46, 0], radius: 1.68, yaw: 0, pitch: 0.52, sway: 0.5 },
    stillAt: 4.5,
    update: ({ t }) => {
      const z = t % 11;
      zone.scale.set(1.38 - 0.86 * smooth(z / 9.5), 1, 1.38 - 0.86 * smooth(z / 9.5));
      edge.opacity = 0.65 + Math.sin(t * 4) * 0.25;
      const k = (t % 9) / 9;
      const fall = clamp01(k / 0.75);
      const floor = ground(0.36, 0.34) + 0.07;
      const sway = (1 - fall) * Math.sin(t * 1.7) * 0.12;
      drop.position.set(0.36 + sway, floor + (1 - fall) * 1.35, 0.34);
      drop.rotation.z = -sway * 0.8;
      const landed = clamp01((k - 0.75) / 0.08);
      chute.scale.set(1 - landed * 0.55, 1 - landed * 0.9, 1 - landed * 0.55);
      chute.position.y = 0.44 * (1 - landed * 0.85);
      chute.visible = k < 0.9;
      cords.forEach((line) => { line.visible = landed === 0; });
      // it crosses above the island at the moment the crate leaves it
      const pass = ((t + 2.4) % 9) - 2.4;
      plane.visible = pass < 2.4;
      plane.position.set(0.36 + pass * 0.78, 1.52 + pass * pass * 0.012, 0.34 - pass * 0.12);
      plane.rotation.set(Math.sin(t * 1.3) * 0.05, 0.15, 0.03);
      plane.scale.setScalar(smooth((2.4 - Math.abs(pass)) / 0.7));
      props.forEach((b) => { b.rotation.x = t * 34; });
      drop.visible = k > 0.004;
    }
  };
};
