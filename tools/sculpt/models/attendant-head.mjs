import { Sculpt, ellipsoid, sphere, tube, cylinder, mat, fbm, noise, ridged, clamp, step, mix, abs, max, min, hypot, sin, cos, atan2, PI, xf } from '../sdf.mjs';
import { tagged, tagOf, line2, lock, cracks, hexc, tintTo, gain, grime, spline1 } from './_stonekit.mjs';
// Han pottery maid: detachable head. Origin = centre of the neck break, facing -z.
const T = { skin: 1, hair: 2, hole: 3, clay: 4, lip: 5 };
const SKIN = tagged(mat(0xada593, 0.78, 0, 2), T.skin), HAIR = tagged(mat(0x1c1917, 0.6, 0, 2), T.hair), HOLE = tagged(mat(0x050404, 0.95, 0, 2), T.hole), CLAY = tagged(mat(0x5f5a52, 0.9, 0, 2), T.clay), LIP = tagged(mat(0x5c211c, 0.7, 0, 2), T.lip);
// Facial crack, forehead to jaw, plus side branches (front projection).
const crackL = [line2([[0.014, 0.2], [0.009, 0.186], [0.017, 0.172], [0.012, 0.158], [0.02, 0.146], [0.0235, 0.133], [0.031, 0.119], [0.026, 0.104], [0.034, 0.09], [0.029, 0.076], [0.038, 0.062], [0.034, 0.045]]), line2([[0.031, 0.119], [0.04, 0.114], [0.046, 0.104], [0.052, 0.103]]), line2([[0.012, 0.158], [-0.004, 0.153], [-0.013, 0.16]]), line2([[0.029, 0.076], [0.018, 0.069], [0.012, 0.06]])];
const crackD = (x, y) => min(crackL[0](x, y), crackL[1](x, y) + 0.0003, crackL[2](x, y) + 0.0004, crackL[3](x, y) + 0.0004);
// Hairline: |x| -> y in front projection.
const hairY = spline1([[0, 0.196], [0.02, 0.192], [0.04, 0.177], [0.054, 0.155], [0.062, 0.128], [0.066, 0.1]]);
export default () => {
  const S = new Sculpt(), o = { mat: SKIN }, s = { mat: SKIN, sym: 1 };
  S.add(tube([[0, 0.0, 0], [0, 0.03, 0.0], [0, 0.075, 0.008]], [0.038, 0.034, 0.038]), { ...o })
    .add(ellipsoid(0, 0.15, 0.0, 0.07, 0.082, 0.083), { ...o, k: 0.02 })
    .add(ellipsoid(0, 0.12, -0.036, 0.057, 0.076, 0.062), { ...o, k: 0.02 })
    .add(ellipsoid(0, 0.171, -0.043, 0.052, 0.042, 0.046), { ...o, k: 0.02 })
    .add(ellipsoid(0, 0.058, -0.065, 0.021, 0.018, 0.024), { ...o, k: 0.03 })
    .add(ellipsoid(0.034, 0.107, -0.066, 0.021, 0.022, 0.021), { ...s, k: 0.022 })
    .add(ellipsoid(0, 0.085, -0.08, 0.021, 0.016, 0.018), { ...o, k: 0.018 });
  // Long level brows running straight into the nose, Han fashion.
  S.sub(ellipsoid(0.03, 0.13, -0.108, 0.025, 0.0125, 0.017), { k: 0.012, sym: 1 })
    .add(tube([[0.004, 0.1405, -0.096], [0.016, 0.1475, -0.0945], [0.034, 0.1495, -0.086], [0.052, 0.143, -0.068]], [0.003, 0.0038, 0.0034, 0.002]), { ...s, k: 0.009 })
    .add(tube([[0, 0.146, -0.094], [0, 0.128, -0.101], [0, 0.11, -0.1085]], [0.005, 0.005, 0.0062]), { ...o, k: 0.009 })
    .add(ellipsoid(0.0076, 0.1078, -0.102, 0.0058, 0.0052, 0.0072), { ...s, k: 0.005 })
    .sub(ellipsoid(0.0052, 0.1025, -0.106, 0.0026, 0.002, 0.0045), { k: 0.0015, sym: 1, mat: HOLE });
  // Eyes: swollen lids around long slits; the painted eyeballs have fallen in.
  S.add(xf(ellipsoid(0, 0, 0, 0.0222, 0.0118, 0.0135), { pos: [0.0295, 0.1285, -0.0805], rot: [0, -0.32, 0.16] }), { ...s, k: 0.004, b: [0.0295, 0.1285, -0.0815, 0.024] });
  const slit = (cx, cy, a, w, h, up) => (x, y, z) => { const u = (x - cx) * cos(a) + (y - cy) * sin(a), v = -(x - cx) * sin(a) + (y - cy) * cos(a), t = clamp(1 - (u / w) ** 2), n = noise(x * 420, y * 420, z * 90) * 0.0006; return max(abs(v - up * t) - h * t ** 0.7 + n, z + 0.062, abs(u) - w * 0.93) * 0.7; };
  S.sub(slit(0.0295, 0.1275, 0.16, 0.0192, 0.0051, 0.0015), { k: 0.0015, mat: HOLE, b: [0.0295, 0.128, -0.085, 0.032] })
    .sub(slit(-0.0295, 0.1275, -0.16, 0.0192, 0.0055, 0.0013), { k: 0.0015, mat: HOLE, b: [-0.0295, 0.128, -0.085, 0.032] })
    .sub((x, y, z) => ellipsoid(0.0275, 0.1255, -0.09, 0.0062, 0.0066, 0.024)(x, y, z) + noise(x * 300, y * 300, z * 200) * 0.0016, { k: 0.001, mat: HOLE, b: [0.0275, 0.1255, -0.09, 0.03] })
    .sub((x, y, z) => ellipsoid(-0.029, 0.1275, -0.09, 0.0062, 0.0058, 0.024)(x, y, z) + noise(x * 300, y * 300, z * 200) * 0.0014, { k: 0.001, mat: HOLE, b: [-0.029, 0.1275, -0.09, 0.03] });
  // Closed, slightly too wide smile.
  S.add(ellipsoid(0.0065, 0.0868, -0.0985, 0.0085, 0.0036, 0.005), { mat: LIP, sym: 1, k: 0.003 }).add(ellipsoid(0, 0.0795, -0.0965, 0.0105, 0.0042, 0.0052), { mat: LIP, k: 0.003 })
    .sub(tube([[0, 0.0832, -0.1045], [0.008, 0.0834, -0.1025], [0.017, 0.0855, -0.0965], [0.0245, 0.0896, -0.0895]], [0.0013, 0.0014, 0.0012, 0.0005]), { k: 0.0018, sym: 1, mat: HOLE })
    .sub(ellipsoid(0.028, 0.093, -0.0885, 0.0026, 0.0045, 0.0025), { k: 0.008, sym: 1 })
    .sub(tube([[0, 0.1015, -0.1055], [0, 0.0915, -0.1045]], 0.0019), { k: 0.004 });
  // Ears.
  S.add(xf(ellipsoid(0, 0, 0, 0.005, 0.0225, 0.0125), { pos: [0.071, 0.124, 0.006], rot: [0.12, -0.35, 0.05] }), { ...s, k: 0.005, b: [0.071, 0.124, 0.006, 0.026] })
    .sub(ellipsoid(0.076, 0.127, 0.002, 0.0035, 0.0125, 0.006), { k: 0.004, sym: 1 }).add(ellipsoid(0.069, 0.1, 0.002, 0.004, 0.008, 0.006), { ...s, k: 0.004 });
  // Hair: centre-parted cap drawn back into a coiled chignon.
  const cap = ellipsoid(0, 0.153, 0.005, 0.0775, 0.088, 0.09), wing = ellipsoid(0.036, 0.17, -0.034, 0.041, 0.037, 0.052), zl = spline1([[0.06, 0.03], [0.09, 0.016], [0.12, 0.008], [0.14, -0.012], [0.152, -0.04]]);
  S.add((x, y, z) => {
    const ax = abs(x), body = -max(-cap(x, y, z), -wing(ax, y, z)), part = 0.005 * step(0.007, 0, ax) * step(0.05, 0.0, z);
    const u = y * 0.95 + z * 0.62 - ax * 0.25 + noise(ax * 30, y * 30, z * 30) * 0.004, g = 0.0009 * abs(sin(u * 620)) + 0.0007 * sin(u * 1400);
    return max(body + g + part, min(hairY(ax) - y, zl(y) - z) * 0.7, 0.062 - y);
  }, { mat: HAIR, k: 0.0015 });
  S.add(ellipsoid(0, 0.082, 0.055, 0.04, 0.026, 0.026), { mat: HAIR, k: 0.012 });
  const coil = []; for (let i = 0; i <= 34; i++) { const t = i / 34, a = t * PI * 4.6 + 0.5, r = mix(0.034, 0.008, t); coil.push([cos(a) * r, 0.214 + t * 0.034, 0.052 + sin(a) * r * 0.95 - t * 0.01]); }
  const ct = tube(coil, (t) => 0.0145 * (1 - t * 0.35), { n: 2 });
  S.add((x, y, z) => { const d = ct(x, y, z); return d + 0.0009 * sin(atan2(z - 0.05, x) * 3 + y * 900); }, { mat: HAIR, k: 0.004, b: ct.bound });
  S.add(tube([[-0.052, 0.232, 0.062], [0, 0.23, 0.05], [0.05, 0.226, 0.043]], [0.0024, 0.0028, 0.0045]), { mat: CLAY, k: 0.002 });
  // Peg sits in the body's socket; ragged fired-clay break.
  S.and((x, y, z) => -y - 0.0 + noise(x * 90, 3, z * 90) * 0.0012, { k: 0.002, mat: CLAY }).add(cylinder(0, -0.012, 0, 0.026, 0.02, 0.004), { mat: CLAY, k: 0.002 });
  // Flaked chips: temple, chin, chignon.
  for (const [x, y, z, r] of [[-0.05, 0.17, -0.068, 0.013], [0.036, 0.054, -0.07, 0.011], [0.03, 0.25, 0.065, 0.014], [0.0, 0.112, -0.1235, 0.0045]]) S.sub((a, b, c) => ellipsoid(x, y, z, r, r * 0.8, r * 0.7)(a, b, c) + noise(a * 160, b * 160, c * 160) * 0.0022, { k: 0.001, mat: CLAY, b: [x, y, z, r + 0.004] });
  S.displace = (x, y, z) => {
    let v = fbm(x * 70, y * 70, z * 70, 3) * 0.0006;
    if (z < -0.03) { const j = noise(x * 240, y * 240, 0) * 0.0009, w = 0.0006 + 0.0011 * max(0, noise(y * 90, x * 90, 3)), c = crackD(x + j, y + j), f = step(-0.03, -0.045, z); v += step(w + 0.0007, w * 0.3, c) * 0.0045 * f; v -= 0.0009 * step(0, 0.002, x - crackX(y)) * step(0.03, 0.01, x - crackX(y)) * step(0.05, 0.065, y) * step(0.2, 0.18, y) * f; }
    v += cracks(x, y, z, 22, 0.0011, 5) * 0.0014 * step(0.1, 0.35, noise(x * 14, y * 14, z * 14 + 4)) * step(-0.06, -0.02, z);
    return v;
  };
  const lost = (x, y, z) => fbm(x * 30 + 2, y * 30, z * 30, 5) + noise(x * 9, y * 9, z * 9 + 6) * 0.55 + (y < 0.05 ? 0.25 : 0);
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => {
    const t = tagOf(st), n = fbm(x * 45, y * 45, z * 45, 4), L = lost(x, y, z), clay = [0.29 + n * 0.08, 0.275 + n * 0.08, 0.255 + n * 0.07];
    if (t === T.hole) return;
    const ax = abs(x);
    if (t === T.skin || t === T.lip) {
      // White slip, faint cinnabar blush on cheeks, thin ink brows.
      gain(st, 0.92 + n * 0.25);
      if (z < -0.04) { tintTo(st, hexc(0x74433a), step(0.022, 0.006, hypot(ax - 0.038, (y - 0.104) * 1.1)) * 0.38); tintTo(st, [0.05, 0.04, 0.035], step(0.0028, 0.0014, abs(y - (0.1505 - ((ax - 0.032) * 6) ** 2 * 0.12 + ax * 0.02))) * step(0.008, 0.013, ax) * step(0.056, 0.05, ax) * 0.85); }
      if (t === T.skin) { const fl = step(0.17, 0.2, L); tintTo(st, clay, fl, 0.92); tintTo(st, [0.52, 0.49, 0.42], step(0.12, 0.165, L) * (1 - fl) * 0.35); } else tintTo(st, clay, step(0.3, 0.34, L));
    } else if (t === T.hair) tintTo(st, clay, step(0.12, 0.16, L + cav * 0.12) * 0.9, 0.92);
    if (z < -0.03) tintTo(st, [0.05, 0.035, 0.028], step(0.0013, 0.0004, crackD(x, y)) * 0.9);
    // Dark weeping stains below the empty eyes.
    if (z < -0.05) { const e = step(0.009, 0.001, abs(ax - 0.028 + noise(y * 60, x > 0 ? 1 : 5, 0) * 0.004)) * step(0.128, 0.12, y) * step(0.055, 0.115, y); tintTo(st, [0.1, 0.075, 0.06], e * 0.6 * clamp(0.6 + noise(x * 400, y * 20, 0))); }
    grime(st, x * 3, y * 3, z * 3, nx, ny, nz, ao, cav, { wear: 0.05, soilK: 0.8, dustK: 0.35, streak: 0.18, soil: [0.15, 0.115, 0.08] });
  };
  return { sculpt: S, min: [-0.095, -0.045, -0.135], max: [0.095, 0.275, 0.115], voxel: 0.0012, tris: 25000, aoRadius: 0.05, cavity: 0.0028 };
};
const crackX = spline1([[0.045, 0.034], [0.062, 0.038], [0.076, 0.029], [0.09, 0.034], [0.104, 0.026], [0.119, 0.031], [0.133, 0.0235], [0.146, 0.02], [0.158, 0.012], [0.172, 0.017], [0.186, 0.009], [0.2, 0.014]]);
