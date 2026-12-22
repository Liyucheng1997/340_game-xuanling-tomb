import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { materials, muralMaterial, plaqueMaterial } from '../gfx/materials.js';
import { makeFlame } from '../gfx/fx.js';
import { mulberry32 } from '../core/rng.js';
import { model, has, sculptData } from './models.js';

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
export const DRAGON_NECK = { x: 0, y: 2.62, z: -0.54, ry: 0 };
export function pillar(height, kind = 'lacquer') {
  const M = materials(), g = new T.Group();
  if (kind === 'stone' && has('dragonpillar')) {
    const k = height / 8, m = model('dragonpillar', { scale: k }); g.add(m); if (has('dragonhead')) g.add(model('dragonhead', { ...DRAGON_NECK, scale: k, x: DRAGON_NECK.x * k, y: DRAGON_NECK.y * k, z: DRAGON_NECK.z * k })); return g;
  }
  lathe(g, [[0, 0], [0.66, 0], [0.66, 0.1], [0.6, 0.13], [0.62, 0.2], [0.58, 0.3], [0.47, 0.4], [0.44, 0.46], [0.46, 0.5], [0, 0.5]], M.stone, 28);
  if (kind === 'lacquer') {
    const H = height - 1.5, pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([0.37 - 0.06 * t * t + Math.sin(t * 19) * 0.003, 0.48 + H * t]); }
    lathe(g, [...pts, [0, 0.48 + H]], M.lacquer, 28);
    for (const y of [0.62, 0.74, height - 1.25]) torus(g, 0.375 - (y > 2 ? 0.055 : 0), 0.022, M.bronzeDark, 0, y, 0).rotation.x = Math.PI / 2;
    // Bracket block (栌斗) with cross arms.
    lathe(g, [[0, 0], [0.34, 0], [0.46, 0.22], [0.46, 0.34], [0, 0.34]], M.woodDark, 4, 0, height - 1.05, 0).rotation.y = Math.PI / 4;
    for (const r of [0, Math.PI / 2]) { box(g, 1.5, 0.2, 0.2, M.woodDark, 0, height - 0.62, 0).rotation.y = r; box(g, 2.0, 0.2, 0.18, M.woodDark, 0, height - 0.16, 0).rotation.y = r; for (const q of [-0.62, 0, 0.62]) box(g, 0.24, 0.18, 0.24, M.woodDark, Math.cos(r) * q, height - 0.42, Math.sin(r) * q); }
  } else { cyl(g, 0.4, 0.44, height - 1, M.carved, 0, 0.5 + (height - 1) / 2, 0, 24); lathe(g, [[0, 0], [0.5, 0], [0.62, 0.25], [0.6, 0.5], [0, 0.5]], M.stone, 24, 0, height - 0.5, 0); }
  return g;
}

export function stoneDoor(kind = 'stone') {
  const g = new T.Group(), leaves = [], name = kind === 'stone' ? 'doorleaf-stone' : 'doorleaf-bronze', M = materials();
  for (const side of [-1, 1]) {
    const pivot = new T.Group(); pivot.position.set(side, 0, 0); g.add(pivot);
    const leaf = new T.Group(); leaf.position.x = -side * 0.5; pivot.add(leaf);
    if (has(name)) {
      const m = model(name, { ry: Math.PI }); if (side > 0) m.scale.x = -1; leaf.add(m); // sculpted hinge on +x, outer face toward the approach (+z)
      const K = sculptData(name).meta?.knocker || [-0.2, 1.6, -0.11];
      if (has('pushou')) for (const f of [1, -1]) leaf.add(model('pushou', { x: side * K[0], y: K[1], z: f * (Math.abs(K[2]) - 0.004), ry: f > 0 ? Math.PI : 0 }));
    } else { box(leaf, 0.99, 3.2, 0.24, kind === 'stone' ? M.stone : M.bronze, 0, 1.6, 0); }
    leaves.push(pivot);
  }
  // Carved jambs and a heavy lintel on both faces.
  const frame = new T.Group(); g.add(frame);
  for (const f of [1, -1]) { for (const x of [-1.14, 1.14]) { box(frame, 0.3, 3.3, 0.26, M.stone, x, 1.65, f * 1.06); box(frame, 0.36, 0.3, 0.32, M.stoneDark, x, 0.15, f * 1.06); } box(frame, 3.0, 0.42, 0.32, M.stone, 0, 3.42, f * 1.06); box(frame, 3.2, 0.12, 0.42, M.stoneDark, 0, 3.68, f * 1.06); }
  mergeStatic(frame); return { group: g, leaves };
}

export function lever(label) {
  const M = materials(), g = new T.Group(), arm = new T.Group(); arm.userData.dynamic = true; arm.position.set(0, 1.12, 0.085);
  if (has('lever')) { g.add(model('lever', { ry: Math.PI })); arm.add(model('leverarm', { ry: Math.PI })); } else { box(g, 0.5, 0.7, 0.12, M.bronzeDark, 0, 1.2, 0.06); cyl(arm, 0.035, 0.04, 0.6, M.iron, 0, 0.26, 0, 8); }
  g.add(arm); arm.rotation.x = 0.42;
  const plaque = add(g, cached('plaque', () => new T.PlaneGeometry(0.42, 0.21)), plaqueMaterial(label, '#1c1510', '#b8975a'), 0, 1.78, 0.03, false); plaque.receiveShadow = true;
  box(g, 0.48, 0.27, 0.04, M.bronzeDark, 0, 1.78, 0.008);
  return { group: g, arm };
}

export function altar() { if (has('altar')) { const g = new T.Group(); g.add(model('altar')); return g; } const M = materials(), g = new T.Group(); box(g, 1.5, 0.98, 0.9, M.stone, 0, 0.49, 0); return g;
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
  const g = new T.Group(), lid = new T.Group(); lid.userData.dynamic = true; g.add(lid);
  if (style === 'stone') { g.add(model('sarcophagus-body', { scale: 0.62 })); lid.add(model('sarcophagus-lid', { scale: 0.62 })); lid.position.set(0.1, 0.62 * 1.4, 0); lid.rotation.y = 0.06; return { group: g, lid, lidY: 0.87, rim: 0.87 }; }
  const c = style === 'black' ? 'black' : 'red', rim = 0.7; g.add(model('coffin-body-' + c)); lid.add(model('coffin-lid-' + c)); lid.position.set(0, rim, 0); return { group: g, lid, lidY: rim };
}

// Stone outer coffin (椁) with a heavy lid and carved panels.
export function sarcophagus() {
  const g = new T.Group(), lid = new T.Group(); lid.position.y = 1.4; lid.userData.dynamic = true; g.add(model('sarcophagus-body'), lid); lid.add(model('sarcophagus-lid')); return { group: g, lid };
}

export function ding(scale = 1) { const g = new T.Group(); g.add(model('ding', { scale })); return g;
}

export function jar(seed = 1) {
  const g = new T.Group(), r = mulberry32(seed), k = 'jar-' + 'abcd'[Math.floor(r() * 4)]; if (has(k)) { g.add(model(k, { ry: r() * 6, scale: 0.85 + r() * 0.3 })); return g; }
  const M = materials(), w = 0.22 + r() * 0.14, h = 0.4 + r() * 0.35; lathe(g, [[0.001, 0], [w * 0.7, 0.01], [w, h * 0.35], [w * 0.9, h * 0.7], [w * 0.45, h * 0.9], [w * 0.4, h], [w * 0.48, h * 1.04], [w * 0.4, h * 1.02]], M.ceramic, 18); return g;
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
  const g = new T.Group(), flames = []; g.add(model('lamptree'));
  const top = makeFlame(kind, 0.46); top.position.y = 2.41; g.add(top); flames.push(top);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, y = 1.25 + (i % 2) * 0.4, R = 0.62 + (i % 2) * 0.12, f = makeFlame(kind, 0.17); f.position.set(Math.cos(a) * R, y + 0.025, Math.sin(a) * R); g.add(f); flames.push(f); }
  return { group: g, flames, lightHeight: 2.7 };
}

export function brazier() {
  const M = materials(), g = new T.Group(); if (has('brazier')) g.add(model('brazier', { glow: 0xff5a18 })); else lathe(g, [[0, 0], [0.3, 0.02], [0.42, 1.1], [0.46, 1.14], [0, 1]], M.bronzeDark, 16);
  const f = makeFlame('fire', 0.7); f.position.y = 1.08; g.add(f); return { group: g, flames: [f], lightHeight: 1.7 };
}

export function wallLamp(kind = 'fire') {
  const M = materials(), g = new T.Group(); if (has('walllamp')) g.add(model('walllamp', { ry: Math.PI })); else { box(g, 0.18, 0.4, 0.12, M.bronzeDark, 0, 1.9, 0.06); lathe(g, [[0, 0], [0.12, 0.03], [0.16, 0.08], [0, 0.03]], M.bronze, 12, 0, 2.02, 0.4); }
  const f = makeFlame(kind, 0.26); f.position.set(0, 2.06, 0.4); g.add(f); return { group: g, flames: [f], lightOffset: new T.Vector3(0, 2.25, 0.6) };
}

// Chu-style tomb-guardian beast with antlers and a lolling tongue (镇墓兽).
export function guardianBeast() { const g = new T.Group(); g.add(model('guardian', { glow: 0x2f8a5a, tint: 0xa8a29a })); return g;
}

export function tombFigure(seed = 1, kind = null) {
  const g = new T.Group(), r = mulberry32(seed), k = kind || (r() < 0.6 ? 'attendant' : 'soldier'), body = k === 'attendant' ? 'attendant' : 'soldier-headless'; g.add(model(body, { ry: 0 }));
  const head = new T.Group(); head.position.set(...(k === 'attendant' ? [0, 1.3, 0] : sculptData('soldier-headless').meta?.neck || [0, 1.48, 0])); head.add(model(k === 'attendant' ? 'attendant-head' : 'soldier-head')); g.add(head); g.userData.head = head; g.userData.kind = k; return g;
}

// ---------------------------------------------------------------- remains
export function skeleton(seed = 1, pose = 'lying') {
  const g = new T.Group(), k = pose === 'sitting' ? 'sitting' : ['lying', 'armor', 'crawl'][seed % 3]; g.add(model('skeleton-' + (pose === 'lying' && seed % 3 === 2 ? 'lying' : k))); return g;
}
export const remains = (kind) => { const g = new T.Group(); g.add(model(kind)); return g; };
export function bonePile(seed = 1) {
  const g = new T.Group(), k = 'bonepile-' + 'ab'[seed % 2]; if (has(k)) { g.add(model(k, { ry: seed * 1.7, scale: 0.85 + (seed % 5) * 0.06 })); return g; } g.add(model('skull', { y: 0.11, ry: seed })); return g;
}
// A fallen member of grandfather's 1958 team, slumped against the wall (+z).
export function explorerCorpse() { const g = new T.Group(); g.add(model(has('explorer') ? 'explorer' : 'skeleton-sitting')); return g; }

export function rubble(seed = 1, count = 7, spread = 0.8) {
  const M = materials(), g = new T.Group(), r = mulberry32(seed), sc = has('rubble-a');
  for (let i = 0; i < count; i++) {
    const big = r() * r(), x = (r() - 0.5) * spread * 2, z = (r() - 0.5) * spread * 2;
    if (sc && (i < 5 || i % 3 === 0)) { const k = r(), m = model('rubble-' + (k < 0.55 ? 'a' : k < 0.88 ? 'b' : 'c'), { x, z, scale: (k < 0.55 ? 0.8 : 0.45) + big * 0.8 }); m.rotation.set((r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9); m.position.y = 0.03 + Math.max(0, 1 - Math.hypot(x, z) / spread) * count * 0.012; g.add(m); continue; }
    const s = 0.03 + big * 0.14, m = add(g, cached('rock' + (i % 5), () => { const geo = new T.IcosahedronGeometry(1, 2), p = geo.attributes.position; const q = i * 3.1; for (let k = 0; k < p.count; k++) { const X = p.getX(k), Y = p.getY(k), Z = p.getZ(k), d = 1 - 0.32 * Math.max(0, Math.sin(X * 2.3 + q) * Math.sin(Y * 2.9 + q * 2) + Math.sin(Z * 2.1 + q)) - 0.1 * Math.sin(X * 7 + q) * Math.sin(Z * 6); p.setXYZ(k, X * d, Y * d * 0.75, Z * d); } geo.computeVertexNormals(); return geo; }), i % 3 ? M.stoneDark : M.stone, x, s * 0.4, z);
    m.scale.setScalar(s); m.rotation.set(r() * 6, r() * 6, r() * 6);
  }
  return g;
}

export function roots(seed = 1, height = 2.4) {
  const M = materials(), g = new T.Group(), r = mulberry32(seed);
  for (let i = 0; i < 9; i++) {
    const x = (r() - 0.5) * 1.7, z = (r() - 0.5) * 1.7, len = 0.25 + r() * r() * 1.5, rad = 0.004 + r() * r() * 0.016, pts = [[x, height + 0.12, z]];
    for (let k = 1; k <= 6; k++) pts.push([x + (r() - 0.5) * 0.16 * k, height + 0.05 - len * (k / 6), z + (r() - 0.5) * 0.16 * k]);
    const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), geo = new T.TubeGeometry(c, 22, rad, 6, false), P = geo.attributes.position, C = new T.Vector3();
    for (let k = 0; k < P.count; k++) { const t = Math.floor(k / 7) / 22; c.getPointAt(Math.min(1, t), C); const q = 1 - t * 0.85 + 0.2 * Math.sin(t * 40 + i); P.setXYZ(k, C.x + (P.getX(k) - C.x) * q, C.y + (P.getY(k) - C.y) * q, C.z + (P.getZ(k) - C.z) * q); }
    add(g, geo, M.root);
    if (rad > 0.009) for (let q = 0; q < 3; q++) { const a = c.getPointAt(0.25 + r() * 0.6), l = 0.12 + r() * 0.25; tube(g, [[a.x, a.y, a.z], [a.x + (r() - 0.5) * l, a.y - l * 0.4, a.z + (r() - 0.5) * l], [a.x + (r() - 0.5) * l * 1.6, a.y - l, a.z + (r() - 0.5) * l * 1.6]], 0.0025, M.root, 8, 4); }
  }
  return g;
}

export function cobweb(size = 1.2) {
  const m = new T.Mesh(cached('web', () => new T.PlaneGeometry(1, 1).translate(0.5, -0.5, 0)), materials().web);
  m.scale.setScalar(size);
  return m;
}

export function talismanStrip() {
  const m = new T.Mesh(cached('tali', () => (() => { const g = new T.PlaneGeometry(0.13, 0.39, 2, 10).translate(0, -0.195, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 11) * 0.012 * -p.getY(i) * 3 + p.getX(i) * p.getX(i) * 1.5); g.computeVertexNormals(); return g; })()), materials().talisman);
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------- traps
export function spikeBed(size = 1.8, count = 5) {
  const M = materials(), g = new T.Group(), geo = cached('spike', () => { const a = new T.LatheGeometry([[0.001, 0.92], [0.012, 0.84], [0.03, 0.72], [0.034, 0.7], [0.018, 0.66], [0.02, 0.3], [0.026, 0], [0, 0]].map(([x, y]) => V(x, y)), 7); return a; });
  for (let i = 0; i < count; i++) for (let j = 0; j < count; j++) { const m = add(g, geo, (i * 7 + j * 3) % 4 ? M.bronzeDark : M.iron, (i / (count - 1) - 0.5) * size, 0, (j / (count - 1) - 0.5) * size); m.rotation.set((Math.random() - 0.5) * 0.16, Math.random() * 6, (Math.random() - 0.5) * 0.16); m.scale.y = 0.85 + Math.random() * 0.25; }
  return g;
}

export function pressurePlate() {
  const M = materials(), g = new T.Group();
  box(g, 1.7, 0.06, 1.7, M.carved, 0, 0.02, 0); box(g, 1.86, 0.03, 1.86, M.stoneDark, 0, 0.0, 0);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) add(g, cached('hole', () => new T.CircleGeometry(0.048, 14).rotateX(-Math.PI / 2)), M.black, -0.64 + i * 0.32, 0.052, -0.64 + j * 0.32, false);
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
  if (has('loot-' + kind)) { g.add(model('loot-' + kind, { detail: /bi|seal|figurine|mask|cup|weight/.test(kind) ? 0.25 : 0.6 })); return g; }
  if (has('misc-' + kind)) { g.add(model('misc-' + kind, { detail: 0.6 })); return g; }
  if (kind === 'shovel') { const m = model('fp-shovel', { y: 0.03 }); m.rotation.set(Math.PI / 2, 0, 0.3); g.add(m); return g; }
  if (kind === 'flare') { const m = model('fp-flare', { y: 0.02 }); m.rotation.set(Math.PI / 2, 0, 1.2); g.add(m); return g; }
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
    if (!o.isMesh || o.isInstancedMesh || !o.visible || o.userData.sculpt) return;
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
