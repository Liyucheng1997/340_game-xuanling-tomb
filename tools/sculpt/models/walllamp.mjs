// Wall lamp: cast backplate with a beast mask, a kneeling feathered man on its bracket holding up a pan at (0, 2.05, -0.4).
import { Sculpt, ellipsoid, sphere, box, cone, tube, polygon, noise, clamp, mix, step, smin, smax, abs, max, min, hypot, sin, cos, atan2, PI, TAU } from '../sdf.mjs';
import { BRONZE, GOLD, SHELL, patina, place, spin, raster, taotieHalf, leiwen, smoothProfile } from './_bronze.mjs';
import { kneeler } from './_beasts.mjs';
import { pan } from './lamptree.mjs';
const B = { mat: BRONZE }, Y = { mat: BRONZE, sym: 1 };
export default () => {
  const S = new Sculpt();
  const out = smoothProfile([[0, 1.585], [0.05, 1.6], [0.085, 1.65], [0.075, 1.7], [0.11, 1.74], [0.125, 1.82], [0.1, 1.9], [0.105, 1.96], [0.075, 2.03], [0.04, 2.05], [0, 2.085]], 5), poly = [...out, ...out.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  const po = raster(polygon(poly), -0.2, 1.52, 0.2, 2.15, 200, 315);
  S.add((x, y, z) => { const d = po(x, y), e = -d, rim = step(0.013, 0.009, e) * 0.006, g = e > 0.014 ? 0.0035 * leiwen(x + 0.5, y, 0.034, 1.5) : 0; return smax(d, max(z, -z - 0.012 - (z < -0.004 ? max(rim, g) : 0)), 0.003) * 0.85; }, { ...B, b: [0, 1.83, 0, 0.3] });
  // Bracket: a beast's tongue rolling out into a cloud platform.
  S.add(tube([[0, 1.7, -0.005], [0, 1.655, -0.07], [0, 1.64, -0.17], [0, 1.66, -0.255], [0, 1.7, -0.27], [0, 1.708, -0.245]], [0.05, 0.04, 0.034, 0.028, 0.02, 0.008]), { ...B, k: 0.015 });
  S.add(tube([[0.03, 1.66, -0.05], [0.075, 1.64, -0.13], [0.088, 1.655, -0.21], [0.065, 1.675, -0.235], [0.05, 1.665, -0.21]], [0.02, 0.019, 0.016, 0.011, 0.005]), { ...Y, k: 0.01 });
  S.add(box(0, 1.683, -0.125, 0.07, 0.012, 0.115, 0.01), { ...B, k: 0.012 });
  // Mask swallowing the bracket.
  S.add(tube([[0.012, 1.75, -0.02], [0.05, 1.765, -0.022], [0.085, 1.735, -0.016], [0.078, 1.7, -0.014], [0.06, 1.708, -0.018]], [0.01, 0.014, 0.012, 0.009, 0.004]), { ...Y, k: 0.005 }).add(ellipsoid(0.036, 1.728, -0.024, 0.017, 0.012, 0.014), { ...Y, k: 0.003 }).add(ellipsoid(0, 1.722, -0.03, 0.014, 0.025, 0.022), { ...B, k: 0.008 });
  S.add(tube([[0.05, 1.7, -0.02], [0.062, 1.66, -0.022], [0.045, 1.625, -0.016], [0.028, 1.635, -0.016]], [0.01, 0.011, 0.008, 0.004]), { ...Y, k: 0.005 });
  // Feathered man, arms stretched to the pan.
  S.add(place(kneeler({ wings: true, face: GOLD, eye: SHELL, hand: [0.2, 0.9, -0.62], elbow: [0.27, 0.68, -0.28], head: 0.31, headTilt: 0.08 }), { pos: [0, 1.692, -0.145], scale: 0.345 }), { k: 0.006, b: [0, 1.86, -0.19, 0.3] });
  const pe = new Sculpt(); pe.add(tube([[0, -0.05, -0.01], [0, -0.04, -0.045], [0, -0.008, -0.078], [0, 0.0, -0.096]], [0.013, 0.016, 0.011, 0.004]), B);
  S.add(place(spin(pe, 7), { pos: [0, 2.045, -0.4] }), { k: 0.006, b: [0, 2.02, -0.4, 0.12] });
  S.add(place(pan(0.125, 0.026, 2.3), { pos: [0, 2.05, -0.4] }), { k: 0.005, b: [0, 2.05, -0.4, 0.17] });
  S.add(tube([[0, 2.06, -0.51], [0, 2.075, -0.565], [0, 2.11, -0.585], [0, 2.12, -0.565]], [0.012, 0.015, 0.011, 0.004]), { ...B, k: 0.006 });
  patina(S, { seed: 41, size: 0.42, cover: 0.34, thick: 0.0012, blue: 0.35, gold: 0.6 });
  S.and((x, y, z) => z - 0.0005, { k: 0 });
  return { sculpt: S, min: [-0.18, 1.56, -0.62], max: [0.18, 2.16, 0.02], voxel: 0.0019, tris: 26000, aoRadius: 0.08, cavity: 0.0035, meta: { pan: [0, 2.08, -0.4] } };
};
