import { Sculpt, ellipsoid, sphere, tube, box, curve, fbm, noise, clamp, step, mix, abs, max, min, hypot, sin, cos, atan2, sqrt, floor, PI, TAU, smin, smax } from '../sdf.mjs';
import { line2, raster, volute, leiwen, lock, cracks, spall, spline1, hexc, tintTo, tagOf } from './_stonekit.mjs';
import { T, STONE, DRAGON, BASE, CLAW, FIN, MANE, NECK, NECK_R, serpent, dragonPaint } from './_dragon.mjs';
// Coiling-dragon column, 8 m. The dragon descends from the capital, turns at the foot and rears toward -z; its head is `dragonhead`.
const RS = 0.262, C = (th, y, r) => [sin(th) * r, y, -cos(th) * r];
const RC = (y) => RS + 0.012 * step(4, 0.6, y) - 0.012 * step(4, 7.3, y);
function path() {
  const P = []; for (let i = 0; i <= 96; i++) { const th = mix(-17.6, 0.85, i / 96), y = 1.6 - 2.0 * th / TAU; P.push([th, y + 0.09 * sin(th * 2.3), 0.325 + 0.02 * sin(th * 3.1) - 0.05 * step(12, 0, i)]); }
  const k = [[1.3, 1.18, 0.335], [1.72, 1.33, 0.335], [1.85, 1.68, 0.335], [1.55, 2.02, 0.335], [1.08, 2.26, 0.34], [0.62, 2.44, 0.375], [0.27, 2.55, 0.445]]; for (const q of k) P.push(q);
  const X = P.map(([th, y, r]) => C(th, y, r)); X.push(NECK.slice(), [NECK[0], NECK[1] + 0.004, NECK[2] - 0.03]);
  return [...X.slice(0, 96), ...curve(X.slice(96), 5)];
}
const PTH = path(), LEN = PTH.length, RAD = PTH.map((_, i) => { const t = i / (LEN - 1); return t < 0.4 ? mix(0.025, 0.128, step(-0.12, 0.4, t)) - 0.0 : mix(0.128, NECK_R, step(0.8, 1, t)) + 0.016 * sin(clamp((t - 0.4) / 0.6) * PI); });
// Low cloud relief on the shaft (u = arc, wraps once per turn).
const CIRC = TAU * 0.3, cloudArt = (() => {
  const L = [], add = (u, v, r, a, d) => { for (const k of [-CIRC, 0, CIRC]) L.push(line2([[u + k - 1.1 * d * r * 3, v - r * 0.9], [u + k - d * r * 1.7, v - r * 1.05], ...volute(u + k, v, r, 1.4, -PI / 2, d, 0.2)], [0.004, 0.02, 0.021, 0.015], 1)); };
  for (const [u, v, r, d] of [[-0.72, 0.22, 0.09, 1], [-0.27, 0.38, 0.075, -1], [0.21, 0.18, 0.095, 1], [0.66, 0.42, 0.08, -1], [-0.51, 0.72, 0.085, -1], [0.0, 0.85, 0.09, 1], [0.45, 0.8, 0.078, 1], [0.87, 0.95, 0.075, -1], [-0.25, 1.1, 0.06, 1], [-0.85, 1.12, 0.07, -1]]) add(u, v, r, 0, d);
  return raster((u, v) => { let d = 9; for (const f of L) for (const s of [-1.2, 0, 1.2]) d = min(d, f(u, v + s)); return d; }, -PI * 0.3, 0, PI * 0.3, 1.2, 0.006);
})();
const shaftArt = (x, y, z) => { if (y < 0.62 || y > 7.18) return 0; const v = ((y - 0.6) % 1.2 + 1.2) % 1.2; return step(0.01, -0.006, cloudArt(atan2(x, -z) * 0.3, v)); };
// Lotus petals: angular cell a -1..1, height t 0 (tip, bottom) .. 1.
const petal = (a, t) => { const w = sqrt(clamp(1 - ((0.42 - t) / 0.42) ** 2 * (t < 0.42 ? 1 : 0))) * (t < 0.42 ? 1 : 1 - 0.25 * (t - 0.42)), e = w - abs(a); if (e < 0) return 0; return step(0, 0.09, e) * (0.55 + 0.45 * step(0.28, 0.1, e)) + 0.35 * step(0.55, 0.1, hypot(a * 1.1, (t - 0.55) * 1.4)) + 0.3 * step(0.07, 0.03, abs(a)) * step(0.1, 0.3, t); };
const LW = line2(leiwen(0.045, 0.026), 0), lei = raster((u, v) => step(0.0095, 0.004, LW((u < 0 ? -1 : 1) * (abs(u) - 0.0555) * (u < 0 ? -1 : 1), v)), -0.111, -0.06, 0.111, 0.06, 0.003, true);
export default () => {
  const S = new Sculpt(), body = serpent(PTH, RAD, ([x, y, z]) => { const l = hypot(x, z) || 1; return y > 2.5 && z < -0.4 ? [x / l * 0.2, 1, 0] : [x / l, 0.12, z / l]; });
  const lath = spline1([[0.15, 0.545], [0.2, 0.55], [0.27, 0.51], [0.35, 0.44], [0.42, 0.37], [0.46, 0.335]]);
  // Plinth, overturned lotus, beads.
  S.add((x, y, z) => box(0, 0.075, 0, 0.6, 0.078, 0.6, 0.012)(x, y, z) + 0.008 * step(0.015, 0.006, abs(max(abs(x), abs(z)) - 0.575)) * step(0.13, 0.15, y), { mat: BASE })
    .add((x, y, z) => { const r = hypot(x, z), a = atan2(z, x), t = clamp((y - 0.16) / 0.28), n = 12, c1 = a / TAU * n, a1 = (c1 - Math.round(c1)) * 2.05, c2 = c1 + 0.5, a2 = (c2 - Math.round(c2)) * 2.05; const p = max(petal(a1, t), petal(a2, t * 0.92 + 0.0) * 0.45); const R = lath(clamp(y, 0.15, 0.46)); return max((r - R - p * 0.032 * step(0.46, 0.4, y)) * 0.62, abs(y - 0.3) - 0.16); }, { mat: BASE, k: 0.01 })
    .add((x, y, z) => { const r = hypot(x, z), a = atan2(z, x), c = a / TAU * 34, b = (c - Math.round(c)) * TAU / 34 * 0.335; return min(hypot(r - 0.312, b, y - 0.492) - 0.029, hypot(r - 0.31, max(0, abs(y - 0.545) - 0.012)) - 0.02) * 0.9; }, { mat: BASE, k: 0.006 });
  // Shaft.
  S.add((x, y, z) => max(hypot(x, z) - RC(y) - shaftArt(x, y, z) * 0.019, abs(y - 3.95) - 3.5) * 0.9, { mat: STONE, k: 0.01 });
  // Capital: rope ring, curved flare, square cap block with thunder scroll.
  S.add((x, y, z) => { const r = hypot(x, z), a = atan2(z, x); return (hypot(r - 0.285, (y - 7.28) * 0.9) - 0.034 - 0.006 * cos(a * 22 + (y - 7.28) * 60)) * 0.8; }, { mat: BASE, k: 0.008 })
    .add((x, y, z) => { const t = clamp((y - 7.34) / 0.34), h = mix(0.3, 0.5, t * t * (1.6 - 0.6 * t)), q = max(abs(x), abs(z)), rr = mix(hypot(x, z), q + max(0, min(abs(x), abs(z)) - h + 0.05) * 0.4, step(0, 0.5, t)); return max((rr - h) * 0.72, abs(y - 7.52) - 0.18); }, { mat: BASE, k: 0.012 })
    .add((x, y, z) => { const q = abs(x) > abs(z) ? z : x, v = y - 7.845, g = abs(v) < 0.06 && abs(q) < 0.45 ? lei(q, v) : 0; return box(0, 7.845, 0, 0.515, 0.155, 0.515, 0.014)(x, y, z) * 0.95 - (abs(y - 7.845) < 0.13 ? g * 0.012 : 0); }, { mat: BASE, k: 0.004 });
  // Dragon.
  S.add(body, { mat: (x, y, z) => { body(x, y, z); return body.fin ? FIN : DRAGON; }, k: 0.012 });
  // Flame tail tip.
  for (const [dt, dy, l] of [[-0.35, 0.28, 0.034], [-0.6, 0.1, 0.04], [-0.42, -0.1, 0.032]]) S.add(lock([C(-17.5, 7.13, 0.29), C(-17.5 + dt * 0.5, 7.13 + dy * 0.4, 0.31), C(-17.5 + dt, 7.13 + dy * 0.8, 0.3), C(-17.5 + dt * 1.1, 7.13 + dy * 1.1 + 0.05, 0.3)], l, C(-17.7, 0, 1), 0.5, [0.8, 1, 0.8, 0.1], 3, 0.006), { mat: MANE, k: 0.01 });
  // Legs clinging to the shaft. [shoulder θ,y] [elbow] [wrist] claw direction dθ,dy
  const leg = (a, b, c, dir, s = 1) => {
    const r0 = 0.33, p = [C(a[0], a[1], r0), C(b[0], b[1], 0.39), C(c[0], c[1], 0.325)];
    const lp = curve(p, 9), lr = lp.map((_, i) => { const t = i / (lp.length - 1); return s * (t < 0.5 ? mix(0.1, 0.07, t * 2) : mix(0.07, 0.052, t * 2 - 1)); }), lg = serpent(lp, lr, ([x, , z]) => [x, 0.05, z], { around: 7, depth: 0.013, fin: -0.06 }); S.add(lg, { mat: DRAGON, k: 0.02, b: tube(p, 0.13).bound }).add(ellipsoid(...C(a[0], a[1], 0.36), 0.085 * s, 0.095 * s, 0.08 * s), { mat: DRAGON, k: 0.03, b: [...C(a[0], a[1], 0.36), 0.12] });
    // elbow flames
    for (const [k, l] of [[0.0, 0.2], [0.05, 0.15]]) S.add(lock([p[1], C(b[0] - dir[0] * l * 1.1, b[1] + 0.05 + k, 0.375), C(b[0] - dir[0] * l * 2.0, b[1] + 0.16 + k, 0.33)], 0.032, C(b[0], 0, 1), 0.5, [0.9, 1, 0.1], 2, 0.005), { mat: MANE, k: 0.01 });
    const L = hypot(dir[0] * 0.3, dir[1]), dx = dir[0] * 0.3 / L, dy = dir[1] / L;
    S.add(ellipsoid(...C(c[0], c[1], 0.32), 0.064, 0.064, 0.056), { mat: DRAGON, k: 0.02, b: [...C(c[0], c[1], 0.32), 0.07] });
    for (const q of [-1.1, -0.36, 0.36, 1.1]) { const ca = cos(q * 0.62), sa = sin(q * 0.62), ux = dx * ca - dy * sa, uy = dx * sa + dy * ca, at = (l, r) => C(c[0] + ux * l / 0.3, c[1] + uy * l, r); S.add(tube([at(0.02, 0.325), at(0.075, 0.352), at(0.125, 0.318)], [0.034, 0.034, 0.027], { n: 4 }), { mat: DRAGON, k: 0.01 }).add(tube([at(0.115, 0.322), at(0.16, 0.335), at(0.205, 0.285)], [0.025, 0.018, 0.004], { n: 4 }), { mat: CLAW, k: 0.004 }); }
    const th = [c[0] - dx * 0.05 / 0.3, c[1] - dy * 0.05]; S.add(tube([C(...th, 0.33), C(th[0] - dx * 0.07 / 0.3, th[1] - dy * 0.06 - 0.01, 0.34), C(th[0] - dx * 0.13 / 0.3, th[1] - dy * 0.12 - 0.03, 0.285)], [0.03, 0.022, 0.004]), { mat: CLAW, k: 0.006 });
  };
  leg([0.75, 2.3], [0.05, 2.02], [-0.62, 2.16], [-1, 0.35]); leg([1.7, 1.42], [1.05, 1.72], [0.42, 1.86], [-1, 0.1], 0.95);
  leg([-6.1, 3.62], [-6.75, 3.95], [-7.05, 4.4], [-0.5, 1]); leg([-7.5, 4.0], [-7.2, 3.55], [-6.75, 3.1], [0.5, -1], 0.95);
  S.sub((x, y, z) => max(z - NECK[2] + 0.02, 2.2 - y), { k: 0.003 });
  // Losses.
  for (const [x, y, z, r] of [[0.6, 0.15, -0.6, 0.12], [-0.62, 0.08, 0.35, 0.09], [-0.52, 8.0, -0.5, 0.11], [0.5, 7.72, 0.42, 0.08], [-0.5, 0.24, -0.26, 0.07], [0.43, 5.32, 0.05, 0.05]]) S.sub((a, b, c) => ellipsoid(x, y, z, r, r * 0.8, r)(a, b, c) + noise(a * 18, b * 18, c * 18) * 0.02 + noise(a * 60, b * 60, c * 60) * 0.006, { k: 0.004, b: [x, y, z, r + 0.03] });
  S.displace = (x, y, z) => fbm(x * 8, y * 8, z * 8, 4) * 0.006 + cracks(x, y, z, 1.1, 0.022, 6) * 0.012 * step(0.0, 0.3, noise(x * 1.5, y * 1.1, z * 1.5 + 3)) + spall(x, y, z, 4.5, 0.86, 7) * 0.011;
  S.paint = dragonPaint({ art: (st, x, y, z, n, n2, t, keep) => { if (t === T.shaft) tintTo(st, hexc(0x5c231a), (1 - shaftArt(x, y, z)) * step(-0.05, 0.22, n + n2 * 0.4) * 0.5); if (t === T.base) tintTo(st, hexc(0x5c231a), step(0.1, 0.3, n + n2 * 0.4) * 0.35); } });
  return { sculpt: S, min: [-0.68, -0.03, -0.68], max: [0.68, 8.05, 0.68], voxel: 0.0085, tris: 80000, normalWeight: 0.4, aoRadius: 0.35, cavity: 0.018, lipschitz: 1.8, meta: { neck: NECK } };
};
