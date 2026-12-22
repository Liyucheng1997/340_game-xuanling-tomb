import { Sculpt, ellipsoid, tube, box, cone, sphere, curve, xf, mat, mixMat, mix, fbm, noise, ridged, worley, clamp, step, abs, max, min, hypot, sqrt, sin, cos, floor, smin, smax } from '../sdf.mjs';
import { cranium, mandible } from './_skull.mjs';

// Shared undead anatomy. Rest pose: standing, arms ~20° out, facing -z.
export const J = {
  hips: [0, 0.95, 0], spine: [0, 1.04, 0.015], chest: [0, 1.24, 0.03], neck: [0, 1.49, 0.03], head: [0, 1.595, 0.01],
  shoulder: [0.178, 1.435, 0.025], elbow: [0.283, 1.155, 0.045], hand: [0.362, 0.905, 0.005], hip: [0.092, 0.93, 0.0], knee: [0.108, 0.505, -0.012], foot: [0.115, 0.085, 0.035],
};
const E = (p, q) => p.map((v, i) => mix(v, q[i], 0.92));
export function bones() {
  const B = [{ name: 'hips', pos: J.hips, end: [0, 1.0, 0.01] }, { name: 'spine', parent: 'hips', pos: J.spine, end: [0, 1.2, 0.03] }, { name: 'chest', parent: 'spine', pos: J.chest, end: [0, 1.46, 0.03] }, { name: 'neck', parent: 'chest', pos: J.neck, end: [0, 1.57, 0.02] }, { name: 'head', parent: 'neck', pos: J.head, end: [0, 1.7, 0] }];
  for (const [s, g] of [['L', 1], ['R', -1]]) {
    const m = (p) => [p[0] * g, p[1], p[2]];
    B.push({ name: 'shoulder' + s, parent: 'chest', pos: m(J.shoulder), end: m(E(J.shoulder, J.elbow)) }, { name: 'elbow' + s, parent: 'shoulder' + s, pos: m(J.elbow), end: m(E(J.elbow, J.hand)) }, { name: 'hand' + s, parent: 'elbow' + s, pos: m(J.hand), end: m([0.385, 0.83, -0.01]) }, { name: 'fingers' + s, parent: 'hand' + s, pos: m([0.386, 0.822, -0.013]), end: m([0.4, 0.72, -0.03]) },
      { name: 'hip' + s, parent: 'hips', pos: m(J.hip), end: m(E(J.hip, J.knee)) }, { name: 'knee' + s, parent: 'hip' + s, pos: m(J.knee), end: m(E(J.knee, J.foot)) }, { name: 'foot' + s, parent: 'knee' + s, pos: m(J.foot), end: m([0.12, 0.03, -0.12]) });
  }
  return B;
}
export const HEADBONES = [{ name: 'head', pos: [0, 0, 0], end: [0, 0.1, 0] }, { name: 'jaw', parent: 'head', pos: [0, 0.018, 0.0], end: [0, -0.05, -0.08] }];

export const MUS = mat(0x5e1410, 0.42, 0, 0), MUSD = mat(0x2c0806, 0.38, 0, 0), TEN = mat(0xa58468, 0.45, 0, 0), FAT = mat(0x86652f, 0.5, 0, 0), CLOT = mat(0x120202, 0.22, 0, 0), RIB = mat(0x9a7f5c, 0.5, 0, 2), NAIL = mat(0x1c140d, 0.35, 0, 2);

// Fusiform or strap muscle along a path, with fibre grooves and tendinous ends.
export function muscle(pts, r, { n = null, s = 1, seg = 5, fib = 0.0009, freq = 900, belly = null } = {}) {
  const c = pts.length > 2 ? curve(pts, seg) : pts, N = c.length, R = Array.isArray(r) ? r : [r * 0.35, r, r * 0.85, r * 0.3];
  const X = new Float64Array(N * 3), rad = new Float64Array(N); let nx = 0, ny = 0, nz = 1; if (n) { const l = hypot(...n); nx = n[0] / l; ny = n[1] / l; nz = n[2] / l; }
  const NN = new Float64Array(N * 3); // per-segment flattening normal, kept perpendicular to the segment
  for (let i = 0; i < N - 1; i++) { const d = [0, 1, 2].map((q) => c[i + 1][q] - c[i][q]), L = hypot(...d) || 1, t = (d[0] * nx + d[1] * ny + d[2] * nz) / L, m = [nx - d[0] / L * t, ny - d[1] / L * t, nz - d[2] / L * t], ml = hypot(...m) || 1; for (let q = 0; q < 3; q++) NN[i * 3 + q] = m[q] / ml; }
  c.forEach((p, i) => { X.set(p, i * 3); const u = i / (N - 1) * (R.length - 1), k = min(floor(u), R.length - 2), f = u - k; rad[i] = mix(R[k], R[k + 1], f * f * (3 - 2 * f)); });
  const f = (x, y, z) => {
    let best = 1e9;
    for (let i = 0; i < N - 1; i++) {
      const a = i * 3, nx = NN[a], ny = NN[a + 1], nz = NN[a + 2], bx = X[a + 3] - X[a], by = X[a + 4] - X[a + 1], bz = X[a + 5] - X[a + 2], px = x - X[a], py = y - X[a + 1], pz = z - X[a + 2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
      let qx = px - bx * h, qy = py - by * h, qz = pz - bz * h; const t = qx * nx + qy * ny + qz * nz;
      const R1 = rad[i] + (rad[i + 1] - rad[i]) * h; let d;
      if (s < 1) { const e = t / s - t; const dd = hypot(qx + nx * e, qy + ny * e, qz + nz * e); d = (dd - R1) * mix(1, s, clamp(abs(t) / (dd * s + 1e-6))); } else d = sqrt(qx * qx + qy * qy + qz * qz) - R1;
      if (d < best) { best = d; f.t = (i + h) / (N - 1); if (abs(d) < 0.01) { const L = hypot(bx, by, bz), ux = (by * nz - bz * ny) / L, uy = (bz * nx - bx * nz) / L, uz = (bx * ny - by * nx) / L; f.w = qx * ux + qy * uy + qz * uz; f.v = t; } }
    }
    if (abs(best) < 0.01 && fib) { const w = (f.w + f.v * 0.6) * freq + noise(x * 40, y * 40, z * 40) * 1.6; f.g = sin(w) * 0.6 + sin(w * 0.37 + 1.7) * 0.4; best -= f.g * fib; }
    return best;
  };
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; c.forEach((p, i) => { for (let q = 0; q < 3; q++) { lo[q] = min(lo[q], p[q] - rad[i]); hi[q] = max(hi[q], p[q] + rad[i]); } });
  f.bound = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 0.002];
  return f;
}
export const flesh = (ten = 0.16, base = MUS) => (x, y, z, f) => { const t = f.t ?? 0.5, e = clamp(1 - min(t, 1 - t) / ten), n = fbm(x * 30, y * 30, z * 30, 3); let m = mixMat(base, MUSD, clamp(0.35 - (f.g || 0) * 0.35 + n * 0.8)); return e > 0 ? mixMat(m, TEN, e * 0.75) : m; };

// Hand built from the wrist down; claws optional.
export function hand(S, { skin = null, thick = 1, claw = 0.045, rig = ['hand*', 'fingers*'] } = {}) {
  const W = J.hand, dn = [0.024, -0.082, -0.018]; const P = (u, side, out) => [W[0] + dn[0] * u + out * 0.95, W[1] + dn[1] * u, W[2] + dn[2] * u + side];
  const M = skin || flesh(0.25, MUS), tm = skin || TEN;
  S.add(muscle([P(-0.2, 0, 0), P(0.4, -0.004, 0), P(1.0, -0.004, 0)], [0.02 * thick, 0.029 * thick, 0.034 * thick], { n: [1, 0.25, 0], s: 0.42, freq: 700 }), { mat: M, rig: ['hand*'], sym: 1, k: 0.012 });
  for (let i = 0; i < 4; i++) {
    const side = -0.034 + i * 0.0215, L = [0.043, 0.047, 0.045, 0.036][i], k0 = P(1.02, side, 0.002), sp = (i - 1.5) * 0.006, r = 0.0072 * thick;
    const k1 = [k0[0] + 0.012, k0[1] - L, k0[2] + sp - 0.008], k2 = [k1[0] + 0.001, k1[1] - L * 0.72, k1[2] + sp * 0.6 - 0.016], k3 = [k2[0] - 0.006, k2[1] - L * 0.5, k2[2] + sp * 0.3 - 0.016];
    S.add(tube([P(0.15, side * 0.55, 0.012), P(0.6, side * 0.85, 0.014), [k0[0] + 0.006, k0[1], k0[2]]], [0.004, 0.0042, 0.006]), { mat: tm, rig: ['hand*'], sym: 1, k: 0.006 });
    S.add(tube([k0, [mix(k0[0], k1[0], 0.5), mix(k0[1], k1[1], 0.5), mix(k0[2], k1[2], 0.5)], k1, [mix(k1[0], k2[0], 0.5), mix(k1[1], k2[1], 0.5), mix(k1[2], k2[2], 0.5)], k2, k3], [r * 1.25, r * 0.92, r * 1.2, r * 0.82, r * 1.02, r * 0.75], { n: 3 }), { mat: M, rig, sym: 1, k: 0.004 });
    const c1 = [k3[0] - claw * 0.2, k3[1] - claw * 0.72, k3[2] - claw * 0.62];
    S.add(tube([[mix(k2[0], k3[0], 0.6) + 0.004, mix(k2[1], k3[1], 0.6), mix(k2[2], k3[2], 0.6)], [k3[0] + 0.002, k3[1] - claw * 0.3, k3[2] - claw * 0.15], c1], [0.0052, 0.0042, 0.0008], { n: 4 }), { mat: NAIL, rig: ['fingers*'], sym: 1, k: 0.0015 });
  }
  // Thumb.
  const a = P(0.15, -0.026, -0.004), b = P(0.72, -0.056, -0.01), c = P(1.15, -0.066, -0.012), d = P(1.5, -0.068, -0.014);
  S.add(tube([a, b, c, d], [0.012 * thick, 0.0095 * thick, 0.009 * thick, 0.0065 * thick], { n: 4 }), { mat: M, rig: ['hand*'], sym: 1, k: 0.01 });
  S.add(tube([P(1.4, -0.069, -0.012), P(1.75, -0.071, -0.016), P(2.0, -0.07, -0.026)], [0.0056, 0.0044, 0.0008], { n: 4 }), { mat: NAIL, rig: ['hand*'], sym: 1, k: 0.0015 });
}
export function foot(S, { skin = null, thick = 1 } = {}) {
  const M = skin || flesh(0.3, MUS), F = J.foot, o = { mat: M, rig: ['foot*'], sym: 1 };
  S.add(ellipsoid(F[0], 0.03, 0.055, 0.021 * thick, 0.028, 0.026), { ...o, k: 0.035, b: [F[0], 0.03, 0.055, 0.05] });
  S.add(muscle([[F[0], 0.075, 0.03], [F[0] + 0.002, 0.052, -0.04], [F[0] + 0.004, 0.026, -0.105]], [0.032 * thick, 0.032 * thick, 0.034 * thick], { n: [0, 1, 0.35], s: 0.62, freq: 700 }), { ...o, k: 0.03 });
  for (let i = 0; i < 5; i++) {
    const x = F[0] - 0.032 + i * 0.0165, L = 0.05 - i * 0.006, z = -0.112 + abs(i - 0.8) * 0.007, r = (i ? 0.0085 : 0.0125) * thick;
    S.add(tube([[F[0] + (x - F[0]) * 0.4, 0.062, -0.01], [x, 0.044, z + 0.03]], [0.004, 0.0045]), { ...o, mat: skin || TEN, k: 0.006 });
    S.add(tube([[x, 0.024, z + 0.02], [x + (i - 2) * 0.002, 0.024, z - L * 0.4], [x + (i - 2) * 0.004, 0.012, z - L * 0.9]], [r * 1.1, r, r * 0.8], { n: 4 }), { ...o, k: 0.008 });
    S.add(tube([[x + (i - 2) * 0.004, 0.018, z - L * 0.85], [x + (i - 2) * 0.005, 0.01, z - L * 1.25]], [r * 0.62, 0.0015]), { ...o, mat: NAIL, k: 0.0015 });
  }
}
// Ribs as real curved bones; `from`..`to` rib indices, side = 0 both / 1 left only.
export function ribs(S, { from = 0, to = 10, m = RIB, r = 0.0062, grow = 0, side = 0, k = 0.002 } = {}) {
  for (let i = from; i < to; i++) {
    const t = i / 11, w = (0.075 + 0.066 * sin(min(1, t * 1.55 + 0.25) * 1.57) - max(0, t - 0.7) * 0.08) + grow, dp = 0.082 + 0.022 * sin(min(1, t * 1.6) * 1.57) + grow, y0 = 1.47 - i * 0.0285, drop = 0.035 + 0.055 * t, stop = i < 7 ? 1 : 1 - (i - 6) * 0.13, pts = [];
    for (let q = 0; q <= 9; q++) { const a = q / 9 * stop * 2.95, y = y0 - drop * (1 - cos(a)) * 0.62 + (a > 2.2 ? (a - 2.2) * 0.022 : 0); pts.push([0.012 + sin(a) * w, y, 0.035 + cos(a) * dp - 0.008]); }
    S.add(tube(pts, [r * 1.05, r, r * 1.05, r], { n: 3 }), { mat: m, rig: ['chest', 'spine'], sym: side ? 0 : 1, k });
  }
}
