/* CyberMotion, cyber security in autonomous systems: a self-driving rover scanning the road with its LiDAR
   while hostile packets come at it and are stopped by the security layer around it. */
import * as THREE from 'three';
import { block, canvasTexture, clamp01, cylinder, group, lacquer, mesh, metal, rng, std, SceneBuilder } from '../kit';

const SHIELD = 1.12;

export const cybermotion: SceneBuilder = ({ accent, tier }) => {
  const root = new THREE.Group();
  const body = lacquer(0x2b3040, { metalness: 0.55, roughness: 0.3 });
  const trim = metal(0xaab1c2, 0.3);
  const rubber = std(0x0d0e13, { roughness: 0.85 });
  const glass = lacquer(0x0a1020, { roughness: 0.08, clearcoat: 1 });

  // the road sliding underneath
  const road = canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = '#12141c';
    g.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 1400; i++) { g.fillStyle = r() > 0.5 ? '#1b1e29' : '#0c0e14'; g.fillRect(r() * w, r() * h, 2, 2); }
    g.fillStyle = '#8d93a6';
    g.fillRect(0, 26, w, 6);
    g.fillRect(0, h - 32, w, 6);
    g.fillStyle = '#d9b85c';
    for (let x = 0; x < w; x += 128) g.fillRect(x, h / 2 - 4, 68, 8);
  }).texture;
  road.wrapS = THREE.RepeatWrapping;
  mesh(new THREE.PlaneGeometry(2.6, 1.15), new THREE.MeshStandardMaterial({ map: road, roughness: 0.9 }), { at: [0, 0.006, 0], rot: [-Math.PI / 2, 0, 0], parent: root, cast: false });

  const rover = group(root);
  const chassis = group(rover, [0, 0.27, 0]);
  block(1.04, 0.17, 0.52, 0.07, body, { parent: chassis });
  block(0.56, 0.17, 0.46, 0.08, glass, { at: [-0.08, 0.15, 0], parent: chassis });
  block(0.42, 0.035, 0.42, 0.015, body, { at: [-0.1, 0.245, 0], parent: chassis });
  block(0.02, 0.035, 0.36, 0.008, std(0xffffff, { emissive: 0xdfeaff, emissiveIntensity: 2 }), { at: [0.525, 0.01, 0], parent: chassis, cast: false });
  block(0.02, 0.03, 0.36, 0.008, std(0x7a0f18, { emissive: 0xff2a3a, emissiveIntensity: 1.4 }), { at: [-0.525, 0.01, 0], parent: chassis, cast: false });
  for (const z of [-0.12, 0.12]) {
    cylinder(0.035, 0.035, 0.05, trim, { at: [0.2, 0.16, z], rot: [0, 0, Math.PI / 2], parent: chassis }, 20);
    cylinder(0.022, 0.022, 0.056, glass, { at: [0.205, 0.16, z], rot: [0, 0, Math.PI / 2], parent: chassis }, 20);
  }
  const wheels = [-0.34, 0.34].flatMap((x) => [-0.29, 0.29].map((z) => {
    const w = group(rover, [x, 0.16, z]);
    mesh(new THREE.TorusGeometry(0.108, 0.05, 14, 32), rubber, { parent: w });
    cylinder(0.082, 0.082, 0.07, trim, { rot: [Math.PI / 2, 0, 0], parent: w }, 28);
    for (let i = 0; i < 3; i++) block(0.145, 0.022, 0.078, 0.008, body, { rot: [0, 0, (i * Math.PI) / 3], parent: w });
    return w;
  }));

  // LiDAR on the roof
  cylinder(0.085, 0.1, 0.05, trim, { at: [-0.1, 0.56, 0], parent: rover });
  const lidar = group(rover, [-0.1, 0.63, 0]);
  cylinder(0.092, 0.092, 0.09, glass, { parent: lidar });
  block(0.02, 0.05, 0.02, 0.006, std(0x10131c, { emissive: accent, emissiveIntensity: 2.4 }), { at: [0.09, 0, 0], parent: lidar, cast: false });
  cylinder(0.096, 0.096, 0.022, trim, { at: [0, 0.056, 0], parent: lidar });

  // its sweep on the ground: a fan that fades behind the beam
  const sweep = group(root, [-0.1, 0.014, 0]);
  [0.2, 0.11, 0.05].forEach((opacity, i) => {
    mesh(new THREE.RingGeometry(0.34, 1.02, 24, 1, i * 0.22, 0.22), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }),
      { rot: [-Math.PI / 2, 0, 0], parent: sweep, cast: false, receive: false });
  });
  for (const r of [0.66, 1.02]) mesh(new THREE.TorusGeometry(r, 0.003, 6, 96), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.35 }), { at: [-0.1, 0.012, 0], rot: [Math.PI / 2, 0, 0], parent: root, cast: false });

  // the security layer: hexagonal cells on a dome, brightening where something hits
  type Cell = { at: THREE.Vector3; fill: THREE.MeshBasicMaterial; edge: THREE.LineBasicMaterial; heat: number };
  const cells: Cell[] = [];
  const hex = new THREE.CircleGeometry(tier === 'low' ? 0.2 : 0.17, 6);
  const rim = new THREE.EdgesGeometry(hex);
  const rows = tier === 'low' ? [[0.2, 14], [0.55, 11], [0.95, 7]] : [[0.16, 18], [0.45, 16], [0.75, 12], [1.05, 8]];
  rows.forEach(([elevation, n], row) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) / n) * Math.PI * 2;
      const at = new THREE.Vector3(Math.cos(a) * Math.cos(elevation), Math.sin(elevation), Math.sin(a) * Math.cos(elevation)).multiplyScalar(SHIELD);
      const fill = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
      const edge = new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.08, depthWrite: false });
      const cell = mesh(hex, fill, { parent: root, cast: false, receive: false });
      cell.position.copy(at);
      cell.lookAt(0, 0, 0);
      cell.add(new THREE.LineSegments(rim, edge));
      cells.push({ at, fill, edge, heat: 0 });
    }
  });

  // the attacks
  const hostile = std(0x8f1726, { emissive: 0xff2438, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.35 });
  const packets = [0, 1, 2].map((i) => ({ body: mesh(new THREE.OctahedronGeometry(0.075), hostile, { parent: root }), offset: i * 0.87, wave: -1, dir: new THREE.Vector3(), hit: false }));
  const aim = (p: (typeof packets)[number], wave: number, i: number) => {
    const r = rng(wave * 31 + i * 7 + 5);
    r(); r(); r();
    const a = r() * Math.PI * 2, e = 0.25 + r() * 0.6;
    p.dir.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    p.wave = wave;
    p.hit = false;
  };

  return {
    root,
    view: { target: [0, 0.42, 0], radius: 1.55, yaw: 0.62, pitch: 0.42, sway: 0.3 },
    stillAt: 1.35,
    update: ({ t }) => {
      road.offset.x = (t * 0.42) % 1;
      wheels.forEach((w) => { w.rotation.z = -t * 6.5; });
      chassis.position.y = 0.27 + Math.sin(t * 9) * 0.0035;
      lidar.rotation.y = t * 7;
      sweep.rotation.y = t * 2.4;

      packets.forEach((p, i) => {
        const time = t + p.offset;
        const wave = Math.floor(time / 2.6), k = (time % 2.6) / 2.6;
        if (wave !== p.wave) aim(p, wave, i);
        const arrive = 0.62;
        const dist = k < arrive ? 2.25 - (2.25 - SHIELD) * (k / arrive) : SHIELD;
        p.body.position.copy(p.dir).multiplyScalar(dist);
        p.body.rotation.set(t * 3 + i, t * 2.2, 0);
        p.body.scale.setScalar(k < arrive ? 1 : 1 - clamp01((k - arrive) / 0.12));
        p.body.visible = k < arrive + 0.12;
        if (k >= arrive && !p.hit) {
          p.hit = true;
          cells.forEach((c) => { const d = c.at.distanceTo(p.body.position); if (d < 0.6) c.heat = Math.max(c.heat, 1 - d / 0.6); });
        }
      });
      cells.forEach((c) => {
        c.heat *= 0.955;
        c.fill.opacity = c.heat * 0.5;
        c.edge.opacity = 0.08 + c.heat * 0.85;
      });
    }
  };
};
