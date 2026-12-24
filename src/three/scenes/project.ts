/* Project presentation, a working model: a jointed robot arm that picks a part from one pad and places it on
   the other, then brings it back. The joints are solved from where the gripper has to be, as a real arm's are. */
import * as THREE from 'three';
import { block, cylinder, group, lacquer, lerp, mesh, metal, span, std, SceneBuilder } from '../kit';

const SHOULDER = 0.46, UPPER = 0.82, FORE = 0.72, HAND = 0.27;
const PAD_A = { x: 0.95, z: 0.42 }, PAD_B = { x: -0.12, z: 1.02 };
const LOW = 0.175, HIGH = 0.68, CYCLE = 8;

export const project: SceneBuilder = ({ accent }) => {
  const root = new THREE.Group();
  const paint = lacquer(0xd8dbe2, { roughness: 0.36 });
  const joint = metal(0x2a2e3a, 0.42);
  const trim = metal(accent, 0.3);
  const rubber = std(0x14161d, { roughness: 0.8 });

  cylinder(0.36, 0.4, 0.09, joint, { at: [0, 0.045, 0], parent: root });
  const yaw = group(root);
  cylinder(0.25, 0.27, 0.24, paint, { at: [0, 0.21, 0], parent: yaw });
  mesh(new THREE.TorusGeometry(0.262, 0.012, 8, 56), trim, { at: [0, 0.135, 0], rot: [Math.PI / 2, 0, 0], parent: yaw });
  for (const z of [-0.13, 0.13]) block(0.2, 0.27, 0.055, 0.025, paint, { at: [0, 0.42, z], parent: yaw });

  const axle = (parent: THREE.Object3D, r: number, len: number) => {
    cylinder(r, r, len, joint, { rot: [Math.PI / 2, 0, 0], parent });
    for (const z of [-len / 2 - 0.006, len / 2 + 0.006]) cylinder(r * 0.5, r * 0.5, 0.014, trim, { at: [0, 0, z], rot: [Math.PI / 2, 0, 0], parent }, 24);
  };
  const shoulder = group(yaw, [0, SHOULDER, 0]);
  axle(shoulder, 0.115, 0.34);
  block(UPPER, 0.15, 0.17, 0.06, paint, { at: [UPPER / 2, 0, 0], parent: shoulder });
  const elbow = group(shoulder, [UPPER, 0, 0]);
  axle(elbow, 0.095, 0.27);
  block(FORE, 0.115, 0.125, 0.045, paint, { at: [FORE / 2, 0, 0], parent: elbow });
  const wrist = group(elbow, [FORE, 0, 0]);
  axle(wrist, 0.07, 0.19);
  cylinder(0.052, 0.052, 0.1, joint, { at: [0, -0.08, 0], parent: wrist });
  block(0.24, 0.055, 0.1, 0.02, paint, { at: [0, -0.15, 0], parent: wrist });
  const fingers = [-1, 1].map((side) => {
    const f = group(wrist, [side * 0.1, -0.17, 0]);
    block(0.035, 0.16, 0.075, 0.012, joint, { at: [0, -0.07, 0], parent: f });
    block(0.012, 0.075, 0.066, 0.004, rubber, { at: [-side * 0.022, -0.1, 0], parent: f });
    return f;
  });

  // the two pads and the part that travels between them
  for (const p of [PAD_A, PAD_B]) {
    cylinder(0.2, 0.22, 0.07, joint, { at: [p.x, 0.035, p.z], parent: root });
    mesh(new THREE.TorusGeometry(0.17, 0.008, 8, 48), trim, { at: [p.x, 0.074, p.z], rot: [Math.PI / 2, 0, 0], parent: root });
  }
  const part = group(root);
  block(0.17, 0.17, 0.17, 0.022, metal(0xc9a45c, 0.34), { parent: part });
  block(0.09, 0.012, 0.09, 0.004, joint, { at: [0, 0.09, 0], parent: part });

  // the controller and its cable
  const box = group(root, [-0.98, 0, -0.35], [0, 0.55, 0]);
  block(0.5, 0.2, 0.34, 0.035, lacquer(0x1a1f2e), { at: [0, 0.11, 0], parent: box });
  const lamps = [0x55ff9a, 0x56b6ff].map((c, i) => {
    const m = std(0x10121a, { emissive: c, emissiveIntensity: 0.3 });
    mesh(new THREE.SphereGeometry(0.018, 10, 8), m, { at: [-0.13 + i * 0.08, 0.14, 0.172], parent: box, cast: false });
    return m;
  });
  const cable = new THREE.CatmullRomCurve3([[-0.76, 0.1, -0.45], [-0.55, 0.02, -0.62], [-0.22, 0.02, -0.52], [-0.12, 0.05, -0.3]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
  mesh(new THREE.TubeGeometry(cable, 32, 0.022, 8), rubber, { parent: root });

  const polar = (p: { x: number; z: number }) => ({ a: Math.atan2(-p.z, p.x), r: Math.hypot(p.x, p.z) });

  return {
    root,
    view: { target: [0.08, 0.62, 0.22], radius: 1.75, yaw: 0.42, pitch: 0.34, sway: 0.18 },
    stillAt: 2.3,
    update: ({ t }) => {
      const back = Math.floor(t / CYCLE) % 2 === 1;
      const k = t % CYCLE;
      const from = polar(back ? PAD_B : PAD_A), to = polar(back ? PAD_A : PAD_B);
      // lower, close, lift, swing across, lower, open, lift, return above the part
      const travel = span(k, 2.4, 4.2);
      const home = span(k, 6.6, 8);
      const swing = lerp(travel, 0, home);
      const height = HIGH - (HIGH - LOW) * (span(k, 0.3, 1.2) - span(k, 1.6, 2.5) + span(k, 4.1, 5.0) - span(k, 5.5, 6.4));
      const grip = span(k, 1.15, 1.55) - span(k, 5.05, 5.45);
      // after placing, the arm heads to where the part now lies, which is where the next cycle starts
      const a = k < 6.6 ? lerp(from.a, to.a, swing) : to.a;
      const r = k < 6.6 ? lerp(from.r, to.r, swing) : to.r;

      const wy = height + HAND - SHOULDER;
      const d2 = r * r + wy * wy;
      const a2 = -Math.acos(THREE.MathUtils.clamp((d2 - UPPER * UPPER - FORE * FORE) / (2 * UPPER * FORE), -1, 1));
      const a1 = Math.atan2(wy, r) - Math.atan2(FORE * Math.sin(a2), UPPER + FORE * Math.cos(a2));
      yaw.rotation.y = a;
      shoulder.rotation.z = a1;
      elbow.rotation.z = a2;
      wrist.rotation.z = -(a1 + a2);
      fingers.forEach((f, i) => { f.position.x = (i ? 1 : -1) * (0.13 - grip * 0.03); });

      if (k >= 1.55 && k < 5.05) part.position.set(Math.cos(a) * r, height, -Math.sin(a) * r);
      else { const p = k < 1.55 ? (back ? PAD_B : PAD_A) : (back ? PAD_A : PAD_B); part.position.set(p.x, 0.16, p.z); }
      part.rotation.y = a;

      lamps[0].emissiveIntensity = grip > 0.5 ? 1.8 : 0.2;
      lamps[1].emissiveIntensity = 0.4 + Math.max(0, Math.sin(t * 6)) * 1.2;
    }
  };
};
