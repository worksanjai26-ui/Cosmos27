/* Paper presentation: a bound research journal under a desk lamp, its pages turning, with the earlier
   reports stacked behind it and a fountain pen ready for notes. */
import * as THREE from 'three';
import { block, canvasTexture, cylinder, group, lacquer, mesh, metal, rng, rod, smooth, span, std, SceneBuilder } from '../kit';

/** A two-column research page: title, authors, abstract, a figure and ruled text. */
const page = (seed: number) => canvasTexture(400, 540, (g, w, h) => {
  const r = rng(seed);
  g.fillStyle = '#f1ecdf';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#1d2230';
  g.fillRect(52, 34, w - 104, 12);
  g.fillRect(92, 56, w - 184, 10);
  g.fillStyle = '#8b8a84';
  g.fillRect(130, 80, w - 260, 6);
  const lines = (x: number, y: number, width: number, n: number) => {
    for (let i = 0; i < n; i++) { g.fillStyle = '#55586a'; g.fillRect(x, y + i * 11, width * (i % 7 === 6 ? 0.45 : 0.9 + r() * 0.1), 4); }
  };
  lines(46, 108, w - 92, 6);
  lines(30, 196, 158, 28);
  lines(212, 352, 158, 14);
  g.strokeStyle = '#2b3042';
  g.lineWidth = 2;
  g.strokeRect(212, 196, 158, 128);
  if (seed % 2) {
    for (let i = 0; i < 6; i++) { g.fillStyle = i === 4 ? '#b8327a' : '#3f4a6b'; const v = 24 + r() * 80; g.fillRect(226 + i * 23, 314 - v, 14, v); }
  } else {
    g.beginPath();
    g.strokeStyle = '#b8327a';
    for (let i = 0; i <= 10; i++) g.lineTo(220 + i * 14, 306 - i * 7 - r() * 22);
    g.stroke();
  }
  g.fillStyle = '#8b8a84';
  g.fillRect(232, 334, 118, 5);
}).texture;

const WIDE = 0.8, DEEP = 1.08, COLS = 22;

/** A page as a strip from the spine outwards; `turn` is 0 lying on the right, PI lying on the left. */
function leaf() {
  const geo = new THREE.PlaneGeometry(1, 1, COLS, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  return {
    geo,
    bend: (turn: number) => {
      for (let row = 0; row < 2; row++) {
        let x = 0, y = 0;
        for (let i = 0; i <= COLS; i++) {
          const u = i / COLS;
          // the free edge trails the spine, and the page rises a little where it leaves the binding
          const angle = turn - Math.sin(turn) * 0.95 * u + Math.cos(turn) * 0.16 * Math.cos(u * Math.PI);
          if (i) { x += (WIDE / COLS) * Math.cos(angle); y += (WIDE / COLS) * Math.sin(angle); }
          pos.setXYZ(row * (COLS + 1) + i, x, Math.max(y, 0), row ? DEEP / 2 : -DEEP / 2);
        }
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    }
  };
}

export const paper: SceneBuilder = ({ accent }) => {
  const root = new THREE.Group();
  const cover = lacquer(accent.clone().multiplyScalar(0.28).getHex(), { roughness: 0.5, clearcoat: 0.3 });
  const edges = std(0xd9d2bd, { roughness: 0.85 });
  const gold = metal(0xd2a85a, 0.28);

  const book = group(root, [-0.05, 0, 0.16], [0, 0.1, 0]);
  block(1.72, 0.035, 1.17, 0.012, cover, { at: [0, 0.02, 0], parent: book });
  block(WIDE, 0.085, DEEP, 0.015, edges, { at: [-0.41, 0.08, 0], parent: book });
  block(WIDE, 0.085, DEEP, 0.015, edges, { at: [0.41, 0.08, 0], parent: book });

  const sheets = [page(11), page(24), page(35), page(48)];
  const paperMat = (map: THREE.Texture, side: THREE.Side) => new THREE.MeshStandardMaterial({ map, side, roughness: 0.92 });
  const flip = (t: THREE.Texture) => { const c = t.clone(); c.wrapS = THREE.RepeatWrapping; c.repeat.x = -1; c.needsUpdate = true; return c; };

  // the open spread
  const right = leaf(); right.bend(0);
  mesh(right.geo, paperMat(sheets[1], THREE.FrontSide), { at: [0.005, 0.1265, 0], parent: book, cast: false });
  const left = leaf(); left.bend(Math.PI);
  mesh(left.geo, paperMat(flip(sheets[0]), THREE.BackSide), { at: [-0.005, 0.1265, 0], parent: book, cast: false });

  // the page being turned: its two faces
  const turning = leaf();
  const front = mesh(turning.geo, paperMat(sheets[2], THREE.FrontSide), { at: [0, 0.131, 0], parent: book });
  const back = mesh(turning.geo, paperMat(flip(sheets[3]), THREE.BackSide), { at: [0, 0.131, 0], parent: book });

  cylinder(0.006, 0.006, 0.5, std(accent, { roughness: 0.7 }), { at: [0, 0.135, 0.73], rot: [Math.PI / 2, 0, 0], parent: book }, 8);

  // bound reports behind
  [0x1f2a44, 0xdfd8c4, 0x3a1f31].forEach((c, i) => {
    const report = group(root, [-0.98, 0.038 + i * 0.075, -0.78], [0, 0.45 - i * 0.22, 0]);
    block(0.72, 0.07, 0.52, 0.01, std(c, { roughness: 0.65 }), { parent: report });
    block(0.7, 0.05, 0.5, 0.005, edges, { at: [0.018, 0, 0], parent: report });
  });

  // lamp
  const lamp = group(root, [0.98, 0, -0.72]);
  const brass = metal(0x8c6b36, 0.34);
  cylinder(0.2, 0.23, 0.05, brass, { at: [0, 0.025, 0], parent: lamp });
  rod([0, 0.04, 0], [0.14, 0.72, -0.04], 0.022, brass, lamp);
  rod([0.14, 0.72, -0.04], [-0.3, 1.1, 0.24], 0.022, brass, lamp);
  mesh(new THREE.SphereGeometry(0.038, 16, 12), gold, { at: [0.14, 0.72, -0.04], parent: lamp });
  const head = group(lamp, [-0.34, 1.08, 0.27], [0.55, 0, -0.4]);
  mesh(new THREE.CylinderGeometry(0.075, 0.23, 0.22, 36, 1, true), new THREE.MeshStandardMaterial({ color: 0x8c6b36, metalness: 0.85, roughness: 0.34, side: THREE.DoubleSide }), { at: [0, -0.04, 0], parent: head });
  mesh(new THREE.SphereGeometry(0.06, 16, 12), std(0xfff2cf, { emissive: 0xffd489, emissiveIntensity: 2 }), { at: [0, -0.07, 0], parent: head, cast: false });
  const glow = new THREE.PointLight(0xffd9a0, 1.6, 3.2, 1.6);
  glow.position.set(0, -0.2, 0);
  head.add(glow);

  // fountain pen
  const pen = group(book);
  const restAt = new THREE.Vector3(1.03, 0.035, 0.36), restTurn = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 1.0, 0));
  const lean = new THREE.Vector3(-0.42, -0.78, -0.34).normalize();
  const writeTurn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), lean);
  const nib = new THREE.Vector3(), writeAt = new THREE.Vector3();
  const barrel = lacquer(0x0c0d12);
  cylinder(0.033, 0.033, 0.5, barrel, { rot: [0, 0, Math.PI / 2], parent: pen }, 24);
  cylinder(0.035, 0.035, 0.025, gold, { at: [-0.05, 0, 0], rot: [0, 0, Math.PI / 2], parent: pen }, 24);
  cylinder(0.026, 0.033, 0.09, barrel, { at: [0.295, 0, 0], rot: [0, 0, -Math.PI / 2], parent: pen }, 24);
  cylinder(0.002, 0.024, 0.1, gold, { at: [0.39, 0, 0], rot: [0, 0, -Math.PI / 2], parent: pen }, 4);

  // three lines of the right page marked by the pen: strips that follow the page's gentle curve
  const FROM = 0.53, TO = 0.925, SEGS = 40;
  const pageY = (u: number) => 0.1265 + (WIDE * 0.16 * Math.sin(u * Math.PI)) / Math.PI;
  const rows = [0.172, 0.216, 0.26];
  const marks = rows.map((z) => {
    const geo = new THREE.PlaneGeometry(1, 1, SEGS, 1);
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let row = 0; row < 2; row++) for (let i = 0; i <= SEGS; i++) {
      const u = FROM + (TO - FROM) * (i / SEGS);
      p.setXYZ(row * (SEGS + 1) + i, 0.005 + u * WIDE, pageY(u) + 0.004, z + (row ? 0.014 : -0.014));
    }
    mesh(geo, new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }), { parent: book, cast: false, receive: false });
    return geo;
  });

  return {
    root,
    view: { target: [0, 0.34, 0], radius: 1.6, yaw: -0.22, pitch: 0.6, sway: 0.16 },
    stillAt: 6.4,
    update: ({ t }) => {
      // a page turns, then the pen comes over and marks the lines that matter
      const cycle = t % 8.6;
      const turn = smooth((cycle - 0.7) / 2) * Math.PI;
      turning.bend(turn);
      front.visible = back.visible = cycle > 0.4 && cycle < 8.4;
      glow.intensity = 1.55 + Math.sin(t * 1.3) * 0.08;

      const away = 1 - span(cycle, 2.6, 3.5) + span(cycle, 7.1, 8.1);
      const line = Math.min(2, Math.max(0, Math.floor((cycle - 3.5) / 1.2)));
      const along = span(cycle, 3.5 + line * 1.2, 4.35 + line * 1.2);
      const hop = span(cycle, 4.4 + line * 1.2, 4.7 + line * 1.2);     // back to the start of the next line
      const next = line < 2 ? hop : 0;
      const u = FROM + (TO - FROM) * along * (1 - next);
      nib.set(0.005 + u * WIDE, pageY(u) + 0.006 + Math.sin(next * Math.PI) * 0.07, rows[line] + next * 0.044);
      writeAt.copy(nib).addScaledVector(lean, -0.44);
      pen.position.lerpVectors(writeAt, restAt, away);
      pen.position.y += Math.sin(away * Math.PI) * 0.22;
      pen.quaternion.slerpQuaternions(writeTurn, restTurn, away);
      marks.forEach((geo, i) => {
        const drawn = cycle < 0.9 || cycle > 8.4 ? 0 : cycle < 3.5 ? 0 : i < line ? 1 : i === line ? along : 0;
        geo.setDrawRange(0, Math.round(drawn * SEGS) * 6);
      });
    }
  };
};
