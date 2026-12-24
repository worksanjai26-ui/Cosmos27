/* IPL auction: the auctioneer's gavel coming down, a new leather ball on its stand, a willow bat and the
   franchises' bid paddles going up. */
import * as THREE from 'three';
import { block, canvasTexture, cylinder, group, lacquer, lerp, mesh, metal, rng, rod, smooth, span, std, woodTexture, SceneBuilder } from '../kit';

export const auction: SceneBuilder = ({ accent }) => {
  const root = new THREE.Group();
  const walnut = lacquer(0xffffff, { map: woodTexture('#5a3318', '#1e0e05', 11), roughness: 0.3 });
  const willow = new THREE.MeshStandardMaterial({ map: woodTexture('#d8b27a', '#8a6230', 5), roughness: 0.5 });
  const brass = metal(0xc99d4e, 0.26);
  const lathe = (points: [number, number][]) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 44);

  // sound block
  const stand = group(root, [0.02, 0, 0.22]);
  mesh(lathe([[0, 0], [0.4, 0], [0.4, 0.035], [0.34, 0.065], [0.33, 0.12], [0.3, 0.135], [0, 0.135]]), walnut, { parent: stand });
  mesh(new THREE.TorusGeometry(0.33, 0.009, 8, 64), brass, { at: [0, 0.092, 0], rot: [Math.PI / 2, 0, 0], parent: stand });

  // gavel: turns about the end of its handle
  const pivot = group(root, [0.98, 0.29, 0.22]);
  const head = group(pivot, [-0.96, 0, 0]);
  mesh(lathe([[0, -0.155], [0.11, -0.155], [0.125, -0.13], [0.11, -0.1], [0.14, -0.05], [0.14, 0.05], [0.11, 0.1], [0.125, 0.13], [0.11, 0.155], [0, 0.155]]), walnut, { parent: head });
  for (const y of [-0.072, 0.072]) mesh(new THREE.TorusGeometry(0.135, 0.011, 8, 56), brass, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], parent: head });
  mesh(lathe([[0, 0], [0.04, 0], [0.028, 0.18], [0.034, 0.5], [0.05, 0.74], [0.038, 0.78], [0, 0.82]]), walnut, { at: [-0.85, 0, 0], rot: [0, 0, -Math.PI / 2], parent: pivot });

  // the ball, with its stitched seam
  const rest = group(root, [-0.92, 0, 0.55]);
  cylinder(0.13, 0.17, 0.1, walnut, { at: [0, 0.05, 0], parent: rest });
  mesh(new THREE.TorusGeometry(0.11, 0.016, 10, 40), brass, { at: [0, 0.11, 0], rot: [Math.PI / 2, 0, 0], parent: rest });
  const ball = group(rest, [0, 0.31, 0], [0.45, 0, 0.3]);
  mesh(new THREE.SphereGeometry(0.21, 48, 36), lacquer(0x7d0d16, { roughness: 0.42, clearcoat: 0.55 }), { parent: ball });
  const thread = std(0xe9dfc8, { roughness: 0.7 });
  for (const y of [-0.014, 0.014]) mesh(new THREE.TorusGeometry(0.2105, 0.0028, 6, 80), thread, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], parent: ball, cast: false });
  const stitches = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.015, 0.005), thread, 128);
  const o = new THREE.Object3D();
  for (let i = 0; i < 128; i++) {
    const a = (Math.floor(i / 2) / 64) * Math.PI * 2, y = i % 2 ? 0.033 : -0.033;
    o.position.set(Math.cos(a) * 0.209, y, Math.sin(a) * 0.209);
    o.lookAt(0, y, 0);
    o.rotateZ(i % 2 ? 0.55 : -0.55);
    o.updateMatrix();
    stitches.setMatrixAt(i, o.matrix);
  }
  ball.add(stitches);

  // bat leaning on a low rail at the back
  const bat = group(root, [-1.02, 0.02, -0.52], [-0.1, 0.35, -0.2]);
  block(0.2, 0.86, 0.075, 0.035, willow, { at: [0, 0.43, 0], parent: bat });
  cylinder(0.035, 0.05, 0.1, willow, { at: [0, 0.9, 0], parent: bat }, 20);
  cylinder(0.028, 0.028, 0.34, std(0x161922, { roughness: 0.75 }), { at: [0, 1.11, 0], parent: bat }, 20);
  for (let i = 0; i < 6; i++) mesh(new THREE.TorusGeometry(0.029, 0.004, 6, 24), std(accent, { roughness: 0.6 }), { at: [0, 0.99 + i * 0.05, 0], rot: [Math.PI / 2, 0, 0], parent: bat });

  // bid paddles
  const r = rng(3);
  r();
  const paddles = ['07', '12', '21'].map((n, i) => {
    const x = -0.28 + i * 0.52, z = -0.72 + Math.abs(i - 1) * 0.1;
    cylinder(0.1, 0.12, 0.09, walnut, { at: [x, 0.045, z], parent: root });
    const paddle = group(root, [x, 0, z]);
    rod([0, 0, 0], [0, 0.55, 0], 0.022, willow, paddle);
    const face = canvasTexture(256, 256, (g, w) => {
      g.fillStyle = '#f1ece0';
      g.fillRect(0, 0, w, w);
      g.strokeStyle = '#' + accent.getHexString();
      g.lineWidth = 16;
      g.beginPath();
      g.arc(w / 2, w / 2, 112, 0, 7);
      g.stroke();
      g.fillStyle = '#10142a';
      g.font = '800 112px "Segoe UI", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(n, w / 2, w / 2 + 6);
    }).texture;
    cylinder(0.2, 0.2, 0.035, lacquer(0x1b2036), { at: [0, 0.72, 0], rot: [Math.PI / 2, 0, 0], parent: paddle }, 48);
    mesh(new THREE.CircleGeometry(0.185, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 }), { at: [0, 0.72, 0.019], parent: paddle, cast: false });
    return paddle;
  });

  return {
    root,
    view: { target: [-0.02, 0.5, 0], radius: 1.58, yaw: -0.18, pitch: 0.34, sway: 0.24 },
    stillAt: 1.4,
    update: ({ t }) => {
      // lift, hold, strike, a small rebound, rest
      const k = t % 3.6;
      const raise = span(k, 0.5, 1.5) * 0.78;
      const strike = k < 1.9 ? 0 : smooth((k - 1.9) / 0.16);
      const bounce = k > 2.06 && k < 2.5 ? Math.sin(((k - 2.06) / 0.44) * Math.PI) * 0.09 : 0;
      pivot.rotation.z = -(lerp(raise, 0, strike) + bounce);
      // the block gives a little as the gavel lands
      stand.position.y = k > 2.05 && k < 2.2 ? -0.008 : 0;
      paddles.forEach((p, i) => {
        const turn = (t / 1.2 + 3 - i) % 3;
        p.position.y = (span(turn, 0, 0.4) - span(turn, 0.9, 1.3)) * 0.24;
        p.rotation.y = Math.sin(t * 0.7 + i) * 0.16;
      });
      ball.rotation.y = t * 0.6;
    }
  };
};
