// Lever arm: pivot at the origin, 0.6 m along +y, dragon-head terminal facing -z.
import { Sculpt, ellipsoid, cone, tube, clamp, mix, step, smax, abs, max, min, hypot, sin, cos, atan2, PI, TAU } from '../sdf.mjs';
import { BRONZE, GOLD, patina, place, spin, leiwen, scales } from './_bronze.mjs';
import { dragonHead } from './_beasts.mjs';
const B = { mat: BRONZE };
export default () => {
  const S = new Sculpt();
  S.add((x, y, z) => { const r = hypot(y, z); return max(smax(r - 0.032, abs(x) - 0.023, 0.004), 0.017 - r); }, B); // eye
  S.add((x, y, z) => { if (y < 0 || y > 0.47) return hypot(x, z, max(-y, y - 0.47, 0)) - 0.014; const a = atan2(x, z), n = max(step(0.012, 0.006, abs(y - 0.075)), step(0.012, 0.006, abs(y - 0.4)), step(0.007, 0.003, abs(y - 0.24))), R = 0.0185 - 0.006 * sin(y / 0.47 * PI) + n * 0.0065, tw = abs(((a / TAU * 3 + y * 9) % 1 + 1) % 1 - 0.5) * 2; let h = 0; if (n < 0.1) h = y > 0.24 ? 0.0024 * scales(a / TAU * 7 + 0.5, y * 62, 0.3) : 0.0036 * step(0.75, 0.2, tw); return (hypot(x, z) - R - h) * 0.8; }, { ...B, k: 0.012, b: [0, 0.24, 0, 0.28] });
  S.add(tube([[0, 0.44, 0.0], [0, 0.505, 0.02], [0, 0.545, 0.012], [0, 0.555, -0.02]], [0.017, 0.023, 0.026, 0.026]), { ...B, k: 0.012 });
  S.add(place(dragonHead({ eye: GOLD }), { pos: [0, 0.556, -0.062], scale: 0.15, rot: [-0.12, 0, 0] }), { k: 0.006, b: [0, 0.57, -0.06, 0.19] });
  const pe = new Sculpt(); pe.add(tube([[0, 0.39, -0.014], [0, 0.425, -0.026], [0, 0.445, -0.042], [0, 0.44, -0.05]], [0.007, 0.0095, 0.006, 0.002]), B); S.add(spin(pe, 5), { k: 0.004, b: [0, 0.42, 0, 0.07] });
  patina(S, { seed: 67, size: 0.4, cover: 0.26, thick: 0.0009, blue: 0.25, gold: 0.8, polish: 1.25 });
  return { sculpt: S, min: [-0.09, -0.05, -0.23], max: [0.09, 0.71, 0.11], voxel: 0.0016, tris: 15000, aoRadius: 0.05, cavity: 0.003, meta: { grip: [0, 0.32, 0] } };
};
