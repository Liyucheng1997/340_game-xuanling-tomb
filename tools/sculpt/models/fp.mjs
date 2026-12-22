// First-person props: a dirty cotton work glove gripping a vertical handle, the 1958 folding shovel, a flare.
import { Sculpt, ellipsoid, tube, box, sphere, cone, cylinder, extrude, polygon, mat, mixMat, mix, fbm, noise, ridged, clamp, step, abs, max, min, hypot, sin, cos, atan2, smax } from '../sdf.mjs';
import { muscle } from './_body.mjs';
export const variants = ['fist', 'shovel', 'flare'];
const COT = mat(0x8a8068, 0.95, 0, 1), JK = mat(0x3f4630, 0.92, 0, 1), WOOD = mat(0x5a3c22, 0.6, 0, 2), STEEL = mat(0x6e6f6a, 0.42, 0.85, 3), RUST = mat(0x4a2412, 0.92, 0.05, 3), PAINT = mat(0x323c28, 0.7, 0.1, 3), BLOOD = mat(0x260504, 0.5, 0, 1);
function fist() {
  const S = new Sculpt(), g = { mat: COT };
  for (let i = 0; i < 4; i++) { const y = 0.031 - i * 0.0212, r = [0.0118, 0.0122, 0.0118, 0.0102][i], o = i === 3 ? 0.004 : 0; S.add(tube([[0.05 - o, y + 0.002, 0.012], [0.0455 - o, y, -0.024], [0.012, y - 0.002, -0.0385 + o], [-0.024 + o, y - 0.003, -0.024 + o], [-0.0265 + o, y - 0.002, 0.004]], [r * 1.08, r, r * 1.06, r * 0.95, r * 0.9], { n: 5 }), { ...g, k: 0.0045 }); }
  S.add(muscle([[0.05, 0.0, 0.008], [0.054, -0.004, 0.045], [0.054, -0.014, 0.088]], [0.041, 0.042, 0.031], { n: [1, 0, -0.1], s: 0.42, fib: 0 }), { ...g, k: 0.014 })
    .add(tube([[0.045, 0.004, 0.062], [0.031, 0.031, 0.05], [0.004, 0.0385, 0.038], [-0.02, 0.035, 0.028]], [0.017, 0.0142, 0.0125, 0.0105], { n: 5 }), { ...g, k: 0.013 });
  // Ribbed knit cuff, then a rolled canvas sleeve.
  const A = [0.054, -0.014, 0.085], B = [0.085, -0.075, 0.42], ax = B.map((v, i) => v - A[i]), L2 = ax.reduce((q, v) => q + v * v, 0);
  const T = (x, y, z) => ((x - A[0]) * ax[0] + (y - A[1]) * ax[1] + (z - A[2]) * ax[2]) / L2, R = (x, y, z, t) => hypot(x - A[0] - ax[0] * t, y - A[1] - ax[1] * t, z - A[2] - ax[2] * t);
  S.add((x, y, z) => { const t = T(x, y, z), r = R(x, y, z, clamp(t)); return max(r - 0.0315 - 0.0012 * sin(atan2(y - A[1] - ax[1] * t, x - A[0] - ax[0] * t) * 26), (t - 0.2) * 0.35, (-t - 0.02) * 0.35); }, { ...g, k: 0.008 });
  S.add((x, y, z) => { const t = T(x, y, z), r = R(x, y, z, clamp(t)), a = atan2(y - A[1] - ax[1] * t, x - A[0] - ax[0] * t), roll = 0.0075 * step(0.27, 0.2, t) * step(0.13, 0.15, t), f = (sin(t * 34 + sin(a * 2 + 1) * 1.7 + noise(x * 30, y * 30, z * 20) * 2.4) * 0.5 + noise(x * 26, y * 26, z * 18)) * 0.0052; return max(abs(r - 0.045 - 0.016 * t - roll - f) - 0.0026, (0.135 - t) * 0.35, (t - 0.99) * 0.35) * 0.8; }, { mat: JK, k: 0.002 });
  S.displace = (x, y, z) => fbm(x * 120, y * 120, z * 120, 2) * 0.0007 + (abs(z) < 0.08 ? sin(y * 900) * 0.00018 : 0);
  S.paint = (st, x, y, z, a, b, c, ao, cav) => { const n = fbm(x * 40, y * 40, z * 40, 4); let m = mixMat(st, mat(0x2a2015, 0.98, 0, 1), clamp((1 - ao) * 0.9 + 0.25 + n * 0.9)); if (z < 0.1) m = mixMat(m, BLOOD, step(0.12, 0.42, fbm(x * 26 + 3, y * 26, z * 26, 4)) * 0.8); st.c = m.c.map((q) => q * (1 + clamp(cav) * 0.35)); st.r = m.r; };
  return { sculpt: S, min: [-0.06, -0.16, -0.07], max: [0.16, 0.08, 0.45], voxel: 0.0011, tris: 22000, aoRadius: 0.05, cavity: 0.003, normalWeight: 0.2 };
}
function shovel() {
  const S = new Sculpt(), out = [[-0.078, 0], [-0.084, 0.03], [-0.088, 0.13], [-0.08, 0.2], [-0.052, 0.255], [0, 0.285], [0.052, 0.255], [0.08, 0.2], [0.088, 0.13], [0.084, 0.03], [0.078, 0]], P = polygon(out), y0 = 0.36;
  S.add((x, y, z) => { const Y = y - y0, p = P(x, Y), bow = (x * x * 3.2 - 0.011 * step(0, 0.28, Y) + 0.018 * (Y - 0.1) * (Y - 0.1)) + noise(x * 20, Y * 20, 1) * 0.0012, th = 0.0032 - 0.0024 * step(-0.02, 0, p) + 0.0032 * step(0.012, 0.003, abs(x)) * step(0.2, 0.05, Y); return max(p + noise(x * 55, Y * 55, 3) * 0.0015, abs(z - bow) - th) * 0.85; }, { mat: STEEL })
    .add(cone([0, 0.24, 0], [0, 0.4, 0.004], 0.0205, 0.0165), { mat: PAINT, k: 0.006 }).add(cylinder(0, 0.348, 0, 0.0235, 0.012, 0.003), { mat: PAINT, k: 0.003 }).add(cylinder(0.0, 0.31, 0.0, 0.007, 0.032, 0.002, 'x'), { mat: STEEL, k: 0.001 }).add(sphere(0.032, 0.31, 0, 0.0095), { mat: STEEL, k: 0.001 })
    .add(tube([[0, 0.25, 0], [0.001, 0.1, 0.001], [0, -0.05, 0], [0, -0.2, 0]], [0.0165, 0.0155, 0.0165, 0.0185]), { mat: WOOD, k: 0.001 }).add(ellipsoid(0, -0.205, 0, 0.024, 0.02, 0.02), { mat: WOOD, k: 0.01 });
  for (let i = 0; i < 5; i++) S.add((x, y, z) => hypot(hypot(x, z) - 0.0172, (y + 0.06 + i * 0.0052 + atan2(z, x) * 0.0008) * 1) - 0.0026, { mat: mat(0x6e5c3c, 0.95, 0, 1), k: 0.0006 });
  S.displace = (x, y, z) => fbm(x * 90, y * 40, z * 90, 3) * 0.0006;
  S.paint = (st, x, y, z, a, b, c, ao, cav) => { const n = fbm(x * 22, y * 22, z * 22, 5); if (st.m > 0.5 || st.c[1] > st.c[0]) { const e = y > y0 ? P(x, y - y0) : -1, edge = step(-0.018, -0.004, e); let m = mixMat(st, RUST, step(-0.08, 0.2, n) * 0.85 * (1 - edge * 0.9)); m = mixMat(m, mat(0xa8aaa4, 0.24, 0.95, 3), edge * step(0.05, 0.12, y - y0) * 0.9 + clamp(cav) * 0.4); m = mixMat(m, mat(0x3a2c1c, 0.98, 0, 2), step(0.1, 0.4, fbm(x * 12 + 3, y * 12, z * 12, 4)) * 0.55); if (y > y0 + 0.12) m = mixMat(m, mat(0x1e0403, 0.45, 0.1, 3), step(0.15, 0.35, fbm(x * 17 + 9, y * 9, z * 17, 4)) * 0.7); Object.assign(st, { c: m.c, r: m.r, m: m.m, d: 3 }); } else { const g = sin((x * 1.3 + z) * 900 + n * 6) * 0.12; const m = mixMat(st, mat(0x1c120a, 0.75, 0, 2), clamp(0.3 + n * 0.8 + g)); st.c = m.c; st.r = m.r; } };
  return { sculpt: S, min: [-0.1, -0.24, -0.04], max: [0.1, 0.66, 0.06], voxel: 0.0012, tris: 16000, aoRadius: 0.05, cavity: 0.003 };
}
function flare() {
  const S = new Sculpt(); S.add((x, y, z) => { const r = hypot(x, z); return max(r - 0.0165 - 0.0006 * sin(atan2(z, x) * 3 + y * 60), abs(y - 0.05) - 0.13) * 0.9; }, { mat: mat(0x5c1410, 0.8, 0, 1) }).add(cylinder(0, 0.185, 0, 0.0185, 0.012, 0.003), { mat: STEEL, k: 0.001 }).add(cylinder(0, -0.08, 0, 0.0178, 0.01, 0.003), { mat: STEEL, k: 0.001 }).add(tube([[0, 0.195, 0], [0.006, 0.215, 0.002], [0.002, 0.228, 0.006]], 0.0022), { mat: COT, k: 0.001 });
  S.paint = (st, x, y, z, a, b, c, ao) => { const n = fbm(x * 60, y * 30, z * 60, 4), lab = step(0.045, 0.043, abs(y - 0.06)) * (z > -0.004 ? 1 : 0); let m = mixMat(st, mat(0xa08c5c, 0.9, 0, 1), lab * 0.6); if (lab > 0.5 && sin(y * 420) > 0.35 && abs(x) < 0.009) m = mixMat(m, mat(0x1a0e08, 0.9, 0, 1), 0.8); m = mixMat(m, mat(0x1a120b, 0.95, 0, 2), clamp(0.2 + n + (1 - ao))); st.c = m.c; };
  return { sculpt: S, min: [-0.03, -0.1, -0.03], max: [0.03, 0.24, 0.03], voxel: 0.0009, tris: 5000, aoRadius: 0.03, cavity: 0.002 };
}
export default (v) => ({ fist, shovel, flare })[v]();
