import { Sculpt, ellipsoid, tube, box, sphere, xf, mat, mixMat, fbm, noise, ridged, clamp, step, abs, max, min, hypot, sin, cos, smin } from '../sdf.mjs';
// Human skull, eye line at y=0, facing -z. Life size (0.145 w).
export const BONE = mat(0xb9a67f, 0.72, 0, 2), ENAMEL = mat(0xc9b88c, 0.38, 0, 2), STAIN = mat(0x3a2616, 0.9, 0, 2);
const arch = (t, r = 0.026, d = 0.043) => { const a = t * 1.5; return [Math.sin(a) * r, -Math.cos(a) * d + 0.043 - 0.0885]; }; // t -1..1 -> x,z on dental arch
export function cranium({ teeth = true, skip = [] } = {}) {
  const S = new Sculpt(), o = { mat: BONE };
  S.add(ellipsoid(0, 0.05, 0.022, 0.071, 0.066, 0.088), { ...o })
    .add(ellipsoid(0, 0.045, -0.032, 0.057, 0.052, 0.05), { ...o, k: 0.03 })
    .add(ellipsoid(0.034, 0.055, 0.035, 0.042, 0.045, 0.05), { ...o, k: 0.03, sym: 1 }) // parietal bosses
    .add(ellipsoid(0, 0.0, 0.055, 0.052, 0.04, 0.05), { ...o, k: 0.03 }) // occiput
    .add(box(0, -0.018, 0.0, 0.034, 0.02, 0.045, 0.014), { ...o, k: 0.02 }) // skull base
    .add(ellipsoid(0.053, -0.022, 0.024, 0.011, 0.02, 0.014), { ...o, k: 0.022, sym: 1 }) // mastoid
    .add(box(0, -0.03, -0.052, 0.027, 0.03, 0.026, 0.012), { ...o, k: 0.018 }) // maxilla
    .add(tube([[0.0, 0.022, -0.082], [0.018, 0.0235, -0.082], [0.036, 0.021, -0.073], [0.05, 0.006, -0.056]], [0.006, 0.0075, 0.0065, 0.005]), { ...o, k: 0.012, sym: 1 }) // brow
    .add(tube([[0.046, 0.01, -0.057], [0.05, -0.008, -0.058], [0.04, -0.024, -0.069], [0.026, -0.034, -0.076]], [0.0055, 0.0075, 0.0095, 0.008]), { ...o, k: 0.012, sym: 1 }) // cheekbone
    .add(tube([[0, 0.016, -0.081], [0, 0.004, -0.089], [0, -0.008, -0.096]], [0.0065, 0.0052, 0.0042]), { ...o, k: 0.01 }) // nasal bones
    .add(tube([[0.0, -0.047, -0.086], [0.012, -0.048, -0.082], [0.022, -0.048, -0.068], [0.026, -0.047, -0.045]], 0.0085), { ...o, k: 0.012, sym: 1 }); // alveolar ridge
  // Hollows.
  S.sub(ellipsoid(0.073, 0.004, -0.032, 0.02, 0.03, 0.03), { k: 0.018, sym: 1 })
    .sub(xf(ellipsoid(0, 0, 0, 0.0192, 0.0168, 0.034), { pos: [0.0315, -0.001, -0.072], rot: [0.08, -0.3, -0.16] }), { k: 0.007, sym: 1, mat: STAIN, b: [0.0315, -0.001, -0.072, 0.036] })
    .sub(ellipsoid(0.0062, -0.0265, -0.09, 0.0072, 0.0125, 0.026), { k: 0.004, sym: 1, mat: STAIN })
    .sub(ellipsoid(0, -0.0145, -0.095, 0.0045, 0.009, 0.02), { k: 0.004, mat: STAIN })
    .sub(ellipsoid(0.03, -0.037, -0.083, 0.008, 0.008, 0.006), { k: 0.01, sym: 1 }) // canine fossa
    .sub(ellipsoid(0, -0.052, -0.03, 0.018, 0.014, 0.04), { k: 0.008, mat: STAIN }) // palate
    .add(box(0, -0.022, -0.066, 0.0012, 0.013, 0.018), { ...o, k: 0.003 }) // septum
    .add(tube([[0.047, -0.014, -0.058], [0.062, -0.016, -0.038], [0.0685, -0.014, -0.016], [0.066, -0.01, 0.004]], [0.0068, 0.0042, 0.0036, 0.0045]), { ...o, k: 0.009, sym: 1 }); // zygomatic arch
  if (teeth) for (let i = 0; i < 14; i++) {
    if (skip.includes(i)) continue;
    const t = (i + 0.5) / 7 - 1, [x, z] = arch(t), q = abs(t), a = t * 1.35, w = q < 0.16 ? 0.0042 : q < 0.45 ? 0.0034 : 0.0046, dp = q < 0.45 ? 0.0032 : 0.0046, len = q > 0.36 && q < 0.5 ? 0.0088 : 0.0076;
    S.add(xf(box(0, 0, 0, w, len, dp, 0.0028), { pos: [x, -0.0605, z], rot: [q < 0.45 ? -0.1 : 0, -a, 0] }), { mat: ENAMEL, k: 0.0018, b: [x, -0.0605, z, 0.012] });
  }
  return S;
}
export function mandible({ skip = [] } = {}) {
  const S = new Sculpt(), o = { mat: BONE };
  S.add(tube([[0, -0.0965, -0.078], [0.016, -0.0955, -0.072], [0.032, -0.09, -0.045], [0.045, -0.08, -0.012]], [0.0105, 0.0095, 0.0085, 0.0085]), { ...o, sym: 1, k: 0.006 })
    .add(tube([[0, -0.084, -0.0755], [0.013, -0.084, -0.0705], [0.0225, -0.082, -0.054], [0.03, -0.078, -0.03]], [0.0068, 0.0065, 0.0062, 0.006]), { ...o, sym: 1, k: 0.012 })
    .add(tube([[0.045, -0.081, -0.012], [0.051, -0.055, 0.0], [0.055, -0.026, 0.002]], [0.0095, 0.0075, 0.006]), { ...o, sym: 1, k: 0.012 })
    .add(tube([[0.049, -0.055, -0.012], [0.052, -0.026, -0.02]], [0.007, 0.004]), { ...o, sym: 1, k: 0.012 })
    .add(ellipsoid(0, -0.1, -0.084, 0.014, 0.0085, 0.007), { ...o, k: 0.01 });
  for (let i = 0; i < 14; i++) {
    if (skip.includes(i)) continue;
    const t = (i + 0.5) / 7 - 1, [x, z0] = arch(t, 0.0245, 0.0415), z = z0 + 0.0025, q = abs(t), a = t * 1.35, w = q < 0.3 ? 0.0031 : q < 0.5 ? 0.0036 : 0.0045, dp = q < 0.45 ? 0.003 : 0.0044;
    S.add(xf(box(0, 0, 0, w, 0.0072, dp, 0.0026), { pos: [x, -0.0745, z], rot: [0, -a, 0] }), { mat: ENAMEL, k: 0.0018, b: [x, -0.0745, z, 0.011] });
  }
  return S;
}
// Aged-bone surface treatment shared by all skeletal remains.
export function bonePaint(S, seed = 0, dirt = 1) {
  S.displace = (x, y, z) => fbm(x * 60 + seed, y * 60, z * 60, 3) * 0.0009;
  S.paint = (st, x, y, z, a, b, c, ao, cav) => {
    const n = fbm(x * 18 + seed, y * 18, z * 18, 4), cr = ridged(x * 42 + seed, y * 42, z * 42, 3), dark = clamp((1 - ao) * 1.25 * dirt + clamp(-cav) * 0.9 + max(0, n) * 0.35 + step(0.9, 0.97, cr) * 0.4 * dirt);
    const s = mixMat(st, STAIN, dark * 0.85); st.c = s.c.map((v, i) => v * (1 + n * 0.25) * (i === 2 ? 0.96 : 1) + max(0, cav) * 0.06); st.r = s.r;
    const moss = step(0.15, 0.5, fbm(x * 9 + 4 + seed, y * 9, z * 9, 3)) * clamp(b * 0.6 + 0.3) * 0.25; st.c = [st.c[0] * (1 - moss * 0.5), st.c[1] * (1 - moss * 0.15), st.c[2] * (1 - moss * 0.6)];
  };
  return S;
}
