import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { materials, muralMaterial, plaqueMaterial } from '../gfx/materials.js';
import { makeFlame } from '../gfx/fx.js';
import { mulberry32 } from '../core/rng.js';

// Procedural prop library. Each builder returns a Group positioned at the origin,
// resting on y = 0 and facing -z unless stated otherwise.
const V = (x, y) => new T.Vector2(x, y);
const geoCache = new Map();
export const cached = (key, fn) => { if (!geoCache.has(key)) geoCache.set(key, fn()); return geoCache.get(key); };

export function add(parent, geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const unitBox = () => cached('box', () => new T.BoxGeometry(1, 1, 1));
export function box(parent, w, h, d, mat, x = 0, y = 0, z = 0) { const m = add(parent, unitBox(), mat, x, y, z); m.scale.set(w, h, d); return m; }
export function cyl(parent, rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 16) { return add(parent, cached(`cyl${rt},${rb},${h},${seg}`, () => new T.CylinderGeometry(rt, rb, h, seg)), mat, x, y, z); }
export function sphere(parent, r, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 16) {
  const m = add(parent, cached(`sph${seg}`, () => new T.SphereGeometry(1, seg, Math.max(6, seg * 0.75 | 0))), mat, x, y, z);
  m.scale.set(r * sx, r * sy, r * sz); return m;
}
export function lathe(parent, pts, mat, seg = 24, x = 0, y = 0, z = 0) { return add(parent, new T.LatheGeometry(pts.map(([a, b]) => V(a, b)), seg), mat, x, y, z); }
export function tube(parent, pts, r, mat, seg = 20, radial = 6) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)));
  return add(parent, new T.TubeGeometry(curve, seg, r, radial, false), mat);
}
export function torus(parent, r, t, mat, x = 0, y = 0, z = 0, arc = Math.PI * 2) { return add(parent, new T.TorusGeometry(r, t, 8, 32, arc), mat, x, y, z); }

// Box whose head end (-z) and foot end (+z) have different widths/heights; optional top camber.
export function taperedBox(len, wHead, wFoot, hHead, hFoot, camber = 0) {
  const g = new T.BoxGeometry(1, 1, 1, camber ? 8 : 1, 1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = z + 0.5;
    const w = wHead + (wFoot - wHead) * t, h = hHead + (hFoot - hHead) * t;
    let ny = (y + 0.5) * h;
    if (y > 0 && camber) ny += camber * h * (1 - (2 * x) ** 2);
    p.setXYZ(i, x * w, ny, z * len);
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- architecture
export function pillar(height, kind = 'lacquer') {
  const M = materials(), g = new T.Group();
  lathe(g, [[0, 0], [0.62, 0], [0.62, 0.18], [0.52, 0.26], [0.5, 0.42], [0.42, 0.5], [0, 0.5]], M.stone, 16);
  if (kind === 'lacquer') {
    cyl(g, 0.34, 0.36, height - 1.1, M.lacquer, 0, 0.5 + (height - 1.1) / 2, 0, 20);
    for (const y of [1.2, height - 1.2]) torus(g, 0.36, 0.035, M.gold, 0, y, 0).rotation.x = Math.PI / 2;
    box(g, 0.9, 0.3, 0.9, M.woodDark, 0, height - 0.45, 0);
    box(g, 1.3, 0.3, 0.6, M.woodDark, 0, height - 0.15, 0);
    box(g, 0.6, 0.3, 1.3, M.woodDark, 0, height - 0.15, 0);
  } else {
    cyl(g, 0.4, 0.44, height - 1, M.carved, 0, 0.5 + (height - 1) / 2, 0, 8);
    const pts = [];
    for (let i = 0; i <= 40; i++) { const a = i * 0.42, y = 0.8 + i * ((height - 2) / 40); pts.push([Math.cos(a) * 0.46, y, Math.sin(a) * 0.46]); }
    tube(g, pts, 0.09, M.bronzeDark, 120, 6);
    lathe(g, [[0, 0], [0.55, 0], [0.62, 0.25], [0.5, 0.5], [0, 0.5]], M.stone, 8, 0, height - 0.5, 0);
  }
  return g;
}

export function stoneDoor(kind = 'stone') {
  const M = materials(), g = new T.Group();
  const mat = kind === 'bronze' ? M.bronze : kind === 'wood' ? M.lacquer : M.stone;
  const studMat = kind === 'stone' ? M.carved : M.gold;
  const leaves = [];
  for (const side of [-1, 1]) {
    const pivot = new T.Group();
    pivot.position.set(side * 1, 0, 0);
    g.add(pivot);
    const leaf = new T.Group();
    leaf.position.x = -side * 0.5;
    pivot.add(leaf);
    box(leaf, 0.99, 3.2, 0.26, mat, 0, 1.6, 0);
    box(leaf, 0.84, 2.9, 0.06, kind === 'stone' ? M.stoneDark : mat, 0, 1.6, 0.14);
    box(leaf, 0.84, 2.9, 0.06, kind === 'stone' ? M.stoneDark : mat, 0, 1.6, -0.14);
    const stud = cached('stud', () => new T.SphereGeometry(0.045, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2));
    for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) {
      for (const face of [1, -1]) {
        const s = add(leaf, stud, studMat, -0.3 + c * 0.2, 0.45 + r * 0.38, face * 0.17, false);
        if (face < 0) s.rotation.y = Math.PI;
      }
    }
    for (const face of [1, -1]) {
      const mask = new T.Group(); mask.position.set(side * -0.34, 1.55, face * 0.18); leaf.add(mask);
      sphere(mask, 0.12, M.bronzeDark, 0, 0, 0, 1, 0.9, 0.4);
      torus(mask, 0.1, 0.018, M.bronze, 0, -0.16, 0.03 * face);
    }
    mergeStatic(leaf);
    leaves.push(pivot);
  }
  return { group: g, leaves };
}

export function lever(label) {
  const M = materials(), g = new T.Group();
  box(g, 0.5, 0.7, 0.12, M.bronzeDark, 0, 1.2, 0.06);
  const arm = new T.Group(); arm.position.set(0, 1.2, 0.16); arm.userData.dynamic = true; g.add(arm);
  cyl(arm, 0.035, 0.04, 0.6, M.iron, 0, 0.26, 0, 8);
  sphere(arm, 0.07, M.bronze, 0, 0.58, 0);
  arm.rotation.x = -0.55;
  const plaque = add(g, cached('plaque', () => new T.PlaneGeometry(0.5, 0.25)), plaqueMaterial(label, '#241a14', '#d6b36c'), 0, 1.75, 0.13, false);
  plaque.receiveShadow = false;
  return { group: g, arm };
}

export function altar() {
  const M = materials(), g = new T.Group();
  box(g, 1.5, 0.12, 0.9, M.carved, 0, 0.92, 0);
  box(g, 1.3, 0.8, 0.7, M.stoneDark, 0, 0.45, 0);
  box(g, 1.62, 0.1, 1.02, M.stone, 0, 0.05, 0);
  for (const x of [-0.5, 0, 0.5]) box(g, 0.28, 0.5, 0.02, M.carved, x, 0.5, 0.36);
  return g;
}

export function mural(kind, w = 3.6, h = 1.8) {
  const g = new T.Group();
  add(g, new T.PlaneGeometry(w, h), muralMaterial(kind), 0, 0, 0, false);
  const M = materials();
  box(g, w + 0.16, 0.08, 0.06, M.woodDark, 0, h / 2 + 0.04, 0.02);
  box(g, w + 0.16, 0.08, 0.06, M.woodDark, 0, -h / 2 - 0.04, 0.02);
  return g;
}

// ---------------------------------------------------------------- burial furniture
export function coffin(style = 'lacquer') {
  const M = materials(), g = new T.Group();
  const bodyMat = style === 'stone' ? M.carved : style === 'black' ? M.lacquerBlack : M.lacquer;
  add(g, cached('coffinBody', () => taperedBox(2.3, 0.86, 0.7, 0.78, 0.62)), bodyMat, 0, 0.06, 0);
  box(g, 1.0, 0.08, 2.5, M.stoneDark, 0, 0.03, 0);
  const lid = new T.Group(); lid.position.set(0, 0.84, 0); lid.userData.dynamic = true; g.add(lid);
  add(lid, cached('coffinLid', () => taperedBox(2.5, 0.98, 0.8, 0.26, 0.2, 0.25)), bodyMat, 0, 0, -0.04);
  const head = add(g, cached('coffinHeadPlane', () => new T.PlaneGeometry(0.66, 0.6)), style === 'stone' ? M.carved : M.coffinHead, 0, 0.44, -1.151, false);
  head.rotation.y = Math.PI;
  if (style !== 'stone') {
    for (const z of [-0.6, 0.6]) {
      const band = box(g, 0.9, 0.05, 0.08, M.bronzeDark, 0, 0.9, z);
      band.scale.x = z < 0 ? 1.02 : 0.9;
    }
  }
  return { group: g, lid };
}

// Stone outer coffin (椁) with a heavy lid and carved panels.
export function sarcophagus() {
  const M = materials(), g = new T.Group();
  box(g, 2.2, 0.3, 3.6, M.stoneDark, 0, 0.15, 0);
  box(g, 1.9, 1.3, 3.3, M.carved, 0, 0.95, 0);
  for (const x of [-0.96, 0.96]) for (const z of [-1, 0, 1]) box(g, 0.02, 0.8, 0.8, M.stoneDark, x, 0.95, z);
  const lid = new T.Group(); lid.position.y = 1.6; lid.userData.dynamic = true; g.add(lid);
  add(lid, cached('sarcLid', () => taperedBox(3.5, 2.1, 2.1, 0.3, 0.3, 0.3)), M.carved, 0, 0, 0);
  return { group: g, lid };
}

export function ding(scale = 1) {
  const M = materials(), g = new T.Group();
  const mat = M.bronze.clone(); mat.side = T.DoubleSide;
  lathe(g, [[0.001, 0.32], [0.3, 0.33], [0.46, 0.45], [0.5, 0.65], [0.48, 0.82], [0.52, 0.86], [0.5, 0.88]], mat, 28);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    tube(g, [[Math.cos(a) * 0.3, 0.38, Math.sin(a) * 0.3], [Math.cos(a) * 0.36, 0.2, Math.sin(a) * 0.36], [Math.cos(a) * 0.38, 0.02, Math.sin(a) * 0.38]], 0.06, M.bronze, 8, 8);
  }
  for (const s of [-1, 1]) { const ear = torus(g, 0.12, 0.03, M.bronze, s * 0.38, 0.98, 0, Math.PI); ear.rotation.y = Math.PI / 2; }
  torus(g, 0.49, 0.02, M.bronzeDark, 0, 0.72, 0).rotation.x = Math.PI / 2;
  g.scale.setScalar(scale);
  return g;
}

export function jar(seed = 1) {
  const M = materials(), g = new T.Group(), r = mulberry32(seed);
  const w = 0.22 + r() * 0.14, h = 0.4 + r() * 0.35;
  lathe(g, [[0.001, 0], [w * 0.7, 0.01], [w, h * 0.35], [w * 0.9, h * 0.7], [w * 0.45, h * 0.9], [w * 0.4, h], [w * 0.48, h * 1.04], [w * 0.4, h * 1.02]], r() > 0.6 ? M.ceramicGlaze : M.ceramic, 18);
  return g;
}

export function candle(height = 0.25, lit = true) {
  const M = materials(), g = new T.Group();
  cyl(g, 0.035, 0.04, height, M.wax, 0, height / 2, 0, 10);
  sphere(g, 0.045, M.wax, 0.02, height * 0.4, 0.01, 0.6, 1.6, 0.6, 8);
  let flame = null;
  if (lit) { flame = makeFlame('candle', 0.11); flame.position.y = height + 0.01; g.add(flame); }
  return { group: g, flame, top: height };
}

export function candleCluster(seed = 3, count = 5) {
  const g = new T.Group(), r = mulberry32(seed), flames = [];
  for (let i = 0; i < count; i++) {
    const c = candle(0.12 + r() * 0.22, true);
    c.group.position.set((r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.35);
    g.add(c.group); flames.push(c.flame);
  }
  return { group: g, flames };
}

// Tall bronze lamp; `branches` > 0 builds a Han-style multi-branch lamp tree (连枝灯).
export function lampTree(branches = 0, kind = 'ghost') {
  const M = materials(), g = new T.Group(), flames = [];
  lathe(g, [[0, 0], [0.55, 0], [0.5, 0.12], [0.2, 0.3], [0.1, 0.5], [0.08, 2.1], [0.2, 2.2], [0.34, 2.36], [0.3, 2.42], [0, 2.4]], M.bronze, 20);
  const top = makeFlame(kind, 0.42); top.position.y = 2.42; g.add(top); flames.push(top);
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * Math.PI * 2, y = 1.2 + (i % 2) * 0.4, R = 0.62 + (i % 2) * 0.12;
    tube(g, [[0, y - 0.2, 0], [Math.cos(a) * R * 0.5, y + 0.1, Math.sin(a) * R * 0.5], [Math.cos(a) * R, y + 0.05, Math.sin(a) * R]], 0.03, M.bronze, 10, 6);
    lathe(g, [[0, 0], [0.1, 0.02], [0.13, 0.08], [0, 0.07]], M.bronze, 10, Math.cos(a) * R, y + 0.05, Math.sin(a) * R);
    const f = makeFlame(kind, 0.18); f.position.set(Math.cos(a) * R, y + 0.12, Math.sin(a) * R); g.add(f); flames.push(f);
    sphere(g, 0.05, M.gold, Math.cos(a) * R * 0.5, y + 0.1, Math.sin(a) * R * 0.5);
  }
  return { group: g, flames, lightHeight: 2.6 };
}

export function brazier() {
  const M = materials(), g = new T.Group();
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const leg = cyl(g, 0.03, 0.05, 1, M.iron, Math.cos(a) * 0.25, 0.5, Math.sin(a) * 0.25, 6); leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); }
  const mat = M.bronzeDark.clone(); mat.side = T.DoubleSide;
  lathe(g, [[0, 0.9], [0.3, 0.92], [0.42, 1.1], [0.46, 1.14]], mat, 16);
  for (let i = 0; i < 6; i++) sphere(g, 0.08, M.black, (Math.random() - 0.5) * 0.4, 1.02, (Math.random() - 0.5) * 0.4);
  const f = makeFlame('fire', 0.7); f.position.y = 1.0; g.add(f);
  return { group: g, flames: [f], lightHeight: 1.6 };
}

export function wallLamp(kind = 'fire') {
  const M = materials(), g = new T.Group();
  box(g, 0.18, 0.4, 0.12, M.bronzeDark, 0, 1.9, 0.06);
  tube(g, [[0, 1.8, 0.1], [0, 1.95, 0.3], [0, 2.02, 0.4]], 0.025, M.bronze, 8, 6);
  const mat = M.bronze.clone(); mat.side = T.DoubleSide;
  lathe(g, [[0, 0], [0.12, 0.03], [0.16, 0.08]], mat, 12, 0, 2.02, 0.4);
  const f = makeFlame(kind, 0.24); f.position.set(0, 2.08, 0.4); g.add(f);
  return { group: g, flames: [f], lightOffset: new T.Vector3(0, 2.2, 0.55) };
}

// Chu-style tomb-guardian beast with antlers and a lolling tongue (镇墓兽).
export function guardianBeast(mat) {
  const M = materials(), g = new T.Group(), m = mat || M.carved;
  box(g, 1.0, 0.3, 1.0, M.stoneDark, 0, 0.15, 0);
  box(g, 0.8, 0.12, 0.8, M.stone, 0, 0.36, 0);
  sphere(g, 0.36, m, 0, 0.72, 0.05, 0.9, 1.05, 1.1);
  sphere(g, 0.28, m, 0, 1.18, -0.12, 1, 1, 1.05);
  sphere(g, 0.2, m, 0, 1.16, -0.33, 0.9, 0.7, 1);
  for (const s of [-1, 1]) {
    sphere(g, 0.07, M.eyeStone, s * 0.13, 1.26, -0.36, 1, 1, 0.6);
    sphere(g, 0.12, m, s * 0.28, 0.5, -0.2, 0.8, 1.4, 0.9);
    const antler = [[s * 0.12, 1.4, -0.1], [s * 0.3, 1.8, -0.05], [s * 0.36, 2.2, 0.05], [s * 0.55, 2.5, 0.02]];
    tube(g, antler, 0.04, M.bronzeDark, 16, 6);
    tube(g, [[s * 0.3, 1.8, -0.05], [s * 0.55, 1.95, -0.2], [s * 0.7, 2.1, -0.18]], 0.03, M.bronzeDark, 10, 6);
    tube(g, [[s * 0.36, 2.2, 0.05], [s * 0.25, 2.45, 0.2], [s * 0.3, 2.6, 0.25]], 0.025, M.bronzeDark, 10, 6);
  }
  const tongue = box(g, 0.12, 0.42, 0.04, M.clothRed, 0, 0.9, -0.48);
  tongue.rotation.x = 0.35;
  return g;
}

export function tombFigure(seed = 1, mat) {
  const M = materials(), g = new T.Group(), r = mulberry32(seed), m = mat || M.ceramic;
  lathe(g, [[0, 0], [0.34, 0], [0.3, 0.3], [0.22, 0.9], [0.2, 1.25], [0.12, 1.34], [0, 1.34]], m, 16);
  sphere(g, 0.13, m, 0, 1.47, 0, 0.9, 1.1, 0.95);
  sphere(g, 0.07, m, 0, 1.63, 0.05, 1, 1, 1);
  for (const s of [-1, 1]) { const a = tube(g, [[s * 0.2, 1.24, 0], [s * 0.24, 1.0, -0.08], [s * 0.1, 0.92, -0.18]], 0.06, m, 8, 6); a.castShadow = true; }
  g.rotation.y = (r() - 0.5) * 0.3;
  return g;
}

// ---------------------------------------------------------------- remains
function skull(parent, x, y, z, s = 1) {
  const M = materials(), g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  sphere(g, 0.1, M.bone, 0, 0.1, 0, 0.9, 1, 1.1, 12);
  box(g, 0.1, 0.05, 0.08, M.bone, 0, 0.03, -0.06);
  for (const sx of [-1, 1]) sphere(g, 0.028, M.black, sx * 0.035, 0.1, -0.095, 1, 1, 0.5, 8);
  return g;
}

export function skeleton(seed = 1, pose = 'lying') {
  const M = materials(), g = new T.Group(), r = mulberry32(seed);
  const bone = (a, b, t = 0.025) => tube(g, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.01, (a[2] + b[2]) / 2], b], t, M.bone, 3, 5);
  if (pose === 'sitting') {
    skull(g, 0, 0.72, 0.02, 1).rotation.x = 0.5;
    bone([0, 0.62, 0.05], [0, 0.2, 0.1], 0.03);
    for (let i = 0; i < 5; i++) { const t = torus(g, 0.13 - i * 0.01, 0.012, M.bone, 0, 0.55 - i * 0.07, 0, Math.PI * 1.3); t.rotation.set(Math.PI / 2, 0, Math.PI * 0.85); }
    for (const s of [-1, 1]) { bone([s * 0.1, 0.12, 0], [s * 0.14, 0.12, -0.42]); bone([s * 0.14, 0.12, -0.42], [s * 0.16, 0.02, -0.8]); bone([s * 0.15, 0.55, 0], [s * 0.2, 0.3, -0.12]); bone([s * 0.2, 0.3, -0.12], [s * 0.12, 0.15, -0.35]); }
  } else {
    skull(g, 0, 0.02, -0.75, 1).rotation.set(0, r() * 2, 1.2);
    bone([0, 0.06, -0.62], [0, 0.06, 0.05], 0.03);
    for (let i = 0; i < 6; i++) { const t = torus(g, 0.13 - i * 0.012, 0.012, M.bone, 0, 0.06, -0.5 + i * 0.08, Math.PI); t.rotation.z = Math.PI; }
    for (const s of [-1, 1]) {
      bone([s * 0.1, 0.05, 0.1], [s * 0.15, 0.04, 0.55]); bone([s * 0.15, 0.04, 0.55], [s * (0.14 + r() * 0.1), 0.03, 0.95]);
      bone([s * 0.17, 0.05, -0.5], [s * (0.3 + r() * 0.1), 0.04, -0.2]); bone([s * 0.35, 0.04, -0.2], [s * 0.3, 0.03, 0.08]);
    }
  }
  return g;
}

export function bonePile(seed = 1) {
  const M = materials(), g = new T.Group(), r = mulberry32(seed);
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2, d = r() * 0.5;
    const b = cyl(g, 0.02, 0.025, 0.3 + r() * 0.2, M.bone, Math.cos(a) * d, 0.03, Math.sin(a) * d, 5);
    b.rotation.set(Math.PI / 2, 0, r() * Math.PI);
  }
  for (let i = 0; i < 1 + (r() * 2 | 0); i++) skull(g, (r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6, 0.9 + r() * 0.2).rotation.set(r(), r() * 6, r() * 0.5);
  return g;
}

// A fallen member of grandfather's team: slumped against the wall in a field jacket,
// helmet lamp rolled off, pack at his side. Only skull and hands are bare bone.
export function explorerCorpse(seed = 1) {
  const M = materials(), g = new T.Group();
  const cap = (r, len) => cached(`cap${r},${len}`, () => new T.CapsuleGeometry(r, len, 4, 10));
  const torso = new T.Group(); torso.position.set(0, 0.32, 0.12); torso.rotation.x = -0.35; g.add(torso);
  add(torso, cap(0.17, 0.32), M.jacket, 0, 0.22, 0).scale.set(1.15, 1, 0.8);
  box(torso, 0.3, 0.06, 0.2, M.leather, 0, 0.02, 0);
  for (const x of [-0.07, 0.07]) box(torso, 0.02, 0.36, 0.02, M.leather, x, 0.26, -0.13);
  const head = new T.Group(); head.position.set(0.04, 0.58, -0.02); head.rotation.set(0.55, 0.3, 0.35); torso.add(head);
  sphere(head, 0.1, M.bone, 0, 0, 0, 0.9, 1, 1.1, 14);
  box(head, 0.09, 0.05, 0.08, M.bone, 0, -0.07, -0.05);
  for (const sx of [-1, 1]) sphere(head, 0.026, M.black, sx * 0.035, 0.01, -0.095, 1, 1, 0.5, 8);
  sphere(head, 0.012, M.black, 0, -0.03, -0.1, 1, 1, 0.6, 6);
  for (const s of [-1, 1]) {
    // Arms: sleeves hanging, bony hands on the floor.
    const arm = add(torso, cap(0.055, 0.34), M.jacket, s * 0.2, 0.2, 0.02);
    arm.rotation.set(0.5, 0, s * 0.25);
    const hand = new T.Group(); hand.position.set(s * 0.3, 0.03, -0.2); g.add(hand);
    for (let f = 0; f < 4; f++) add(hand, cap(0.008, 0.06), M.bone, (f - 1.5) * 0.018, 0.01, -0.03).rotation.x = Math.PI / 2 + 0.2;
    // Legs outstretched in canvas trousers with boots.
    const leg = add(g, cap(0.075, 0.5), M.clothBlue, s * 0.11, 0.08, -0.32);
    leg.rotation.x = Math.PI / 2 + 0.05; leg.rotation.z = s * 0.08;
    box(g, 0.12, 0.14, 0.22, M.leather, s * 0.13, 0.08, -0.72);
  }
  const pack = new T.Group(); pack.position.set(0.42, 0, 0.12); pack.rotation.y = 0.5; g.add(pack);
  box(pack, 0.34, 0.42, 0.2, M.leather, 0, 0.21, 0);
  box(pack, 0.3, 0.12, 0.22, M.jacket, 0, 0.44, 0);
  cyl(pack, 0.05, 0.05, 0.26, M.clothRed, 0, 0.47, 0.02, 8).rotation.z = Math.PI / 2;
  const helmet = new T.Group(); helmet.position.set(-0.4, 0.07, -0.3); helmet.rotation.set(0.3, 1, 1.2); g.add(helmet);
  add(helmet, cached('helm', () => new T.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), M.jacket, 0, 0, 0);
  cyl(helmet, 0.15, 0.15, 0.015, M.jacket, 0, 0, 0, 16);
  cyl(helmet, 0.035, 0.04, 0.05, M.steel, 0, 0.06, -0.12, 10).rotation.x = Math.PI / 2;
  return g;
}

export function rubble(seed = 1, count = 7, spread = 0.8) {
  const M = materials(), g = new T.Group(), r = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const s = 0.08 + r() * r() * 0.4;
    const m = add(g, cached('rock' + (i % 4), () => { const geo = new T.IcosahedronGeometry(1, 0); const p = geo.attributes.position; const rr = mulberry32(i + 9); for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * (0.7 + rr() * 0.5), p.getY(k) * (0.6 + rr() * 0.4), p.getZ(k) * (0.7 + rr() * 0.5)); geo.computeVertexNormals(); return geo; }), i % 3 ? M.stoneDark : M.stone,
      (r() - 0.5) * spread * 2, s * 0.5, (r() - 0.5) * spread * 2);
    m.scale.setScalar(s); m.rotation.set(r() * 6, r() * 6, r() * 6);
  }
  return g;
}

export function roots(seed = 1, height = 2.4) {
  const M = materials(), g = new T.Group(), r = mulberry32(seed);
  for (let i = 0; i < 6; i++) {
    const x = (r() - 0.5) * 1.5, z = (r() - 0.5) * 1.5, len = 0.3 + r() * r() * 1.3;
    const pts = [[x, height + 0.05, z]];
    for (let k = 1; k <= 4; k++) pts.push([x + (r() - 0.5) * 0.25 * k, height - len * (k / 4), z + (r() - 0.5) * 0.25 * k]);
    tube(g, pts, 0.006 + r() * r() * 0.02, M.root, 12, 6).castShadow = true;
  }
  return g;
}

export function cobweb(size = 1.2) {
  const m = new T.Mesh(cached('web', () => new T.PlaneGeometry(1, 1).translate(0.5, -0.5, 0)), materials().web);
  m.scale.setScalar(size);
  return m;
}

export function talismanStrip() {
  const m = new T.Mesh(cached('tali', () => new T.PlaneGeometry(0.16, 0.48).translate(0, -0.24, 0)), materials().talisman);
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------- traps
export function spikeBed(size = 1.8, count = 5) {
  const M = materials(), g = new T.Group(), geo = cached('spike', () => new T.ConeGeometry(0.05, 0.9, 5).translate(0, 0.45, 0));
  for (let i = 0; i < count; i++) for (let j = 0; j < count; j++) {
    const m = add(g, geo, M.iron, (i / (count - 1) - 0.5) * size, 0, (j / (count - 1) - 0.5) * size);
    m.rotation.set((Math.random() - 0.5) * 0.15, 0, (Math.random() - 0.5) * 0.15);
  }
  return g;
}

export function pressurePlate() {
  const M = materials(), g = new T.Group();
  box(g, 1.7, 0.06, 1.7, M.carved, 0, 0.02, 0);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) add(g, cached('hole', () => new T.CircleGeometry(0.06, 8).rotateX(-Math.PI / 2)), M.black, -0.64 + i * 0.32, 0.052, -0.64 + j * 0.32, false);
  return g;
}

export function arrow() {
  const M = materials(), g = new T.Group();
  const shaft = cyl(g, 0.012, 0.012, 0.8, M.wood, 0, 0, 0, 5); shaft.rotation.x = Math.PI / 2;
  const tip = add(g, cached('arrowTip', () => new T.ConeGeometry(0.03, 0.12, 4)), M.bronze, 0, 0, -0.45); tip.rotation.x = -Math.PI / 2;
  for (const a of [0, Math.PI / 2]) { const f = add(g, cached('fletch', () => new T.PlaneGeometry(0.07, 0.16)), M.paper, 0, 0, 0.34, false); f.rotation.set(Math.PI / 2, a, 0); }
  return g;
}

export function boulder(r = 0.95) {
  const M = materials(), g = new T.Group();
  const geo = new T.IcosahedronGeometry(r, 3), p = geo.attributes.position, rr = mulberry32(4);
  for (let i = 0; i < p.count; i++) { const k = 1 + (Math.sin(p.getX(i) * 5) * Math.cos(p.getY(i) * 4) * 0.03) + rr() * 0.02; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  geo.computeVertexNormals();
  add(g, geo, M.carved);
  torus(g, r * 0.98, 0.05, M.stoneDark).rotation.y = Math.PI / 2;
  torus(g, r * 0.98, 0.05, M.stoneDark);
  return g;
}

export function flipTile() {
  const M = materials(), g = new T.Group();
  const slab = box(g, 1.98, 0.14, 1.98, M.carved, 0, -0.07, 0);
  slab.receiveShadow = true;
  return g;
}

// ---------------------------------------------------------------- loot & items
export function itemModel(kind) {
  const M = materials(), g = new T.Group();
  switch (kind) {
    case 'battery': box(g, 0.1, 0.06, 0.16, M.steel, 0, 0.03, 0); box(g, 0.101, 0.061, 0.06, M.clothRed, 0, 0.03, 0.03); break;
    case 'flare': { const s = cyl(g, 0.025, 0.025, 0.3, M.clothRed, 0, 0.025, 0, 8); s.rotation.z = Math.PI / 2; const c = cyl(g, 0.027, 0.027, 0.05, M.iron, 0.16, 0.025, 0, 8); c.rotation.z = Math.PI / 2; break; }
    case 'hoof': sphere(g, 0.07, M.nail, 0, 0.07, 0, 1, 1.3, 1.1); cyl(g, 0.06, 0.07, 0.04, M.leather, 0, 0.02, 0, 10); break;
    case 'rice': sphere(g, 0.12, M.cloth, 0, 0.1, 0, 1, 0.8, 1); cyl(g, 0.04, 0.06, 0.08, M.cloth, 0, 0.22, 0, 8); torus(g, 0.045, 0.01, M.rope, 0, 0.2, 0).rotation.x = Math.PI / 2; break;
    case 'bandage': cyl(g, 0.05, 0.05, 0.07, M.cloth, 0, 0.05, 0, 12).rotation.x = Math.PI / 2; box(g, 0.14, 0.05, 0.1, M.clothRed, 0.15, 0.025, 0); break;
    case 'shovel': { const h = cyl(g, 0.018, 0.018, 0.55, M.woodDark, 0, 0.03, 0, 8); h.rotation.z = Math.PI / 2; const b = box(g, 0.2, 0.012, 0.16, M.steel, 0.36, 0.02, 0); b.rotation.y = Math.PI / 2; break; }
    case 'candle': { const c = candle(0.18, false); c.group.rotation.z = Math.PI / 2; c.group.position.y = 0.04; g.add(c.group); break; }
    case 'nailkey': tube(g, [[-0.12, 0.02, 0], [0.08, 0.02, 0], [0.12, 0.02, 0.04], [0.12, 0.02, 0.12]], 0.012, M.iron, 12, 6); break;
    case 'tiger': sphere(g, 0.09, M.bronze, 0, 0.05, 0, 1.6, 0.6, 0.5); sphere(g, 0.045, M.gold, -0.13, 0.08, 0, 1, 1, 0.6); break;
    case 'birdkey': sphere(g, 0.06, M.bronze, 0, 0.06, 0, 1.2, 0.8, 0.7); for (const s of [-1, 1]) { const w = box(g, 0.02, 0.012, 0.16, M.gold, s * 0.04, 0.08, 0.05); w.rotation.y = s * 0.6; } cyl(g, 0.01, 0.01, 0.2, M.bronze, 0, 0.03, -0.14, 6).rotation.x = Math.PI / 2; break;
    case 'wick': cyl(g, 0.012, 0.012, 0.18, M.jadeWhite, 0, 0.1, 0, 6); break;
    case 'letter': box(g, 0.2, 0.01, 0.13, M.paper, 0, 0.01, 0); break;
    case 'note': { box(g, 0.2, 0.03, 0.26, M.leather, 0, 0.015, 0); box(g, 0.18, 0.005, 0.24, M.paper, 0.01, 0.033, 0); break; }
    case 'bi': { const d = lathe(g, [[0.05, 0], [0.13, 0], [0.13, 0.02], [0.05, 0.02]], M.jade, 32); d.rotation.x = 0.1; d.position.y = 0.01; break; }
    case 'mirror': cyl(g, 0.13, 0.13, 0.015, M.bronze, 0, 0.01, 0, 28); sphere(g, 0.025, M.bronzeDark, 0, 0.02, 0); torus(g, 0.1, 0.006, M.gold, 0, 0.019, 0).rotation.x = Math.PI / 2; break;
    case 'cup': lathe(g, [[0.001, 0], [0.05, 0], [0.03, 0.03], [0.02, 0.07], [0.07, 0.12], [0.08, 0.16]], M.gold, 18); break;
    case 'seal': box(g, 0.07, 0.07, 0.07, M.jadeWhite, 0, 0.035, 0); sphere(g, 0.03, M.jadeWhite, 0, 0.09, 0, 1, 0.8, 1.4); break;
    case 'sword': { const b = box(g, 0.035, 0.008, 0.6, M.bronze, 0, 0.02, 0); b.rotation.y = 0.3; const hilt = box(g, 0.1, 0.02, 0.03, M.gold, -0.07, 0.02, 0.24); hilt.rotation.y = 0.3; break; }
    case 'mask': sphere(g, 0.13, M.gold, 0, 0.04, 0, 1, 0.3, 1.25); break;
    case 'bell': lathe(g, [[0.001, 0.2], [0.04, 0.2], [0.07, 0.12], [0.09, 0.0], [0.001, 0.0]], M.bronze, 16).rotation.z = 1.4; break;
    case 'figurine': { const f = tombFigure(3, M.jade); f.scale.setScalar(0.13); g.add(f); break; }
    default: sphere(g, 0.06, M.gold, 0, 0.06, 0);
  }
  return g;
}

export function rope(length = 14) {
  const M = materials(), g = new T.Group();
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push([Math.sin(i * 0.7) * 0.05, length - (i / 10) * length, Math.cos(i * 0.5) * 0.04]);
  tube(g, pts, 0.025, M.rope, 40, 6);
  for (let i = 0; i < 3; i++) torus(g, 0.12 - i * 0.02, 0.025, M.rope, 0.02 * i, 0.04 + i * 0.03, 0).rotation.x = Math.PI / 2;
  return g;
}

// Bake every static mesh under `root` into one mesh per material to cut draw calls.
// Subtrees flagged userData.dynamic (lids, doors leaves' pivots, flames) are left alone.
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map(), remove = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible) return;
    const m = o.material;
    if (Array.isArray(m) || m.transparent || m.isShaderMaterial || m.alphaTest > 0 || m.side === T.DoubleSide) return;
    for (let p = o; p && p !== root; p = p.parent) if (p.userData.dynamic) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) return;
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const key = m.uuid + (o.castShadow ? 's' : 'n');
    if (!buckets.has(key)) buckets.set(key, { material: m, cast: o.castShadow, list: [] });
    buckets.get(key).list.push(g);
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  for (const b of buckets.values()) {
    const merged = b.list.length === 1 ? b.list[0] : mergeGeometries(b.list);
    if (!merged) continue;
    const mesh = new T.Mesh(merged, b.material);
    mesh.castShadow = b.cast; mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
