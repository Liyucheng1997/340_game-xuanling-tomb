import { Sculpt, ellipsoid, box, fbm, noise, ridged, rng, clamp, step, mix, abs, max, min, hypot, sin, cos, sqrt, PI, TAU, smax, mat, polygon } from '../sdf.mjs';
import { tagged, tagOf, line2, volute, cracks, spall, hexc, tintTo, gain, grime } from './_stonekit.mjs';
// Loose debris, each resting on y = 0: a = snapped cord-marked Han brick, b = fallen rock, c = shard of a carved lintel.
export const variants = ['a', 'b', 'c'];
const BRICK = tagged(mat(0x57595a, 0.9, 0, 2), 1), CORE = tagged(mat(0x6a5f52, 0.95, 0, 2), 2), ROCK = tagged(mat(0x5d5a53, 0.92, 0, 2), 1), SLAB = tagged(mat(0x5d5d55, 0.88, 0, 2), 1), RAW = tagged(mat(0x77736a, 0.95, 0, 2), 2);
const rough = (x, y, z, f, a) => fbm(x * f, y * f, z * f, 4) * a + ridged(x * f * 0.6 + 5, y * f * 0.6, z * f * 0.6, 3) * a * 0.6;
function common(S, seed, extra) {
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => { const t = tagOf(st), n = fbm(x * 14 + seed, y * 14, z * 14, 4), n2 = fbm(x * 50, y * 50, z * 50 + seed, 3); gain(st, 0.88 + n * 0.45 + n2 * 0.35); if (extra) extra(st, x, y, z, n, n2, t); grime(st, x * 1.4 + seed, y * 1.4, z * 1.4, nx, ny, nz, ao, cav, { wear: 0.14, soilK: 0.8, dustK: 0.65, streak: 0.12, soil: [0.17, 0.135, 0.095], dust: [0.38, 0.34, 0.27] }); tintTo(st, [0.16, 0.125, 0.09], step(0.06, 0.0, y + n * 0.05) * 0.6); };
}
function a() {
  const S = new Sculpt(), hx = 0.17, hy = 0.036, hz = 0.081;
  const cord = (x, z) => { const u = x * 0.82 + z * 0.57 + 0.004 * noise(x * 12, 0, z * 12), v = -x * 0.57 + z * 0.82; return 0.0044 * (0.5 + 0.5 * cos(u * 480)) * (0.8 + 0.2 * sin(v * 260 + Math.round(u * 480 / TAU) * 1.9)); };
  S.add((x, y, z) => { const d = box(0.02, hy, 0, hx, hy, hz, 0.007)(x, y, z); return d - (abs(z) < hz - 0.012 && y > 0.04 ? cord(x, z) * step(0.0, 0.25, 0.3 + noise(x * 14, 2, z * 14)) : 0); }, { mat: BRICK });
  // Snapped end and a lost lower corner.
  S.sub((x, y, z) => (x + 0.112 + z * 0.42 - (y - hy) * 0.5 + rough(x, y, z, 26, 0.022) + 0.012 * sin(z * 48)) * 0.75, { k: 0.0015, mat: CORE })
    .sub((x, y, z) => ellipsoid(0.185, 0.07, -0.075, 0.045, 0.034, 0.05)(x, y, z) + rough(x, y, z, 34, 0.012), { k: 0.0015, mat: CORE }).sub((x, y, z) => ellipsoid(0.06, 0.078, 0.088, 0.035, 0.016, 0.02)(x, y, z) + rough(x, y, z, 40, 0.008), { k: 0.0015, mat: CORE });
  S.displace = (x, y, z) => fbm(x * 25, y * 25, z * 25, 3) * 0.0013 + cracks(x, y, z, 3.4, 0.0025, 3) * 0.004; common(S, 1, (st, x, y, z, n, n2, t) => { if (t === 2) tintTo(st, [0.27, 0.27, 0.27], step(-0.1, 0.2, n) * 0.4); });
  return { sculpt: S, min: [-0.19, -0.01, -0.1], max: [0.21, 0.09, 0.1], voxel: 0.0016, tris: 6500, normalWeight: 0.5, aoRadius: 0.05, cavity: 0.0035 };
}
function b() {
  const S = new Sculpt(), r = rng(23), P = Array.from({ length: 13 }, (_, i) => { const a = r() * TAU, y = r() * 1.7 - 0.75, q = sqrt(max(0, 1 - y * y)); return [cos(a) * q, y, sin(a) * q, 0.118 + r() * 0.055]; });
  const C = [0, 0.125, 0];
  S.add((x, y, z) => { const px = x * 0.76, py = (y - C[1]) * 1.12, pz = z * 0.98; let d = hypot(px, py, pz) - 0.178; for (const [a, b2, c, h] of P) d = smax(d, px * a + py * b2 + pz * c - h, 0.003); return d + rough(x, y, z, 9, 0.013) - 0.007; }, { mat: ROCK });
  S.sub((x, y, z) => -(x * 0.5 + (y - 0.13) * 0.62 - z * 0.6 - 0.105 - 0.25 * ((x - 0.05) ** 2 + (z + 0.05) ** 2) + rough(x, y, z, 22, 0.007)), { k: 0.002, mat: RAW }).and((x, y) => -y, { k: 0.004 });
  // Bedding planes
  S.displace = (x, y, z) => { const u = (y + x * 0.22 + z * 0.1) * 42 + noise(x * 7, y * 7, z * 7) * 1.6; return fbm(x * 24, y * 24, z * 24, 4) * 0.0055 + 0.007 * (1 - sqrt(abs(sin(u * 0.5)))) ** 3 * step(-0.1, 0.3, noise(x * 5, y * 5, z * 5)) + cracks(x, y, z, 3.6, 0.004, 5) * 0.006; };
  common(S, 5); return { sculpt: S, min: [-0.27, -0.01, -0.22], max: [0.27, 0.32, 0.22], voxel: 0.0028, tris: 5000, aoRadius: 0.1, cavity: 0.006 };
}
function c() {
  const S = new Sculpt(), poly = polygon([[-0.21, -0.12], [-0.1, -0.165], [0.06, -0.15], [0.19, -0.165], [0.225, 0.02], [0.16, 0.09], [0.13, 0.16], [-0.17, 0.16]]);
  const L = [line2([[-0.17, -0.02], [-0.12, 0.01], ...volute(-0.055, -0.03, 0.055, 1.15, 2.2, -1, 0.25)], [0.004, 0.0125, 0.0115, 0.009], 1), line2([[0.0, -0.075], [0.05, -0.09], ...volute(0.105, -0.045, 0.045, 1.1, -2.2, 1, 0.25)], [0.004, 0.0105, 0.01, 0.008], 1), line2([[-0.06, 0.045], [0.02, 0.058], [0.09, 0.035], [0.15, 0.05]], [0.004, 0.014, 0.012, 0.003], 5)];
  const art = (x, z) => { let h = 0; for (const f of L) { const d = f(x, z); h = max(h, step(0.003, -0.003, d) - 0.5 * step(0.003, 0.001, abs(d + 0.007))); } if (z > 0.082) { const v = z - 0.118, u = x / 0.085, q = abs(u - Math.round(u)) * 2 + abs(v) / 0.022; h = abs(v) > 0.026 && abs(v) < 0.036 ? 1 : max(h * 0, step(1, 0.88, q) * (1 - 0.8 * step(0.55, 0.42, q))); } return h; };
  S.add((x, y, z) => { const e = poly(x, z) + (z > 0.15 ? 0 : rough(x, y, z, 16, 0.022) + (y - 0.05) * 0.35 * noise(x * 6, 1, z * 6)), t = max(y - 0.092 - art(x, z) * 0.011, -y + 0.006 + rough(x, 0, z, 12, 0.02)); return smax(e * 0.8, t, 0.002); }, { mat: (x, y, z) => (y > 0.082 || z > 0.152 ? SLAB : RAW) });
  S.sub((x, y, z) => ellipsoid(-0.19, 0.1, 0.02, 0.05, 0.03, 0.045)(x, y, z) + rough(x, y, z, 28, 0.014), { k: 0.002, mat: RAW });
  S.displace = (x, y, z) => fbm(x * 30, y * 30, z * 30, 4) * 0.0028 + cracks(x, y, z, 5, 0.003, 9) * 0.006; common(S, 9, (st, x, y, z, n, n2, t) => { if (t === 1 && y > 0.08) { const g = art(x, z); gain(st, mix(0.75, 1.12, g)); tintTo(st, hexc(0x6a261c), (1 - g) * step(-0.05, 0.2, n + n2 * 0.4) * 0.5); } });
  return { sculpt: S, min: [-0.26, -0.01, -0.2], max: [0.26, 0.13, 0.19], voxel: 0.0022, tris: 6500, normalWeight: 0.35, aoRadius: 0.06, cavity: 0.0045 };
}
export default (v) => ({ a, b, c })[v]();
