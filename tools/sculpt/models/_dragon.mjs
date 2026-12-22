import { clamp, mix, step, noise, fbm, min, max, abs, sin, cos, hypot, sqrt, floor, mat, PI, TAU } from '../sdf.mjs';
import { tagged, tagOf, hexc, tintTo, gain, grime, scales, cracks } from './_stonekit.mjs';
export const T = { shaft: 1, dragon: 2, mane: 3, tooth: 4, tongue: 5, eye: 6, pupil: 7, base: 8, claw: 9, fin: 10 };
const M = (h, r, t, e = 0) => tagged(mat(h, r, 0, 2, e), t);
export const STONE = M(0x565a57, 0.84, T.shaft), DRAGON = M(0x5c605b, 0.76, T.dragon), MANE = M(0x5a5e5a, 0.78, T.mane), TOOTH = M(0xa09678, 0.45, T.tooth), TONGUE = M(0x541a13, 0.5, T.tongue), EYE = M(0x8a6a2c, 0.18, T.eye, 0.22), PUPIL = M(0x080705, 0.4, T.pupil), BASE = M(0x60625c, 0.86, T.base), CLAW = M(0x2b2b28, 0.45, T.claw), FIN = M(0x5a5e5a, 0.78, T.fin);
// Neck joint shared by pillar and head (pillar space).
export const NECK = [0, 2.62, -0.54], NECK_R = 0.12;
// Scaly dragon body swept along a path (tail first). up(p) gives the dorsal direction. Exposes local frame for paint.
export function serpent(P, R, up, { around = 10, row = 0.66, depth = 0.011, fin = 0.075, finStep = 0.17 } = {}) {
  const N = P.length, S = [], V = [0], A = [0]; for (let i = 1; i < N; i++) { const l = hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); V.push(V[i - 1] + l / ((R[i] + R[i - 1]) / 2)); A.push(A[i - 1] + l); }
  for (let i = 0; i < N - 1; i++) { const a = P[i], b = P[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d), t = d.map((v) => v / l), u0 = up(a), k = u0[0] * t[0] + u0[1] * t[1] + u0[2] * t[2], u = u0.map((v, q) => v - t[q] * k), ul = hypot(...u); S.push({ a, d, l2: l * l, u: u.map((v) => v / ul), t, m: a.map((v, q) => v + d[q] / 2), e: l / 2 + max(R[i], R[i + 1]) }); }
  for (const s of S) s.s = [s.t[1] * s.u[2] - s.t[2] * s.u[1], s.t[2] * s.u[0] - s.t[0] * s.u[2], s.t[0] * s.u[1] - s.t[1] * s.u[0]];
  const f = (x, y, z) => {
    let best = 1e9, bi = 0, bh = 0, bx = 0, by = 0, bz = 0;
    for (let i = 0; i < N - 1; i++) { const s = S[i]; if (abs(y - s.m[1]) - s.e > best) continue; const px = x - s.a[0], py = y - s.a[1], pz = z - s.a[2], h = clamp((px * s.d[0] + py * s.d[1] + pz * s.d[2]) / s.l2), qx = px - s.d[0] * h, qy = py - s.d[1] * h, qz = pz - s.d[2] * h, d = sqrt(qx * qx + qy * qy + qz * qz) - (R[i] + (R[i + 1] - R[i]) * h); if (d < best) { best = d; bi = i; bh = h; bx = qx; by = qy; bz = qz; } }
    f.sc = 0; f.fin = 0; if (best > 0.14) return best - 0.05 * 0 - fin;
    const s = S[bi], r = R[bi] + (R[bi + 1] - R[bi]) * bh, u = bx * s.u[0] + by * s.u[1] + bz * s.u[2], w = bx * s.s[0] + by * s.s[1] + bz * s.s[2], ang = Math.atan2(w, u), v = V[bi] + (V[bi + 1] - V[bi]) * bh, al = A[bi] + (A[bi + 1] - A[bi]) * bh;
    f.v = v; f.al = al; f.ang = ang; f.r = r;
    const sc = scales(ang / TAU * around, v / row, 1, 1), k = r / 0.12; f.sc = sc;
    let d = best - (sc - 0.35) * depth * min(k, 1.15);
    // Dorsal fin: backward-raked flames.
    const q = (al + 1.1 * max(0, u - r)) / finStep, fr = q - floor(q), hh = fin * k * (0.2 + 0.95 * (1 - abs(2 * fr - 1)) ** 0.9), lean = 0, fd = max(abs(w) - 0.017 * k * clamp(1.15 - (u - r) / (hh + 0.02)), u - r - hh, -u) * 0.7; f.fin = fd < d ? 1 : 0;
    return min(d, fd + lean);
  };
  return f;
}
// Shared stone ageing with traces of mineral green, cinnabar and leaf gold.
export function dragonPaint({ dy = 0, scale = null, seed = 0, art = null } = {}) {
  const GRN = hexc(0x3c5a4a), RED = hexc(0x6a241a), GOLD = hexc(0x8a6a34);
  return (st, x, y, z, nx, ny, nz, ao, cav) => {
    const t = tagOf(st), n = fbm(x * 6 + seed, y * 6, z * 6, 4), n2 = fbm(x * 26, y * 26, z * 26, 4);
    if (t === T.pupil) return; if (t === T.eye) { gain(st, 0.85 + n2 * 0.6); return; }
    if (t === T.tooth) { gain(st, 0.85 + n2 * 0.6); tintTo(st, [0.16, 0.12, 0.08], clamp((1 - ao) * 1.2)); return; }
    if (t === T.tongue) { gain(st, 0.9 + n2 * 0.8); tintTo(st, [0.2, 0.19, 0.18], step(0.15, 0.4, -n2) * 0.6, 0.8); tintTo(st, [0.06, 0.03, 0.02], (1 - ao) * 0.7); return; }
    gain(st, 0.92 + n * 0.35 + n2 * 0.25);
    const keep = step(0.0, 0.2, n * 0.7 + n2 * 0.5);
    if (t === T.dragon) tintTo(st, GRN, keep * 0.6, 0.8); if (t === T.mane || t === T.fin) tintTo(st, RED, step(0.02, 0.2, n2 * 0.6 - n * 0.6) * 0.6, 0.78);
    if ((t === T.dragon || t === T.mane || t === T.fin) && cav > 0) { const g = step(0.16, 0.3, n2 + n * 0.3) * clamp(cav * 1.6); tintTo(st, GOLD, g * 0.75, 0.42); st.m = max(st.m, g * 0.7); }
    if (art) art(st, x, y, z, n, n2, t, keep);
    grime(st, x, y, z, nx, ny, nz, ao, cav, { wear: 0.17, soilK: 0.75, dustK: 0.65, streak: 0.4, soil: [0.14, 0.12, 0.09], seed });
  };
}
