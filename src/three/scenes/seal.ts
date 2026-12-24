/* The certificate's seal: a struck gold medal on two silk ribbons, drifting and turning all the way round like the rocks in the sky behind it. */
import * as THREE from 'three';
import { cylinder, group, mesh, metal, std, SceneBuilder } from '../kit';
import { starSolid } from './trophy';

export const seal: SceneBuilder = ({ accent }) => {
  const root = new THREE.Group(), body = group(root);
  const gold = metal(0xeab344, 0.22), pale = metal(0xffe09a, 0.18), deep = metal(0xc98d2a, 0.4);
  for (const m of [gold, pale, deep]) m.envMapIntensity = 2.4;
  const medal = group(body, [0, 0.14, 0]);

  // the scalloped edge
  const edge = new THREE.Shape();
  for (let i = 0; i <= 192; i++) {
    const a = (i / 192) * Math.PI * 2, r = 0.72 + Math.abs(Math.sin(a * 14)) * 0.055;
    if (i) edge.lineTo(Math.cos(a) * r, Math.sin(a) * r); else edge.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const disc = new THREE.ExtrudeGeometry(edge, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  disc.center();
  mesh(disc, gold, { parent: medal });
  for (const face of [1, -1]) {
    const side = group(medal, [0, 0, 0], [0, face < 0 ? Math.PI : 0, 0]);
    cylinder(0.6, 0.6, 0.02, deep, { at: [0, 0, 0.052], rot: [Math.PI / 2, 0, 0], parent: side }, 72);
    for (const r of [0.62, 0.45]) mesh(new THREE.TorusGeometry(r, 0.018, 12, 96), pale, { at: [0, 0, 0.066], parent: side });
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 12, 10), pale, 36), m = new THREE.Matrix4();
    for (let i = 0; i < 36; i++) beads.setMatrixAt(i, m.makeTranslation(Math.cos((i / 36) * Math.PI * 2) * 0.535, Math.sin((i / 36) * Math.PI * 2) * 0.535, 0.066));
    side.add(beads);
    const star = starSolid(0.31, 0.035, gold);
    star.position.z = 0.075;
    side.add(star);
  }

  const silk = std(accent, { roughness: 0.42, side: THREE.DoubleSide });
  const ribbons = [-1, 1].map((side) => {
    const shape = new THREE.Shape([[-0.15, 0], [0.15, 0], [0.15, -0.92], [0, -0.78], [-0.15, -0.92]].map(([x, y]) => new THREE.Vector2(x, y)));
    return mesh(new THREE.ShapeGeometry(shape), silk, { at: [side * 0.2, -0.3, side * 0.012], rot: [0, 0, side * 0.26], parent: body });
  });

  return {
    root,
    view: { target: [0, -0.14, 0], radius: 1.06, yaw: 0, pitch: 0.04, sway: 0.06, stand: 0 },
    stillAt: 1.2,
    update: ({ t }) => {
      // quicker past its thin edge, slower while a face is towards the visitor
      const turn = t * 0.75;
      body.rotation.set(Math.sin(t * 0.55) * 0.16, turn - Math.sin(turn * 2) * 0.42, Math.sin(t * 0.42 + 1) * 0.13);
      body.position.y = Math.sin(t * 0.9) * 0.05;
      ribbons.forEach((r, i) => { r.rotation.x = Math.sin(t * 1.3 + i * 0.8) * 0.07; });
    }
  };
};
