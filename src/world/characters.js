import * as T from 'three';
import { materials } from '../gfx/materials.js';
import { fxTime } from '../gfx/fx.js';
import { mulberry32 } from '../core/rng.js';
import { sculptMesh, sculptSkinned, sculptMaterial, sculptData } from '../gfx/sculpt.js';
import { itemModel } from './props.js';

// Undead (血尸 / 粽子 / 尸王) assembled from sculpted, skinned body + head, with strand-card hair.
const LOOK = {
  blood: { body: 'xueshi-body', head: 'xueshi-head', mat: { detailScale: 6, detail: 0.6, wet: 0.5, sss: 0.3, tint: 0xa89a96 }, headMat: { detailScale: 9, detail: 0.5, wet: 0.55, sss: 0.3, tint: 0xa89a96 }, hair: [22, 0.26, 0x050202], style: 'blood' },
  robe: { body: 'zongzi-body', head: 'zongzi-head', mat: { detailScale: 6, detail: 0.8, tint: 0x857d76 }, headMat: { detailScale: 9, detail: 1, sss: 0.1, glow: 0x9fb8a0, tint: 0x645c52, rough: 1.2 }, hair: [190, 0.62, 0x0d0a08], style: 'robe' },
  armor: { body: 'shiwang-body', head: 'shiwang-head', mat: { detailScale: 6, detail: 0.7 }, headMat: { detailScale: 8, detail: 0.6, glow: 0x59ffc0 }, hair: [90, 0.6, 0x4a4640], style: 'king' },
};
const hairMats = new Map();
function hairMat(c) { if (!hairMats.has(c)) { const m = materials().hair.clone(); m.color.set(c); m.onBeforeCompile = materials().hair.onBeforeCompile; m.customProgramCacheKey = () => 'hair'; hairMats.set(c, m); } return hairMats.get(c); }

// Ribbons rooted on the scalp, parted in the middle, falling past the shoulders and over the face.
function hairCards(count, length, seed = 5, style = 'robe') {
  const r = mulberry32(seed), pos = [], nor = [], uv = [], idx = [], C = [0, 0.092, 0.008], R = [0.08, 0.077, 0.099], SEG = 7;
  for (let i = 0; i < count; i++) {
    let a = r() * Math.PI * 2; if (style === 'king') a = Math.PI + (r() - 0.5) * 3.4; else if (-Math.cos(a) < -0.45 && r() < 0.55) a += Math.PI; // thin veil over the face
    const el = 0.12 + r() * 1.35, front = -Math.cos(a) < -0.45, sx = Math.sin(a) * Math.cos(el), sz = -Math.cos(a) * Math.cos(el), sy = Math.sin(el), len = length * (0.55 + r() * 0.6) * (front ? 0.72 : 1), w = (front ? 0.007 : 0.012) + r() * (front ? 0.01 : 0.02);
    let p = [C[0] + sx * R[0], C[1] + sy * R[1], C[2] + sz * R[2]], side = sx >= 0 ? 1 : -1, base = pos.length / 3, t = [Math.cos(a), 0, Math.sin(a)];
    const out = [sx, 0.15, sz], ol = Math.hypot(...out), curl = (r() - 0.5) * 0.5, hang = 0.004 + r() * 0.018;
    for (let k = 0; k <= SEG; k++) {
      const u = k / SEG, ww = w * (1 - u * 0.35); for (const q of [-1, 1]) { pos.push(p[0] + t[0] * ww * q, p[1], p[2] + t[2] * ww * q); nor.push(out[0] / ol, out[1] / ol, out[2] / ol); uv.push((i * 0.37) % 0.6 + (q + 1) * 0.16, 1 - u); }
      if (k < SEG) { const b = base + k * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      // Step down, sliding around the skull ellipsoid while beside it, then free fall.
      const st = len / SEG; p = [p[0] + (front ? side * 0.006 : 0) + Math.sin(k * 1.3 + i) * 0.004 * curl * 4, p[1] - st * (k === 0 ? 0.55 : 0.97), p[2] + (front ? -0.002 : 0.004) + Math.cos(k * 1.1 + i) * 0.004 * curl];
      const e = [(p[0] - C[0]) / (R[0] + hang), (p[1] - C[1]) / (R[1] + hang), (p[2] - C[2]) / (R[2] + hang)], d = Math.hypot(...e); const lower = p[1] < C[1] - 0.04;
      if (d < 1 && !lower) { p = [C[0] + e[0] / d * (R[0] + hang), C[1] + e[1] / d * (R[1] + hang), C[2] + e[2] / d * (R[2] + hang)]; }
      else if (lower) { const h = Math.hypot(p[0], p[2] - 0.0), min = 0.082 + hang * 0.8 + (p[1] < -0.07 ? Math.min(0.09, (-0.07 - p[1]) * 0.55) : 0); if (h < min && h > 1e-4) { p[0] *= min / h; p[2] *= min / h; } }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.userData.shared = true; return g;
}
const hairGeo = new Map();

export function zombieModel(variant = 'robe', scale = 1) {
  const L = LOOK[variant], root = new T.Group(), body = new T.Group(); root.add(body);
  const B = sculptSkinned(L.body, L.mat), H = sculptSkinned(L.head, L.headMat), b = B.bones;
  body.add(B.mesh); b.head.add(H.mesh);
  if (!hairGeo.has(variant)) hairGeo.set(variant, hairCards(L.hair[0], L.hair[1], variant.length * 7, L.style));
  const hair = new T.Mesh(hairGeo.get(variant), hairMat(L.hair[2])); hair.castShadow = true; hair.receiveShadow = true; hair.frustumCulled = false; H.bones.head.add(hair);
  root.scale.setScalar(scale);
  const side = (s) => ({ shoulder: b['shoulder' + s], elbow: b['elbow' + s], hand: b['hand' + s], fingers: b['fingers' + s] }), leg = (s) => ({ hip: b['hip' + s], knee: b['knee' + s], foot: b['foot' + s] });
  root.traverse((o) => { if (o.isMesh) o.userData.dynamic = true; });
  return { root, body, hips: b.hips, spine: b.spine, chest: b.chest, neck: b.neck, head: b.head, jaw: H.bones.jaw, arms: [side('R'), side('L')], legs: [leg('R'), leg('L')], style: L.style, ph: Math.random() * 6, last: 0, meshes: [B.mesh, H.mesh], seed: Math.random() * 100 };
}

const n1 = (x) => { const i = Math.floor(x), f = x - i, h = (k) => { const v = Math.sin(k * 127.1) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }, u = f * f * (3 - 2 * f); return h(i) + (h(i + 1) - h(i)) * u; };
// Procedural animation. Positive shoulder/hip x swings a limb forward (-z), negative spine/neck x leans forward.
export function poseZombie(z, t, { walk = 0, speed = 1, reach = 1, rise = 1, lunge = 0, stagger = 0, dead = 0, kneel = 0, alert = 0 } = {}) {
  const dt = Math.min(0.05, Math.max(0, t - z.last)); z.last = t; const st = z.style, blood = st === 'blood', king = st === 'king', sd = z.seed;
  // Accumulated gait phase: robed corpses take a step, then pause (一步一顿); flayed ones scramble.
  const limp = blood ? 1 : king ? 1 : 0.35 + 1.3 * Math.pow(Math.abs(Math.sin(z.ph)), 1.5); z.ph += dt * (blood ? 6.8 : king ? 3.9 : 4.6) * speed * limp * (walk > 0.02 ? 1 : 0);
  const ph = z.ph, w = Math.min(1.2, walk), crouch = (blood ? 0.42 : 0.14) * (0.4 + 0.6 * alert) + kneel * 0;
  const twitch = (k, r) => { const v = n1(t * r + sd + k * 17); return v * v * v; };
  z.legs.forEach((l, i) => {
    const p = ph + (i ? Math.PI : 0), sw = Math.sin(p), lift = Math.max(0, Math.cos(p)), hurt = i && !king ? 0.75 : 1;
    l.hip.rotation.x = crouch * 1.0 + sw * (blood ? 0.62 : 0.42) * w * hurt + kneel * (i ? 1.35 : 0.1); l.knee.rotation.x = -(crouch * 1.75 + lift * (blood ? 1.05 : 0.6) * w * hurt + 0.05) - kneel * (i ? 1.5 : 1.75);
    l.foot.rotation.x = crouch * 0.75 - sw * 0.2 * w; l.hip.rotation.z = (i ? 1 : -1) * (blood ? 0.12 : 0.03); l.hip.rotation.y = (i ? 1 : -1) * -0.12;
  });
  const drop = 0.425 * (1 - Math.cos(crouch)) + 0.42 * (1 - Math.cos(crouch * 0.75)); z.hips.position.y = 0.95 - drop + Math.abs(Math.cos(ph)) * 0.03 * w - kneel * 0.44; z.hips.position.x = Math.sin(ph) * 0.025 * w;
  z.hips.rotation.z = Math.sin(ph) * 0.07 * w; z.hips.rotation.y = -Math.sin(ph) * 0.16 * w;
  z.arms.forEach((a, i) => {
    const s = i ? 1 : -1, up = (1.32 + twitch(i, 0.9) * 0.25) * reach + lunge * 0.35, swing = Math.sin(ph + (i ? 0 : Math.PI)) * 0.3 * w * (1 - reach * 0.8);
    a.shoulder.rotation.x = up + swing + n1(t * 1.7 + i * 9 + sd) * 0.07 + stagger * -0.8; a.shoulder.rotation.z = s * (-0.2 + 0.12 * reach + (blood ? 0.16 : 0) + stagger * 0.7 - lunge * 0.12); a.shoulder.rotation.y = s * (blood ? 0.25 : 0.05) * reach;
    a.elbow.rotation.x = 0.18 + (blood ? 0.5 : 0.12) * reach + n1(t * 2.3 + i * 5 + sd) * 0.1 - lunge * 0.35; a.hand.rotation.x = -0.25 * reach + twitch(i + 3, 2.2) * 0.4 + (blood ? -0.35 : -0.1); a.fingers.rotation.x = 0.35 + n1(t * 3.1 + i * 3) * 0.3 - lunge * 0.5 + twitch(i + 6, 4) * 0.5; a.fingers.rotation.z = s * -0.05;
  });
  z.spine.rotation.x = -(blood ? 0.36 : king ? 0.06 : 0.1) * (0.5 + 0.5 * alert) - 0.1 * w - lunge * 0.32 + stagger * 0.5 - kneel * 0.55; z.chest.rotation.x = -(blood ? 0.25 : 0.12) - lunge * 0.2 - kneel * 0.3 + Math.sin(t * 1.9 + sd) * 0.02;
  z.spine.rotation.z = Math.sin(ph) * -0.06 * w + Math.sin(t * 13) * 0.06 * stagger + (king ? 0 : 0.05); z.chest.rotation.y = Math.sin(ph) * 0.18 * w;
  const lean = -(z.spine.rotation.x + z.chest.rotation.x); z.neck.rotation.x = lean * 0.45 - kneel * 0.3; z.head.rotation.x = lean * 0.4 - (blood ? 0.05 : 0.12) * (1 - alert) + lunge * 0.12 - kneel * 0.5;
  // Heads loll, then snap: the uncanny part.
  z.head.rotation.z = (king ? 0.05 : 0.24) * n1(t * 0.45 + sd) + twitch(1, 3.4) * (blood ? 0.9 : king ? 0.15 : 0.5) * (1 - 0.4 * alert); z.head.rotation.y = n1(t * 0.6 + sd + 40) * 0.35 * (1 - alert) + twitch(2, 2.6) * 0.35;
  z.jaw.rotation.x = -(0.05 + lunge * 0.42 + alert * 0.1 + Math.max(0, n1(t * 2.2 + sd)) * (blood ? 0.28 : 0.12));
  const flat = Math.min(1, 1 - rise + dead), e = flat * flat * (3 - 2 * flat); z.body.rotation.x = e * Math.PI / 2; z.body.position.z = -e * 0.9; z.body.position.y = e * (rise < 1 ? 0.13 : 0.11);
  if (dead) z.arms.forEach((a, i) => { a.shoulder.rotation.x *= 1 - dead * 0.8; a.shoulder.rotation.z += (i ? 1 : -1) * 0.7 * dead; });
}

// Instanced corpse beetles (尸蟞) with legs scuttling in the vertex shader.
export function beetleMesh(max) {
  const d = sculptData('shibie'), m = new T.InstancedMesh(d.geometry, sculptMaterial({ key: 'beetle', detailScale: 14, detail: 0.5, wet: 0.35, legs: fxTime, glow: 0xff3010 }), max); m.receiveShadow = true; return m;
}

// ---------------------------------------------------------------- first-person hand items
export function viewItem(kind) {
  const g = new T.Group(), arm = new T.Group(), item = new T.Group(); g.add(arm, item);
  const std = { detailScale: 14, detail: 0.9 };
  arm.add(sculptMesh('fp-fist', { ...std, detail: 1.5, tint: 0x7d776c }));
  if (kind === 'shovel') item.add(sculptMesh('fp-shovel', { ...std, detail: 0.7 }));
  else if (kind === 'flare') item.add(sculptMesh('fp-flare', std));
  else { const m = itemModel(kind); m.scale.setScalar(kind === 'rice' ? 0.62 : kind === 'hoof' ? 0.9 : 0.8); m.position.set(-0.004, kind === 'hoof' ? 0.02 : 0.034, -0.022); m.rotation.set(0.2, 0.5, 0); item.add(m); }
  g.userData.item = item;
  // Resting pose in view space (x right, y up, z toward camera).
  g.userData.pose = kind === 'shovel' ? { x: 0.34, y: -0.37, z: -0.56, rx: -0.5, ry: 0.3, rz: 0.2 } : { x: 0.27, y: -0.27, z: -0.5, rx: -0.12, ry: 0.18, rz: 0.16 };
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
  return g;
}
