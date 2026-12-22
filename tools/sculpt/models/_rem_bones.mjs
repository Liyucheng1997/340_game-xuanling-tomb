// Anatomical adult skeleton (about 1.65 m), one Sculpt per bone, posed by frames and two-bone IK.
// Bone-local axes: proximal joint at origin, shaft down -y, front -z, lateral +x (mirrored for the other side).
import { Sculpt, mat, clamp, step, mix, abs, min, max, sin, cos, sqrt, PI, TAU, smin, smax, hypot, fbm, noise } from '../sdf.mjs';
import { cranium, mandible, BONE, STAIN } from './_skull.mjs';
import { Fast, Placed, E, Bx, T, shaft, plate, boundOf, M, ap, mul, rot, aim, ik, add, vsub, nrm, cross, lerp3, rv, len, I3 } from './_rem_lib.mjs';
export { BONE, STAIN };
const o = { mat: BONE }, K = (k, x) => ({ ...o, k, ...x });
const ball = (x, y, z, r) => E(x, y, z, r, r, r);
const memo = (f) => { const m = new Map(); return (...a) => { const k = a.join(); if (!m.has(k)) m.set(k, f(...a)); return m.get(k); }; };
const B = () => new Fast(0.03, 0.13);

// ------------------------------------------------------------ skull (parts re-homed into culled sculpts)
export const skullTop = memo((teeth = 1) => { const S = B(), C = cranium({ teeth: !!teeth }); S.parts = C.parts.map((p) => ({ ...p, k: p.k })); S._b = [0, 0.015, 0.0, 0.135]; return S; });
export const jaw = memo(() => { const S = B(); S.parts = mandible().parts; S._b = [0, -0.06, -0.04, 0.085]; return S; });
// Fewer teeth, cheaper: for piles seen from a distance.
export const skullLite = memo(() => { const S = B(), C = cranium({ teeth: false }); S.parts = C.parts; S.add(T([[0, -0.058, -0.086], [0.014, -0.058, -0.081], [0.0235, -0.058, -0.064], [0.027, -0.057, -0.046]], 0.0052, { m: [1, 0.6, 1] }), K(0.003, { sym: 1 })); S._b = [0, 0.015, 0.0, 0.13]; return S; });

// ------------------------------------------------------------ limbs
export const FEM = [0.024, -0.43, 0], TIB = [0, -0.365, 0], HUM = [0, -0.3, 0], ULN = [0, -0.255, 0];
export const femur = memo(() => B()
  .add(ball(0, 0, 0, 0.0235), K(0)).add(shaft([0, 0, 0], [0.047, -0.034, 0.002], 0.018, 0.0138, 0.02), K(0.008)).add(E(0.058, -0.024, 0.006, 0.0155, 0.027, 0.021), K(0.014)).add(E(0.034, -0.07, 0.014, 0.01, 0.014, 0.009), K(0.012))
  .add(T([[0.052, -0.04, 0.002], [0.051, -0.14, -0.012], [0.041, -0.27, -0.012], [0.028, -0.385, -0.002]], [0.0185, 0.0138, 0.0135, 0.0185]), K(0.014)).add(T([[0.049, -0.09, 0.012], [0.045, -0.2, 0.004], [0.038, -0.3, 0.006]], [0.003, 0.0055, 0.003]), K(0.008)) // linea aspera
  .add(E(0.046, -0.418, 0.006, 0.0175, 0.025, 0.031), K(0.014)).add(E(0.003, -0.42, 0.006, 0.0165, 0.026, 0.032), K(0.014)).add(E(0.024, -0.405, -0.008, 0.026, 0.022, 0.018), K(0.012))
  .sub(E(0.025, -0.44, 0.024, 0.0085, 0.022, 0.026), { k: 0.008, mat: STAIN }).sub(E(0.024, -0.415, -0.036, 0.009, 0.03, 0.011), { k: 0.01 }).sub(E(0.012, -0.012, 0, 0.004, 0.004, 0.004), { k: 0.003 }));
export const tibia = memo(() => B()
  .add(E(0.02, -0.02, 0.003, 0.0215, 0.013, 0.0235), K(0)).add(E(-0.02, -0.02, 0.003, 0.0225, 0.013, 0.0245), K(0.012)).add(E(0, -0.034, 0.0, 0.026, 0.026, 0.02), K(0.016)).add(E(0, -0.052, -0.017, 0.009, 0.018, 0.009), K(0.012))
  .add(T([[0, -0.035, 0], [-0.002, -0.12, -0.004], [-0.002, -0.25, 0], [0, -0.345, 0]], [0.021, 0.013, 0.0102, 0.0135]), K(0.014)).add(T([[0.0, -0.055, -0.019], [0.002, -0.15, -0.0155], [-0.001, -0.27, -0.009]], [0.005, 0.0045, 0.003]), K(0.009))
  .add(E(0, -0.35, 0.0, 0.0195, 0.0125, 0.0175), K(0.012)).add(E(-0.0185, -0.366, -0.002, 0.0068, 0.0145, 0.011), K(0.009)).sub(E(0.004, -0.374, 0, 0.018, 0.0125, 0.03), { k: 0.004 })
  .add(E(0.032, -0.032, 0.013, 0.0105, 0.012, 0.0105), K(0.002)).add(T([[0.032, -0.038, 0.013], [0.03, -0.19, 0.012], [0.025, -0.335, 0.004]], [0.0062, 0.0048, 0.0055]), K(0.006)).add(E(0.024, -0.362, 0.004, 0.0072, 0.02, 0.01), K(0.006)));
export const patella = memo(() => B().add(E(0, 0, 0, 0.021, 0.022, 0.009), K(0)).add(E(0, -0.014, 0, 0.011, 0.014, 0.007), K(0.008)));
export const humerus = memo(() => B()
  .add(E(-0.004, 0.0, 0.004, 0.0225, 0.0235, 0.0225), K(0)).add(E(0.015, -0.002, -0.006, 0.0135, 0.018, 0.015), K(0.01)).add(E(0.006, -0.008, -0.018, 0.0065, 0.011, 0.0065), K(0.008))
  .add(T([[0.005, -0.012, -0.001], [0.0085, -0.08, 0], [0.005, -0.19, 0.0], [0.0, -0.268, 0]], [0.0175, 0.0108, 0.0094, 0.012]), K(0.012)).add(E(0.0125, -0.115, -0.003, 0.005, 0.028, 0.006), K(0.01))
  .add(E(0, -0.281, 0, 0.027, 0.019, 0.0078), K(0.012)).add(ball(-0.0275, -0.283, 0.003, 0.0072), K(0.008)).add(ball(0.0235, -0.282, 0, 0.006), K(0.008)).add(E(-0.0115, -0.299, -0.002, 0.0095, 0.0118, 0.0118), K(0.004)).add(ball(0.0115, -0.298, -0.005, 0.0098), K(0.004))
  .sub(E(-0.002, -0.279, 0.012, 0.0095, 0.01, 0.0072), { k: 0.004, mat: STAIN }).sub(E(-0.004, -0.28, -0.0115, 0.008, 0.007, 0.005), { k: 0.004 }));
export const ulna = memo(() => { const S = B()
  .add(E(-0.008, 0.007, 0.013, 0.0098, 0.014, 0.0088), K(0)).add(E(-0.008, -0.018, -0.006, 0.009, 0.007, 0.009), K(0.006)).add(T([[-0.008, -0.004, 0.012], [-0.011, -0.075, 0.007], [-0.016, -0.165, 0.002], [-0.0175, -0.243, 0]], [0.0118, 0.0075, 0.0058, 0.0052]), K(0.01)).add(E(-0.0175, -0.247, 0, 0.0072, 0.007, 0.0068), K(0.004)).add(ball(-0.02, -0.255, 0.004, 0.003), K(0.004)).sub(E(-0.01, -0.0, -0.002, 0.014, 0.0112, 0.0112), { k: 0.003 }); return S; });
export const radius = memo(() => B()
  .add(E(0.012, -0.0155, -0.004, 0.0108, 0.0055, 0.0108), K(0)).add(T([[0.012, -0.018, -0.004], [0.0125, -0.05, -0.002], [0.02, -0.13, 0.0], [0.0145, -0.2, 0], [0.01, -0.24, 0]], [0.0066, 0.0062, 0.0066, 0.0078, 0.011]), K(0.004)).add(ball(0.007, -0.045, -0.006, 0.0062), K(0.006)).add(E(0.0085, -0.246, 0, 0.0165, 0.009, 0.0108), K(0.01)).add(E(0.022, -0.252, 0, 0.0045, 0.009, 0.0055), K(0.006)));

// Hand: wrist at origin, fingers -y, palm -z, thumb +x. curl[5] thumb..little (radians per joint), spread.
export function hand(curl = [0.3, 0.4, 0.4, 0.4, 0.45], spread = 0.1, S = B()) {
  for (const [x, y, z, a, b, c] of [[0.013, -0.008, 0, 0.0085, 0.0075, 0.0075], [0.0, -0.007, 0, 0.0072, 0.007, 0.008], [-0.012, -0.009, -0.001, 0.0068, 0.0068, 0.007], [0.019, -0.021, -0.003, 0.0072, 0.0068, 0.0072], [0.008, -0.021, 0, 0.006, 0.0072, 0.0075], [-0.002, -0.02, 0, 0.007, 0.0095, 0.008], [-0.0135, -0.021, -0.001, 0.0072, 0.0075, 0.0075], [-0.012, -0.012, -0.008, 0.005, 0.005, 0.004]]) S.add(E(x, y, z, a, b, c), K(0.0012));
  const F = [[[0.02, -0.027, -0.004], 0.85, [0.043, 0.031, 0.024], 0.0068], [[0.011, -0.03, 0], 0.12, [0.066, 0.041, 0.024, 0.018], 0.0056], [[0.001, -0.031, 0], 0.01, [0.064, 0.045, 0.028, 0.019], 0.0057], [[-0.008, -0.03, 0], -0.1, [0.057, 0.042, 0.027, 0.018], 0.0053], [[-0.0165, -0.029, 0], -0.2, [0.053, 0.033, 0.02, 0.016], 0.0049]];
  const tips = [];
  F.forEach(([p, az, L, r], f) => {
    let a = az + (f ? (2 - f) * spread : spread * 1.2), b = f ? 0.04 : 0.35 + curl[0] * 0.5, q = p; const n = L.length;
    L.forEach((l, i) => {
      if (i) b += Array.isArray(curl[f]) ? curl[f][i - 1] : curl[f] * [1, 1.15, 0.75][i - 1]; if (i) a *= 0.96;
      const d = [sin(a) * cos(b), -cos(a) * cos(b), -sin(b)], e = add(q, d, l), rr = r * [1, 0.95, 0.82, 0.72][f ? i : i + 1], last = i === n - 1;
      S.add(shaft(add(q, d, rr * 0.8), add(e, d, last ? -rr * 0.5 : -rr * 0.9), rr * 1.22, rr * 0.62, last ? rr * 0.72 : rr * 1.12), K(0.0008)); q = e;
    });
    tips.push(q);
  });
  S.tips = tips; return S;
}
// Foot: ankle at origin, toes -z, sole at y about -0.066, lateral +x.
export function foot(drop = 0.1, S = B()) {
  S.add(E(-0.001, -0.012, -0.003, 0.0165, 0.0135, 0.022), K(0)).add(E(-0.003, -0.02, -0.024, 0.012, 0.011, 0.011), K(0.008)).add(E(0.004, -0.036, 0.026, 0.0145, 0.0165, 0.032), K(0.002)).add(E(0.004, -0.044, 0.052, 0.0155, 0.019, 0.0145), K(0.01)).add(E(0.013, -0.034, -0.004, 0.009, 0.011, 0.014), K(0.008))
    .add(E(-0.008, -0.023, -0.037, 0.0165, 0.0125, 0.0075), K(0.0012)).add(E(0.017, -0.038, -0.028, 0.0115, 0.011, 0.0155), K(0.0012));
  for (const [x, z, y] of [[-0.019, -0.055, -0.029], [-0.007, -0.053, -0.024], [0.004, -0.052, -0.027]]) S.add(E(x, y, z, 0.0068, 0.011, 0.0105), K(0.0012));
  [[-0.02, -0.03, 0.068, 0.0082, 0.16, [0.031, 0.024]], [-0.008, -0.027, 0.075, 0.0054, 0.05, [0.027, 0.014, 0.01]], [0.003, -0.03, 0.072, 0.0052, -0.06, [0.025, 0.013, 0.01]], [0.013, -0.036, 0.069, 0.005, -0.16, [0.022, 0.011, 0.009]], [0.022, -0.041, 0.066, 0.0052, -0.27, [0.02, 0.009, 0.009]]].forEach(([x, y, l, r, a, P], i) => {
    const z = i < 3 ? -0.066 : -0.047; let q = [x, y, z], e = [x - sin(a) * l, -0.058, z - cos(a) * l]; S.add(shaft(q, e, r * 1.35, r * 0.72, r * 1.25), K(0.001)); q = e; let b = -0.25 + drop;
    P.forEach((L, k) => { const d = [-sin(a) * cos(b), -sin(b), -cos(a) * cos(b)], n = add(q, d, L), rr = r * [0.95, 0.8, 0.7][k]; S.add(shaft(add(q, d, rr), add(n, d, -rr * 0.7), rr * 1.2, rr * 0.7, rr * 1.05), K(0.0008)); q = n; b += 0.35 + drop; });
  });
  return S;
}

// ------------------------------------------------------------ girdles
export const HIP = [0.088, 0, -0.012];
export const pelvis = memo(() => {
  const S = B(), crest = [[0.047, 0.05, 0.068], [0.056, 0.09, 0.066], [0.082, 0.123, 0.042], [0.112, 0.138, 0.008], [0.132, 0.13, -0.03], [0.134, 0.104, -0.062], [0.122, 0.075, -0.074], [0.107, 0.045, -0.062], [0.094, 0.026, -0.03]], hub = [0.08, 0.026, 0.0], fos = [[0.062, 0.062, 0.05], [0.086, 0.086, 0.034], [0.107, 0.092, -0.004], [0.112, 0.074, -0.038]];
  const V = [hub, ...crest, ...fos], t = []; // inner ring gives the fossa its hollow
  t.push([1, 2, 10], [2, 3, 10], [3, 11, 10], [3, 4, 11], [4, 12, 11], [4, 5, 12], [5, 6, 12], [6, 13, 12], [6, 7, 13], [7, 8, 13], [8, 9, 13], [9, 0, 13], [0, 12, 13], [0, 11, 12], [0, 10, 11], [0, 1, 10]);
  S.add(plate(V, t, V.map((_, i) => i === 0 || i === 9 ? 0.0085 : i < 10 ? 0.0052 : 0.0028)), K(0.004, { sym: 1 })).add(T(crest, (u) => 0.0062 + 0.0022 * sin(u * 9)), K(0.009, { sym: 1 }));
  S.add(ball(0.083, 0, -0.008, 0.0325), K(0.014, { sym: 1 }))
    .add(T([[0.075, 0.002, -0.034], [0.045, -0.002, -0.066], [0.012, -0.018, -0.076]], [0.0125, 0.0072, 0.0105]), K(0.012, { sym: 1 })).add(E(0.0095, -0.03, -0.074, 0.0085, 0.021, 0.0095), K(0.008, { sym: 1 }))
    .add(T([[0.012, -0.045, -0.07], [0.034, -0.073, -0.04], [0.056, -0.092, 0.006]], [0.008, 0.0062, 0.012]), K(0.009, { sym: 1 })).add(T([[0.08, -0.014, 0.012], [0.07, -0.055, 0.022], [0.06, -0.09, 0.014]], [0.02, 0.0145, 0.0165]), K(0.014, { sym: 1 })).add(ball(0.06, -0.028, 0.04, 0.006), K(0.012, { sym: 1 }))
    .sub(ball(0.0975, -0.004, -0.014, 0.0258), { k: 0.004, sym: 1, mat: STAIN });
  // Sacrum and coccyx.
  S.add(plate([[-0.048, 0.075, 0.05], [0.048, 0.075, 0.05], [0, 0.082, 0.04], [0.03, 0.02, 0.078], [-0.03, 0.02, 0.078], [0, -0.03, 0.072]], [[0, 2, 4], [2, 1, 3], [2, 3, 4], [4, 3, 5]], [0.014, 0.014, 0.016, 0.009, 0.009, 0.007]), K(0.012))
    .add(E(0, 0.088, 0.036, 0.024, 0.009, 0.017), K(0.008)).add(T([[0, 0.085, 0.068], [0, 0.045, 0.09], [0, 0.005, 0.092]], (u) => 0.0045 + 0.0025 * sin(u * 16)), K(0.008)).add(T([[0, -0.028, 0.072], [0, -0.05, 0.06], [0, -0.062, 0.046]], [0.008, 0.006, 0.0035]), K(0.005));
  for (let i = 0; i < 4; i++) S.sub(E(0.02 - i * 0.002, 0.062 - i * 0.022, [0.05, 0.063, 0.073, 0.074][i], 0.0042, 0.005, 0.016), { k: 0.003, sym: 1, mat: STAIN });
  return S;
});
export const scapula = memo(() => { // origin: shoulder joint centre
  const S = B(), sup = [-0.082, 0.034, 0.052], inf = [-0.074, -0.108, 0.05], gl = [-0.022, -0.004, 0.012], mb = [-0.094, -0.012, 0.056], mid = [-0.058, -0.03, 0.036], nk = [-0.034, 0.016, 0.022];
  S.add(plate([gl, nk, sup, mb, inf, mid], [[0, 1, 5], [1, 2, 5], [2, 3, 5], [3, 4, 5], [4, 0, 5]], [0.009, 0.004, 0.0028, 0.003, 0.0045, 0.0018]), K(0.003)).add(T([[-0.026, -0.018, 0.016], [-0.05, -0.065, 0.034], inf], [0.0068, 0.005, 0.0058]), K(0.006)).add(T([sup, mb, [-0.09, -0.06, 0.054], inf], [0.0036, 0.0036, 0.0034, 0.0055]), K(0.005))
    .add(E(-0.02, -0.002, 0.009, 0.0085, 0.019, 0.013), K(0.008)).sub(ball(0.004, 0, 0.001, 0.0235), { k: 0.003 })
    .add(plate([mb, [-0.055, 0.014, 0.064], [-0.018, 0.034, 0.052], [-0.05, 0.004, 0.034], [-0.034, 0.012, 0.028]], [[0, 1, 3], [1, 2, 4], [1, 4, 3]], 0.0026), K(0.004)).add(T([mb, [-0.055, 0.014, 0.065], [-0.018, 0.035, 0.05], [0.012, 0.036, 0.024], [0.014, 0.034, 0.002]], [0.003, 0.0048, 0.006, 0.0085, 0.007], { m: [1, 1.5, 1] }), K(0.004))
    .add(T([[-0.026, 0.018, 0.012], [-0.022, 0.032, -0.006], [-0.008, 0.026, -0.024]], [0.0078, 0.0062, 0.0055]), K(0.006));
  return S;
});

// ------------------------------------------------------------ spine and ribs (vertebra frame: body centre, front -z, up +y)
const vb = (w, dp, h, y0) => (x, y, z) => { const q = clamp(abs(y - y0) / (h / 2)), r = 0.86 + 0.14 * q * q, a = sqrt((x / w) ** 2 + (z / dp) ** 2) / r, dr = (a - 1) * min(w, dp) * r, dy = abs(y - y0) - h / 2; const X = max(dr + 0.0025, 0), Y = max(dy + 0.0025, 0); return min(max(dr, dy) + 0.0025, 0) + hypot(X, Y) - 0.0025; };
export const vertebra = memo((kind, w, h) => {
  const S = B(), dp = kind === 'C' ? w * 0.8 : kind === 'L' ? w * 0.74 : w * 0.92; const f = vb(w, dp, h, 0); f.bound = [0, 0, 0, hypot(w, h / 2) + 0.002]; S.add(f, K(0));
  const zb = dp + (kind === 'C' ? 0.017 : 0.019), pz = dp * 0.75, u = h * 0.18;
  S.add(T([[w * 0.62, u, pz], [w * 0.68, u, (pz + zb) / 2], [w * 0.42, u * 0.6, zb], [0, 0, zb + 0.004]], [0.0048, 0.0052, 0.0052, 0.0046], { m: [1, 0.62, 1] }), K(0.004, { sym: 1 }));
  S.add(E(w * 0.72, h * 0.62, zb - 0.006, 0.0052, 0.0075, 0.0042), K(0.004, { sym: 1 })).add(E(w * 0.66, -h * 0.62, zb - 0.002, 0.0052, 0.008, 0.0042), K(0.004, { sym: 1 }));
  if (kind === 'T') S.add(T([[0, 0, zb], [0, -h * 0.55, zb + 0.02], [0, -h * 1.25, zb + 0.034]], [0.0052, 0.0042, 0.005], { m: [1.3, 0.8, 1] }), K(0.004)).add(shaft([w * 0.7, u, zb - 0.006], [w * 0.95 + 0.014, u + 0.002, zb + 0.008], 0.0055, 0.0042, 0.0058), K(0.004, { sym: 1 }));
  else if (kind === 'L') S.add(T([[0, -0.001, zb], [0, -0.004, zb + 0.016], [0, -0.006, zb + 0.03]], [0.005, 0.0052, 0.006], { m: [1.4, 0.45, 1] }), K(0.004)).add(shaft([w * 0.75, u, zb - 0.01], [w * 1.0 + 0.02, u + 0.003, zb - 0.003], 0.0052, 0.0036, 0.004), K(0.004, { sym: 1 }));
  else S.add(T([[0, 0, zb], [0.002, -h * 0.35, zb + 0.014], [0.0045, -h * 0.45, zb + 0.022]], [0.0042, 0.0032, 0.003]), K(0.003, { sym: 1 })).add(shaft([w * 0.8, 0, dp * 0.6], [w * 1.25 + 0.005, -0.001, dp * 0.9], 0.0042, 0.0036, 0.004), K(0.003, { sym: 1 }));
  return S;
});
const RB = [0.056, 0.084, 0.106, 0.123, 0.134, 0.142, 0.146, 0.146, 0.141, 0.13, 0.11, 0.086], RD = [0.104, 0.146, 0.174, 0.194, 0.208, 0.216, 0.219, 0.213, 0.202, 0.184, 0.158, 0.13], RP = [0.03, 0.045, 0.06, 0.074, 0.088, 0.1, 0.11, 0.115, 0.112, 0.1, 0.07, 0.045], RE = [2.5, 2.55, 2.55, 2.52, 2.48, 2.42, 2.35, 2.15, 1.98, 1.78, 1.4, 1.1];
export function ribPts(i, w = 0.015) { const a = RB[i], b = RD[i] / 2, zc = 0.04 - b, L = [[w * 0.9, 0.003, w * 0.62], [w + 0.012, 0.002, 0.027]]; for (let q = 0; q <= 8; q++) { const t = q / 8, f = mix(0.42 + 0.01 * i, RE[i], t); L.push([a * sin(f) ** 0.92 * (f > PI / 2 ? 1 - 0.08 * (f - PI / 2) : 1), -RP[i] * (f / PI) ** 1.35 * 1.25, zc + b * cos(f)]); } return L; }
export const rib = memo((i, broken = 0) => { let p = ribPts(i); if (broken) p = p.slice(0, broken); const r0 = i < 1 ? 0.0042 : i > 9 ? 0.0037 : 0.0043, S = B(); S.add(T(p, (t) => r0 * (t < 0.08 ? 1.25 : 1) * (t > 0.92 && !broken ? 1.18 : 1), { n: 3, m: i === 0 ? [0.62, 1, 0.62] : [1, 0.52, 1] }), K(0)).add(ball(...p[0], 0.0056), K(0.004)); return S; });

export const SPINE = []; { let y = 0; for (let i = 0; i < 24; i++) { const kind = i < 5 ? 'L' : i < 17 ? 'T' : 'C', k = i < 5 ? i : i < 17 ? i - 5 : i - 17, h = kind === 'L' ? 0.0272 - k * 0.0006 : kind === 'T' ? 0.0225 - k * 0.0004 : 0.0135, gap = kind === 'L' ? 0.0062 : kind === 'T' ? 0.0032 : 0.0035, w = kind === 'L' ? 0.0238 - k * 0.0007 : kind === 'T' ? 0.0182 - k * 0.0004 : 0.0122; SPINE.push({ kind, k, h, w, len: h + gap, y }); y += h + gap; } } // L5 .. C1

// pose -> list of placed bones added to S. See the models for the pose format.
export function pose(S, P) {
  const J = {}, put = (b, m, x = {}) => { const q = new Placed(b, m, x); S.add(q, { k: x.k || 0, b: q.bound }); return q; }, jit = P.jitter || (() => null), PM = P.pelvis;
  if (!P.noPelvis) put(pelvis(), PM);
  // Spine: cumulative bend per vertebra.
  let F = mul(PM, M([0, 0.1, 0.034], rot(P.tilt ?? 0.1))); const V = [];
  for (let i = 0; i < 24; i++) { const s = SPINE[i], b = P.bend(i / 23, i, s); F = { p: F.p, r: mul(F, M([0, 0, 0], rot(...b))).r }; const c = mul(F, M([0, s.len / 2, 0])), jj = jit('v' + i), m = jj ? mul(c, jj) : c; V.push(m); if (!(P.skip && P.skip('v' + i))) put(vertebra(s.kind, +s.w.toFixed(4), +s.h.toFixed(4)), m); F = mul(F, M([0, s.len, 0])); }
  J.V = V; J.neck = F;
  // Ribs hang on T1..T12 (index 16 down to 5).
  J.ribEnd = []; for (let i = 0; i < 12; i++) for (const sd of [1, -1]) {
    const n = `r${i}${sd > 0 ? 'a' : 'b'}`; if (P.skip && P.skip(n)) continue; let m = V[16 - i]; const fl = P.ribs ? P.ribs(i, sd) : null, jj = jit(n); if (fl) m = mul(m, M([0, 0, 0], rot(fl[0], fl[1] * sd, fl[2] * sd))); if (jj) m = mul(m, jj); const br = P.broken?.[n] || 0;
    put(rib(i, br), m, { mirror: sd < 0 }); if (!br && !jj) { const e = ribPts(i).at(-1); J.ribEnd.push([i, sd, ap(m, [e[0] * sd, e[1], e[2]])]); }
  }
  // Sternum sits between the ribs it still holds, joined by leathery cartilage.
  if (P.sternum !== false) {
    const get = (i) => { const a = J.ribEnd.filter((e) => e[0] === i); return a.length === 2 ? lerp3(a[0][2], a[1][2], 0.5) : null; }, a = get(0) || get(1), b = get(5) || get(4) || get(6);
    if (a && b) { const f = rv(V[12].r, [0, 0, -1]), m = aim(add(add(a, f, 0.012), vsub(a, b), 0.05), vsub(b, a), f), Q = B(); if (P.sternumM) m.p = add(m.p, P.sternumM);
      Q.add(E(0, -0.012, 0, 0.026, 0.02, 0.0062), K(0)).add(E(0, -0.035, 0, 0.014, 0.018, 0.0055), K(0.01)).add(E(0, -0.078, 0.002, 0.0165, 0.045, 0.0052), K(0.01)).add(E(0, -0.128, 0.004, 0.006, 0.02, 0.0035), K(0.008)).sub(E(0, 0.012, 0, 0.012, 0.009, 0.012), { k: 0.004 }); put(Q, m); J.sternum = m;
      if (P.cartilage) for (const [i, sd, e] of J.ribEnd) if (i < 7 && P.cartilage(i, sd)) { const q = ap(m, [sd * (i ? 0.014 : 0.02), -0.012 - i * 0.0175, 0]), md = add(lerp3(e, q, 0.55), rv(m.r, [0, -0.006 - i * 0.004, -0.004])); const t = T([e, md, q], [0.0046, 0.0032, 0.0042]); S.add(t, { k: 0.004, b: t.bound, mat: mat(0x5b4026, 0.75, 0, 0) }); } }
  }
  // Skull.
  if (!P.noSkull) { const hm = P.headM || mul(F, M([0, 0.035, -0.012], rot(...(P.head || [0, 0, 0])))); J.head = hm; put(skullTop(1), hm); if (P.jaw !== null) { const j = P.jawM || mul(hm, mul(M([0, -0.026, 0.002]), mul(M(P.jawOff || [0, 0, 0], rot(-(P.jaw || 0), 0, P.jawTwist || 0)), M([0, 0.026, -0.002])))); put(jaw(), j); J.jaw = j; } }
  // Arms.
  for (const [k, sd] of [['armL', -1], ['armR', 1]]) {
    const A = P[k]; if (!A) continue; const T2 = V[15], sh = A.shoulder || ap(T2, [sd * 0.166, 0.012, 0.0].map((v, q) => v + (A.off ? A.off[q] : 0)));
    const { mid, end } = ik(sh, A.hand, len(HUM), len(ULN), nrm(A.pole)), Fr = nrm(vsub(end, mid)), front = A.front || nrm(cross(vsub(mid, sh), vsub(end, mid)).some((v) => abs(v) > 1e-5) ? vsub(end, sh) : [0, 0, -1]);
    J[k] = { sh, el: mid, wr: end }; if (!A.noScap) { const sm = A.scapM || { p: sh, r: mul(T2, M([0, 0, 0], rot(...(A.scap ? [A.scap[0], A.scap[1] * sd, A.scap[2] * sd] : [0, 0, 0])))).r }; put(scapula(), sm, { mirror: sd < 0 }); J[k].acr = ap(sm, [0.006 * sd, 0.036, 0.008]); }
    if (!A.noClav) { const st = J.sternum ? ap(J.sternum, [sd * 0.022, 0.0, 0.0]) : ap(T2, [sd * 0.02, 0.0, -0.075]), ac = J[k].acr || sh, d = vsub(ac, st), f = rv(T2.r, [0, 0, -1]), t = T([st, add(add(st, d, 0.3), f, 0.012), add(add(st, d, 0.68), f, -0.008), ac], [0.0092, 0.0058, 0.0058, 0.0078]); S.add(t, { k: 0, b: t.bound, mat: BONE }); }
    put(humerus(), aim(sh, vsub(mid, sh), front), { mirror: sd < 0 });
    const pf = A.palm || front, fm = aim(mid, vsub(end, mid), A.elbowFront || front); put(ulna(), fm, { mirror: sd < 0 }); const rm = aim(mid, vsub(end, mid), nrm(add(pf, A.elbowFront || front, 0.6))); put(radius(), rm, { mirror: sd < 0 });
    if (!A.noHand) { const hd = A.dir || Fr, H = hand(A.curl, A.spread ?? 0.08), hm = aim(add(end, Fr, 0.006), hd, pf); put(H, hm, { mirror: sd < 0 }); J[k].hand = hm; J[k].tips = H.tips.map((t) => ap(hm, [t[0] * sd, t[1], t[2]])); }
  }
  // Legs.
  for (const [k, sd] of [['legL', -1], ['legR', 1]]) {
    const A = P[k]; if (!A) continue; const hip = ap(PM, [HIP[0] * sd, HIP[1], HIP[2]]), { mid, end } = ik(hip, A.foot, len(FEM), len(TIB) + 0.006, nrm(A.pole)), front = A.front || nrm(A.pole);
    J[k] = { hip, kn: mid, an: end }; put(femur(), aim(hip, vsub(mid, hip), front, [FEM[0] * sd, FEM[1], 0]), { mirror: sd < 0 }); const tm = aim(mid, vsub(end, mid), A.shin || front); put(tibia(), tm, { mirror: sd < 0 });
    if (A.patella !== null) { const bi = add(add(mid, mid), add(hip, end), -1), pf = len(bi) > 0.08 ? nrm(bi) : front, km = aim(mid, nrm(add(nrm(vsub(mid, hip)), nrm(vsub(end, mid)))), pf); const pm = mul(km, M(A.patella || [0, 0.01, -0.0335 + clamp(len(bi) * 0.03, 0, 0.009)])); put(patella(), pm); const tt = T([ap(pm, [0, -0.012, 0.001]), lerp3(ap(pm, [0, -0.02, 0]), ap(tm, [0, -0.05, -0.024]), 0.5), ap(tm, [0, -0.056, -0.0225])], [0.0045, 0.0032, 0.0042]); S.add(tt, { k: 0.004, b: tt.bound, mat: mat(0x513a24, 0.75, 0, 0) }); }
    if (!A.noFoot) { const fm = aim(end, [-A.up[0], -A.up[1], -A.up[2]], A.toe); put(foot(A.toeCurl ?? 0.1), fm, { mirror: sd < 0 }); J[k].foot = fm; }
  }
  return J;
}
