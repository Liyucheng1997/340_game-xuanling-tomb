import { Sculpt, ellipsoid, sphere, tube, cone, cylinder, box, mat, fbm, noise, ridged, worley, clamp, step, mix, abs, max, min, hypot, sin, cos, atan2, sqrt, floor, PI, TAU, xf, smin, smax } from '../sdf.mjs';
import { Placed, tagged, tagOf, line2, cracks, spall, hexc, tintTo, gain, grime, spline1, lock } from './_stonekit.mjs';
// Qin/Han terracotta halberdier: lamellar cuirass, right fist closed round a vanished shaft, left forearm broken off.
const T = { robe: 1, armor: 2, skin: 3, hair: 4, shoe: 5, brk: 6, base: 7, scarf: 8 };
const M = (h, r, t) => tagged(mat(h, r, 0, 2), t);
const ROBE = M(0x786859, 0.88, T.robe), ARMOR = M(0x6e6053, 0.82, T.armor), SKIN = M(0x7f6d5c, 0.82, T.skin), HAIR = M(0x5e5247, 0.86, T.hair), SHOE = M(0x6b5d50, 0.88, T.shoe), BRK = M(0x5a4030, 0.95, T.brk), BASE = M(0x736557, 0.92, T.base), SCARF = M(0x776656, 0.88, T.scarf);
export const GRIP = [0.272, 1.07, -0.232];

const HEAD_Y = 1.458, HEAD_XF = { rot: [-0.03, 0.05, 0], scale: 1.07 };
function head() {
  const S = new Sculpt(), o = { mat: SKIN }, s = { mat: SKIN, sym: 1 }, h = { mat: HAIR }, hs = { mat: HAIR, sym: 1 };
  S.add(tube([[0, -0.04, 0.012], [0, 0.03, 0.006], [0, 0.08, 0.012]], [0.055, 0.051, 0.052]), o)
    .add(ellipsoid(0, 0.155, 0.004, 0.073, 0.08, 0.088), { ...o, k: 0.02 })
    .add(ellipsoid(0, 0.12, -0.034, 0.063, 0.072, 0.062), { ...o, k: 0.02 })
    .add(box(0, 0.078, -0.05, 0.049, 0.027, 0.036, 0.022), { ...o, k: 0.022 }) // square jaw
    .add(ellipsoid(0, 0.055, -0.078, 0.02, 0.014, 0.016), { ...o, k: 0.014 })
    .add(ellipsoid(0.044, 0.114, -0.068, 0.02, 0.015, 0.02), { ...s, k: 0.016 }) // cheekbones
    .sub(ellipsoid(0.05, 0.085, -0.075, 0.014, 0.02, 0.014), { k: 0.02, sym: 1 })
    .add(ellipsoid(0, 0.084, -0.083, 0.024, 0.017, 0.018), { ...o, k: 0.014 });
  S.sub(ellipsoid(0.031, 0.134, -0.107, 0.025, 0.0125, 0.0155), { k: 0.012, sym: 1 })
    .add(tube([[0.006, 0.1465, -0.0985], [0.022, 0.152, -0.0985], [0.042, 0.1535, -0.085], [0.057, 0.146, -0.065]], [0.006, 0.0078, 0.0068, 0.004]), { ...s, k: 0.008 })
    .add(tube([[0, 0.148, -0.099], [0, 0.13, -0.106], [0, 0.112, -0.115]], [0.0085, 0.0082, 0.0102]), { ...o, k: 0.009 })
    .add(ellipsoid(0.013, 0.1078, -0.1045, 0.009, 0.0078, 0.0095), { ...s, k: 0.005 })
    .sub(ellipsoid(0.007, 0.1005, -0.111, 0.0034, 0.0028, 0.006), { k: 0.002, sym: 1 });
  S.add(ellipsoid(0.0315, 0.1335, -0.0845, 0.0172, 0.0082, 0.0138), { ...s, k: 0.001 })
    .add(tube([[0.0145, 0.131, -0.0905], [0.025, 0.1405, -0.0975], [0.038, 0.1412, -0.0925], [0.051, 0.1335, -0.0775]], [0.003, 0.0046, 0.0046, 0.003]), { ...s, k: 0.003 })
    .add(tube([[0.0145, 0.13, -0.0905], [0.027, 0.1258, -0.0965], [0.039, 0.1265, -0.0905], [0.051, 0.1325, -0.0775]], [0.0028, 0.0038, 0.0038, 0.0028]), { ...s, k: 0.003 });
  // Set mouth, thick moustache and chin tuft.
  S.add(ellipsoid(0.008, 0.0835, -0.1015, 0.0125, 0.0045, 0.006), { ...s, k: 0.004 }).add(ellipsoid(0, 0.0745, -0.0995, 0.0145, 0.0052, 0.0065), { ...o, k: 0.004 })
    .sub(tube([[0, 0.0795, -0.1085], [0.013, 0.0792, -0.104], [0.024, 0.0765, -0.0955]], [0.0028, 0.0028, 0.0018]), { k: 0.0025, sym: 1 })
    .add(lock([[0.002, 0.0945, -0.109], [0.017, 0.0905, -0.1075], [0.032, 0.083, -0.096], [0.043, 0.0855, -0.084], [0.048, 0.093, -0.0755]], 0.0085, [0.3, 0.4, -1], 0.7, [0.7, 1, 0.85, 0.5, 0.15], 3, 0.0012), { ...hs, k: 0.0025 })
    .add(lock([[0, 0.066, -0.1], [0, 0.055, -0.1015], [0, 0.036, -0.094]], 0.0105, [0, 0, -1], 0.6, [0.6, 1, 0.1], 3, 0.0015), { ...h, k: 0.003 });
  S.add(xf(ellipsoid(0, 0, 0, 0.0065, 0.027, 0.0155), { pos: [0.0745, 0.126, 0.008], rot: [0.12, -0.4, 0.06] }), { ...s, k: 0.005, b: [0.0745, 0.126, 0.008, 0.03] }).sub(ellipsoid(0.081, 0.13, 0.003, 0.005, 0.015, 0.008), { k: 0.005, sym: 1 }).add(ellipsoid(0.074, 0.098, 0.003, 0.0055, 0.0085, 0.007), { ...s, k: 0.004 });
  // Hair combed back in ridges, cloth band, flat folded plait on the crown.
  const cap = ellipsoid(0, 0.157, 0.008, 0.0785, 0.0855, 0.0935), hy = spline1([[0, 0.198], [0.03, 0.194], [0.05, 0.175], [0.062, 0.15], [0.07, 0.13]]), zl = spline1([[0.06, 0.035], [0.1, 0.022], [0.14, 0.0], [0.155, -0.04]]);
  S.add((x, y, z) => { const ax = abs(x), u = atan2(x, y - 0.12) * 0.085, g = 0.0014 * abs(sin(u * 520 + noise(x * 30, y * 30, z * 30) * 1.4)); return max(cap(x, y, z) + g, min(hy(ax) - y, zl(y) - z) * 0.7, 0.05 - y); }, { ...h, k: 0.0015 });
  S.add((x, y, z) => { const p = y - (0.196 - (z + 0.08) * 0.16), q = cap(x, y, z) - 0.0042; return max(q, abs(p) - 0.0095, z - 0.085) * 0.85; }, { mat: SCARF, k: 0.002 });
  S.add((x, y, z) => { const v = y - 0.1, yy = clamp(v, 0, 0.125), zc = 0.093 - 0.35 * max(0, yy - 0.05) - 2.2 * max(0, yy - 0.085) ** 1.5 * 1.0, w = 0.027 + 0.006 * cos(yy * 40), a = abs(x), br = 0.0032 * abs(sin((y + a * 0.9) * 155)) + 0.002 * step(0.004, 0, abs(a - 0.011)); const dx = a - w, dz = abs(z - zc) - 0.013, dy = abs(v - 0.0625) - 0.0625; return (hypot(max(dx, 0), max(dz, 0), max(dy, 0)) + min(max(dx, dz, dy), 0) - 0.003 + br) * 0.8; }, { ...h, k: 0.004 });
  S.add(tube([[-0.036, 0.214, 0.055], [0, 0.236, 0.042], [0.036, 0.214, 0.055]], 0.0075), { mat: SCARF, k: 0.004 }).add(lock([[0.002, 0.238, 0.044], [0.018, 0.25, 0.05], [0.034, 0.244, 0.066], [0.042, 0.226, 0.082]], 0.0125, [0.3, 1, 0.4], 0.38, [0.7, 1, 1, 0.8]), { mat: SCARF, k: 0.003 }).add(lock([[-0.002, 0.238, 0.044], [-0.016, 0.251, 0.052], [-0.027, 0.24, 0.074], [-0.03, 0.214, 0.09]], 0.0125, [-0.3, 1, 0.4], 0.38, [0.7, 1, 1, 0.8]), { mat: SCARF, k: 0.003 });
  return S;
}

// Torso profile (robe body); armour is a shell outside it.
const RX = spline1([[0.4, 0.25], [0.46, 0.236], [0.55, 0.212], [0.68, 0.19], [0.85, 0.174], [1.0, 0.166], [1.15, 0.178], [1.27, 0.19], [1.34, 0.182], [1.385, 0.135], [1.42, 0.08], [1.47, 0.066]]);
const RZ = spline1([[0.4, 0.208], [0.46, 0.196], [0.55, 0.174], [0.68, 0.155], [0.85, 0.143], [1.0, 0.138], [1.15, 0.14], [1.27, 0.128], [1.34, 0.11], [1.385, 0.092], [1.42, 0.076], [1.47, 0.064]]);
const CZ = spline1([[0.4, 0.0], [0.7, -0.006], [0.95, -0.012], [1.15, 0.0], [1.35, 0.014], [1.47, 0.012]]);
const oval = (x, y, z, g) => { const rx = RX(y) + g, rz = RZ(y) + g, zz = z - CZ(y), q = hypot(x / rx, zz / rz), l = hypot(x / (rx * rx), zz / (rz * rz)) / max(q, 1e-3); return (q - 1) / max(l, 1e-3); };
const th = (x, y, z) => atan2(x, -(z - CZ(y)));
// Lamellae: u across, v up, up = overlap direction. Returns [height, dot].
function lam(u, v, w, h, up) {
  const j = floor(v / h), i = floor(u / w), a = u / w - i, b = v / h - j, e = min(a, 1 - a) * w, f = up > 0 ? 1 - b : b; // f: 0 at the free edge
  const H = (1 - f * 0.75) * step(0, 0.0022, e) * step(0, 0.09, f) * (1 - 0.0 * a) - 0.12 * a;
  let dot = 0; for (const [p, q] of [[0.27, 0.3], [0.73, 0.3], [0.5, 0.72]]) dot = max(dot, step(0.0052, 0.002, hypot((a - p) * w, (f - q) * h)));
  return [H, dot];
}
const armHem = (x, y, z) => { const t = th(x, y, z), f = cos(t); return f > 0 ? mix(0.83, 0.71, step(0.35, 0.95, f)) : 0.83; };
const armor = (x, y, z) => { const t = th(x, y, z), upd = y > 1.02 ? -1 : 1, v = y - 1.02, [H, dot] = lam(t * 0.1868, v, 0.0489, 0.056, upd); return [H, dot, t]; };
const SH = { R: [[0.178, 1.352, 0.012], [0.25, 1.24, 0.028], [0.283, 1.095, 0.035]], L: [[-0.178, 1.352, 0.012], [-0.246, 1.235, 0.02], [-0.27, 1.095, 0.012]] };

export function build(withHead = true) {
  const S = new Sculpt(), H = new Placed(head(), { pos: [0, HEAD_Y, 0], ...HEAD_XF });
  // War robe with a flared, heavily pleated skirt.
  S.add((x, y, z) => {
    const t = th(x, y, z), A = 0.016 * step(0.8, 0.46, y), w = t + 0.1 * noise(cos(t) * 2, sin(t) * 2, y * 3); let d = oval(x, y, z, 0);
    d += A * (0.75 * (1 - 1.4 * sqrt(abs(cos(w * 6.5 + 0.7)))) + 0.45 * (1 - 1.4 * sqrt(abs(cos(w * 11.5 + 2)))));
    const fl = t - 0.35 - (0.8 - y) * 1.0; d -= 0.006 * step(0.02, -0.02, fl) * step(-1.6, -1.4, t) * step(0.9, 0.8, y); // overlapping front panel
    return max(d * 0.85, 0.43 + 0.008 * sin(t * 5) + 0.006 * cos(t * 13) - y, (y - 1.43) * 0.8); }, { mat: ROBE, k: 0.004 });
  S.sub((x, y, z) => max(oval(x, y, z, -0.022), y - 0.58, 0.36 - y) * 0.85, { k: 0.004, mat: BRK });
  // Footplate, shoes, leg wraps, short trousers.
  S.add((x, y, z) => box(0, 0.015, -0.02, 0.2, 0.0175, 0.2, 0.006)(x, y, z) + noise(x * 18, 0, z * 18) * 0.005, { mat: BASE });
  for (const sd of [1, -1]) {
    const X = 0.098 * sd, yaw = 0.16 * -sd;
    S.add(xf((x, y, z) => { const t = (z + 0.13) / 0.26, w = mix(0.05, 0.036, step(0.3, 1, t)), h = mix(0.024, 0.038, step(0.15, 0.7, t)); const dx = abs(x) - w + 0.012, dy = abs(y - h) - h + 0.012, dz = abs(z) - 0.13 + 0.012; return hypot(max(dx, 0), max(dy, 0), max(dz, 0)) + min(max(dx, dy, dz), 0) - 0.012; }, { pos: [X * 1.08, 0.03, -0.055], rot: [0, yaw, 0] }), { mat: SHOE, k: 0.002, b: [X * 1.08, 0.08, -0.055, 0.17] })
      .add(xf((x, y, z) => box(0, 0.05, -0.122, 0.046, 0.009, 0.012, 0.007)(x, y, z), { pos: [X * 1.08, 0.03, -0.055], rot: [0, yaw, 0] }), { mat: SHOE, k: 0.006, b: [X * 1.08, 0.08, -0.17, 0.08] })
      .sub(xf(box(0, 0.088, -0.01, 0.028, 0.024, 0.055, 0.012), { pos: [X * 1.08, 0.03, -0.055], rot: [0, yaw, 0] }), { k: 0.004, b: [X * 1.08, 0.13, -0.075, 0.08] })
      .add(tube([[X, 0.09, -0.012], [X, 0.2, -0.004], [X * 0.97, 0.36, 0.0]], [0.048, 0.058, 0.066]), { mat: ROBE, k: 0.006 })
      .add((x, y, z) => { const a = atan2(z, x - X), r = mix(0.092, 0.082, clamp((y - 0.33) / 0.2)) + 0.004 * cos(a * 9 + sd) + 0.003 * cos(a * 5); return max(hypot(x - X * 0.98, z) - r, abs(y - 0.455) - 0.125) * 0.9; }, { mat: ROBE, k: 0.004, b: [X, 0.455, 0, 0.17] });
  }
  // Cuirass.
  S.add((x, y, z) => {
    const [H, dot] = armor(x, y, z), hem = armHem(x, y, z), nk = 1.405 - 0.0 * z, e = y - hem, rim = step(0.0, 0.004, e) * step(0.022, 0.018, e); let d = oval(x, y, z, 0.013);
    d -= mix(H * 0.0072 + dot * 0.0028, 0.0075, rim); return max(d * 0.8, -e * 0.9, y - nk); }, { mat: ARMOR, k: 0.003 });
  // Shoulder straps and ties.
  S.add(lock([[0.105, 1.29, -0.136], [0.1, 1.345, -0.118], [0.094, 1.392, -0.07], [0.092, 1.41, 0.0]], 0.021, [0, 0.6, -1], 0.32, [1, 1, 1]), { mat: ARMOR, sym: 1, k: 0.003 }).add(sphere(0.105, 1.297, -0.142, 0.0075), { mat: ARMOR, sym: 1, k: 0.002 }).add(box(0.03, 1.335, -0.137, 0.018, 0.012, 0.008, 0.005), { mat: ARMOR, k: 0.003 }).add(tube([[0.03, 1.33, -0.144], [0.034, 1.285, -0.158], [0.03, 1.25, -0.165]], [0.005, 0.006, 0.007]), { mat: ARMOR, k: 0.002 });
  // Arms.
  S.add(tube(SH.R, [0.07, 0.064, 0.056]), { mat: ROBE, k: 0.012 }).add(tube([[0.283, 1.095, 0.035], [0.28, 1.075, -0.06], [0.274, 1.072, -0.165]], [0.057, 0.055, 0.05]), { mat: ROBE, k: 0.012 });
  S.add(tube(SH.L, [0.07, 0.064, 0.056]), { mat: ROBE, k: 0.012 }).add(tube([[-0.27, 1.095, 0.012], [-0.274, 1.04, -0.012], [-0.276, 0.985, -0.03]], [0.056, 0.054, 0.052]), { mat: ROBE, k: 0.012 });
  // Lamellar spaulders.
  for (const sd of [1, -1]) {
    const P = sd > 0 ? SH.R : SH.L, tb = tube(P, [0.082, 0.083, 0.08]);
    S.add((x, y, z) => { const d = tb(x, y, z), t = tb.t, i = min(floor(t * 11.999), 11), q = 0; const s0 = t < 0.004 ? ((P[0][0] - x) * sd * 0.35 + (y - P[0][1]) * 0.94) / 0.285 : 0, cx = mix(P[0][0], P[2][0], t), a = atan2(z - 0.02, (x - cx) * sd), [H, dot] = lam(a * 0.0915 + 0.5, (1 - t + max(0, s0)) * 0.285, 0.0479, 0.0475, -1); const cutE = max(t < 0.02 ? 0.02 : -1, t - 0.93 > 0 ? (y < 1.13 ? 1.125 - y : -1) : -1); return max((d - H * 0.0065 - dot * 0.0025) * 0.8, (1.128 - y) * 0.9, 0.125 - x * sd); }, { mat: ARMOR, k: 0.004, b: [P[1][0], P[1][1], P[1][2], 0.26] });
  }
  // Cuff and gripping fist.
  const [gx, gy, gz] = GRIP;
  S.add((x, y, z) => max(hypot(x - 0.274, y - 1.072) - 0.054 - 0.002 * sin(atan2(y - 1.072, x - 0.274) * 7), abs(z + 0.163) - 0.011), { mat: ROBE, k: 0.005, b: [0.274, 1.072, -0.163, 0.07] })
    .add(tube([[0.274, 1.072, -0.15], [0.282, 1.072, -0.185]], [0.03, 0.031]), { mat: SKIN, k: 0.006 })
    .add(ellipsoid(gx + 0.026, gy, gz + 0.012, 0.018, 0.04, 0.034), { mat: SKIN, k: 0.012 });
  for (let i = 0; i < 4; i++) { const y = gy + 0.0315 - i * 0.0205, R = 0.0285 - (i === 3 ? 0.002 : 0), pts = []; for (let q = 0; q <= 6; q++) { const a = 0.45 - q / 6 * 3.75, kn = 1 + 0.1 * abs(sin(q / 6 * PI * 3)); pts.push([gx + cos(a) * R * kn, y - q * 0.0006, gz + sin(a) * R * kn]); } S.add(tube(pts, [0.0108, 0.0112, 0.0102, 0.0094], { n: 3 }), { mat: SKIN, k: 0.003 }); }
  S.add(tube([[gx + 0.018, gy + 0.03, gz + 0.03], [gx - 0.01, gy + 0.045, gz + 0.022], [gx - 0.028, gy + 0.04, gz - 0.002], [gx - 0.026, gy + 0.036, gz - 0.022]], [0.0135, 0.0125, 0.0115, 0.0095]), { mat: SKIN, k: 0.004 })
    .sub(cylinder(gx, gy, gz, 0.0165, 0.09), { k: 0.002, b: [gx, gy, gz, 0.095] });
  // Neck scarf and head.
  S.add((x, y, z) => { const a = atan2(x, -(z - 0.01)), R = hypot(x / 1.02, z - 0.012) - 0.068, w = y - 1.436 + 0.018 * cos(a) + 0.006 * sin(a * 3); return (hypot(R, w * 0.72) - 0.024 + 0.0042 * cos(w * 260 + a * 3 + 2 * noise(x * 20, y * 20, z * 20))) * 0.8; }, { mat: SCARF, k: 0.006, b: [0, 1.436, 0.01, 0.125] })
    .add(tube([[0.012, 1.415, -0.085], [-0.004, 1.385, -0.112], [-0.012, 1.35, -0.133]], [0.015, 0.02, 0.012]), { mat: SCARF, k: 0.008 });
  if (withHead) S.add(H, { k: 0.004, b: [0, 1.57, 0.0, 0.2] }); else S.sub(cylinder(0, 1.44, 0.008, 0.05, 0.09, 0.01), { k: 0.004, mat: BRK, b: [0, 1.44, 0.008, 0.11] });
  // Breaks: hollow forearm, skirt bite, spaulder and nape losses.
  S.sub((x, y, z) => 0 * x + (y - 1.022 + (x + 0.27) * 0.35 + z * 0.4 + noise(x * 45, y * 45, z * 45) * 0.012) * 0.8, { k: 0.002, mat: BRK, b: [-0.28, 0.96, -0.02, 0.095] })
    .sub(tube([[-0.267, 1.12, 0.014], [-0.27, 1.05, -0.008], [-0.276, 0.96, -0.03]], 0.035), { k: 0.004, mat: BRK });
  for (const [x, y, z, r] of [[0.17, 0.48, -0.15, 0.065], [-0.21, 0.46, 0.09, 0.05], [-0.33, 1.27, -0.03, 0.035], [0.02, 0.73, -0.165, 0.03], [0.2, 0.03, -0.21, 0.045], [-0.075, 1.6, 0.012, 0.016], [0.13, 0.84, 0.12, 0.03]]) S.sub((a, b, c) => ellipsoid(x, y, z, r, r * 0.85, r)(a, b, c) + noise(a * 40, b * 40, c * 40) * 0.009 + noise(a * 120, b * 120, c * 120) * 0.003, { k: 0.002, mat: BRK, b: [x, y, z, r + 0.015] });
  finish(S, 0);
  return { sculpt: S, min: [-0.4, -0.01, -0.36], max: [0.4, withHead ? 1.76 : 1.52, 0.33], voxel: 0.0027, tris: withHead ? 68000 : 54000, aoRadius: 0.14, cavity: 0.006, normalWeight: 0.35, meta: { grip: GRIP, neck: [0, HEAD_Y, 0] } };
}
// Terracotta surface shared by body and separate head; dy = offset to body space.
function finish(S, dy) {
  // Re-joined shards: wide worley seams, each shard slightly proud and a shade different.
  const shard = (x, y, z) => { const n = noise(x * 9, y * 9, z * 9) * 0.3 + noise(x * 34, y * 34, z * 34) * 0.07; return worley(x * 4.2 + n, y * 3.4 - n, z * 4.2 + n + 3); };
  S.displace = (x, y, z) => { y += dy; const q = shard(x, y, z), e = q[1] - q[0], id = q[2], inF = y > 1.5 && z < -0.03 ? 0.45 : 1; return fbm(x * 26, y * 26, z * 26, 4) * 0.0017 * inF + (step(0.016, 0.003, e) * 0.0032 - (id - 0.5) * 0.0012) * inF + spall(x, y, z, 13, 0.88, 9) * 0.003 * inF; };
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => { y += dy;
    const t = tagOf(st), n = fbm(x * 12, y * 12, z * 12, 4), n2 = fbm(x * 45, y * 45, z * 45, 3), q = shard(x, y, z), id = q[2], e = q[1] - q[0];
    gain(st, 0.96 + id * 0.3 + n * 0.25 + n2 * 0.2); tintTo(st, [0.4, 0.36, 0.31], step(0.55, 0.9, id) * 0.3); tintTo(st, [0.3, 0.27, 0.25], step(0.1, 0.35, noise(x * 4, y * 4, z * 4 + 8)) * 0.45);
    if (t === T.armor) { // lacing cords keep a little cinnabar, plates a trace of black
      if (y < 1.4 && abs(x) < 0.21) { const [, dot] = armor(x, y, z); tintTo(st, [0.4, 0.13, 0.09], dot * step(-0.05, 0.15, n + n2) * 0.8); } tintTo(st, [0.1, 0.085, 0.08], step(0.05, 0.28, n + n2 * 0.6) * 0.4, 0.6); }
    if (t === T.robe || t === T.scarf) { tintTo(st, [0.33, 0.12, 0.1], step(0.2, 0.3, n + n2 * 0.7) * 0.45); tintTo(st, [0.22, 0.27, 0.22], step(0.2, 0.3, -n + n2 * 0.7) * 0.3); }
    if (t === T.hair) tintTo(st, [0.12, 0.1, 0.09], step(-0.05, 0.2, n2 + n) * 0.6);
    if (t === T.skin) tintTo(st, [0.62, 0.5, 0.42], step(0.12, 0.25, n2 + n * 0.6) * 0.25);
    tintTo(st, [0.09, 0.065, 0.045], step(0.013, 0.003, e) * 0.7);
    if (t === T.brk) { gain(st, 0.8 + n2 * 0.6); tintTo(st, [0.05, 0.035, 0.03], (1 - ao) * 0.9); }
    grime(st, x, y, z, nx, ny, nz, ao, cav, { wear: 0.1, soilK: 0.9, dustK: 0.75, streak: 0.3, soil: [0.17, 0.135, 0.1], dust: [0.44, 0.385, 0.31] });
    tintTo(st, [0.3, 0.23, 0.155], step(0.5, 0.02, y + n * 0.25) * 0.55, 0.95);
  };
}
// High-resolution head alone: origin at the neck joint (body y = 1.458).
export function buildHead() {
  const S = new Sculpt(); S.add(new Placed(head(), HEAD_XF)); S.and((x, y, z) => -y - 0.056 + noise(x * 40, 2, z * 40) * 0.006 + noise(x * 110, 5, z * 110) * 0.002, { k: 0.002, mat: BRK }).sub(cylinder(0, -0.05, 0.01, 0.036, 0.05, 0.01), { k: 0.004, mat: BRK }).sub(ellipsoid(-0.08, 0.152, 0.012, 0.016, 0.014, 0.016), { k: 0.002, mat: BRK });
  finish(S, HEAD_Y);
  return { sculpt: S, min: [-0.1, -0.12, -0.14], max: [0.1, 0.3, 0.14], voxel: 0.0013, tris: 24000, aoRadius: 0.05, cavity: 0.0032 };
}
