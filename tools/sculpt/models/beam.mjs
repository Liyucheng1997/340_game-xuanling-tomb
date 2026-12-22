// Han bracket set (one dou, three sheng) in rotten painted timber. Centred, underside on y=0, front -z.
import { Sculpt, box, polygon, fbm, noise, ridged, clamp, mix, step, smin, smax, abs, max, min, hypot, sin, cos, atan2, PI, TAU } from '../sdf.mjs';
import { cloudBand, frac, raster, smoothProfile, stroke2 } from './_bronze.mjs';
export default () => {
  const S = new Sculpt(), W = { mat: { c: [0.2, 0.15, 0.1], r: 0.88, m: 0, d: 2, e: 0 } }, cb = cloudBand();
  const dou = (cx, y0, cz, w, d, h) => (x, y, z) => { const t = clamp((y - y0) / h), k = t > 0.55 ? 1 : mix(0.7, 1, 1 - pow2(1 - t / 0.55)), ax = abs(x - cx) - w * k, az = abs(z - cz) - d * k; return smax(smax(ax, az, 0.008), abs(y - y0 - h / 2) - h / 2, 0.008) * 0.85; }; const pow2 = (v) => v * v;
  S.add(dou(0, 0, 0, 0.2, 0.17, 0.23), { ...W, b: [0, 0.115, 0, 0.32] });
  // Curved arm with rolled ends.
  const half = smoothProfile([[0, 0.3], [0.2, 0.31], [0.33, 0.345], [0.44, 0.43], [0.5, 0.5], [0.62, 0.52]], 5), arm = stroke2([[-0.62, 0.52], [-0.5, 0.485], [-0.36, 0.36], [-0.18, 0.28], [0, 0.265], [0.18, 0.28], [0.36, 0.36], [0.5, 0.485], [0.62, 0.52]], [0.052, 0.06, 0.078, 0.088, 0.09, 0.088, 0.078, 0.06, 0.052], 10); void half;
  const A = raster((x, y) => smin(arm(x, y), polygon([[-0.1, 0.2403], [0.1, 0.2411], [0.085, 0.5207], [-0.085, 0.5213]])(x, y), 0.03), -0.75, 0.1, 0.75, 0.7, 500, 200);
  S.add((x, y, z) => { const o = hypot(max(abs(x) - 0.74, 0), max(0.11 - y, y - 0.69, 0)); return o > 0 ? o + 0.02 : smax(A(x, y), abs(z) - 0.082, 0.007) * 0.9; }, W);
  const F = raster((z, y) => { const a = stroke2([[0.1, 0.3], [-0.08, 0.3], [-0.18, 0.36], [-0.235, 0.46]], [0.075, 0.07, 0.055, 0.045], 8)(z, y); return a; }, -0.36, 0.1, 0.2, 0.7, 220, 240);
  S.add((x, y, z) => { const o = hypot(max(-0.35 - z, z - 0.19, 0), max(0.11 - y, y - 0.69, 0)); return o > 0 ? o + 0.02 : smax(F(z, y), abs(x) - 0.062, 0.007) * 0.9; }, W); // projecting arm
  for (const [x, z] of [[-0.565, 0], [0, 0], [0.565, 0]]) S.add(dou(x, 0.525, z, 0.108, 0.115, 0.155), { ...W, b: [x, 0.6, z, 0.2] });
  S.add(dou(0, 0.475, -0.185, 0.075, 0.062, 0.12), { ...W, b: [0, 0.535, -0.185, 0.13] });
  S.add(box(0, 0.79, 0.03, 0.7, 0.11, 0.115, 0.008), W).add(box(0, 0.7, 0, 0.69, 0.028, 0.095, 0.006), W).add(box(0, 0.64, -0.165, 0.27, 0.045, 0.048, 0.006), W);
  // Rotten bite out of one end, long shakes along the grain.
  const rot = (x, y, z) => (0.665 - x + 0.05 * noise(y * 14, z * 14, 2) + 0.03 * noise(y * 45, z * 45, 7) + clamp((0.69 - y) * 12)) * 0.6;
  S.sub((x, y, z) => rot(x, y, z), { k: 0.004 });
  const coat = (x, y, z) => step(-0.02, 0.05, fbm(x * 4.2 + 3, y * 5, z * 5, 5) + 0.21 - step(0.55, 0.7, abs(x)) * 0.12 - step(0.8, 0.9, y) * 0.25);
  // Painted scheme: 0 red, 1 black, 2 cream line, 3 teal.
  const pat = (x, y) => {
    if (y > 0.69) { const t = (y - 0.7) / 0.19; if (abs(t - 0.13) < 0.035 || abs(t - 0.87) < 0.035) return 2; return t > 0.13 && t < 0.87 ? (cb(x / 0.23 + 0.5, (t - 0.18) / 0.64) > 0.3 && t > 0.18 && t < 0.82 ? 2 : 1) : 0; }
    if (y > 0.525 || y < 0.235) { const t = y < 0.235 ? y / 0.23 : (y - 0.525) / 0.155; return abs(t - 0.55) < 0.045 || abs(t - 0.93) < 0.045 ? 2 : t > 0.55 ? 1 : 3; }
    const e = A(clamp(x, -0.74, 0.74), y); return e > -0.022 && e < -0.01 ? 2 : e < -0.03 && cb(x / 0.2 + 0.5, clamp((y - 0.2 - 0.26 * step(0.1, 0.6, abs(x))) / 0.18)) > 0.35 ? 1 : 0;
  };
  const grainY = (x, y, z) => (y > 0.68 || abs(x) > 0.2 ? [x * 2.2, y * 42, z * 42] : [x * 42, y * 2.2, z * 42]);
  S.displace = (x, y, z, d) => { if (abs(d) > 0.02) return 0; const [a, b, c] = grainY(x, y, z), k = coat(x, y, z), g = ridged(a, b, c, 3), sh = step(0.968, 0.992, ridged(a * 0.45 + 5, b * 0.16, c * 0.16, 2)); return -k * (0.0024 + 0.0011 * [0, 0.4, 1, 0][pat(x, y)]) + (1 - k) * (g - 0.72) * 0.006 + sh * 0.007; };
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => {
    const k = coat(x, y, z), [a, b, c] = grainY(x, y, z), g = fbm(a, b, c, 4), n = fbm(x * 12, y * 12, z * 12, 4), fine = noise(x * 90, y * 90, z * 90);
    st.c = [0.27 + g * 0.16, 0.215 + g * 0.13, 0.16 + g * 0.1]; st.r = 0.9; st.d = 2;
    const red = [0.42 + n * 0.14, 0.1 + n * 0.04, 0.055], blk = [0.045, 0.04, 0.038], cream = [0.62, 0.55, 0.4], teal = [0.12, 0.28, 0.25]; let p = red;
    const q = pat(x, y); p = q === 0 ? red : q === 1 ? blk : q === 2 ? cream : teal;
    const wear = k * (0.75 + 0.25 * step(-0.2, 0.2, n + fine * 0.3)); for (let i = 0; i < 3; i++) st.c[i] = mix(st.c[i], p[i] * (0.8 + n * 0.5 + fine * 0.08), wear); st.r = mix(0.92, 0.55 + n * 0.2, k);
    const edge = k * step(0.96, 0.6, k); for (let i = 0; i < 3; i++) st.c[i] = mix(st.c[i], [0.5, 0.46, 0.38][i], edge * 0.8); // chalk ground showing at the flakes
    const s = clamp((1 - ao) * 0.9 + clamp(-cav) * 0.6 + clamp(ny) * 0.55 * (0.6 + n) - 0.1), mould = step(0.12, 0.4, fbm(x * 7 + 8, y * 7, z * 7, 4)) * 0.45;
    for (let i = 0; i < 3; i++) { st.c[i] = mix(st.c[i], [0.13, 0.105, 0.075][i], s * 0.8); st.c[i] = mix(st.c[i], [0.2, 0.225, 0.17][i], mould * (1 - k * 0.5)); } st.r = mix(st.r, 0.96, max(s, mould));
  };
  return { sculpt: S, min: [-0.74, -0.03, -0.31], max: [0.74, 0.94, 0.2], voxel: 0.0034, tris: 52000, normalWeight: 0.7, aoRadius: 0.14, cavity: 0.006 };
};
