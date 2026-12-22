// 尸蟞 — corpse beetle, 10x working scale (final length ~0.24 m in game). Legs are tagged in vertex emissive for shader animation? kept static in rest crouch.
import { Sculpt, ellipsoid, tube, mat, mixMat, mix, fbm, noise, ridged, worley, clamp, step, abs, max, min, hypot, sin, cos, atan2 } from '../sdf.mjs';
export default () => {
  const S = new Sculpt(), SH = mat(0x1a0b07, 0.16, 0.25, 3), LG = mat(0x140806, 0.28, 0.1, 3), BL = mat(0x3a1710, 0.4, 0, 0);
  // Elytra with ridges and a central seam, slightly parted to show membrane.
  S.add((x, y, z) => { const X = x / 0.076, Y = (y - 0.034) / 0.044, Z = (z - 0.036) / 0.098; const k0 = hypot(X, Y, Z), k1 = hypot(X / 0.076, Y / 0.044, Z / 0.098); let d = k0 * (k0 - 1) / k1; const rid = (sin(atan2(x, y - 0.0) * 15) * 0.5 + 0.5) * 0.0024 * step(0.02, 0.04, y); d -= rid; d += step(0.0032, 0.0, abs(x) - max(0, z - 0.06) * 0.12) * 0.0045 * step(0.03, 0.045, y); d += worley(x * 110, y * 110, z * 110)[0] * 0.0012; return d; }, { mat: SH })
    .add(ellipsoid(0, 0.022, 0.03, 0.062, 0.02, 0.09), { mat: BL, k: 0.006 })
    .add(ellipsoid(0, 0.036, -0.066, 0.056, 0.032, 0.036), { mat: SH, k: 0.004 }).add(tube([[0.0, 0.066, -0.06], [0.034, 0.055, -0.07], [0.052, 0.036, -0.062]], [0.006, 0.005, 0.004]), { mat: SH, sym: 1, k: 0.008 })
    .add(ellipsoid(0, 0.03, -0.108, 0.034, 0.022, 0.024), { mat: SH, k: 0.005 }).add(ellipsoid(0.028, 0.036, -0.113, 0.0095, 0.0085, 0.0095), { mat: mat(0x3a0503, 0.06, 0, 0, 0.35), sym: 1, k: 0.001 })
    .add(tube([[0.016, 0.024, -0.124], [0.04, 0.022, -0.15], [0.034, 0.021, -0.18], [0.008, 0.02, -0.192]], [0.0088, 0.0082, 0.0056, 0.0012]), { mat: LG, sym: 1, k: 0.005 });
  for (let i = 0; i < 3; i++) S.add(tube([[0.033 - i * 0.003, 0.021, -0.164 - i * 0.009], [0.022 - i * 0.002, 0.02, -0.162 - i * 0.008]], [0.0036, 0.0008]), { mat: LG, sym: 1, k: 0.002 });
  S.add(tube([[0.02, 0.044, -0.12], [0.05, 0.07, -0.15], [0.09, 0.066, -0.18]], [0.0022, 0.0018, 0.0026]), { mat: LG, sym: 1, k: 0.001 });
  [[-0.066, -0.085, -0.12], [-0.03, 0.0, 0.015], [0.012, 0.075, 0.135]].forEach(([z0, z1, z2], i) => { S.add(tube([[0.04, 0.024, z0], [0.088, 0.066, mix(z0, z1, 0.6)], [0.122, 0.05, z1], [0.146, 0.004, z2 * 0.7 + z1 * 0.3], [0.162 - i * 0.006, 0.001, z2]], [0.0095, 0.0085, 0.006, 0.0038, 0.0014], { n: 5 }), { mat: LG, sym: 1, k: 0.004 }); for (let q = 0; q < 4; q++) { const t = 0.25 + q * 0.18; S.add(tube([[mix(0.122, 0.146, t), mix(0.05, 0.004, t), mix(z1, z2 * 0.7 + z1 * 0.3, t)], [mix(0.122, 0.146, t) + 0.011, mix(0.05, 0.004, t) + 0.001, mix(z1, z2, t) + 0.007]], [0.0022, 0.0004]), { mat: LG, sym: 1, k: 0.001 }); } });
  S.paint = (st, x, y, z, a, b, c, ao, cav) => { const n = fbm(x * 60, y * 60, z * 60, 3); const m = mixMat(st, mat(0x3a2f20, 0.85, 0, 2), clamp((1 - ao) * 0.6 + max(0, n - 0.15))); if (st.e < 0.1) { st.c = m.c.map((q) => q * (1 + clamp(cav) * 0.8)); st.r = m.r; } };
  return { sculpt: S, min: [-0.18, -0.006, -0.205], max: [0.18, 0.09, 0.15], voxel: 0.0013, tris: 9000, aoRadius: 0.05, cavity: 0.004 };
};
