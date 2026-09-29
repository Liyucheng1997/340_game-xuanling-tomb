import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { materials } from '../gfx/materials.js';
import { add, sphere, box, cyl, tube, torus, cached } from './props.js';

// Articulated undead (粽子). Joints are Groups so the AI can pose them procedurally.
function limb(parent, len, r0, r1, mat, x, y, z) {
  const j = new T.Group(); j.position.set(x, y, z); parent.add(j);
  const g = new T.CapsuleGeometry((r0 + r1) / 2, len, 4, 8).translate(0, -len / 2, 0);
  add(j, g, mat);
  return j;
}

export function zombieModel(variant = 'robe', scale = 1) {
  const M = materials(), root = new T.Group(), body = new T.Group();
  root.add(body);
  const skin = variant === 'blood' ? M.corpseRed : M.corpse;
  const robe = variant === 'blood' ? M.clothRed : variant === 'armor' ? M.boss : M.clothBlue;
  const robeMat = robe.clone(); robeMat.side = T.DoubleSide;
  const hips = new T.Group(); hips.position.y = 0.95; body.add(hips);
  const spine = new T.Group(); spine.position.y = 0.08; hips.add(spine);
  // Shrunken torso under a torn burial robe (寿衣) with gold trim.
  sphere(spine, 0.19, skin, 0, 0.34, 0.02, 1.0, 1.45, 0.72);
  const robeGeo = new T.CylinderGeometry(0.23, 0.38, 1.0, 14, 4, true);
  const rp = robeGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const y = rp.getY(i);
    if (y < -0.3) rp.setY(i, y - Math.abs(Math.sin(i * 1.7)) * 0.2);
    rp.setX(i, rp.getX(i) * (1 + Math.sin(i * 2.3) * 0.04)); rp.setZ(i, rp.getZ(i) * (1 + Math.cos(i * 1.9) * 0.04));
  }
  robeGeo.computeVertexNormals();
  add(spine, robeGeo, robeMat, 0, 0.1, 0);
  sphere(spine, 0.24, robe, 0, 0.5, 0, 1.12, 0.45, 0.78);
  const collar = add(spine, new T.ConeGeometry(0.14, 0.16, 12, 1, true), robeMat, 0, 0.64, 0); collar.rotation.x = Math.PI;
  const neck = new T.Group(); neck.position.set(0, 0.68, -0.03); spine.add(neck);
  cyl(neck, 0.045, 0.055, 0.14, skin, 0, 0.04, 0, 8);
  const head = new T.Group(); head.position.y = 0.17; neck.add(head);
  // Gaunt skull-like head: sunken cheeks, deep eye sockets, faint pale pupils.
  sphere(head, 0.13, skin, 0, 0.03, 0.005, 0.88, 1.12, 1.0);
  sphere(head, 0.1, skin, 0, -0.06, -0.03, 0.8, 0.7, 0.85);
  for (const s of [-1, 1]) {
    sphere(head, 0.042, M.black, s * 0.048, 0.04, -0.1, 1, 0.85, 0.55, 10);
    sphere(head, 0.011, M.eye, s * 0.046, 0.038, -0.122, 1, 1, 0.4, 6);
    sphere(head, 0.03, skin, s * 0.075, -0.015, -0.085, 1, 0.7, 0.8, 8);
    sphere(head, 0.03, skin, s * 0.125, 0.02, 0, 0.4, 1, 0.8, 8);
  }
  box(head, 0.022, 0.05, 0.03, skin, 0, 0.0, -0.125).rotation.x = -0.25;
  // Long dishevelled hair: an alpha-cut curtain around the skull plus loose strands over the face.
  const curtain = new T.CylinderGeometry(0.128, 0.165, 0.55, 18, 6, true, Math.PI * 1.24, Math.PI * 1.52);
  const cp = curtain.attributes.position;
  for (let i = 0; i < cp.count; i++) { const y = cp.getY(i); if (y < 0.1) cp.setY(i, y - Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1) * 0.16 * (0.1 - y)); }
  curtain.computeVertexNormals();
  add(head, curtain, M.hair, 0, -0.13, 0.015);
  add(head, cached('hairCap', () => new T.SphereGeometry(0.138, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), M.hair, 0, 0.035, 0.012);
  for (const [x, len, tilt] of [[-0.045, 0.34, 0.12], [0.03, 0.42, -0.08], [0.07, 0.28, -0.2]]) {
    const strand = add(head, cached('strand' + len, () => new T.PlaneGeometry(0.05, len, 1, 4).translate(0, -len / 2, 0)), M.hair, x, 0.12, -0.132);
    strand.rotation.set(0.12, 0, tilt);
  }
  const jaw = new T.Group(); jaw.position.set(0, -0.07, -0.05); head.add(jaw);
  box(jaw, 0.085, 0.035, 0.09, skin, 0, -0.02, -0.02);
  for (let i = 0; i < 6; i++) box(jaw, 0.011, 0.022, 0.01, M.bone, -0.03 + i * 0.012, 0.004, -0.066);
  for (let i = 0; i < 6; i++) box(head, 0.011, 0.02, 0.01, M.bone, -0.03 + i * 0.012, -0.075, -0.118);
  if (variant === 'armor') {
    sphere(head, 0.16, M.boss, 0, 0.1, 0.02, 1, 0.72, 1.05);
    for (const s of [-1, 1]) tube(head, [[s * 0.1, 0.16, 0], [s * 0.2, 0.26, 0.02], [s * 0.22, 0.38, 0.06]], 0.016, M.gold, 8, 5);
    box(spine, 0.56, 0.52, 0.38, M.boss, 0, 0.3, 0);
    for (let i = 0; i < 5; i++) box(spine, 0.6, 0.05, 0.42, M.bronzeDark, 0, 0.08 + i * 0.1, 0);
    for (const s of [-1, 1]) sphere(spine, 0.14, M.boss, s * 0.3, 0.56, 0, 1.2, 0.7, 1.1);
  }
  const arms = [], legs = [];
  for (const s of [-1, 1]) {
    const shoulder = limb(spine, 0.28, 0.05, 0.045, skin, s * 0.24, 0.55, 0);
    add(shoulder, new T.CylinderGeometry(0.08, 0.14, 0.34, 10, 1, true).translate(0, -0.14, 0), robeMat);
    torus(shoulder, 0.135, 0.01, M.bronzeDark, 0, -0.3, 0).rotation.x = Math.PI / 2;
    const elbow = limb(shoulder, 0.26, 0.04, 0.035, skin, 0, -0.34, 0);
    const hand = new T.Group(); hand.position.y = -0.3; elbow.add(hand);
    sphere(hand, 0.045, skin, 0, -0.02, 0, 0.8, 1, 0.45, 8);
    for (let f = 0; f < 4; f++) {
      const fg = new T.Group(); fg.position.set(-0.03 + f * 0.02, -0.05, 0); fg.rotation.x = 0.25 + f * 0.05; hand.add(fg);
      add(fg, new T.CapsuleGeometry(0.007, 0.07, 2, 5).translate(0, -0.035, 0), skin);
      const claw = add(fg, new T.ConeGeometry(0.006, 0.09, 4).translate(0, -0.045, 0), M.nail, 0, -0.07, 0);
      claw.rotation.x = 0.35;
    }
    arms.push({ shoulder, elbow });
    const hip = limb(hips, 0.4, 0.065, 0.055, skin, s * 0.12, 0, 0);
    const knee = limb(hip, 0.4, 0.05, 0.04, skin, 0, -0.46, 0);
    box(knee, 0.1, 0.06, 0.2, M.leather, 0, -0.46, -0.05);
    legs.push({ hip, knee });
  }
  root.scale.setScalar(scale);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, body, hips, spine, neck, head, jaw, arms, legs };
}

// Procedural gait/pose driver shared by zombies and the boss.
export function poseZombie(z, t, { walk = 0, speed = 1, reach = 1, rise = 1, lunge = 0, stagger = 0, dead = 0 } = {}) {
  const ph = t * 5.5 * speed;
  const sw = Math.sin(ph) * 0.55 * walk;
  z.legs[0].hip.rotation.x = sw; z.legs[1].hip.rotation.x = -sw;
  z.legs[0].knee.rotation.x = Math.max(0, -Math.sin(ph)) * 0.8 * walk;
  z.legs[1].knee.rotation.x = Math.max(0, Math.sin(ph)) * 0.8 * walk;
  z.hips.position.y = 0.95 + Math.abs(Math.cos(ph)) * 0.04 * walk;
  const armUp = -1.35 * reach - lunge * 0.4;
  z.arms.forEach((a, i) => {
    const s = i ? 1 : -1;
    a.shoulder.rotation.x = armUp + Math.sin(ph + i * 2) * 0.12 * walk + Math.sin(t * 7 + i) * 0.04;
    a.shoulder.rotation.z = s * (0.12 + lunge * 0.2);
    a.elbow.rotation.x = -0.25 - Math.sin(t * 3 + i) * 0.1 - lunge * 0.3;
  });
  z.spine.rotation.x = 0.18 * walk + lunge * 0.35 - stagger * 0.5;
  z.spine.rotation.z = Math.sin(ph * 0.5) * 0.05 * walk + Math.sin(t * 13) * 0.08 * stagger;
  z.head.rotation.z = Math.sin(t * 1.7) * 0.15 + Math.sin(t * 17) * 0.05 * walk;
  z.head.rotation.x = -0.2 + lunge * 0.2;
  z.jaw.rotation.x = 0.15 + Math.max(0, Math.sin(t * 9)) * 0.25 * (lunge + 0.3);
  // Rising from a coffin: lying flat (rise 0) to upright (rise 1).
  const flat = Math.min(1, 1 - rise + dead);
  z.body.rotation.x = flat * Math.PI / 2;
  z.body.position.z = -flat * 0.9;
}

// Instanced corpse beetle geometry (尸蟞): glossy carapace, pincers and legs.
export function beetleGeometry() {
  const parts = [];
  const shell = new T.SphereGeometry(0.1, 10, 8); shell.scale(0.8, 0.4, 1.15); shell.translate(0, 0.04, 0.02); parts.push(shell);
  const head = new T.SphereGeometry(0.045, 8, 6); head.translate(0, 0.035, -0.12); parts.push(head);
  for (const s of [-1, 1]) {
    const p = new T.ConeGeometry(0.012, 0.08, 4); p.rotateX(-Math.PI / 2); p.rotateY(s * 0.4); p.translate(s * 0.03, 0.03, -0.18); parts.push(p);
    for (let i = 0; i < 3; i++) {
      const leg = new T.BoxGeometry(0.12, 0.012, 0.012); leg.rotateZ(s * 0.5); leg.rotateY((i - 1) * 0.5 * s); leg.translate(s * 0.1, 0.02, -0.05 + i * 0.06); parts.push(leg);
    }
  }
  const merged = mergeGeometries(parts.map((g) => g.toNonIndexed()));
  merged.computeVertexNormals();
  return merged;
}

// ---------------------------------------------------------------- first-person hand items
export function viewItem(kind) {
  const M = materials(), g = new T.Group();
  // Gloved forearm and hand shared by all items.
  const arm = new T.Group(); g.add(arm);
  const sleeve = cyl(arm, 0.05, 0.06, 0.4, M.jacket, 0, -0.05, 0.25, 10); sleeve.rotation.x = Math.PI / 2 - 0.2;
  sphere(arm, 0.055, M.leather, 0, 0, 0.02, 1, 0.8, 1.2, 10);
  for (let i = 0; i < 4; i++) cyl(arm, 0.013, 0.013, 0.07, M.leather, -0.03 + i * 0.02, 0.03, -0.03, 6).rotation.x = 1.2;
  const item = new T.Group(); g.add(item);
  switch (kind) {
    case 'shovel': {
      const steel = new T.MeshStandardMaterial({ color: 0x55584f, metalness: 0.55, roughness: 0.5, map: M.stone.map });
      const paint = new T.MeshStandardMaterial({ color: 0x3d4a33, roughness: 0.75 });
      const h = cyl(item, 0.016, 0.018, 0.55, M.woodDark, 0, 0.18, -0.02, 8); h.rotation.x = 0.15;
      cyl(item, 0.022, 0.022, 0.12, paint, 0, -0.06, 0.02, 8).rotation.x = 0.15;
      const blade = new T.Group(); blade.position.set(0, 0.47, -0.07); item.add(blade);
      const shape = new T.Shape();
      shape.moveTo(-0.08, 0); shape.lineTo(0.08, 0); shape.lineTo(0.085, 0.16); shape.quadraticCurveTo(0.06, 0.24, 0, 0.27); shape.quadraticCurveTo(-0.06, 0.24, -0.085, 0.16); shape.closePath();
      const bladeGeo = new T.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 1 }).translate(0, 0, -0.004);
      add(blade, bladeGeo, steel, 0, 0, 0);
      box(blade, 0.012, 0.18, 0.02, steel, 0, 0.09, 0.008);
      cyl(blade, 0.028, 0.03, 0.06, paint, 0, -0.02, 0, 8);
      break;
    }
    case 'hoof': sphere(item, 0.06, M.nail, 0, 0.05, -0.04, 1, 1.4, 1.1); cyl(item, 0.05, 0.06, 0.05, M.leather, 0, -0.03, -0.04, 10); break;
    case 'flare': { cyl(item, 0.022, 0.022, 0.28, M.clothRed, 0, 0.1, -0.03, 8); cyl(item, 0.024, 0.024, 0.04, M.iron, 0, 0.25, -0.03, 8); break; }
    case 'rice': sphere(item, 0.08, M.cloth, 0, 0.04, -0.04, 1, 0.8, 1); break;
    case 'bandage': { const b = cyl(item, 0.045, 0.045, 0.07, M.cloth, 0, 0.04, -0.04, 12); b.rotation.z = Math.PI / 2; box(item, 0.08, 0.03, 0.06, M.clothRed, 0.02, -0.01, -0.06); break; }
    default: break;
  }
  g.userData.item = item;
  // Resting pose in view space (x right, y up, z toward camera).
  g.userData.pose = kind === 'shovel' ? { x: 0.3, y: -0.36, z: -0.52, rx: -0.75, ry: -0.2, rz: 0.25 }
    : { x: 0.28, y: -0.3, z: -0.48, rx: 0.15, ry: -0.3, rz: 0.1 };
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
  return g;
}
