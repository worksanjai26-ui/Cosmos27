/* Photography: a camera with a working iris. The focus ring turns, the blades close, the flash fires, and the
   day's prints lie around it on the stand. */
import * as THREE from 'three';
import { block, canvasTexture, cylinder, group, lacquer, mesh, metal, rng, smooth, span, std, Painter, SceneBuilder } from '../kit';

const sunset: Painter = (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2b2a55'); sky.addColorStop(0.55, '#c9607a'); sky.addColorStop(0.75, '#f3b06a');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffe2a8'; g.beginPath(); g.arc(w * 0.62, h * 0.66, 34, 0, 7); g.fill();
  [['#4a2f4d', 0.7], ['#2a1c35', 0.8], ['#140f20', 0.9]].forEach(([c, y], k) => {
    g.fillStyle = c as string; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) g.lineTo(x, h * (y as number) + Math.sin(x / (46 + k * 17) + k * 2) * 20);
    g.lineTo(w, h); g.fill();
  });
};
const city: Painter = (g, w, h) => {
  g.fillStyle = '#0d1630'; g.fillRect(0, 0, w, h);
  const r = rng(21);
  for (let x = 0; x < w; x += 34) {
    const top = h * (0.3 + r() * 0.4);
    g.fillStyle = '#060a16'; g.fillRect(x, top, 30, h - top);
    for (let y = top + 8; y < h - 8; y += 13) for (let k = 0; k < 3; k++) if (r() > 0.55) { g.fillStyle = r() > 0.3 ? '#ffd48a' : '#8fc3ff'; g.fillRect(x + 4 + k * 8, y, 4, 6); }
  }
};
const petals: Painter = (g, w, h) => {
  g.fillStyle = '#10291f'; g.fillRect(0, 0, w, h);
  const r = rng(8);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${120 + r() * 90},${190 + r() * 60},140,.16)`; g.beginPath(); g.arc(r() * w, r() * h, 12 + r() * 34, 0, 7); g.fill(); }
  g.translate(w / 2, h / 2);
  for (let i = 0; i < 9; i++) { g.rotate((Math.PI * 2) / 9); g.fillStyle = i % 2 ? '#f08aa8' : '#e96d92'; g.beginPath(); g.ellipse(0, -44, 19, 46, 0, 0, 7); g.fill(); }
  g.fillStyle = '#f5c451'; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill();
  g.setTransform(1, 0, 0, 1, 0, 0);
};

export const photography: SceneBuilder = ({ accent, tier }) => {
  const root = new THREE.Group();
  const grain = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() > 0.5 ? '#b8b8b8' : '#454545'; g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 1.6, 0, 7); g.fill(); }
  }).texture;
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(3, 2);
  const leather = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.75, bumpMap: grain, bumpScale: 2.2 });
  const chrome = metal(0xc3c8d2, 0.26);
  const black = lacquer(0x0d0e13, { roughness: 0.42, clearcoat: 0.3 });

  const camera = group(root, [0, 0, -0.08]);
  block(1.3, 0.66, 0.4, 0.07, leather, { at: [0, 0.36, 0], parent: camera });
  block(1.31, 0.14, 0.41, 0.045, chrome, { at: [0, 0.74, 0], parent: camera });
  block(1.31, 0.055, 0.41, 0.022, chrome, { at: [0, 0.045, 0], parent: camera });
  block(0.4, 0.2, 0.37, 0.055, chrome, { at: [0, 0.88, -0.01], parent: camera });
  block(0.19, 0.09, 0.015, 0.006, lacquer(0x0a1222, { roughness: 0.05 }), { at: [0, 0.885, 0.177], parent: camera });
  block(0.2, 0.62, 0.11, 0.05, leather, { at: [-0.54, 0.36, 0.22], parent: camera });

  const knurled = (x: number, r: number, h: number) => {
    const dial = group(camera, [x, 0.81 + h / 2, 0]);
    cylinder(r, r, h, chrome, { parent: dial }, 48);
    const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, h * 0.82, 0.012), chrome, 44);
    const o = new THREE.Object3D();
    for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.rotation.y = a; o.updateMatrix(); ribs.setMatrixAt(i, o.matrix); }
    dial.add(ribs);
    cylinder(r * 0.5, r * 0.5, 0.012, black, { at: [0, h / 2 + 0.006, 0], parent: dial }, 32);
    return dial;
  };
  const dial = knurled(0.44, 0.12, 0.08);
  knurled(-0.34, 0.085, 0.055);
  cylinder(0.05, 0.05, 0.05, chrome, { at: [-0.54, 0.84, 0.05], parent: camera }, 24);

  // the lens
  const lens = group(camera, [0.08, 0.4, 0.2]);
  const tube = (r: number, depth: number, z: number, mat: THREE.Material) => cylinder(r, r, depth, mat, { at: [0, 0, z], rot: [Math.PI / 2, 0, 0], parent: lens }, 64);
  tube(0.35, 0.06, 0.03, chrome);
  tube(0.31, 0.18, 0.15, black);
  const focus = group(lens, [0, 0, 0.29]);
  cylinder(0.325, 0.325, 0.12, black, { rot: [Math.PI / 2, 0, 0], parent: focus }, 64);
  const ridges = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.012, 0.11), black, 56);
  const o = new THREE.Object3D();
  for (let i = 0; i < 56; i++) { const a = (i / 56) * Math.PI * 2; o.position.set(Math.cos(a) * 0.328, Math.sin(a) * 0.328, 0); o.rotation.z = a + Math.PI / 2; o.updateMatrix(); ridges.setMatrixAt(i, o.matrix); }
  focus.add(ridges);
  block(0.02, 0.06, 0.008, 0.003, std(accent, { emissive: accent, emissiveIntensity: 0.4 }), { at: [0, 0.335, 0.03], parent: focus });
  // the front hood is open, so the blades show
  mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x14161d, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }), { at: [0, 0, 0.42], rot: [Math.PI / 2, 0, 0], parent: lens });
  mesh(new THREE.TorusGeometry(0.29, 0.022, 16, 72), chrome, { at: [0, 0, 0.49], parent: lens });
  mesh(new THREE.CircleGeometry(0.3, 64), new THREE.MeshStandardMaterial({ color: 0x050914, metalness: 0.6, roughness: 0.15 }), { at: [0, 0, 0.362], parent: lens, cast: false });
  // seven blades between the barrel wall and a seven-sided opening that widens and shuts
  const blades = Array.from({ length: 7 }, (_, i) => {
    const geo = new THREE.PlaneGeometry(1, 1);
    mesh(geo, new THREE.MeshStandardMaterial({ color: i % 2 ? 0x3a4156 : 0x262c3d, metalness: 0.85, roughness: 0.32, side: THREE.DoubleSide }), { at: [0, 0, 0.385 + i * 0.0012], parent: lens, cast: false });
    return geo;
  });
  const openTo = (hole: number) => blades.forEach((geo, i) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const step = (Math.PI * 2) / 7, a = i * step, twist = 0.55 + (0.2 - hole) * 2.2;
    const put = (n: number, angle: number, r: number) => pos.setXYZ(n, Math.cos(angle) * r, Math.sin(angle) * r, 0);
    put(0, a, 0.296); put(1, a + step, 0.296); put(2, a + twist, hole); put(3, a + step + twist, hole);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  });
  mesh(new THREE.SphereGeometry(0.62, 48, 16, 0, Math.PI * 2, 0, 0.47),
    new THREE.MeshPhysicalMaterial({ color: 0x8fb6ff, transparent: true, opacity: 0.16, roughness: 0.02, metalness: 0, clearcoat: 1, iridescence: 0.7, depthWrite: false }),
    { at: [0, 0, -0.07], rot: [Math.PI / 2, 0, 0], parent: lens, cast: false, receive: false });

  // flash
  block(0.2, 0.12, 0.1, 0.02, black, { at: [-0.4, 0.93, 0.1], parent: camera });
  const window_ = std(0xf2f4ff, { emissive: 0xdfe8ff, emissiveIntensity: 0.15, roughness: 0.2 });
  block(0.15, 0.07, 0.012, 0.004, window_, { at: [-0.4, 0.935, 0.152], parent: camera, cast: false });
  const flash = tier === 'low' ? null : new THREE.PointLight(0xdfe8ff, 0, 4, 1.4);
  if (flash) { flash.position.set(-0.4, 1, 0.5); camera.add(flash); }

  // prints
  const prints = ([[sunset, -0.98, 0.72, 0.42], [city, 1.04, 0.5, -0.5], [petals, 0.3, 1.06, 0.16]] as const).map(([paint, x, z, turn], i) => {
    const print = group(root, [x, 0.012 + i * 0.008, z], [0, turn, 0]);
    block(0.56, 0.012, 0.44, 0.004, std(0xf3f0e8, { roughness: 0.6 }), { parent: print });
    mesh(new THREE.PlaneGeometry(0.5, 0.36), new THREE.MeshStandardMaterial({ map: canvasTexture(384, 276, paint).texture, roughness: 0.4 }), { at: [0, 0.008, -0.012], rot: [-Math.PI / 2, 0, 0], parent: print, cast: false });
    return { print, y: 0.012 + i * 0.008, turn };
  });

  return {
    root,
    view: { target: [0.02, 0.48, 0.15], radius: 1.5, yaw: -0.34, pitch: 0.28, sway: 0.34 },
    stillAt: 1,
    update: ({ t }) => {
      const k = t % 4.4;
      const shut = span(k, 2.5, 2.75) - span(k, 2.95, 3.3);
      openTo(0.185 + Math.sin(t * 0.9) * 0.012 - shut * 0.155);
      focus.rotation.z = Math.sin(t * 0.8) * 0.5;
      dial.rotation.y = Math.floor(t / 4.4) * 0.45 + span(k, 0.4, 0.8) * 0.45;
      const fire = k > 2.72 && k < 3.1 ? 1 - (k - 2.72) / 0.38 : 0;
      window_.emissiveIntensity = 0.15 + fire * 3.5;
      if (flash) flash.intensity = fire * 5;
      // each shot sends one print up; it turns over in the air and settles again
      const shot = Math.floor(t / 4.4) % prints.length;
      const fly = Math.min(1, Math.max(0, (k - 2.8) / 1.4));
      prints.forEach(({ print, y, turn }, i) => {
        const f = i === shot ? fly : 0;
        print.position.y = y + Math.sin(f * Math.PI) * 0.62;
        print.rotation.set(smooth(f) * Math.PI * 2, turn, 0);
      });
      camera.rotation.y = Math.sin(t * 0.5) * 0.1;
      camera.position.z = -0.08 - fire * 0.03;
    }
  };
};
