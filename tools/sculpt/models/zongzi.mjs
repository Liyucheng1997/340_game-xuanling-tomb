// 粽子 — a desiccated Han nobleman/woman in a rotting burial robe; skin like parchment shrunk onto the skull.
import { Sculpt, ellipsoid, tube, box, sphere, mat, mixMat, mix, fbm, noise, ridged, worley, clamp, step, abs, max, min, hypot, sin, cos, atan2, smin, smax, polygon } from '../sdf.mjs';
import { J, bones, HEADBONES, muscle, hand, foot, ribs, NAIL } from './_body.mjs';
import { cranium, mandible, STAIN } from './_skull.mjs';
export const variants = ['body', 'head'];

const SKIN = mat(0x5d5240, 0.62, 0, 0), SKIND = mat(0x2a231a, 0.55, 0, 0), MOLD = mat(0x666a5c, 0.95, 0, 0), ROT = mat(0x14100b, 0.4, 0, 0);
const SILK = mat(0x2b2a33, 0.78, 0, 1), SILK2 = mat(0x4a1a16, 0.8, 0, 1), GOLD = mat(0x6d5528, 0.55, 0.25, 1), UNDER = mat(0x6b5f49, 0.92, 0, 1);
const skinM = (x, y, z) => mixMat(SKIN, SKIND, clamp(0.4 + fbm(x * 22, y * 16, z * 22, 4) * 1.4));

function body() {
  const S = new Sculpt(), sh = J.shoulder, el = J.elbow, ha = J.hand, hp = J.hip, kn = J.knee, ft = J.foot, sk = { mat: skinM };
  // Shrunken torso and limbs beneath the robe.
  S.add(ellipsoid(0, 1.33, 0.032, 0.118, 0.17, 0.082), { ...sk, rig: ['chest', 'spine'] });
  ribs(S, { from: 0, to: 9, m: skinM, r: 0.0065, k: 0.016, grow: 0.002 });
  S.add(tube([[0.014, 1.452, -0.05], [0.07, 1.47, -0.044], [0.12, 1.476, 0.0], [0.172, 1.47, 0.018]], [0.0095, 0.008, 0.008, 0.01]), { ...sk, sym: 1, k: 0.02, rig: ['chest', 'shoulder*'] })
    .add(tube([[0, 1.45, 0.035], [0, 1.6, 0.022]], [0.038, 0.034]), { ...sk, rig: ['neck', 'chest', 'head'], k: 0.03 });
  for (const [a, b, c] of [[[0.012, 1.455, -0.046], [0.034, 1.51, -0.026], [0.05, 1.59, 0.02]], [[0.03, 1.46, -0.03], [0.045, 1.52, 0.01], [0.054, 1.59, 0.035]], [[0.006, 1.46, -0.043], [0.013, 1.52, -0.03], [0.018, 1.59, -0.02]]]) S.add(tube([a, b, c], [0.0055, 0.0065, 0.006]), { ...sk, sym: 1, k: 0.01, rig: ['neck', 'chest', 'head'] });
  S.add(tube([sh, [mix(sh[0], el[0], 0.5), mix(sh[1], el[1], 0.5), 0.032], el], [0.032, 0.02, 0.021]), { ...sk, sym: 1, k: 0.03, rig: ['shoulder*', 'elbow*', 'chest'] })
    .add(tube([el, [mix(el[0], ha[0], 0.3), mix(el[1], ha[1], 0.3), 0.032], ha], [0.0215, 0.0195, 0.0145]), { ...sk, sym: 1, k: 0.015, rig: ['elbow*', 'hand*', 'shoulder*'] });
  for (const o of [[-0.008, 0.011], [0.009, 0.009], [0.004, -0.012]]) S.add(tube([[mix(el[0], ha[0], 0.35) + o[0], mix(el[1], ha[1], 0.35), 0.03 + o[1]], [ha[0] + o[0] * 0.7, ha[1], ha[2] + o[1] * 0.8]], [0.005, 0.004]), { ...sk, sym: 1, k: 0.006, rig: ['elbow*', 'hand*'] });
  hand(S, { skin: skinM, thick: 0.92, claw: 0.085 });
  S.add(tube([kn, ft], [0.026, 0.017]), { ...sk, sym: 1, k: 0.02, rig: ['knee*', 'foot*'] }); foot(S, { skin: skinM });
  // ---- Robe: a deep-wrapped shenyi, shell-like cloth with gravity folds.
  const fold = (x, y, z, n, amp) => { const a = atan2(x, -z); const low = step(1.15, 0.35, y); return (sin(a * n + noise(x * 3, y * 1.4, z * 3) * 3.2) * 0.55 + sin(a * n * 2.3 + 2 + noise(x * 5 + 9, y * 2, z * 5) * 3) * 0.3) * amp * (0.35 + low); };
  const prof = (y) => y > 1.3 ? mix(0.152, 0.128, clamp((y - 1.3) / 0.2)) : y > 1.02 ? mix(0.12, 0.152, step(1.02, 1.3, y)) : mix(0.285, 0.12, Math.pow(clamp((y - 0.1) / 0.92), 0.62));
  const torn = (x, y, z) => { const a = atan2(x, -z); return 0.1 + 0.13 * (noise(a * 2.2, 1.3, 7) + 0.4) + 0.12 * abs(noise(a * 7.5, 3, 1)) + 0.03 * noise(a * 26, 0, 4); };
  const robeD = (x, y, z) => { const r = prof(y), e = hypot(x / 1.12, (z - 0.022) / 0.8), d = (e - r) * 0.8 + fold(x, y, z, 7, 0.0145); return d; };
  const holes = (x, y, z) => (fbm(x * 8 + 3, y * 5.5, z * 8, 4) - 0.33 - 0.12 * step(0.75, 1.15, y)) * 0.09;
  const robe = (x, y, z) => { const d = robeD(x, y, z); let v = abs(d) - 0.0042; v = max(v, torn(x, y, z) - y, y - 1.492 + 0.05 * step(0.05, 0.0, abs(x)) * 0); v = max(v, holes(x, y, z)); // V-neck
    const neck = (0.045 + (y - 1.33) * 0.36) - abs(x + 0.012); return max(v, y > 1.3 && z < 0.02 ? neck * 0.7 : -1); };
  const trim = (x, y, z) => { const wrap = x * 0.86 + (1.32 - y) * 0.33 - 0.03; return z < 0 && y < 1.36 ? abs(wrap) - 0.032 : 1; };
  const cloud = (u, v) => { const c = worley(u * 9, v * 9, 1.7, 0.8), q = sin(c[0] * 20 + c[2] * 6); return q; };
  const robeM = (x, y, z) => { const a = atan2(x, -z), t = trim(x, y, z), pat = cloud(a * 0.9, y), n = fbm(x * 7, y * 7, z * 7, 4); let m = mixMat(SILK, GOLD, step(0.55, 0.85, pat) * 0.5 * clamp(0.75 + n)); if (t < 0) m = mixMat(SILK2, GOLD, step(0.55, 0.8, sin(y * 160) * sin(a * 60)) * 0.6); const fade = clamp(0.25 + n * 0.9 + step(0.55, 0.12, y) * 0.6); m = mixMat(m, mat(0x2a2118, 0.95, 0, 1), fade); return m; };
  S.add(robe, { mat: robeM, rig: { hips: 0.8, spine: 0.9, chest: 1, hipL: 0.9, hipR: 0.9, kneeL: 0.7, kneeR: 0.7 }, k: 0.003 });
  // Second wrap layer spiralling to the hip, waist sash and hanging knot.
  S.add((x, y, z) => { const a = atan2(x, -z), edge = y - (0.62 + 0.13 * a + 0.03 * noise(a * 6, 2, 2)); const d = abs(robeD(x, y, z) - 0.009) - 0.0036; return max(d, -edge, y - 1.03, holes(x + 4, y, z)); }, { mat: robeM, rig: { hips: 1, spine: 0.6, hipL: 0.8, hipR: 0.8 }, k: 0.003 });
  S.add((x, y, z) => { const e = hypot(x / 1.12, (z - 0.022) / 0.8), w = 1.045 + sin(atan2(x, -z) * 2 + 1) * 0.008; const cr = sin((y - w) * 330 + noise(x * 12, 0, z * 12) * 2) * 0.0022; return max((e - 0.128) * 0.8 - 0.006 - cr, abs(y - w) - 0.04) * 0.9; }, { mat: (x, y, z) => mixMat(SILK2, mat(0x1a100c, 0.9, 0, 1), clamp(0.45 + fbm(x * 12, y * 12, z * 12, 3))), rig: ['spine', 'hips'], k: 0.006 });
  for (const [dx, l] of [[-0.028, 0.34], [0.018, 0.27]]) { const f = muscle([[dx, 1.04, -0.108], [dx - 0.01, 1.04 - l * 0.5, -0.158], [dx + 0.012, 1.04 - l, -0.175]], [0.02, 0.024, 0.028], { n: [0, 0, 1], s: 0.14, fib: 0 }); const g = (x, y, z) => max(f(x, y, z), 0.006 - 0.05 * abs(noise(x * 22, y * 8, z * 22)) - 0.05 * step(1.04 - l, 1.04 - l * 0.7, y)); g.bound = f.bound; S.add(g, { mat: SILK2, rig: ['hips'], k: 0.004 }); }
  // Crossed collar bands.
  for (const g of [1, -1]) S.add(muscle([[g * 0.055, 1.52, 0.045], [g * 0.07, 1.485, -0.02], [g * 0.035, 1.39, -0.083], [-g * 0.045, 1.24, -0.108 - (g > 0 ? 0.005 : 0)], [-g * 0.1, 1.12, -0.075]], [0.022, 0.025, 0.027, 0.028, 0.024], { n: [g * 0.4, 0.2, -1], s: 0.22, fib: 0 }), { mat: (x, y, z) => mixMat(g > 0 ? SILK2 : UNDER, mat(0x1d1511, 0.95, 0, 1), clamp(0.3 + fbm(x * 14, y * 14, z * 14, 4) * 1.3)), rig: ['chest', 'neck', 'spine'], k: 0.006 });
  // Great hanging sleeves, open at the wrist and ripped along the lower edge.
  const drop = (t) => 0.05 + 0.24 * t * t, sl = (x, y, z) => { // x > 0 side
    const ax = [ha[0] - sh[0], ha[1] - sh[1], ha[2] - sh[2]], L2 = ax[0] ** 2 + ax[1] ** 2 + ax[2] ** 2, px = x - sh[0], py = y - sh[1], pz = z - sh[2], t = clamp((px * ax[0] + py * ax[1] + pz * ax[2]) / L2, -0.12, 0.97);
    let qx = px - ax[0] * t, qy = py - ax[1] * t, qz = pz - ax[2] * t; const w = 0.052 + 0.055 * t, back = clamp(qz / 0.3) * drop(t); // hangs backwards/down in rest pose
    const rr = hypot(qx * 1.15, qy * 1.15, max(qz - back, min(qz, 0)) * 1.0); const f = (sin(t * 26 + qz * 22 + noise(x * 9, y * 9, z * 9) * 2.5) * 0.5 + noise(x * 14, y * 9, z * 14) * 0.7) * 0.008;
    let d = abs(rr - w + f) - 0.0036; d = max(d, (t - 0.9 - 0.06 * noise(qz * 20, qx * 20, 3)) * 0.3, -(t + 0.045)); return max(d * 0.8, holes(x + 2, y, z)); };
  S.add((x, y, z) => { const t = clamp((x - 0.03) / 0.155), d = hypot(y - mix(1.468, 1.43, t * t), (z - 0.03) / 1.25) - mix(0.052, 0.062, t), q = abs(d + noise(x * 16, y * 16, z * 16) * 0.006) - 0.0036; return max(q, x - 0.2, 0.045 - x, 1.33 - y) * 0.8; }, { mat: robeM, sym: 1, rig: ['chest', 'shoulder*'], k: 0.012, b: [0.11, 1.45, 0.03, 0.16] });
  S.add(sl, { mat: (x, y, z) => robeM(x, y + 0.3, z + 0.05), sym: 1, rig: ['shoulder*', 'elbow*', 'chest'], k: 0.016, b: [0.28, 1.18, 0.1, 0.42] });
  S.displace = (x, y, z) => fbm(x * 55, y * 55, z * 55, 3) * 0.0009 + ridged(x * 30, y * 9, z * 30, 2) * 0.0007;
  S.paint = (st, x, y, z, a, b, c, ao, cav) => {
    const n = fbm(x * 9, y * 9, z * 9, 4); let m = st; const cloth = st.d === 1;
    m = mixMat(m, ROT, clamp((1 - ao) * 0.95 + max(0, n - 0.1) * 0.9)); m = mixMat(m, MOLD, step(0.18, 0.45, fbm(x * 16 + 7, y * 16, z * 16, 4)) * (cloth ? 0.42 : 0.55) * clamp(0.5 + b * 0.5));
    if (cloth) m = mixMat(m, mat(0x3a2c1c, 0.98, 0, 1), step(0.4, 0.05, y) * 0.75); st.c = m.c.map((q) => q * (0.92 + clamp(cav) * 0.5)); st.r = m.r; st.m = m.m; st.d = cloth ? 1 : 0;
  };
  return { sculpt: S, bones: bones(), min: [-0.54, -0.02, -0.38], max: [0.54, 1.64, 0.44], voxel: 0.0032, tris: 82000, aoRadius: 0.14, cavity: 0.006, lipschitz: 2 };
}

const OPEN = 0.16;
function head() {
  const S = new Sculpt(), sk = cranium({ skip: [3] }), jw = mandible({ skip: [10] }), Y = 0.045, Z = -0.012;
  const lj = (y, z) => { const a = y - Y + 0.022, b = z - Z - 0.002; return [-0.022 + cos(OPEN) * a - sin(OPEN) * b, 0.002 + sin(OPEN) * a + cos(OPEN) * b]; };
  const skd = (x, y, z) => sk.d(x, y - Y, z - Z), jwd = (x, y, z) => { const [a, b] = lj(y, z); return jw.d(x, a, b); };
  const child = (d, f) => { const g = new Sculpt(); g.d = d; g.state = f; return g; };
  S.add(child(skd, (x, y, z, o) => sk.state(x, y - Y, z - Z, o)), { rig: ['head'] });
  S.add(child(jwd, (x, y, z, o) => { const [a, b] = lj(y, z); return jw.state(x, a, b, o); }), { rig: ['jaw'] });
  // Parchment skin: skull offset, holes only around teeth and torn cheek; sockets webbed and dark.
  const holeS = (x, y, z) => { const ly = y - Y, lz = z - Z; return step(-0.047, -0.054, ly) * step(-0.05, -0.062, lz) + step(0.1, 0.3, fbm(x * 30 + 11, y * 26, z * 30, 4)) * step(0.02, 0.05, x) * step(-0.01, -0.03, ly) * 0.9 + step(0.32, 0.45, fbm(x * 26, y * 26, z * 26, 3)) * 0.6; };
  const skinH = (x, y, z) => { const w = ridged(x * 60, y * 60, z * 60, 3), wr = sin(y * 620 + noise(x * 50, y * 20, z * 50) * 5) * step(0.05, 0.09, y) * step(-0.06, -0.09, z); return skd(x, y, z) - 0.0034 + 0.0068 * clamp(holeS(x, y, z)) - w * 0.001 - wr * 0.0005; };
  S.add(skinH, { mat: skinM, rig: ['head'], k: 0.009 });
  S.add((x, y, z) => { const [ly, lz] = lj(y, z); const h = step(-0.088, -0.081, ly) * step(-0.035, -0.05, lz) + step(0.12, 0.3, fbm(x * 28, y * 24, z * 28, 4)) * 0.7; return jwd(x, y, z) - 0.0034 + 0.0068 * clamp(h) - ridged(x * 60, y * 40, z * 60, 3) * 0.0012; }, { mat: skinM, rig: ['jaw'], k: 0.006 });
  // Sunken cheeks: thin membrane from cheekbone to jaw, sinews of dried lip.
  const at = (p) => [p[0], p[1] + Y, p[2] + Z];
  for (const g of [1, -1]) { const f = muscle([[g * 0.056, -0.02, -0.035], [g * 0.0475, -0.048, -0.036], [g * 0.049, -0.08, -0.03]].map(at), [0.024, 0.026, 0.02], { n: [1, 0, -0.25], s: 0.1, fib: 0 }); const q = (x, y, z) => max(f(x, y, z), (g > 0 ? 0.003 : -0.004) - 0.013 * abs(fbm(x * 60 + g, y * 34, z * 60, 3))); q.bound = f.bound; S.add(q, { mat: skinM, rig: ['jaw', 'head'], k: 0.008 }); }
  for (let i = 0; i < 7; i++) { const x = -0.022 + i * 0.0075; S.add(tube([at([x, -0.047, -0.0885 + abs(x) * 0.35]), at([x * 1.03, -0.062, -0.0935 + abs(x) * 0.4]), at([x * 1.02 + 0.001, -0.073 - (i % 3) * 0.004, -0.088 + abs(x) * 0.4])], [0.0022, 0.0009, 0.0004]), { mat: SKIND, rig: ['head'], k: 0.002 }); }
  // Nose cartilage collapsed, withered ears.
  S.add(tube([at([0, 0.004, -0.09]), at([0.001, -0.012, -0.1]), at([0.0, -0.023, -0.098])], [0.0062, 0.005, 0.0042]), { mat: skinM, rig: ['head'], k: 0.008 });
  S.sub(ellipsoid(0.0052, -0.024 + Y, -0.1 + Z, 0.0038, 0.0065, 0.01), { sym: 1, k: 0.002, mat: ROT });
  S.add((x, y, z) => { const p = at([0.074, -0.006, 0.006]); const X = x - p[0], A = hypot((y - p[1]) / 1.5, z - p[2] - (y - p[1]) * 0.25); return max(abs(X - A * 0.35 + 0.003) - 0.0022, A - 0.018 + noise(y * 90, z * 90, 1) * 0.003) * 0.8; }, { mat: skinM, sym: 1, rig: ['head'], k: 0.005, b: [0.077, 0.04, -0.006, 0.035] });
  // Eyes: shrunken, cataract white, deep in the socket.
  const e = at([0.0312, -0.002, -0.058]);
  S.add(sphere(e[0], e[1], e[2], 0.0128), { sym: 1, b: [...e, 0.0135], rig: ['head'], k: 0.0015, mat: (x, y, z) => { const r = hypot(x - e[0] + 0.001, y - e[1] - 0.001); return r < 0.0048 ? mat(0x9aa08e, 0.12, 0, 0, 0.45) : mixMat(mat(0x5c5440, 0.25, 0, 0), ROT, step(0.005, 0.011, r)); } });
  for (const g of [1, -1]) S.add(tube([at([0.016, 0.006, -0.077]), at([0.031, 0.0095, -0.081]), at([0.046, 0.003, -0.066])], [0.003, 0.0045, 0.003]), { mat: skinM, sym: 1, rig: ['head'], k: 0.006 });
  S.add(ellipsoid(0, -0.02, 0.012, 0.034, 0.034, 0.034), { mat: ROT, rig: ['head'], k: 0.02 }).add(tube([[0, -0.01, 0.012], [0, -0.05, 0.016]], [0.033, 0.031]), { mat: skinM, rig: ['head'], k: 0.015 });
  // Jade cicada wedged on the tongue (含蝉).
  S.add(ellipsoid(0, -0.0675 + Y, -0.062 + Z, 0.0095, 0.0055, 0.019), { mat: mat(0x5a7a5c, 0.18, 0, 2), rig: ['jaw'], k: 0.001 });
  S.displace = (x, y, z) => fbm(x * 90, y * 90, z * 90, 3) * 0.0006;
  S.paint = (st, x, y, z, a, b, c, ao, cav) => {
    if (st.e > 0.2) { st.r = 0.1; return; } const tooth = st.c[0] > 0.7, n = fbm(x * 26, y * 26, z * 26, 4);
    let m = mixMat(st, ROT, clamp((1 - ao) * (tooth ? 1.7 : 1.25) + max(0, n) * 0.5)); if (!tooth) m = mixMat(m, MOLD, step(0.1, 0.42, fbm(x * 34 + 7, y * 34, z * 34, 4)) * 0.5 * clamp(0.6 + b * 0.5)); else m = mixMat(m, mat(0x6b5430, 0.4, 0, 0), 0.55);
    const v = ridged(x * 40, y * 28, z * 40, 3); if (v > 0.92 && !tooth) m = mixMat(m, mat(0x1e1a1c, 0.5, 0, 0), (v - 0.92) * 9); st.c = m.c.map((q) => q * (0.95 + clamp(cav) * 0.4)); st.r = m.r; st.d = 0;
  };
  return { sculpt: S, bones: HEADBONES, min: [-0.105, -0.1, -0.135], max: [0.105, 0.18, 0.13], voxel: 0.0009, tris: 46000, aoRadius: 0.035, cavity: 0.002, normalWeight: 0.15 };
}
export default (v) => (v === 'head' ? head() : body());
