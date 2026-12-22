import { Sculpt, ellipsoid, sphere, tube, torus, box, mat, fbm, noise, ridged, clamp, step, mix, abs, max, min, hypot, sin, cos, atan2, PI, TAU, xf, smin } from '../sdf.mjs';
import { tagged, tagOf, lock, volute, raster, line2, hexc, tintTo, gain, cracks } from './_stonekit.mjs';
// Gilt-bronze beast-mask knocker. Back plane z = 0, relief toward -z, origin = mask centre. Ring centre RING.
export const RING = [0, -0.176, -0.05], RR = 0.086;
const T = { gilt: 1, eye: 2, ring: 3, dark: 4 };
const GILT = tagged(mat(0x8a6428, 0.36, 1, 3), T.gilt), EYE = tagged(mat(0x8a6428, 0.25, 1, 3), T.eye), RINGM = tagged(mat(0x7d5c28, 0.34, 1, 3), T.ring), DARK = tagged(mat(0x17150f, 0.8, 0.2, 3), T.dark);
export default () => {
  const S = new Sculpt(), o = { mat: GILT }, s = { mat: GILT, sym: 1 };
  const scroll = (cx, cy, r, turns, a0, dir, z, t0, lead = []) => { const v = volute(cx, cy, r, turns, a0, dir, 0.18).map(([x, y], i, A) => [x, y, z - 0.008 * i / A.length]); return tube([...lead, ...v], (t) => mix(t0, t0 * 0.42, t), { n: 2 }); };
  // Backing plate follows the outline of the mask.
  S.add((x, y, z) => { const ax = abs(x), a = atan2(y - 0.01, ax), R = 0.126 + 0.018 * sin(a * 3 + 0.4) + 0.006 * cos(a * 9); return max((hypot(ax / 1.12, (y - 0.01) / 0.98) - R) * 0.8, abs(z + 0.004) - 0.005); }, o);
  // Skull dome, cheeks, snout.
  S.add(ellipsoid(0, 0.02, 0.0, 0.098, 0.1, 0.044), { ...o, k: 0.012 })
    .add(ellipsoid(0.068, -0.045, -0.008, 0.05, 0.046, 0.036), { ...s, k: 0.014 })
    .add(ellipsoid(0, -0.028, -0.034, 0.034, 0.056, 0.036), { ...o, k: 0.014 });
  // Eyes.
  S.sub(ellipsoid(0.053, 0.014, -0.05, 0.034, 0.027, 0.022), { k: 0.01, sym: 1 })
    .add(ellipsoid(0.053, 0.013, -0.036, 0.0235, 0.0225, 0.024), { mat: EYE, sym: 1, k: 0.0015 })
    .add((x, y, z) => { const dx = x - 0.053, dy = y - 0.013, a = atan2(dy, dx), R = 0.0265 + 0.0075 * max(0, cos(a)) ** 3 + 0.006 * max(0, -cos(a)) ** 4; return hypot(hypot(dx, dy) - R, z + 0.0395 - dx * 0.16) - 0.0048; }, { ...s, k: 0.003, b: [0.053, 0.013, -0.04, 0.045] })
    .sub(ellipsoid(0.049, 0.0105, -0.062, 0.0062, 0.0062, 0.014), { k: 0.001, sym: 1, mat: DARK })
    .sub((x, y, z) => max(abs(hypot(x - 0.049, y - 0.0105) - 0.013) - 0.0011, abs(z + 0.057) - 0.006), { k: 0.001, sym: 1, mat: DARK, b: [0.049, 0.0105, -0.055, 0.025] });
  // Knotted brow, flames streaming up and out.
  S.add(tube([[0.004, 0.026, -0.058], [0.026, 0.046, -0.06], [0.056, 0.055, -0.053], [0.088, 0.05, -0.038]], [0.0095, 0.013, 0.0125, 0.008]), { ...s, k: 0.007 });
  for (const [x, y, dx, dy, r] of [[0.052, 0.055, 0.026, 0.06, 0.017], [0.074, 0.052, 0.048, 0.05, 0.0185], [0.09, 0.034, 0.058, 0.032, 0.0185], [0.097, 0.01, 0.062, 0.008, 0.0185], [0.097, -0.016, 0.06, -0.014, 0.018], [0.092, -0.042, 0.052, -0.034, 0.0175], [0.077, -0.066, 0.04, -0.044, 0.016]])
    S.add(lock([[x - dx * 0.2, y - dy * 0.2, -0.03], [x + dx * 0.35 + 0.004, y + dy * 0.35 - 0.004, -0.032], [x + dx * 0.8 + 0.002, y + dy * 0.78, -0.022], [x + dx * 0.98 - 0.005, y + dy + 0.008, -0.02], [x + dx * 0.72 - 0.004, y + dy * 1.02 + 0.021, -0.028]], r, [0.35, -0.35, -1], 0.5, [0.8, 1, 0.95, 0.55, 0.12], 3, 0.0026), { ...s, k: 0.002 });
  // Coiled horns and the central three-peaked crest.
  S.add(scroll(0.098, 0.121, 0.036, 1.45, -2.7, -1, -0.032, 0.0165, [[0.014, 0.06, -0.034], [0.034, 0.088, -0.038]]), { ...s, k: 0.004 });
  S.add(lock([[0, 0.05, -0.044], [0, 0.085, -0.044], [0, 0.12, -0.034], [0, 0.152, -0.024]], 0.022, [0, 0.1, -1], 0.6, [0.8, 1, 0.75, 0.06], 3, 0.0026), { ...o, k: 0.004 })
    .add(lock([[0.012, 0.055, -0.04], [0.024, 0.09, -0.038], [0.024, 0.115, -0.03], [0.034, 0.138, -0.022]], 0.011, [0, 0.1, -1], 0.7, [0.8, 1, 0.7, 0.1], 2, 0.0018), { ...s, k: 0.003 })
    .add(xf(box(0, 0, 0, 0.0095, 0.0095, 0.007, 0.003), { pos: [0, 0.056, -0.054], rot: [0, 0, PI / 4] }), { ...o, k: 0.002, b: [0, 0.056, -0.054, 0.02] });
  // Muzzle: wrinkled bridge, volute nostrils, upper jaw curling over the ring.
  for (let i = 0; i < 4; i++) S.add(tube([[0, 0.03 - i * 0.0135, -0.066 - i * 0.0022], [0.013, 0.027 - i * 0.0135, -0.064 - i * 0.002], [0.024, 0.017 - i * 0.0125, -0.055 - i * 0.0015]], [0.0052, 0.005, 0.002]), { ...s, k: 0.003 });
  S.add(ellipsoid(0, -0.045, -0.064, 0.016, 0.0135, 0.016), { ...o, k: 0.006 })
    .add(scroll(0.0265, -0.044, 0.0125, 1.4, 1.4, -1, -0.06, 0.0056), { ...s, k: 0.0025 });
  // Mouth: snarling lip line with corner curls, dark cavity, fangs.
  S.sub(ellipsoid(0, -0.092, -0.034, 0.058, 0.0175, 0.028), { k: 0.006, mat: DARK })
    .add(tube([[0, -0.066, -0.063], [0.025, -0.07, -0.059], [0.05, -0.08, -0.046], [0.068, -0.096, -0.034], [0.08, -0.092, -0.03], [0.078, -0.08, -0.032]], [0.007, 0.0072, 0.0068, 0.006, 0.0052, 0.003]), { ...s, k: 0.003 })
    .add(tube([[0.067, -0.098, -0.032], [0.048, -0.116, -0.036], [0.02, -0.122, -0.036], [0, -0.123, -0.036]], [0.0055, 0.0068, 0.0065, 0.0062]), { ...s, k: 0.004 });
  const f = (p, q, r) => tube([p, [mix(p[0], q[0], 0.5) + 0.002, mix(p[1], q[1], 0.5), mix(p[2], q[2], 0.5) - 0.004], q], [r, r * 0.8, r * 0.12], { n: 3 });
  S.add(f([0.036, -0.072, -0.056], [0.041, -0.118, -0.056], 0.0072), { mat: GILT, sym: 1, k: 0.001 }).add(f([0.057, -0.112, -0.038], [0.062, -0.076, -0.046], 0.006), { mat: GILT, sym: 1, k: 0.001 });
  for (const x of [0.02, 0.0285]) S.add(f([x, -0.072, -0.056], [x, -0.09, -0.056], 0.0044), { mat: GILT, sym: 1, k: 0.001 });
  // Hook-tongue that carries the ring.
  S.add(tube([[0, -0.07, -0.028], [0, -0.066, -0.062], [0, -0.078, -0.078], [0, -0.098, -0.077], [0, -0.109, -0.06], [0, -0.105, -0.036]], [0.0105, 0.011, 0.0115, 0.0105, 0.0095, 0.008]), { ...o, k: 0.003 });
  // Rivets.
  for (const [x, y] of [[0.112, 0.082], [0.106, -0.092]]) S.add(ellipsoid(x, y, -0.011, 0.0085, 0.0085, 0.0065), { ...s, k: 0.001 });
  // Ring: twin dragons reduced to a twisted cable between plain sleeves; hangs slightly askew.
  S.add((x, y, z) => { const tilt = (y - RING[1] - RR) * 0.1; const dx = x - 0.004 * step(0, -0.17, y + 0.09), dy = y - RING[1], a = atan2(dx, dy), q = hypot(dx, dy) - RR, w = z - RING[2] - tilt * -1; const u = atan2(w, q), sl = step(0.5, 0.44, abs(a)) + step(2.55, 2.62, abs(a)); const r = 0.0115 + (1 - clamp(sl)) * 0.0011 * cos(u * 3 + a * 26) + 0.0013 * step(0.03, 0.02, abs(abs(a) - 0.52)) + 0.0013 * step(0.03, 0.02, abs(abs(a) - 2.53)); return (hypot(q, w) - r) * 0.8; }, { mat: RINGM, k: 0.0004 });
  S.and((x, y, z) => z, { k: 0.0005 });
  S.sub((x, y, z) => ellipsoid(-0.158, 0.03, -0.02, 0.018, 0.02, 0.03)(x, y, z) + noise(x * 90, y * 90, z * 90) * 0.004, { k: 0.001 });
  S.displace = (x, y, z) => fbm(x * 60, y * 60, z * 60, 3) * 0.0009 - max(0, fbm(x * 110 + 5, y * 110, z * 110, 3) - 0.12) * 0.0045 * step(-0.1, 0.25, noise(x * 16, y * 16, z * 16)) + cracks(x, y, z, 14, 0.0012, 4) * 0.0015 * step(0.1, 0.35, noise(x * 9 + 4, y * 9, z * 9));
  const G1 = hexc(0x4f7a63), G2 = hexc(0x2e4a3c), BR = hexc(0x3a2a18), SOIL = hexc(0x2c2115);
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => {
    const t = tagOf(st); if (t === T.dark) return;
    const n = fbm(x * 28, y * 28, z * 28, 4), n2 = fbm(x * 90, y * 90, z * 90, 3), h = clamp(cav), low = clamp((1 - ao) * 1.3 + max(0, -cav) * 0.7), grip = t === T.ring ? step(-0.2, -0.26, y) : 0;
    gain(st, 0.9 + n * 0.4 + h * 0.25); st.r += n2 * 0.18;
    const gone = step(0.1, 0.28, low * 0.55 + n * 0.75 + n2 * 0.35 - h * 0.25 - grip * 0.45); // gilding worn through
    tintTo(st, BR, gone * 0.9, 0.55); st.m = mix(1, 0.75, gone);
    const pat = step(0.16, 0.36, low * 0.42 + n * 0.8 + n2 * 0.5 - grip * 0.2); tintTo(st, mix(0, 1, n2 + 0.5) > 0.5 ? G1 : G2, pat * 0.9, 0.92); st.m *= 1 - pat * 0.92;
    tintTo(st, SOIL, step(0.45, 0.95, low) * 0.85, 0.95); st.m *= 1 - step(0.45, 0.95, low) * 0.8;
  };
  return { sculpt: S, min: [-0.19, -0.29, -0.1], max: [0.19, 0.185, 0.008], voxel: 0.0013, tris: 22000, aoRadius: 0.04, cavity: 0.003, meta: { ring: RING, ringR: RR } };
};
