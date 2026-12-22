// A dried hand clawing out of soil or a crack in the wall. Root at the origin, reaches +y 0.42 m, palm towards -z.
import { mat, mixMat, fbm, noise, ridged, clamp, step, mix, abs, max, min, hypot, sin, atan2, PI } from '../sdf.mjs';
import { Fast, Placed, M, aim, mul, rot, T, E } from './_rem_lib.mjs';
import { mummyHand, mummyArm, skinPaint, SKIN } from './_rem_flesh.mjs';
import { ulna, radius, hand } from './_rem_bones.mjs';
export default () => {
  const S = new Fast(0.04, 0.13), root = aim([-0.012, 0.0, 0.03], [0.05, 1, -0.1], [0, 0, -1]), wr = [0.0, 0.257, 0.006];
  const put = (b, m, k = 0.003) => { const q = new Placed(b, m); S.add(q, { b: q.bound, k }); };
  put(mummyArm(0.255), root); put(ulna(), root, 0.001); // bone breaks through near the elbow
  const H = mummyHand([0.42, 0.5, 0.62, 0.55, 0.75], 0.24); put(H, aim(wr, [0.1, 1, 0.12], [0.0, 0.1, -1]), 0.008);
  S.sub(E(-0.024, 0.045, 0.004, 0.014, 0.05, 0.016), { k: 0.006 }); put(ulna(), root, 0.0015); put(radius(), root, 0.0015);
  S.add(T([[-0.014, -0.09, 0.03], [-0.014, -0.03, 0.03], [-0.012, 0.01, 0.026]], [0.024, 0.025, 0.019]), { mat: SKIN, k: 0.012 });
  S.and((x, y, z) => -(y + 0.03), { k: 0.002 });
  S.displace = (x, y, z) => fbm(x * 90, y * 90, z * 90, 2) * 0.0007 - step(0.86, 0.97, ridged(x * 60, y * 25, z * 60, 2)) * 0.0009;
  S.paint = (st, x, y, z, a, b, c, ao, cav) => { const n = fbm(x * 30, y * 30, z * 30, 3); if (st.d === 0) skinPaint(st, x, y, z, ao, cav, 3); else if (st.d === 1) { st.c = st.c.map((q) => q * (0.45 + 0.55 * ao + n * 0.5)); } else { const k = clamp((1 - ao) + max(0, n) * 0.8); st.c = st.c.map((q, i) => mix(q * 0.8, [0.16, 0.1, 0.06][i], k)); } const soil = step(0.07, -0.01, y + n * 0.04) * 0.85; st.c = st.c.map((q, i) => mix(q, [0.13, 0.1, 0.075][i], soil)); st.r = mix(st.r, 0.97, soil); };
  return { sculpt: S, min: [-0.13, -0.035, -0.17], max: [0.13, 0.47, 0.13], voxel: 0.0013, tris: 14000, aoRadius: 0.05, cavity: 0.0025, normalWeight: 0.4 };
};
