// 尸王 — corpse king: jade burial suit sewn with gold wire, beast-faced bronze armour, antlered crown, shattered gold mask.
import { Sculpt, ellipsoid, tube, box, sphere, cone, torus, mat, mixMat, mix, fbm, noise, ridged, worley, clamp, step, abs, max, min, hypot, sin, cos, atan2, floor, smin, smax } from '../sdf.mjs';
import { J, bones, HEADBONES, muscle, hand, foot, NAIL } from './_body.mjs';
import { cranium, mandible } from './_skull.mjs';
export const variants = ['body', 'head'];

const JADE = mat(0x5f7461, 0.24, 0, 2), JADE2 = mat(0x8a927a, 0.3, 0, 2), WIRE = mat(0x9a7430, 0.35, 0.9, 3), ROT = mat(0x1b0d0a, 0.35, 0, 0), FLESH = mat(0x3d1a14, 0.35, 0, 0);
const BRZ = mat(0x5c4a2a, 0.42, 0.85, 3), RUST = mat(0x31564a, 0.88, 0.08, 3), GOLD = mat(0xa9792c, 0.33, 0.95, 3), CLOTH = mat(0x2c0f0d, 0.85, 0, 1);
const h1 = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); };
// Jade plaque lattice in (u,v) metres.
const P = { h: 0, e: 0, id: 0, gone: 0 };
function plaque(u, v, w, h) { const r = floor(v / h), uu = u + (r % 2 ? w / 2 : 0), c = floor(uu / w), lx = (uu / w - c - 0.5) * w, ly = (v / h - r - 0.5) * h, e = min(w / 2 - abs(lx), h / 2 - abs(ly)); P.id = h1(c, r); P.e = e; P.gone = P.id > 0.88 || noise(c * 0.35, r * 0.35, 5) > 0.42 ? 1 : 0; P.corner = hypot(w / 2 - abs(lx), h / 2 - abs(ly)); P.h = P.gone ? -0.004 : step(0.0006, 0.0028, e) * 0.0034 + (P.id - 0.5) * 0.0014; return P; }
const suit = (base, uv, w = 0.027, h = 0.036) => { const f = (x, y, z) => { const d = base(x, y, z); if (abs(d) > 0.02) return d; const [u, v] = uv(x, y, z, base); const p = plaque(u, v, w, h); const wire = p.corner < 0.0062 && !p.gone ? 0.0022 * (1 - p.corner / 0.0062) : 0; return (d - p.h - wire) * 0.75; }; f.bound = base.bound && [...base.bound.slice(0, 3), base.bound[3] + 0.006];
  f.m = (x, y, z) => { const [u, v] = uv(x, y, z, base), p = plaque(u, v, w, h); if (p.gone) return mixMat(FLESH, ROT, clamp(0.5 + fbm(x * 50, y * 50, z * 50, 3))); if (p.corner < 0.0058 || p.e < 0.0011) return WIRE; return mixMat(JADE, JADE2, clamp(p.id * 0.9 + fbm(x * 30, y * 30, z * 30, 3) * 0.6)); }; return f; };
const addSuit = (S, base, uv, o, w, h) => { const f = suit(base, uv, w, h); S.add(f, { mat: f.m, ...o }); };
// Spiral cloud relief 0..1.
const spiral = (u, v, s) => { const c = worley(u / s, v / s, 3.3, 0.45); const a = sin(c[0] * 17 + c[2] * 9); return step(0.0, 0.5, a); };

function lamellar(S, o) { // skirt / body scales: rows of overlapping bronze plates on a cone around the body
  const { y0, y1, r0, r1, h = 0.05, n = 30, zc = 0.02, sq = 0.84, rig, gap = 0 } = o;
  const f = (x, y, z) => {
    if (y > y1 + 0.03 || y < y0 - 0.05) return max(y - y1, y0 - y) * 0.9 + 0.01; let best = 1; const a = atan2(x, -(z - zc)), rr = hypot(x, (z - zc) / sq);
    for (let q = -1; q <= 1; q++) { const row = floor((y1 - y) / h) + q; if (row < 0 || row >= Math.round((y1 - y0) / h)) continue; const off = row % 2 ? 0.5 : 0, ca = (a / 6.2832 * n + off), ci = Math.round(ca), da = (ca - ci) / n * 6.2832, ty = y1 - row * h, R = mix(r0, r1, clamp((y1 - y) / (y1 - y0))), lost = h1(ci + 40, row) > 0.93 && row > 1; if (lost) continue;
      const lx = da * rr, ly = y - (ty - h * 0.62), tilt = (ty - y) * 0.1, lw = 3.1416 * R / n * 1.02, th = rr - R - tilt - 0.004 + lx * lx * 2; const qx = abs(lx) - lw + 0.006, qy = abs(ly) - h * 0.72 + 0.008; const e = hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - 0.006; const rivet = 0.004 - hypot(abs(lx) - lw * 0.45, ly - h * 0.45) * 0.9; best = min(best, max(e, abs(th) - 0.0032 - max(0, rivet))); }
    return gap && z < zc && abs(x) < gap * clamp((y1 - y) * 3) ? max(best, 0.01) : best * 0.8; };
  S.add(f, { mat: BRZ, rig, k: 0.002, b: [0, (y0 + y1) / 2, zc, hypot((y1 - y0) / 2, max(r0, r1)) + 0.05] });
}
function beastFace(S, at, s, rig, sym = 0, yaw = 0) { // taotie mask plate bulging toward -z (then yawed)
  const c = cos(yaw), n = sin(yaw), T = (p) => [at[0] + (p[0] * c - p[2] * n) * s, at[1] + p[1] * s, at[2] + (p[0] * n + p[2] * c) * s]; const o = { mat: BRZ, rig, sym };
  const both = (pts, r, k) => { for (const g of [1, -1]) S.add(tube(pts.map((p) => T([p[0] * g, p[1], p[2]])), r.map((q) => q * s)), { ...o, k: k * s }); };
  const ball = (p, r, k, m, op = 'add') => { for (const g of p[0] ? [1, -1] : [1]) { const q = T([p[0] * g, p[1], p[2]]); S[op](sphere(...q, r * s), { ...o, mat: m || BRZ, k: k * s, b: [...q, r * s] }); } };
  both([[0, 0.55, -0.12], [0.02, 0.2, -0.24], [0, -0.1, -0.34]], [0.1, 0.1, 0.13], 0.1); both([[0.08, 0.28, -0.22], [0.34, 0.42, -0.18], [0.62, 0.3, -0.02], [0.72, 0.55, 0.08], [0.55, 0.75, 0.06]], [0.07, 0.09, 0.08, 0.055, 0.02], 0.06); // brow into curling horn
  ball([0.27, 0.16, -0.17], 0.15, 0.05); ball([0.27, 0.16, -0.27], 0.075, 0.01, mat(0x223a30, 0.15, 0, 3, 0.35)); ball([0.09, -0.14, -0.36], 0.085, 0.05);
  both([[0.04, -0.28, -0.33], [0.26, -0.24, -0.28], [0.5, -0.3, -0.12], [0.56, -0.1, 0.0], [0.42, 0.0, -0.05]], [0.06, 0.075, 0.065, 0.045, 0.02], 0.04); both([[0.17, -0.3, -0.31], [0.18, -0.46, -0.33], [0.14, -0.6, -0.27]], [0.045, 0.035, 0.006], 0.01); both([[0.34, -0.3, -0.24], [0.35, -0.42, -0.24]], [0.035, 0.006], 0.01);
}
function body() {
  const S = new Sculpt(), sh = J.shoulder, el = J.elbow, ha = J.hand, hp = J.hip, kn = J.knee, ft = J.foot, L = (p, q, t, o = [0, 0, 0]) => p.map((v, i) => mix(v, q[i], t) + o[i]);
  const cyl = (x, y, z) => { const a = atan2(x, -(z - 0.03)); return [a * 0.16, y]; };
  const torso = (() => { const T1 = new Sculpt(); T1.add(ellipsoid(0, 1.33, 0.03, 0.163, 0.185, 0.115), {}).add(ellipsoid(0, 1.07, 0.02, 0.128, 0.15, 0.095), { k: 0.08 }).add(ellipsoid(0, 0.95, 0.015, 0.15, 0.1, 0.105), { k: 0.06 }).add(tube([[0.05, 1.47, 0.03], [0.175, 1.45, 0.025]], [0.06, 0.07]), { sym: 1, k: 0.05 }); return (x, y, z) => T1.d(x, y, z); })();
  addSuit(S, torso, cyl, { rig: ['chest', 'spine', 'hips'] });
  S.add(tube([[0, 1.45, 0.035], [0, 1.6, 0.022]], [0.055, 0.05]), { mat: FLESH, rig: ['neck', 'chest', 'head'], k: 0.03 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; S.add(tube([[cos(a) * 0.05, 1.46, 0.035 + sin(a) * 0.05], [cos(a) * 0.052, 1.53, 0.03 + sin(a) * 0.05], [cos(a) * 0.047, 1.6, 0.022 + sin(a) * 0.045]], [0.012, 0.011, 0.011]), { mat: FLESH, rig: ['neck', 'chest', 'head'], k: 0.008 }); }
  const limb = (a, b, r, rig) => { const base = tube([a, L(a, b, 0.35), b], r, { n: 4 }); const uv = (x, y, z) => { const t = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1]) + (z - a[2]) * (b[2] - a[2])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2), c = L(a, b, t); return [atan2(x - c[0], -(z - c[2])) * r[1], t * hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])]; }; addSuit(S, base, uv, { sym: 1, rig, k: 0.01 }, 0.024, 0.032); };
  limb(sh, el, [0.066, 0.062, 0.049], ['shoulder*', 'elbow*', 'chest']); limb(el, ha, [0.05, 0.054, 0.034], ['elbow*', 'hand*', 'shoulder*']); limb(hp, kn, [0.09, 0.088, 0.062], ['hip*', 'knee*', 'hips']); limb(kn, ft, [0.062, 0.066, 0.04], ['knee*', 'foot*', 'hip*']);
  hand(S, { skin: (x, y, z) => mixMat(FLESH, ROT, clamp(0.5 + fbm(x * 40, y * 40, z * 40, 3) * 1.2)), thick: 1.45, claw: 0.095 });
  foot(S, { skin: (x, y, z) => mixMat(FLESH, ROT, clamp(0.5 + fbm(x * 40, y * 40, z * 40, 3) * 1.2)), thick: 1.4 });
  // Bracers and greaves with raised bands.
  const band = (a, b, t0, t1, r, rig) => { const A = L(a, b, t0), B = L(a, b, t1), base = cone(A, B, r, r * 0.82), f = (x, y, z) => { const t = clamp(((x - A[0]) * (B[0] - A[0]) + (y - A[1]) * (B[1] - A[1]) + (z - A[2]) * (B[2] - A[2])) / ((B[0] - A[0]) ** 2 + (B[1] - A[1]) ** 2 + (B[2] - A[2]) ** 2)), tt = ((x - A[0]) * (B[0] - A[0]) + (y - A[1]) * (B[1] - A[1])) / ((B[0] - A[0]) ** 2 + (B[1] - A[1]) ** 2); const c = L(A, B, t), u = atan2(x - c[0], -(z - c[2])) * r, rib = step(0.12, 0.05, min(t, 1 - t)) * 0.007, dec = spiral(u, t * 0.17, 0.026) * 0.0032; return max(base(x, y, z) - rib - dec, (tt - 1.01) * 0.15, -(tt + 0.01) * 0.15) * 0.85; }; f.bound = [...L(A, B, 0.5), hypot(...A.map((v, i) => v - B[i])) / 2 + r + 0.02]; S.add(f, { mat: BRZ, sym: 1, rig, k: 0.002 }); };
  band(el, ha, 0.12, 0.86, 0.064, ['elbow*']); band(kn, ft, 0.02, 0.8, 0.078, ['knee*']);
  for (let i = 0; i < 4; i++) S.add(tube([L(el, ha, 0.2 + i * 0.17, [0.05, 0, 0.03]), L(el, ha, 0.16 + i * 0.17, [0.085, 0.035, 0.06])], [0.013, 0.002]), { mat: BRZ, sym: 1, rig: ['elbow*'], k: 0.006 });
  // Cuirass scales, faulds and beast pauldrons.
  lamellar(S, { y0: 0.98, y1: 1.4, r0: 0.176, r1: 0.158, h: 0.047, n: 22, zc: 0.028, sq: 0.74, rig: ['chest', 'spine', 'hips'] });
  lamellar(S, { y0: 0.5, y1: 0.99, r0: 0.176, r1: 0.275, h: 0.058, n: 24, zc: 0.015, sq: 0.84, rig: { hips: 0.9, hipL: 1, hipR: 1 }, gap: 0.09 });
  for (const g of [1, -1]) { const at = [g * 0.235, 1.445, 0.02]; S.add((x, y, z) => { const X = x - at[0], Y = y - at[1], Z = z - at[2], d = (hypot(X / 0.105, (Y + 0.015) / 0.085, Z / 0.118) - 1) * 0.085, u = atan2(Z, X) * 0.1; return max(abs(d + 0.004) - 0.0055 - spiral(u, Y, 0.03) * 0.003, -Y - 0.055 - 0.02 * sin(u * 80) * 0.3) * 0.8; }, { mat: BRZ, rig: [g > 0 ? 'shoulderL' : 'shoulderR', 'chest'], k: 0.003, b: [...at, 0.15] }); beastFace(S, [g * 0.31, 1.44, 0.01], 0.092, [g > 0 ? 'shoulderL' : 'shoulderR', 'chest'], 0, g * -1.25 * -1);
    for (let i = 0; i < 4; i++) { const a = -0.9 + i * 0.6; S.add(tube([[g * (0.245 + cos(a) * 0.02), 1.51 + cos(a) * 0.012, 0.02 + sin(a) * 0.07], [g * (0.28 + cos(a) * 0.05), 1.6 + i % 2 * 0.03, 0.02 + sin(a) * 0.12]], [0.014, 0.002]), { mat: BRZ, rig: [g > 0 ? 'shoulderL' : 'shoulderR', 'chest'], k: 0.008 }); } }
  beastFace(S, [0, 1.3, -0.118], 0.105, ['chest', 'spine']); beastFace(S, [0, 0.965, -0.142], 0.078, ['hips', 'spine']);
  S.add((x, y, z) => { const e = hypot(x / 1.14, (z - 0.018) / 0.9); return max(abs(e - 0.168) - 0.009 - abs(sin(atan2(x, -z) * 24)) * 0.0025, abs(y - 0.985) - 0.026) * 0.85; }, { mat: BRZ, rig: ['hips', 'spine'], k: 0.004, b: [0, 0.985, 0.018, 0.22] });
  // Rotting ceremonial cape torn into strips.
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.2, x0 = sin(a) * 0.2, l = 0.95 + noise(i * 1.7, 0, 0) * 0.35, sw = noise(i, 3, 1) * 0.05; const pts = [[x0 * 0.9, 1.46, 0.105 - abs(a) * 0.05], [x0 * 1.15 + sw * 0.3, 1.2, 0.2 - abs(a) * 0.05], [x0 * 1.45 + sw, 1.46 - l * 0.6, 0.235 - abs(a) * 0.04], [x0 * 1.7 + sw * 1.5, 1.46 - l, 0.26 - abs(a) * 0.03]]; const f = muscle(pts, [0.036, 0.044, 0.05, 0.03], { n: [sin(a), 0, 1], s: 0.09, fib: 0 }); const g = (x, y, z) => max(f(x, y, z) + sin(x * 170 + noise(x * 9, y * 3, z) * 4) * 0.0022, (fbm(x * 12 + i, y * 6, z * 9, 4) - 0.3) * 0.08); g.bound = f.bound; S.add(g, { mat: CLOTH, rig: { chest: 0.6, spine: 0.8, hips: 0.8 }, k: 0.006 }); }
  weather(S); return { sculpt: S, bones: bones(), min: [-0.56, -0.02, -0.36], max: [0.56, 1.7, 0.34], voxel: 0.0027, tris: 130000, aoRadius: 0.12, cavity: 0.005, lipschitz: 2 };
}
function weather(S) {
  S.displace = (x, y, z) => fbm(x * 60, y * 60, z * 60, 3) * 0.0008;
  S.paint = (st, x, y, z, a, b, c, ao, cav) => {
    if (st.e > 0.2) return; const n = fbm(x * 11, y * 11, z * 11, 4); let m = st; const metal = st.m > 0.5;
    if (metal && st.c[0] < 0.5) { const r = step(-0.05, 0.22, n + (1 - ao) * 0.35 - max(0, cav) * 0.3); m = mixMat(m, mixMat(RUST, mat(0x4f7a66, 0.92, 0.02, 3), clamp(0.5 + fbm(x * 40, y * 40, z * 40, 3) * 1.4)), r * 0.88); m = mixMat(m, BRZ, clamp(cav * 0.8) * 0.7); }
    m = mixMat(m, ROT, clamp((1 - ao) * 1.05 - 0.05)); st.c = m.c.map((q) => q * (0.95 + clamp(cav) * 0.35)); st.r = m.r; st.m = m.m;
  };
}
const OPEN = 0.2;
function head() {
  const S = new Sculpt(), sk = cranium({ skip: [2, 9] }), jw = mandible({ skip: [5] }), Y = 0.045, Z = -0.012, at = (p) => [p[0], p[1] + Y, p[2] + Z];
  const lj = (y, z) => { const a = y - Y + 0.022, b = z - Z - 0.002; return [-0.022 + cos(OPEN) * a - sin(OPEN) * b, 0.002 + sin(OPEN) * a + cos(OPEN) * b]; };
  const child = (d, f) => { const g = new Sculpt(); g.d = d; g.state = f; return g; }, FL = (x, y, z) => mixMat(FLESH, ROT, clamp(0.5 + fbm(x * 40, y * 40, z * 40, 4) * 1.4));
  S.add(child((x, y, z) => sk.d(x, y - Y, z - Z), (x, y, z, o) => sk.state(x, y - Y, z - Z, o)), { rig: ['head'] }).add(child((x, y, z) => { const [a, b] = lj(y, z); return jw.d(x, a, b); }, (x, y, z, o) => { const [a, b] = lj(y, z); return jw.state(x, a, b, o); }), { rig: ['jaw'] });
  S.add((x, y, z) => sk.d(x, y - Y, z - Z) - 0.0035 + 0.008 * clamp(step(-0.047, -0.054, y - Y) * step(-0.05, -0.062, z - Z) + step(0.2, 0.4, fbm(x * 30, y * 30, z * 30, 3))), { mat: FL, rig: ['head'], k: 0.006 });
  S.add((x, y, z) => { const [ly, lz] = lj(y, z); return jw.d(x, ly, lz) - 0.003 + 0.008 * clamp(step(-0.088, -0.081, ly) * step(-0.035, -0.05, lz) + step(0.1, 0.3, fbm(x * 34, y * 34, z * 34, 3))); }, { mat: FL, rig: ['jaw'], k: 0.005 });
  for (let i = 0; i < 9; i++) { const x = 0.018 + i * 0.004; S.add(tube([at([x, -0.05, -0.086 + x * 0.6]), at([x + 0.002, -0.07, -0.082 + x * 0.6]), at([x, -0.093, -0.068 + x * 0.6])], [0.0022, 0.0009, 0.002]), { mat: FLESH, rig: ['jaw', 'head'], k: 0.002 }); }
  S.add(ellipsoid(0, -0.02, 0.012, 0.045, 0.034, 0.045), { mat: ROT, rig: ['head'], k: 0.02 }).add(tube([[0, -0.01, 0.015], [0, -0.06, 0.018]], [0.05, 0.052]), { mat: FL, rig: ['head'], k: 0.015 });
  // Golden death mask, serene and smiling, broken away over the mouth and left jaw.
  const faceD = (() => { const F = new Sculpt(); F.add(ellipsoid(0, -0.012, -0.03, 0.081, 0.112, 0.082), {}).add(ellipsoid(0.034, -0.03, -0.088, 0.024, 0.02, 0.019), { sym: 1, k: 0.03 }).add(tube([[0, 0.028, -0.107], [0, -0.005, -0.12], [0, -0.024, -0.128]], [0.0075, 0.009, 0.0115]), { k: 0.014 }).add(ellipsoid(0.0095, -0.027, -0.119, 0.007, 0.006, 0.008), { sym: 1, k: 0.006 }).add(tube([[0.004, 0.026, -0.111], [0.03, 0.036, -0.106], [0.06, 0.02, -0.077]], [0.0045, 0.0055, 0.003]), { sym: 1, k: 0.008 }).add(ellipsoid(0.031, 0.006, -0.098, 0.02, 0.0115, 0.013), { sym: 1, k: 0.01 })
    .add(tube([[0, -0.054, -0.1125], [0.014, -0.0525, -0.11], [0.029, -0.046, -0.1]], [0.0052, 0.0045, 0.002]), { sym: 1, k: 0.006 }).add(tube([[0, -0.063, -0.1105], [0.013, -0.06, -0.108], [0.026, -0.05, -0.1]], [0.0055, 0.0045, 0.0015]), { sym: 1, k: 0.005 }).add(ellipsoid(0, -0.1, -0.095, 0.02, 0.014, 0.012), { k: 0.02 }); return F; })();
  const crackD = (x, y, z) => { const c = worley(x * 24, y * 24, 2.2, 1); return c[1] - c[0]; };
  const mask = (x, y0, z0) => { const y = y0 - Y, z = z0 - Z, d = faceD.d(x, y, z); let v = abs(d + 0.0008) - 0.0024; const edge = 0.004 * noise(x * 60, y * 60, 1); v = max(v, z + 0.036 + edge * 2); // front half only
    const brk = (x + 0.012 + noise(x * 40, y * 40, 7) * 0.014) * 0.8 + (-0.036 - y) * 0.75 + edge; // removed lower-left region
    v = max(v, min(brk, -y - 0.03 + noise(y * 50, x * 50, 2) * 0.01)); const slit = hypot((x - 0.031 * Math.sign(x)) / 0.0165, (y - 0.0045 + abs(abs(x) - 0.031) * 0.12) / 0.0034) - 1; v = max(v, -slit * 0.003); v = max(v, 0.0011 - crackD(x, y, z) * 0.02 - step(-0.02, 0.04, y) * 0.0016); return v * 0.85; };
  S.add(mask, { mat: GOLD, rig: ['head'], k: 0.0008, b: [0, 0.03, -0.06, 0.15] });
  for (const g of [1, -1]) { const e = at([g * 0.031, 0.002, -0.07]); S.add(sphere(...e, 0.0145), { mat: (x, y, z) => { const r = hypot(x - e[0], y - e[1]); return r < 0.006 ? mat(0x7dffc8, 0.1, 0, 0, 1) : ROT; }, rig: ['head'], k: 0, b: [...e, 0.015] }); }
  // Jade hood of the burial suit around the skull.
  const hood = (x, y, z) => { const X = x, YY = y - 0.095, ZZ = z - 0.012; const k0 = hypot(X / 0.09, YY / 0.092, ZZ / 0.108); return max((k0 - 1) * 0.09, -(z + 0.052 - max(0, y - 0.13) * 0.9), -(y + 0.045)); };
  addSuit(S, hood, (x, y, z) => [atan2(x, -(z - 0.012)) * 0.09, y], { rig: ['head'], k: 0.002, b: [0, 0.09, 0.01, 0.13] }, 0.02, 0.026);
  // Bronze crown: banded circlet, flame crest and great antlers.
  S.add((x, y, z) => { const r = hypot(x / 0.094, (z - 0.004) / 0.112), a = atan2(x, -z), d = (r - 1) * 0.094, hh = 0.017 + 0.008 * cos(a) + 0.012 * max(0, cos(a * 9)); return max(abs(d - 0.004) - 0.0042 - spiral(a * 0.1, y, 0.014) * 0.0022, abs(y - 0.142 - 0.3 * hh * step(-1, 1, cos(a))) - hh) * 0.8; }, { mat: BRZ, rig: ['head'], k: 0.002, b: [0, 0.145, 0, 0.14] });
  beastFace(S, [0, 0.168, -0.112], 0.05, ['head']);
  for (const g of [1, -1]) {
    const o = { mat: (x, y, z) => mixMat(mat(0x2a2018, 0.6, 0, 2), BRZ, 0.35 + 0.4 * noise(x * 30, y * 30, z * 30)), rig: ['head'], k: 0.012 }, A = (p) => [p[0] * g + (g < 0 ? 0 : 0), p[1], p[2]], len = g > 0 ? 1 : 0.72;
    const main = [[0.07, 0.16, 0.01], [0.13, 0.24, 0.045], [0.2, 0.33, 0.055], [0.235, 0.44, 0.02], [0.215, 0.56, -0.035]].map(A).slice(0, g > 0 ? 5 : 4); S.add(tube(main, g > 0 ? [0.019, 0.017, 0.015, 0.011, 0.003] : [0.019, 0.017, 0.014, 0.011]), o);
    for (const b of [[[0.1, 0.2, 0.03], [0.115, 0.26, -0.03], [0.1, 0.33, -0.085]], [[0.18, 0.3, 0.055], [0.26, 0.34, 0.075], [0.32, 0.42, 0.06]], [[0.215, 0.37, 0.045], [0.19, 0.45, 0.09], [0.2, 0.53, 0.11]], [[0.234, 0.46, 0.01], [0.29, 0.52, 0.0], [0.33, 0.59, -0.03]]].slice(0, g > 0 ? 4 : 3)) S.add(tube(b.map(A), [0.0125 * len + 0.002, 0.009, 0.0018]), o);
  }
  weather(S); const p0 = S.paint; S.paint = (st, x, y, z, a, b, c, ao, cav) => { if (st.m > 0.7 && st.c[0] > 0.55) { const n = fbm(x * 40, y * 40, z * 40, 4); const m = mixMat(st, mat(0x241309, 0.6, 0.3, 3), clamp((1 - ao) * 1.3 + max(0, n) * 0.6 + step(0.1, 0.03, crackD(x, y - Y, z - Z)) * 0.6)); st.c = m.c; st.r = m.r; st.m = m.m; return; } if (st.c[0] > 0.68 && st.m < 0.1) { const m = mixMat(st, mat(0x2e1c0c, 0.35, 0, 0), clamp(0.45 + (1 - ao) * 1.3)); st.c = m.c; return; } p0(st, x, y, z, a, b, c, ao, cav); };
  return { sculpt: S, bones: HEADBONES, min: [-0.36, -0.12, -0.18], max: [0.36, 0.62, 0.15], voxel: 0.0013, tris: 90000, aoRadius: 0.05, cavity: 0.0025, normalWeight: 0.2, lipschitz: 2 };
}
export default (v) => (v === 'head' ? head() : body());
