// Mummified flesh: leathery hands and heads tight on the bone.
import { mat, clamp, step, mix, abs, min, max, sin, cos, sqrt, PI, smin, smax, hypot, fbm, noise, ridged } from '../sdf.mjs';
import { Fast, Placed, E, Bx, T, shaft, plate, M, ap, mul, rot, add, lerp3 } from './_rem_lib.mjs';
import { skullTop, jaw, BONE } from './_rem_bones.mjs';
export const SKIN = mat(0x63513b, 0.6, 0, 0), NAIL = mat(0x8a7650, 0.42, 0, 0), HAIR = mat(0x17120e, 0.9, 0, 1), GUM = mat(0x1b0d09, 0.7, 0, 0);
// Same frame as the skeletal hand: wrist at origin, fingers -y, palm -z, thumb +x.
export function mummyHand(curl = [0.3, 0.4, 0.4, 0.4, 0.45], spread = 0.1) {
  const S = new Fast(0.03, 0.13), o = { mat: SKIN }; S.tips = [];
  S.add(E(0.001, -0.016, 0.0, 0.025, 0.022, 0.0115), o);
  const F = [[[0.02, -0.027, -0.004], 0.85, [0.043, 0.031, 0.024], 0.0092], [[0.011, -0.03, 0], 0.12, [0.066, 0.041, 0.024, 0.018], 0.0076], [[0.001, -0.031, 0], 0.01, [0.064, 0.045, 0.028, 0.019], 0.0078], [[-0.008, -0.03, 0], -0.1, [0.057, 0.042, 0.027, 0.018], 0.0072], [[-0.0165, -0.029, 0], -0.2, [0.053, 0.033, 0.02, 0.016], 0.0066]], kn = [];
  F.forEach(([p, az, L, r], f) => {
    let a = az + (f ? (2 - f) * spread : spread * 1.2), b = f ? 0.04 : 0.35 + curl[0] * 0.5, q = p; const n = L.length;
    L.forEach((l, i) => {
      if (i) b += Array.isArray(curl[f]) ? curl[f][i - 1] : curl[f] * [1, 1.15, 0.75][i - 1]; if (i) a *= 0.96;
      const d = [sin(a) * cos(b), -cos(a) * cos(b), -sin(b)], e = add(q, d, l), rr = r * [1, 0.95, 0.86, 0.8][f ? i : i + 1], last = i === n - 1;
      S.add(shaft(q, add(e, d, last ? -rr * 0.8 : 0), rr * 1.04, rr * 0.72, last ? rr * 0.78 : rr * 1.04), { ...o, k: 0.0035 });
      if (last) { const up = [-sin(a) * sin(b) * -1, 0, 0], nn = [sin(a) * -sin(b) * -1, cos(a) * -sin(b) * -1 * -1, cos(b)]; const c = add(add(e, d, -rr * 0.5), [0, sin(b) * -1, cos(b)], rr * 0.62); S.add(T([add(c, d, -rr * 0.7), add(c, d, rr * 0.9), add(add(c, d, rr * 1.9), [0, 0, -1], rr * 0.4)], [rr * 0.5, rr * 0.55, rr * 0.12], { m: [1, 1, 1.4] }), { mat: NAIL, k: 0.0008 }); }
      if (!i) kn[f] = e; q = e;
    });
    S.tips.push(q);
    if (f) S.add(T([[F[f][0][0] * 0.7, -0.012, 0.009], add(lerp3(p, kn[f], 0.5), [0, 0, 1], 0.0062), add(kn[f], [0, 0, 1], 0.006)], [0.0026, 0.0024, 0.003]), { ...o, k: 0.004 }); // extensor tendons
  });
  for (let f = 1; f < 4; f++) S.add(plate([F[f][0], F[f + 1][0], lerp3(F[f + 1][0], kn[f + 1], 0.86), lerp3(F[f][0], kn[f], 0.86)], [[0, 1, 2], [0, 2, 3]], 0.0038), { ...o, k: 0.004 });
  S.add(plate([F[0][0], F[1][0], lerp3(F[1][0], kn[1], 0.6), kn[0]], [[0, 1, 2], [0, 2, 3]], 0.0036), { ...o, k: 0.004 });
  return S;
}
// Forearm from the elbow frame: tendons and two bones showing through the skin.
export function mummyArm(L = 0.255) { const S = new Fast(0.04, 0.13), o = { mat: SKIN }; S.add(shaft([-0.008, 0.0, 0.006], [-0.014, -L, 0], 0.02, 0.0115, 0.012), o).add(T([[0.01, -0.01, -0.002], [0.019, -L * 0.5, 0], [0.01, -L, 0]], [0.018, 0.0105, 0.0145]), { ...o, k: 0.012 }); for (const [x, z] of [[-0.007, -0.011], [0.002, -0.0125], [0.008, 0.012]]) S.add(T([[x * 0.6, -L * 0.3, z * 1.0], [x, -L * 0.7, z], [x, -L * 1.03, z * 0.8]], [0.002, 0.0032, 0.0028]), { ...o, k: 0.004 }); return S; }
// Head in skull frame; open = jaw angle.
export function mummyHead(open = 0.6, { hair = 0.45, twist = 0, seed = 0, nose = 1, neck = 1 } = {}) {
  const S = new Fast(0.03, 0.13), jm = mul(M([0, -0.03, 0.002]), mul(M([0, 0, 0], rot(-open, 0, twist)), M([0, 0.026, -0.002]))), A = skullTop(1), A0 = skullTop(0), J = new Placed(jaw(), jm), j = (p) => ap(jm, p);
  const pl = (l, t, th) => plate(l, t, th), cheek = [1, -1].map((s) => pl([[0.05 * s, -0.02, -0.056], [0.062 * s, -0.016, -0.03], [0.063 * s, -0.012, 0.0], j([0.048 * s, -0.08, -0.008]), j([0.036 * s, -0.09, -0.04]), [0.034 * s, -0.042, -0.066], j([0.028 * s, -0.086, -0.056])], [[0, 1, 5], [1, 4, 5], [1, 2, 3], [1, 3, 4], [5, 4, 6]], 0.0026));
  const skin = (x, y, z) => { let d = smin(A0.d(x, y, z) - 0.0023, J.d(x, y, z) - 0.0024, 0.012); const lift = 0.006 * sin(y * 60); d = smin(d, min(cheek[0](x, y, z), cheek[1](x, y, z)) + 0.0 * lift, 0.016); return d; }; skin.bound = [0, -0.02, -0.005, 0.17]; S.add(skin, { mat: SKIN });
  for (const s of [1, -1]) S.add(E(0.0585 * s, 0.012, -0.036, 0.0115, 0.03, 0.036), { mat: SKIN, k: 0.014 }); // skin over the temples
  S.sub(E(0, -0.078 - open * 0.02, -0.078, 0.0265, 0.016 + open * 0.032, 0.046), { k: 0.005, mat: GUM }); // gaping mouth
  S.add(A, { b: [0, -0.06, -0.06, 0.05], k: 0 }).add(J, { b: [...j([0, -0.078, -0.06]), 0.05], k: 0 }); // teeth and gums bared
  for (const s of [1, -1]) S.add(E(0.0315 * s, -0.003, -0.0595, 0.0212, 0.018, 0.0175), { mat: mat(0x4a3826, 0.6, 0, 0), k: 0.004 }).sub(T([[0.018 * s, -0.003, -0.0755], [0.031 * s, -0.006, -0.0795], [0.045 * s, -0.002, -0.0725]], [0.001, 0.0024, 0.001]), { k: 0.002, mat: GUM }); // sunken lids
  if (nose) S.add(E(0, -0.016, -0.084, 0.0115, 0.0145, 0.0115), { mat: SKIN, k: 0.006 }).add(T([[0, 0.004, -0.088], [0, -0.013, -0.0985], [0.001, -0.0245, -0.1005]], [0.005, 0.0055, 0.0065]), { mat: SKIN, k: 0.008 }).add(E(0.007, -0.0265, -0.0935, 0.0055, 0.0045, 0.008), { mat: SKIN, k: 0.005, sym: 1 }).sub(E(0.0048, -0.0305, -0.096, 0.0028, 0.003, 0.0055), { k: 0.0015, sym: 1, mat: GUM });
  for (const s of [1, -1]) { S.add(T([[0.07 * s, 0.008, 0.012], [0.078 * s, 0.018, 0.02], [0.08 * s, 0.006, 0.026], [0.075 * s, -0.012, 0.018], [0.07 * s, -0.018, 0.01]], [0.003, 0.0032, 0.0032, 0.0034, 0.004]), { mat: SKIN, k: 0.004 }); }
  if (neck) S.add(T([[0, -0.03, 0.035], [0, -0.08, 0.04], [0, -0.13, 0.035]], [0.028, 0.024, 0.028]), { mat: SKIN, k: 0.02 }).add(T([[0.05, -0.03, 0.022], [0.03, -0.09, 0.0], [0.012, -0.14, -0.018]], [0.008, 0.007, 0.007]), { mat: SKIN, k: 0.01, sym: 1 }); // neck cords
  if (hair) { const h = (x, y, z) => { const a = A.d(x, y, z); if (abs(a) > 0.03) return max(a - 0.012, 0.012); const line = smax(-(y - 0.045 - 0.55 * max(0, -z - 0.02) - 0.02 * noise(x * 40, 3 + seed, z * 40)), -(y + 0.03 + z * -0.4), -0.0), st = ridged(x * 95 + noise(y * 20, 1, z * 20), y * 26, z * 95, 2) - 0.7, bald = (fbm(x * 17 + seed, y * 17, z * 17, 3) - hair) * 0.12; return smax(a - 0.0048 - st * 0.0065, smax(min(line, z > 0.01 ? -(y + 0.035 - 0.02 * noise(x * 50, 1, z * 50)) : 1), bald, 0.004), 0.003) * 0.7; }; h.bound = [0, 0.045, 0.015, 0.115]; S.add(h, { mat: HAIR, k: 0.001 }); }
  return S;
}
// Ageing paint for leather skin; call from S.paint when st.d === 0.
export function skinPaint(st, x, y, z, ao, cav, seed = 0) {
  const n = fbm(x * 16 + seed, y * 16, z * 16, 4), v = ridged(x * 48 + seed, y * 48, z * 48, 2), k = clamp((1 - ao) * 0.95 + clamp(-cav) * 0.7 + step(0.0, 0.45, n) * 0.5);
  st.c = st.c.map((q, i) => mix(q, [0.075, 0.045, 0.03][i], k * 0.9) * (0.9 + 0.35 * n) + clamp(cav) * [0.12, 0.1, 0.07][i]); st.c = st.c.map((q, i) => mix(q, [0.2, 0.17, 0.12][i], step(0.93, 0.99, v) * 0.35)); st.r = clamp(st.r + 0.15 * k - clamp(cav) * 0.12);
}
