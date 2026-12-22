// Han many-branched lamp: Boshan foot ringed by a dragon, vine-wrapped shaft, six cloud-scroll arms, feathered man carrying the great pan.
import { Sculpt, ellipsoid, sphere, box, cone, tube, torus, xf, fbm, noise, clamp, mix, step, smin, smax, abs, max, min, hypot, sin, cos, pow, sqrt, atan2, PI, TAU } from '../sdf.mjs';
import { BRONZE, GOLD, SHELL, GREASE, patina, place, spin, turn, smoothProfile, leiwen, scales, frac, raster, stroke2, ridgeStroke, panchi } from './_bronze.mjs';
import { dragonHead, serpent, claw, kneeler, monkey, smallBird } from './_beasts.mjs';
const B = { mat: BRONZE }, Y = { mat: BRONZE, sym: 1 }, CHAR = { c: [0.05, 0.04, 0.03], r: 0.9, m: 0, d: 2 };
// Pan centred on the origin, outer rim radius r at y=+lip, filled with congealed tallow that ran over the edge.
export function pan(r, lip, seed = 0, ornate = false) {
  const S = new Sculpt(), t = turn(smoothProfile([[0, -lip * 1.5], [r * 0.35, -lip * 1.45], [r * 0.72, -lip * 1.05], [r * 0.93, -lip * 0.1], [r, lip * 0.86], [r * 0.985, lip], [r * 0.93, lip * 0.96], [r * 0.87, lip * 0.1], [r * 0.7, -lip * 0.55], [0, -lip * 0.8]], 4), r * 0.008);
  S.add((x, y, z) => { const d = t(x, y, z); if (!ornate || d > 0.01) return d; const rr = hypot(x, z); return rr > r * 0.72 && y < lip * 0.5 && y > -lip * 0.95 ? d - 0.0035 * leiwen(atan2(z, x) * r, y + lip, TAU * r / 56, 1.5) : d; }, B);
  S.add(torus(0, lip * 0.92, 0, r * 0.975, r * 0.028 + 0.0015), { ...B, k: 0.003 });
  const well = turn([[0, -lip * 0.95], [r * 0.7, -lip * 0.7], [r * 0.88, -lip * 0.02], [r * 0.95, lip * 0.9], [0, lip * 0.9]], r * 0.008);
  S.add((x, y, z) => { const q = hypot(x, z), w = noise(x / r * 2.4 + seed, 1, z / r * 2.4) * lip * 0.2; return max(y - lip * 0.38 - w + lip * 0.35 * Math.exp(-((q / r / 0.16) ** 2)) - lip * 0.3 * step(0.7, 0.9, q / r), well(x, y, z)) * 0.8; }, { mat: (x, y, z) => { const q = hypot(x, z) / r, k = step(0.42, 0.06, q + noise(x / r * 5 + seed, 2, z / r * 5) * 0.16); return { c: GREASE.c.map((v, i) => mix(v * (0.82 + 0.35 * noise(x / r * 4, seed, z / r * 4)), CHAR.c[i], k)), r: mix(0.36, 0.75, k), m: 0, d: 0 }; }, k: 0.003 });
  for (let i = 0; i < 5; i++) { // runs of tallow following the outside of the pan
    const h = frac(sin(seed * 12.9 + i * 78.2) * 437.5), h2 = frac(h * 57.3), a = i * 1.25 + h * 1.3 + seed, w = r * 0.022 + 0.0016 + 0.0022 * h2, n = 3 + Math.round(h * 2.4);
    const path = [[0.86, 0.5], [0.97, 1.03], [1.02, 0.75], [1.0, 0.2], [0.965, -0.25], [0.86, -0.75], [0.8, -1.1]].slice(0, n).map(([q, v], k) => { const b = a + (k - 2) * 0.03 * (h2 - 0.5) / (r + 0.2); return [cos(b) * r * q, lip * v, sin(b) * r * q]; });
    S.add(tube(path, path.map((_, k) => (k === path.length - 1 ? w * 1.25 : k < 2 ? w * 1.5 : w * (0.75 + 0.3 * sin(k * 2 + h * 9))))), { mat: (x, y, z) => ({ c: GREASE.c.map((v) => v * (0.75 + 0.4 * noise(x * 90, y * 90, z * 90))), r: 0.4, m: 0, d: 0 }), k: 0.007 });
  }
  S.add(cone([0, -lip * 0.5, 0], [0, lip * 1.7, 0], r * 0.05 + 0.002, r * 0.014 + 0.001), { ...B, k: 0.003 }).add(tube([[0, lip * 0.3, 0], [0.006, lip * 0.9, 0.004], [0.014, lip * 1.25, 0.01]], [r * 0.05, r * 0.03 + 0.001, r * 0.02]), { mat: CHAR, k: 0.003 });
  return S;
}
const flatTube = (pts, r, t) => { const f = tube(pts, r, { n: 7 }), g = (x, y, z) => smax(f(x, y, z), abs(x) - t, 0.006); g.bound = f.bound; return g; };
function arm(R, y, seed) { // outward -z, world heights
  const S = new Sculpt(), P = [[0, y - 0.3, -0.02], [0, y - 0.35, -R * 0.24], [0, y - 0.25, -R * 0.5], [0, y - 0.2, -R * 0.74], [0, y - 0.13, -R * 0.93], [0, y - 0.03, -R]];
  const t = tube(P, [0.024, 0.021, 0.019, 0.018, 0.018, 0.026], { n: 7 }); const f = (x, yy, z) => { const d = t(x, yy, z); return d < 0.02 ? d - 0.0035 * step(0.5, 0.95, sin(t.t * 48)) : d; }; f.bound = t.bound; S.add(f, B);
  // Flame-cloud scrolls growing from the arm.
  const c = (p, r) => S.add(flatTube(p, r, 0.0085), { ...B, k: 0.012 }), q = (o, u) => [0, y - 0.3 + u, -R * o];
  c([q(0.12, -0.03), q(0.16, -0.14), q(0.32, -0.18), q(0.42, -0.1), q(0.33, -0.05), q(0.27, -0.09)], [0.018, 0.02, 0.019, 0.015, 0.011, 0.005]);
  c([q(0.45, 0.02), q(0.58, -0.06), q(0.72, -0.03), q(0.71, 0.04), q(0.63, 0.03)], [0.014, 0.017, 0.015, 0.011, 0.005]);
  c([q(0.3, 0.0), q(0.28, 0.1), q(0.4, 0.19), q(0.5, 0.15), q(0.45, 0.1), q(0.4, 0.12)], [0.016, 0.02, 0.018, 0.013, 0.01, 0.005]);
  c([q(0.36, 0.17), q(0.38, 0.25), q(0.46, 0.29)], [0.012, 0.012, 0.004]);
  c([q(0.78, 0.13), q(0.72, 0.2), q(0.62, 0.2), q(0.62, 0.15)], [0.012, 0.013, 0.01, 0.004]);
  c([q(0.84, 0.13), q(0.92, 0.06), q(1.02, 0.08), q(1.0, 0.13)], [0.012, 0.013, 0.01, 0.004]);
  // Calyx and pan.
  const pe = new Sculpt(); pe.add(tube([[0, -0.055, -0.01], [0, -0.045, -0.045], [0, -0.012, -0.08], [0, -0.005, -0.1]], [0.014, 0.017, 0.012, 0.004]), B);
  S.add(place(spin(pe, 6), { pos: [0, y - 0.005, -R] }), { k: 0.008, b: [0, y - 0.03, -R, 0.12] });
  S.add(place(pan(0.125, 0.026, seed), { pos: [0, y, -R] }), { k: 0.006, b: [0, y, -R, 0.17] });
  // Leaf-shaped thumb plate on the pan.
  S.add(flatTube([[0, y + 0.012, -R - 0.115], [0, y + 0.03, -R - 0.17], [0, y + 0.075, -R - 0.2], [0, y + 0.09, -R - 0.175]], [0.014, 0.018, 0.013, 0.004], 0.007), { ...B, k: 0.008 });
  return S;
}
export default () => {
  const S = new Sculpt();
  // Boshan foot: ranks of peaks round a flared base.
  const foot = turn([[0, 0], [0.43, 0], [0.432, 0.03], [0.41, 0.045], ...smoothProfile([[0.385, 0.05], [0.31, 0.08], [0.22, 0.125], [0.135, 0.2], [0.075, 0.3], [0.045, 0.4]], 4), [0, 0.4]], 0.003);
  S.add((x, y, z) => { const d = foot(x, y, z); if (d > 0.05) return d; const r = hypot(x, z), a = atan2(z, x); let h = 0; if (y > 0.05 && y < 0.34) h = 0.021 * scales(a / TAU * 13, (0.43 - r + y * 0.95) * 9.5 + 0.1, 0.3) * step(0.05, 0.07, y) * step(0.34, 0.28, y) * clamp(r * 5, 0.3, 1); else if (y <= 0.04 && r > 0.4) h = 0.004 * leiwen(a * 0.43, y, TAU * 0.43 / 84, 1.5) * step(0.006, 0.01, y) * step(0.036, 0.03, y); return (d - h) * 0.85; }, B);
  // Shaft, vines and knops.
  const knops = [[0.42, 0.03, 0.03], [0.9, 0.032, 0.035], [1.33, 0.034, 0.035], [1.86, 0.036, 0.035]];
  S.add((x, y, z) => { if (y < 0.3 || y > 1.98) return hypot(max(hypot(x, z) - 0.03, 0), max(0.33 - y, y - 1.95, 0)) + 0.004; const r = hypot(x, z), a = atan2(z, x); let R = 0.03 - 0.006 * (y / 2), n = 0; for (const [ky, w, h] of knops) { const q = (y - ky) / h; n = max(n, w * Math.exp(-q * q) * (1 + 0.16 * cos(a * 8)), 0.018 * step(0.008, 0.004, abs(abs(y - ky) - h * 1.9))); }
    const v = (k, s, w, h) => { const e = abs(frac(a / TAU * k + y * s) - 0.5) * R * TAU / k; return h * sqrt(max(0, 1 - (e / w) ** 2)); };
    return (r - R - max(n, v(2, 1.9, 0.0115, 0.011), v(1, -1.4, 0.009, 0.008))) * 0.75; }, { ...B, k: 0.012, b: [0, 1.14, 0, 0.88] });
  for (let i = 0; i < 13; i++) { const y = 0.52 + i * 0.108, a = i * 2.4; if (abs(y - 0.95) < 0.05 || abs(y - 1.35) < 0.05) continue; const c = cos(a), s = sin(a); S.add(tube([[c * 0.028, y, s * 0.028], [c * 0.07, y + 0.022, s * 0.07], [c * 0.098, y + 0.07, s * 0.098], [c * 0.078, y + 0.088, s * 0.078], [c * 0.066, y + 0.066, s * 0.066]], [0.01, 0.0135, 0.011, 0.008, 0.004]), { ...B, k: 0.008 }); }
  // Arms, in world order i = 0..5 (a = i/6 turn, x = cos, z = sin).
  for (let i = 0; i < 6; i++) { const R = 0.62 + (i % 2) * 0.12, y = 1.25 + (i % 2) * 0.4, a = i / 6 * TAU; S.add(place(arm(R, y, i * 1.3 + 0.4), { rot: [0, -(a + PI / 2), 0] }), { k: 0.012, b: [cos(a) * R * 0.52, y - 0.17, sin(a) * R * 0.52, R * 0.52 + 0.3] }); }
  // Dragon round the foot, rearing at the front.
  const pts = []; for (let i = 0; i <= 14; i++) { const t = i / 14, a = -TAU * 1.3 * (1 - t) + 0.75; pts.push([sin(a) * mix(0.2, 0.33, step(0, 0.5, t)), mix(0.24, 0.115, step(0, 0.4, t)) + 0.012 * sin(i * 1.7), -cos(a) * mix(0.2, 0.33, step(0, 0.5, t))]); }
  pts.push([0.16, 0.12, -0.42], [0.04, 0.16, -0.44], [0.0, 0.26, -0.39], [0, 0.35, -0.35], [0, 0.385, -0.37]);
  S.add(serpent(pts, [0.012, 0.028, 0.038, 0.043, 0.045, 0.044, 0.038, 0.034], { n: 5, cell: 0.032, around: 9, relief: 0.14, fin: 0.55, ref: (p) => { const nk = step(-0.37, -0.42, p[2]) * step(0.1, -0.02, abs(p[0]) - 0.05); return [p[0] * 1.5 * (1 - nk), 1 - nk * 0.4, p[2] * 1.5 * (1 - nk) + nk]; } }), { ...B, k: 0.008 });
  S.add(place(dragonHead({ eye: GOLD }), { pos: [0, 0.405, -0.455], scale: 0.2, rot: [-0.05, 0, 0] }), { k: 0.012, b: [0, 0.42, -0.45, 0.24] });
  const cl = claw(); for (const [x, z, yaw] of [[0.24, -0.4, 0.3], [-0.14, -0.43, -0.2], [0.27, 0.27, 2.4], [-0.33, 0.15, -2.0]]) { S.add(place(cl, { pos: [x, 0.043, z], rot: [0, -yaw, 0], scale: 0.075 }), { k: 0.006, b: [x, 0.06, z, 0.13] }); S.add(tube([[x * 0.84, 0.12, z * 0.86], [x * 0.98 + 0.02, 0.14, z * 0.98], [x, 0.06, z]], [0.03, 0.022, 0.015]), { ...B, k: 0.012 }); }
  // Feathered man on a lotus stand holding the great pan.
  const lot = new Sculpt(); lot.add(tube([[0, 1.88, -0.03], [0, 1.9, -0.09], [0, 1.95, -0.135], [0, 1.955, -0.155]], [0.02, 0.028, 0.02, 0.006]), B);
  S.add(turn([[0, 1.88], [0.06, 1.89], [0.115, 1.935], [0.115, 1.95], [0, 1.95]], 0.002), { ...B, k: 0.012 }).add(spin(lot, 8), { k: 0.008, b: [0, 1.92, 0, 0.19] });
  S.add(place(kneeler({ wings: true, eye: GOLD, face: BRONZE, hand: [0.27, 0.97, 0.03], elbow: [0.34, 0.68, 0.02], head: 0.29 }), { pos: [0, 1.945, -0.01], scale: 0.4 }), { k: 0.008, b: [0, 2.13, 0, 0.3] });
  S.add(turn(smoothProfile([[0, 2.3], [0.05, 2.302], [0.1, 2.325], [0.145, 2.352], [0, 2.36]], 3), 0.002), { ...B, k: 0.012 });
  S.add(place(pan(0.3, 0.036, 7, true), { pos: [0, 2.384, 0] }), { k: 0.008, b: [0, 2.38, 0, 0.36] });
  // Monkeys under two arms, birds on the scrolls of three.
  const mk = monkey(), at = (i, o) => { const a = i / 6 * TAU, R = 0.62 + (i % 2) * 0.12; return [cos(a) * R * o, sin(a) * R * o, a]; };
  for (const [i, o, y, s, r] of [[4, 0.63, 0.9, 0.24, 0.6], [1, 0.6, 1.345, 0.22, -0.5], [2, 0.5, 0.965, 0.2, 2.2]]) { const [x, z] = at(i, o); S.add(place(mk, { pos: [x, y, z], rot: [0, r, 0], scale: s }), { k: 0.004, b: [x, y - s * 0.48, z, s * 0.62] }); }
  const bd = smallBird(); for (const [i, o, y, s] of [[5, 0.42, 1.655, 0.17], [3, 0.42, 1.655, 0.17], [0, 0.42, 1.255, 0.16], [4, 0.42, 1.255, 0.15]]) { const [x, z, a] = at(i, 0.46); S.add(place(bd, { pos: [x, y - 0.021, z], rot: [0, -(a + PI / 2), 0], scale: s }), { k: 0.004, b: [x, y + s * 0.42, z, s * 0.75] }); }
  patina(S, { seed: 33, size: 0.9, cover: 0.38, thick: 0.0016, blue: 0.3, gold: 0.7 });
  return { sculpt: S, min: [-1.0, -0.02, -1.0], max: [1.0, 2.5, 1.0], voxel: 0.0036, tris: 88000, aoRadius: 0.14, cavity: 0.006, meta: { pans: [...Array(6)].map((_, i) => { const a = i / 6 * TAU, R = 0.62 + (i % 2) * 0.12; return [+(cos(a) * R).toFixed(3), 1.28 + (i % 2) * 0.4, +(sin(a) * R).toFixed(3)]; }), main: [0, 2.42, 0] } };
};
