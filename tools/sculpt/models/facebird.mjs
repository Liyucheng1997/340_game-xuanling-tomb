// Bird with an expressionless gilded human face and a hooked bill; perches on the spirit tree.
import { Sculpt, ellipsoid, sphere, box, cone, tube, xf, polygon, noise, clamp, mix, step, smin, smax, abs, max, min, hypot, sin, cos, atan2, PI, TAU } from '../sdf.mjs';
import { BRONZE, GOLD, SHELL, patina, place, scales, raster, frac, stroke2, ridgeStroke } from './_bronze.mjs';
import { maskHead } from './_beasts.mjs';
export function faceBird() {
  const S = new Sculpt(), B = { mat: BRONZE }, Y = { mat: BRONZE, sym: 1 };
  // Body: deep keel chest rising to the neck, tapering into the tail.
  const core = tube([[0, 0.215, -0.036], [0, 0.18, -0.034], [0, 0.145, -0.012], [0, 0.135, 0.035], [0, 0.155, 0.085], [0, 0.18, 0.12]], [0.031, 0.04, 0.054, 0.052, 0.03, 0.016]);
  const body = (x, y, z) => { const d = core(x, y, z); if (d > 0.012) return d; const a = atan2(x, -(y - 0.15) + 1e-9), v = (z + 0.06) / 0.0155 - (y - 0.15) * 34; return d - 0.0026 * scales(a / TAU * 13, v, 0.3) * step(0.24, 0.215, y); }; body.bound = core.bound;
  S.add(body, B);
  const back = ellipsoid(0, 0.176, 0.045, 0.047, 0.036, 0.095); // mantle closing the space between the wings
  S.add((x, y, z) => { const d = back(x, y, z); return d > 0.012 ? d : d - 0.0024 * scales(x / 0.017 + 0.5, (z + 0.06) / 0.017, 0.3); }, { ...B, k: 0.016 });
  S.add(tube([[0.045, 0.21, -0.034], [0, 0.206, -0.074], [-0.045, 0.21, -0.034]], 0.0062), { ...B, k: 0.004 }).add(tube([[0.044, 0.198, -0.034], [0, 0.193, -0.074], [-0.044, 0.198, -0.034]], 0.004), { ...B, k: 0.003 }); // collar
  // Wings.
  const wp = polygon([[-0.045, 0.165], [-0.03, 0.2], [0.02, 0.217], [0.075, 0.214], [0.13, 0.228], [0.172, 0.262], [0.196, 0.268], [0.2, 0.25], [0.175, 0.215], [0.14, 0.175], [0.09, 0.14], [0.03, 0.115], [-0.02, 0.122]]);
  const wh = raster((z, y) => { // feather relief
    const e = -wp(z, y); if (e < 0) return 0;
    const a = atan2(y - 0.30, z - 0.29), q = (a + 2.95) * 15, r = hypot(z - 0.29, y - 0.30); let h;
    if (z < 0.038 - (y - 0.16) * 0.3) h = 0.55 + 0.75 * scales((y - 0.1) / 0.0165, (z + 0.06) / 0.0165, 0.25); else { const f = frac(q); h = 0.35 + 0.65 * step(0, 0.16, f) * step(1, 0.72, f) + 0.12 * sin(r * 900 + f * 8) * step(0.2, 0.5, f); }
    return max(h * step(0, 0.004, e), step(0.0055, 0.003, abs(e - 0.0022)) * 1.0);
  }, -0.07, 0.09, 0.22, 0.29, 460, 320);
  S.add((x, y, z) => { const X = 0.05 - (z - 0.03) ** 2 * 1.35 - (y - 0.15) ** 2 * 2.2 + step(0.12, 0.2, z) * 0.018, h = wh(z, y) * 0.0044; return smax(wp(z, y), abs(x - X) - 0.004 - (x > X ? h : 0), 0.003) * 0.85; }, { ...Y, k: 0.004, b: [0.04, 0.18, 0.08, 0.15] });
  // Tail: three scrolled plumes.
  const plume = (pts, r, o = {}) => { const t = tube(pts, r, { n: 9 }); const f = (x, y, z) => { const d = t(x, y, z); if (d > 0.01) return d; const u = abs(abs(x) - (o.sym ? 0.036 * step(0, 0.5, t.t) + 0.008 : 0)); return d + 0.0012 * step(0.2, 0.9, sin(t.t * t.len * 760 + u * 520)) + 0.0022 * step(0.0022, 0.0008, u) - 0.001; }; f.bound = t.bound; S.add(f, { ...B, k: 0.005, ...o }); };
  plume([[0, 0.17, 0.1], [0, 0.205, 0.165], [0, 0.265, 0.2], [0, 0.325, 0.195], [0, 0.345, 0.16], [0, 0.322, 0.14], [0, 0.302, 0.156], [0, 0.316, 0.17]], [0.014, 0.013, 0.0125, 0.0115, 0.0105, 0.009, 0.007, 0.004]);
  plume([[0.008, 0.16, 0.1], [0.022, 0.175, 0.175], [0.034, 0.212, 0.225], [0.04, 0.255, 0.222], [0.038, 0.26, 0.19], [0.036, 0.238, 0.187], [0.037, 0.234, 0.203]], [0.012, 0.012, 0.0115, 0.01, 0.0085, 0.0065, 0.004], { sym: 1 });
  plume([[0.01, 0.146, 0.09], [0.026, 0.138, 0.16], [0.044, 0.152, 0.215], [0.05, 0.186, 0.226], [0.047, 0.194, 0.204], [0.045, 0.178, 0.196]], [0.011, 0.011, 0.01, 0.0085, 0.0065, 0.004], { sym: 1 });
  // Legs with feathered thighs and heavy talons.
  S.add(tube([[0.027, 0.125, 0.004], [0.031, 0.094, -0.004], [0.031, 0.066, 0.002]], [0.024, 0.017, 0.009]), { ...Y, k: 0.012 }).add(tube([[0.031, 0.066, 0.002], [0.031, 0.036, 0.004], [0.031, 0.014, -0.002]], [0.0085, 0.0072, 0.0095]), { ...Y, k: 0.004 });
  for (const y of [0.052, 0.042, 0.032]) S.add((x, yy, z) => hypot(hypot(x - 0.031, z - 0.003) - 0.0078, yy - y) - 0.002, { ...Y, k: 0.002, b: [0.031, y, 0.003, 0.012] });
  for (const [a, L] of [[-0.55, 0.044], [0, 0.052], [0.55, 0.044], [PI, 0.034]]) { const s = sin(a), c = -cos(a); S.add(tube([[0.031, 0.013, 0], [0.031 + s * L * 0.45, 0.0175, c * L * 0.45], [0.031 + s * L * 0.85, 0.009, c * L * 0.85]], [0.0085, 0.0085, 0.0065]), { ...Y, k: 0.004 }); S.add(tube([[0.031 + s * L * 0.82, 0.012, c * L * 0.82], [0.031 + s * L * 1.06, 0.012, c * L * 1.06], [0.031 + s * L * 1.22, 0.001, c * L * 1.22]], [0.006, 0.0048, 0.0012]), { ...Y, k: 0.002 }); }
  // Head, slightly bowed so the blank eyes look down at whoever stands below.
  S.add(place(maskHead({ beak: true, eye: SHELL }), { pos: [0, 0.262, -0.05], scale: 0.118, rot: [-0.1, 0, 0] }), { k: 0.005, b: [0, 0.262, -0.055, 0.08] });
  // Crest of three feathers.
  S.add(tube([[0, 0.302, -0.05], [0, 0.332, -0.04], [0, 0.35, -0.01], [0, 0.342, 0.012], [0, 0.33, 0.004]], [0.011, 0.0095, 0.008, 0.006, 0.003]), { ...B, k: 0.004 }).add(tube([[0.018, 0.302, -0.04], [0.026, 0.326, -0.022], [0.03, 0.335, 0.008], [0.03, 0.322, 0.02]], [0.0085, 0.0075, 0.006, 0.003]), { ...Y, k: 0.004 });
  return S;
}
export default () => { const S = faceBird(); patina(S, { seed: 11, size: 0.3, cover: 0.3, thick: 0.0009, gold: 0.7, blue: 0.3, extra(st, x, y, z, nx, ny, nz, ao, cav, metal) { if (metal < 0.5) { const k = clamp(0.62 + 0.45 * ao + noise(x * 160, y * 160, z * 160) * 0.35 + cav * 0.3, 0.3, 1.05); st.c = st.c.map((v, i) => v * k * (i === 2 ? k : 1)); } } }); return { sculpt: S, min: [-0.1, -0.012, -0.145], max: [0.1, 0.375, 0.26], voxel: 0.0014, tris: 24000, aoRadius: 0.06, cavity: 0.003 }; };
