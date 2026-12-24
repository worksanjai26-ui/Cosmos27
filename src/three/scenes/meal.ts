/* The hackathon's food: a steel thali with rice, curries and flatbread, a tumbler of filter coffee and the food
   token that pays for it, turning over beside the tray. */
import * as THREE from 'three';
import { canvasTexture, cylinder, group, mesh, metal, rng, std, steam, SceneBuilder } from '../kit';

export const meal: SceneBuilder = ({ tier }) => {
  const root = new THREE.Group();
  const steel = metal(0xc9ced8, 0.24);
  const lathe = (points: [number, number][], material: THREE.Material, parent: THREE.Object3D, at?: [number, number, number]) =>
    mesh(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 64), material, { parent, at });

  const tray = group(root, [-0.12, 0, 0.05]);
  cylinder(0.945, 0.945, 0.012, steel, { at: [0, 0.01, 0], parent: tray }, 72);     // the floor is its own flat disc, so it reflects evenly
  lathe([[0.93, 0.0155], [0.95, 0.018], [1.0, 0.04], [1.03, 0.11], [1.05, 0.115], [1.04, 0.095], [1.0, 0.02], [0.95, 0]], steel, tray);

  // bowls along the back, each with its own curry
  const r = rng(12);
  const vapours = ([[-0.56, -0.38, 0xb4511c], [0, -0.62, 0xd89a2b], [0.56, -0.38, 0x5b7a2c]] as const).map(([x, z, color], k) => {
    const bowl = group(tray, [x, 0.02, z]);
    lathe([[0, 0], [0.17, 0], [0.235, 0.08], [0.25, 0.19], [0.262, 0.195], [0.24, 0.19], [0.225, 0.085], [0.16, 0.015], [0, 0.015]], steel, bowl);
    cylinder(0.232, 0.21, 0.02, std(color, { roughness: 0.25 }), { at: [0, 0.145, 0], parent: bowl, cast: false });
    const bits = std(new THREE.Color(color).lerp(new THREE.Color(k === 2 ? 0xe9e2c8 : 0xf3c25a), 0.45), { roughness: 0.5 });
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.28, d = r() * 0.16;
      mesh(new THREE.SphereGeometry(0.024 + r() * 0.018, 10, 8), bits, { at: [Math.cos(a) * d, 0.155, Math.sin(a) * d], parent: bowl, cast: false }).scale.y = 0.6;
    }
    return steam(group(bowl, [0, 0.17, 0]), tier === 'low' ? 3 : 5, 0.16);
  });

  // rice, grain by grain, over a low mound
  const mound = group(tray, [-0.3, 0.02, 0.28]);
  const white = std(0xf6f1e4, { roughness: 0.75 });
  mesh(new THREE.SphereGeometry(0.33, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), white, { parent: mound }).scale.y = 0.52;
  const grains = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0085, 0.026, 3, 6), white, tier === 'low' ? 320 : 700);
  const o = new THREE.Object3D();
  for (let i = 0; i < grains.count; i++) {
    const a = r() * 6.28, up = Math.acos(r());
    o.position.set(Math.sin(up) * Math.cos(a) * 0.335, Math.cos(up) * 0.177, Math.sin(up) * Math.sin(a) * 0.335);
    o.rotation.set(r() * 3, r() * 3, r() * 3);
    o.updateMatrix();
    grains.setMatrixAt(i, o.matrix);
  }
  grains.receiveShadow = true;
  mound.add(grains);

  // flatbreads, stacked and browned on the griddle
  const bread = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#e2bd83'; g.fillRect(0, 0, w, w);
    const q = rng(31);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(${105 + q() * 40},${58 + q() * 24},24,${0.12 + q() * 0.35})`;
      g.beginPath(); g.ellipse(q() * w, q() * w, 3 + q() * 13, 3 + q() * 9, q() * 3, 0, 7); g.fill();
    }
  }).texture;
  const crust = new THREE.MeshStandardMaterial({ map: bread, roughness: 0.85 });
  [[0.4, 0.3, 0.3], [0.44, 0.26, 1.4], [0.38, 0.32, 2.3]].forEach(([x, z, turn], i) => cylinder(0.32, 0.325, 0.022, crust, { at: [x, 0.035 + i * 0.026, z], rot: [i === 2 ? 0.03 : 0, turn, 0.02 * i], parent: tray }, 48));

  // filter coffee
  const tumbler = group(root, [1.13, 0, -0.42]);
  lathe([[0, 0.01], [0.13, 0.01], [0.175, 0.4], [0.19, 0.405], [0.165, 0.4], [0.12, 0.03], [0, 0.03]], steel, tumbler);
  cylinder(0.164, 0.16, 0.012, std(0xa8703f, { roughness: 0.4 }), { at: [0, 0.36, 0], parent: tumbler, cast: false });
  const coffee = steam(group(tumbler, [0, 0.4, 0]), 5, 0.2);

  // the token
  const face = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#d79a2e'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#7a4c0c'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, w / 2, 104, 0, 7); g.stroke();
    g.fillStyle = '#3f2505'; g.textAlign = 'center'; g.font = '800 82px "Segoe UI", sans-serif'; g.fillText('₹100', w / 2, 142);
    g.font = '700 30px "Segoe UI", sans-serif'; g.fillText('FOOD TOKEN', w / 2, 184);
  }).texture;
  const brass = metal(0xe0a93f, 0.26);
  const token = group(root, [1.1, 0.32, 0.52]);
  cylinder(0.24, 0.24, 0.035, brass, { rot: [Math.PI / 2, 0, 0], parent: token }, 64);
  for (const side of [0, 1]) mesh(new THREE.CircleGeometry(0.222, 48), new THREE.MeshStandardMaterial({ map: face, metalness: 0.5, roughness: 0.36 }), { at: [0, 0, side ? -0.0185 : 0.0185], rot: [0, side * Math.PI, 0], parent: token, cast: false });

  return {
    root,
    view: { target: [0.05, 0.2, 0], radius: 1.42, yaw: 0.12, pitch: 0.66, sway: 0.24 },
    stillAt: 2,
    update: ({ t }) => {
      vapours.forEach((v, i) => v(t + i * 1.7));
      coffee(t);
      token.rotation.y = Math.sin(t * 0.7) * 0.5 + Math.floor(t / 5) * Math.PI * 2 + Math.PI * 2 * Math.min(1, Math.max(0, (t % 5) - 3.8) / 1.2) ** 2;
      token.position.y = 0.32 + Math.sin(t * 1.3) * 0.03;
    }
  };
};
