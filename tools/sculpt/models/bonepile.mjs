// Heap of disarticulated bones on a mound of grave earth, about 1.1 m across and 0.3 m high.
import { mat, fbm, noise, clamp, step, mix, abs, min, max, sin, cos, sqrt, PI, TAU, hypot, rng, smin } from '../sdf.mjs';
import { Fast, M, rot, mulR, T, E, shaft, aim, nrm } from './_rem_lib.mjs';
import { scapula, pelvis, vertebra, rib, skullTop, jaw, ribPts, SPINE } from './_rem_bones.mjs';
import { Pile, SET } from './_rem_pile.mjs';
import { remainsPaint } from './_rem_cloth.mjs';
export const variants = ['a', 'b'];
export default (v) => {
  const S = new Fast(0.05, 0.13), r = rng(v === 'a' ? 41 : 97), a0 = v === 'a' ? 0 : 1.3, gx = v === 'a' ? 1 : 1.12, gz = v === 'a' ? 1.08 : 0.9;
  const ground = (x, z) => { const q = hypot(x * gx, z * gz) / 0.46; return max(-0.02, 0.115 * (1 - q * q) + 0.022 * noise(x * 7 + a0, 3, z * 7) + 0.006 * noise(x * 30, 1, z * 30)); };
  S.add((x, y, z) => (y - ground(x, z)) * 0.8, { mat: mat(0x2c2318, 0.97, 0, 2), k: 0 });
  S.and((x, y, z) => max(-y, hypot(x, z) - 0.62), { k: 0.004 });
  const P = new Pile(S, (x, z) => max(0, ground(x, z)), 0.8, r);
  const ring = (R0, R1) => { const a = r() * TAU, d = mix(R0, R1, sqrt(r())); return [cos(a) * d, sin(a) * d, a]; };
  P.flat(pelvis(), 0.13, 0.09, v === 'a' ? 0.16 : -0.14, v === 'a' ? 0.1 : -0.02, rot(v === 'a' ? -1.0 : -2.0, 0.6 + a0, 0.2), [0, 0.03, 0]);
  const longs = v === 'a' ? ['femur', 'femur', 'tibia', 'femur', 'humerus', 'tibia', 'ulna', 'radius', 'humerus', 'femur', 'tibia', 'radius', 'humerus', 'ulna', 'femur', 'tibia', 'humerus', 'femur', 'radius', 'tibia'] : ['tibia', 'femur', 'humerus', 'femur', 'tibia', 'radius', 'femur', 'humerus', 'ulna', 'ulna', 'femur', 'humerus', 'radius', 'femur', 'tibia', 'femur', 'humerus', 'tibia', 'ulna', 'femur'];
  const half = Math.ceil(longs.length * 0.6); const drop = (n) => { const [b, d, w] = SET[n], [x, z, a] = ring(0.02, 0.24); P.long(b(), d, w, x, z, a + PI / 2 + (r() - 0.5) * 1.9); };
  longs.slice(0, half).forEach(drop);
  const ribs = (n) => { for (let i = 0; i < n; i++) { const [x, z] = ring(0.05, 0.34), k = 1 + (r() * 9 | 0), p = ribPts(k), c = p[5].map((q, j) => (q + p[2][j] + p[9][j]) / 3); P.flat(rib(k, r() < 0.3 ? 6 : 0), 0.08, 0.02, x, z, rot((r() - 0.5) * 0.5 + (r() < 0.5 ? 0 : PI), r() * TAU, (r() - 0.5) * 0.5), c); } };
  ribs(9); for (let i = 0; i < 2; i++) { const [x, z] = ring(0.1, 0.36); P.flat(scapula(), 0.07, 0.02, x, z, rot(PI / 2 + (r() - 0.5) * 0.5, 0, r() * TAU), [-0.05, -0.03, 0.03]); }
  // Skulls ride on top, looking out of the heap.
  const sk = v === 'a' ? [[0.05, -0.2, 0.15, 0.25, 0.12], [-0.23, 0.05, 1.35, -0.35, 0.5], [0.12, 0.2, -2.3, 0.1, -1.2]] : [[-0.06, -0.12, -0.35, -0.5, -0.25], [0.22, 0.1, -1.7, 0.5, 0.35]];
  const pl = (l) => l.forEach(([x, z, yaw, pit, rol], i) => { const m = P.ball(skullTop(1), 0.078, x, z, mulR(rot(0, yaw, 0), mulR(rot(pit, 0, 0), rot(0, 0, rol))), [0, 0.03, 0.005]); if (i === 0) P.put(jaw(), { r: mulR(m.r, rot(-0.45, 0, 0.06)), p: [m.p[0], m.p[1] - 0.012, m.p[2]] }); });
  pl(sk.slice(0, 2)); longs.slice(half).forEach(drop); ribs(9); pl(sk.slice(2));
  { const [x, z] = ring(0.25, 0.34); P.flat(jaw(), 0.045, 0.03, x, z, rot(PI, r() * 6, 0.2), [0, -0.075, -0.04]); }
  for (let i = 0; i < 20; i++) { const [x, z] = ring(0.05, 0.4), s = SPINE[r() * 24 | 0]; P.ball(vertebra(s.kind, +s.w.toFixed(4), +s.h.toFixed(4)), 0.017, x, z, rot(r() * 6, r() * 6, r() * 6), [0, 0, 0.012]); }
  for (let i = 0; i < 34; i++) { const [x, z] = ring(0.1, 0.47), l = 0.022 + r() * 0.045, a = r() * TAU, y = max(P.at(x, z), P.at(x + cos(a) * l, z + sin(a) * l)) + 0.004; const f = shaft([x, y, z], [x + cos(a) * l, y + (r() - 0.5) * 0.008, z + sin(a) * l], 0.0066, 0.0036, 0.006); S.add(f, { mat: mat(0xb9a67f, 0.72, 0, 2), k: 0.001 }); }
  S.and((x, y, z) => -(y + 0.002), { k: 0.001 });
  remainsPaint(S, v === 'a' ? 31 : 53); const bp = S.paint, dirt = mat(0x2c2318, 0.97, 0, 2);
  S.paint = (st, x, y, z, a, b, c, ao, cav) => { const earth = st.c[0] < 0.24 && st.c[0] > 0.12 && st.r > 0.92 && abs(y - ground(x, z)) < 0.006; if (earth) { const n = fbm(x * 12, y * 12, z * 12, 4); st.c = [0.15, 0.118, 0.085].map((q) => q * (0.75 + 0.45 * ao + n * 0.8)); st.r = 0.97; return; } bp(st, x, y, z, a, b, c, ao, cav); const soil = step(0.05, 0.005, y - ground(x, z) + 0.02 * noise(x * 20, y * 20, z * 20)) * 0.75; st.c = st.c.map((q, i) => mix(q, [0.16, 0.125, 0.09][i], soil)); };
  return { sculpt: S, min: [-0.64, -0.02, -0.64], max: [0.64, 0.46, 0.64], voxel: 0.0024, tris: 40000, aoRadius: 0.1, cavity: 0.004, normalWeight: 0.35 };
};
