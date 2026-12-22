// Stone sacrificial table, 1.6 x 1.0, top surface at y = 0.98, with blood channels draining to the front (-z) lip.
import { mat, mixMat, fbm, noise, ridged, clamp, step, mix, abs, min, max, sin, cos, sqrt, atan2, floor, PI, TAU, smin, smax, hypot, rng, polygon } from '../sdf.mjs';
import { Relief, Fast, Placed, flat, round, dome, curl, fillCurls, E, Bx, T, M, rot, plate } from './_rem_lib.mjs';
const ST = mat(0x545a58, 0.84, 0, 2), PALE = mat(0x858a80, 0.88, 0, 2), SOOT = mat(0x0d0e0d, 0.95, 0, 2), BL = mat(0x1c0705, 0.42, 0, 0), BL2 = mat(0x2b0f0a, 0.7, 0, 2);
const HX = 0.8, HZ = 0.5, TOP = 0.98, A = 0.735, B = 0.435, PER = 4 * (A + B);
const uOf = (x, z) => { const ex = abs(x) - A, ez = abs(z) - B, cx = clamp(x, -A, A), cz = clamp(z, -B, B); return ez > ex ? (z < 0 ? cx + A : 3 * A + 2 * B - cx) : x > 0 ? 2 * A + cz + B : 4 * A + 3 * B - cz; };
function apron() { // taotie on each long face, one on each end, thunder scrolls between
  const h = 0.2, R = new Relief(0, 0, PER, h, 0.003, true), H = 0.019;
  const face = (u, s) => { const cy = 0.112, L = (pts, r, k = 1) => { for (const f of [-1, 1]) R.stroke(pts.map(([x, y]) => [u + x * f * s, cy + y * s]), r.map((q) => q * s), round(H * k), { id: 1, mode: 'max', gap: 0 }); };
    L([[0.05, 0.42], [0.35, 0.62], [0.75, 0.55], [0.95, 0.75], [1.35, 0.7], [1.4, 0.4]], [0.12, 0.17, 0.15, 0.12, 0.09, 0.02]); L([[0.1, 0.1], [0.4, 0.3], [0.8, 0.22], [1.0, 0.0]], [0.1, 0.13, 0.1, 0.02]); L([[0.22, -0.55], [0.5, -0.35], [0.8, -0.5], [1.1, -0.3], [1.5, -0.4], [1.75, -0.05], [1.6, 0.15]], [0.09, 0.14, 0.12, 0.13, 0.11, 0.09, 0.02]); R.stroke([[u, cy + 0.7 * s], [u, cy - 0.35 * s]], (t) => s * (0.09 + 0.08 * t), round(H * 1.35), { id: 1 });
    for (const f of [-1, 1]) { R.dot(u + 0.45 * f * s, cy + 0.0 * s, 0.17 * s, () => 0.001, { id: 2 }); R.dot(u + 0.45 * f * s, cy + 0.0 * s, 0.125 * s, round(H * 1.5), { id: 1 }); R.dot(u + 0.45 * f * s, cy, 0.035 * s, () => H * 0.7, { id: 2 }); R.stroke([[u + 0.1 * f * s, cy - 0.42 * s], [u + 0.13 * f * s, cy - 0.8 * s]], [0.06 * s, 0.008 * s], round(H), { id: 1 }); } };
  face(A, 0.125); face(3 * A + 2 * B, 0.125); face(2 * A + B, 0.105); face(4 * A + 3 * B, 0.105);
  fillCurls(R, rng(6), [0.02, 0.04, PER - 0.02, h - 0.012], [[0.1, 22], [0.07, 40], [0.045, 50]], [1], H * 0.6, { gap: 0.007, sub: false, prof: round(H * 0.62) }); return R;
}
function leg() { // cabriole leg with a beast mask at the knee and a clawed paw; outward = -z
  const S = new Fast(0.05, 0.14), o = { mat: ST }, k = (v, x) => ({ ...o, k: v, sym: 1, ...x });
  S.add(T([[0, 0.8, 0.02], [0, 0.66, -0.02], [0, 0.46, 0.012], [0, 0.26, 0.04], [0, 0.13, 0.0]], [0.075, 0.1, 0.068, 0.05, 0.06]), o).add(E(0, 0.095, -0.05, 0.07, 0.04, 0.08), { ...o, k: 0.03 });
  for (const x of [0.052, 0.018]) S.add(T([[x, 0.115, -0.07], [x * 1.25, 0.12, -0.122], [x * 1.3, 0.082, -0.148]], [0.02, 0.0215, 0.013]), k(0.01)).add(T([[x * 1.3, 0.1, -0.145], [x * 1.32, 0.075, -0.168]], [0.011, 0.003]), k(0.003));
  S.add(E(0, 0.68, -0.1, 0.075, 0.07, 0.05), { ...o, k: 0.03 }).add(T([[0, 0.73, -0.14], [0, 0.655, -0.165]], [0.018, 0.027]), { ...o, k: 0.015 }).add(T([[0.012, 0.72, -0.143], [0.045, 0.74, -0.135], [0.09, 0.72, -0.09]], [0.014, 0.018, 0.006]), k(0.01)).add(E(0.036, 0.703, -0.138, 0.0165, 0.0145, 0.014), k(0.002)).sub(T([[0, 0.622, -0.158], [0.035, 0.624, -0.142], [0.06, 0.64, -0.11]], [0.011, 0.012, 0.006]), { k: 0.005, sym: 1, mat: SOOT })
    .add(T([[0.03, 0.628, -0.15], [0.032, 0.594, -0.152]], [0.0095, 0.002]), k(0.003)).add(T([[0.05, 0.755, -0.1], [0.088, 0.785, -0.09], [0.1, 0.75, -0.08]], [0.02, 0.016, 0.004]), k(0.01));
  for (let i = 0; i < 4; i++) S.add(T([[0.016 + i * 0.016, 0.6, -0.13 + i * 0.01], [0.016 + i * 0.02, 0.55, -0.105 + i * 0.01], [0.028 + i * 0.022, 0.51, -0.1 + i * 0.014]], [0.012, 0.01, 0.002]), k(0.006));
  return S;
}
export default () => {
  const S = new Fast(0.15, 0.16), R = apron(), rb = (x, z, a, b, r) => { const qx = abs(x) - a + r, qz = abs(z) - b + r; return hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - r; }, slab = (x, y, z, a, b, y0, y1, r) => { const q = rb(x, z, a, b, 0.02) + r, w = max(y - y1, y0 - y) + r; return hypot(max(q, 0), max(w, 0)) + min(max(q, w), 0) - r; };
  const chip = (x, y, z) => 0.03 * step(0.34, 0.62, noise(x * 5 + 1, y * 6, z * 5)) + 0.009 * step(0.1, 0.6, noise(x * 15, y * 15, z * 15));
  const chan = (x, z) => { let g = abs(rb(x, z, 0.66, 0.37, 0.06)) - 0.013; for (const [a, b, c, d] of [[0.13, 0, 0.66, 0.24], [0.13, 0, 0.66, -0.24], [0.1, 0.1, 0.3, 0.37], [0.1, 0.1, 0.3, -0.37]]) { const px = abs(x) - a, pz = z - b * Math.sign(d || 1), ex = c - a, ez = d - b * Math.sign(d || 1), h = clamp((px * ex + pz * ez) / (ex * ex + ez * ez)); g = min(g, hypot(px - ex * h, pz - ez * h) - 0.0105); } g = min(g, max(abs(x) - 0.02, z + 0.36)); return g; };
  S.add((x, y, z) => { const top = TOP - 0.022 * step(0.008, -0.006, chan(x, z)) - 0.05 * step(0.0, -0.05, hypot(x, z * 1.15) - 0.17) + 0.0, c = y > 0.86 ? chip(x, y, z) : 0; return slab(x, y, z, HX - c - 0.012 * step(0.945, 0.93, y) * step(0.905, 0.92, y), HZ - c, 0.885, TOP, 0.009) + max(0, 0) - (y > 0.9 ? top - TOP : 0) * step(-0.02, 0.01, y - TOP + 0.04) * 0.9; }, { mat: ST });
  S.add((x, y, z) => { const a = (x + 5) / 0.115, f = abs(a - floor(a) - 0.5), b = (z + 5) / 0.1087, g = abs(b - floor(b) - 0.5), q = abs(z) - 0.4 > abs(x) - 0.7 ? f : g; return slab(x, y, z, 0.7 - 0.014 * step(0.16, 0.2, 0.5 - q) * step(0.014, 0.02, 0.0375 - abs(y - 0.8475)), 0.4 - 0.014 * step(0.16, 0.2, 0.5 - q) * step(0.014, 0.02, 0.0375 - abs(y - 0.8475)), 0.8, 0.9, 0.006); }, { mat: ST, k: 0.008 });
  S.add((x, y, z) => { const b0 = rb(x, z, A, B, 0.02), u = uOf(x, z); let low = 0.665 + 0.0; const uu = abs(z) - B > abs(x) - A ? abs(x) / A : abs(z) / B; low = 0.625 + 0.05 * step(0.75, 0.1, uu) - 0.045 * step(0.09, 0.0, uu) + 0.012 * sin(uu * 22); const h = y > 0.61 && y < 0.81 && abs(b0) < 0.06 ? R.h(u, y - 0.612) * step(low, low + 0.012, y) + 0.008 * step(0.012, 0.004, abs(y - low - 0.006)) : 0; return smax(smax(max(b0 - h, y - 0.815) , low - y, 0.006), -(rb(x, z, A - 0.07, B - 0.07, 0.02)), 0.004) * 0.85; }, { mat: ST, k: 0.01 });
  S.add((x, y, z) => smax(slab(x, y, z, 0.78 - chip(x, y, z) * 0.7, 0.48 - chip(x, y, z) * 0.7, 0, 0.07, 0.01), -max(rb(x, z, 0.62, 0.32, 0.03)), 0.006), { mat: ST });
  const L = leg(); for (const sx of [1, -1]) for (const sz of [1, -1]) { const q = new Placed(L, M([sx * 0.655, 0, sz * 0.36], rot(0, sz < 0 ? (sx > 0 ? -PI / 4 : PI / 4) : sx > 0 ? -PI * 0.75 : PI * 0.75, 0))); S.add(q, { b: q.bound, k: 0.016 }); }
  const cr = (p, r, m) => { const t = T(p, r, { m }); S.sub(t, { k: 0.003, b: t.bound }); }; cr([[0.42, 0.985, -0.51], [0.4, 0.985, -0.3], [0.47, 0.985, -0.08], [0.43, 0.985, 0.12]], [0.012, 0.007, 0.005, 0.0005], [1, 0.3, 1]); cr([[-0.81, 0.99, 0.2], [-0.6, 0.985, 0.17], [-0.45, 0.985, 0.25]], [0.01, 0.006, 0.0005], [1, 0.3, 1]);
  S.displace = (x, y, z) => fbm(x * 20, y * 20, z * 20, 2) * 0.0016 - step(0.5, 0.78, noise(x * 32, y * 32, z * 32)) * 0.003;
  S.paint = (st, x, y, z, a, b, c, ao, cav) => {
    const n = fbm(x * 4, y * 4, z * 4, 4), f = fbm(x * 24, y * 24, z * 24, 3); let m = mixMat(st, PALE, clamp(max(0, cav) * 0.7 + step(0, 0.5, n) * 0.35)); m = mixMat(m, SOOT, clamp((1 - ao) * 0.95 + clamp(-cav) * 0.55 - 0.08));
    if (y > 0.88) { const g = chan(x, z), bowl = hypot(x, z * 1.15) - 0.17, up = step(0.3, 0.8, b), wet = up * max(step(0.012, -0.002, g), step(0.012, -0.03, bowl)), spill = up * step(0.075, 0.0, min(g, bowl) + 0.13 * n + 0.03 * f) * 0.8; m = mixMat(m, BL2, spill); m = mixMat(m, BL, wet * 0.95); }
    const drip = step(0.1, 0.02, abs(x + 0.012 * sin(y * 30)) + 0.05 * noise(x * 18, y * 2, 1) + (0.98 - y) * 0.06) * step(-0.3, -0.38, z) * step(0.3, 0.95, y + n * 0.3) * (1 - step(0.5, 0.9, b)); m = mixMat(m, BL, drip * 0.85); const run = step(0.32, 0.6, noise(x * 10, y * 0.8, z * 10)) * (1 - step(0.4, 0.85, abs(b))); m = mixMat(m, SOOT, run * 0.4);
    m = mixMat(m, mat(0x5d574a, 0.97, 0, 2), step(0.6, 0.97, b) * clamp(0.25 + n) * 0.5 * (y > 0.88 ? 0.6 : 1)); st.c = m.c.map((q) => q * (1 + f * 0.25)); st.r = m.r;
  };
  return { sculpt: S, min: [-0.86, -0.02, -0.56], max: [0.86, 1.01, 0.56], voxel: 0.0034, tris: 36000, aoRadius: 0.18, cavity: 0.009, lipschitz: 2.2, normalWeight: 0.6, meta: { topY: 0.98 } };
};
