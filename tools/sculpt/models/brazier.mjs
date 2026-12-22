// Three-legged charcoal brazier with ring handles, chain-link openwork rim and half-live coals.
import { Sculpt, ellipsoid, sphere, box, cone, tube, torus, fbm, noise, worley, ridged, rng, clamp, mix, step, smin, smax, abs, max, min, hypot, sin, cos, atan2, PI, TAU } from '../sdf.mjs';
import { BRONZE, patina, place, spin, spinF, turn, smoothProfile, leiwen, frac, cloudBand } from './_bronze.mjs';
const B = { mat: BRONZE }, Y = { mat: BRONZE, sym: 1 }, COAL = { c: [0.045, 0.042, 0.04], r: 0.7, m: 0, d: 2, e: 0 }, ASH = { c: [0.42, 0.4, 0.37], r: 0.97, m: 0, d: 2, e: 0 };
function leg() { // axis along -z side at r=0.33: a crouching beast carrying the pan on its neck
  const S = new Sculpt();
  S.add(tube([[0, 0.9, -0.33], [0, 0.78, -0.4], [0, 0.6, -0.405], [0, 0.38, -0.35], [0, 0.18, -0.345], [0, 0.06, -0.385], [0, 0.03, -0.42]], [0.05, 0.062, 0.05, 0.034, 0.029, 0.034, 0.04]), B);
  for (const a of [-0.5, 0, 0.5]) S.add(tube([[sin(a) * 0.02, 0.045, -0.4], [sin(a) * 0.06, 0.055, -0.4 - cos(a) * 0.045], [sin(a) * 0.085, 0.02, -0.4 - cos(a) * 0.08]], [0.026, 0.022, 0.012]), { ...B, k: 0.012 }).add(cone([sin(a) * 0.083, 0.026, -0.4 - cos(a) * 0.076], [sin(a) * 0.1, 0.003, -0.4 - cos(a) * 0.1], 0.0105, 0.002), { ...B, k: 0.004 });
  // Beast head at the shoulder.
  S.add(ellipsoid(0, 0.8, -0.43, 0.062, 0.06, 0.055), { ...B, k: 0.03 }).add(tube([[0, 0.8, -0.46], [0, 0.782, -0.51], [0, 0.785, -0.53]], [0.042, 0.034, 0.026]), { ...B, k: 0.02 })
    .add(sphere(0.034, 0.818, -0.472, 0.0165), { ...Y, k: 0.004 }).add(tube([[0.008, 0.822, -0.492], [0.032, 0.844, -0.478], [0.062, 0.836, -0.45], [0.075, 0.86, -0.43]], [0.009, 0.013, 0.011, 0.004]), { ...Y, k: 0.006 })
    .add(tube([[0.004, 0.775, -0.535], [0.03, 0.77, -0.52], [0.046, 0.755, -0.485], [0.055, 0.77, -0.46]], [0.009, 0.01, 0.01, 0.005]), { ...Y, k: 0.006 }).add(sphere(0.014, 0.8, -0.53, 0.012), { ...Y, k: 0.006 })
    .add(cone([0.026, 0.768, -0.522], [0.024, 0.735, -0.524], 0.008, 0.0015), { ...Y, k: 0.003 }).add(tube([[0, 0.745, -0.46], [0, 0.728, -0.495], [0, 0.74, -0.515]], [0.026, 0.02, 0.014]), { ...B, k: 0.012 })
    .add(tube([[0.05, 0.84, -0.42], [0.085, 0.87, -0.4], [0.1, 0.92, -0.41], [0.085, 0.935, -0.43]], [0.017, 0.016, 0.012, 0.004]), { ...Y, k: 0.008 });
  for (let i = 0; i < 3; i++) S.add(tube([[0.04, 0.77 - i * 0.045, -0.4], [0.075, 0.74 - i * 0.045, -0.385], [0.088, 0.765 - i * 0.045, -0.365], [0.074, 0.775 - i * 0.045, -0.365]], [0.014, 0.013, 0.01, 0.004]), { ...Y, k: 0.006 });
  S.add(tube([[0, 0.3, -0.345], [0, 0.24, -0.385], [0, 0.26, -0.42], [0, 0.285, -0.405]], [0.016, 0.014, 0.01, 0.004]), { ...B, k: 0.01 });
  return S;
}
export default () => {
  const S = new Sculpt(), R = 0.45;
  const wall = turn(smoothProfile([[0, 0.875], [0.2, 0.878], [0.33, 0.9], [0.4, 0.955], [0.42, 1.03], [0.425, 1.07], [0.448, 1.088], [0.45, 1.1], [0.42, 1.102], [0.4, 1.085], [0.392, 1.03], [0.372, 0.972], [0.315, 0.93], [0.2, 0.906], [0, 0.903]], 4), 0.0022);
  const pt = cloudBand();
  S.add((x, y, z) => { const d = wall(x, y, z); if (abs(d) > 0.02) return d; const r = hypot(x, z), a = atan2(z, x); let h = 0; if (r > 0.397 && y > 0.955 && y < 1.062) h = 0.0062 * pt(a / TAU * 24, clamp((y - 0.963) / 0.09)) * step(0.955, 0.965, y) * step(1.062, 1.052, y); return d - max(h, r > 0.4 ? 0.005 * step(0.0045, 0.002, abs(abs(y - 1.008) - 0.052)) : 0); }, B);
  S.add(spin(leg(), 3), { k: 0.014 });
  S.add(torus(0, 0.36, 0, 0.335, 0.0125), { ...B, k: 0.012 }); // stretcher
  // Ring handles on masks.
  for (const s of [1, -1]) { const h = new Sculpt(); h.add(ellipsoid(0, 1.0, -0.425, 0.04, 0.036, 0.022), B).add(tube([[0.012, 1.022, -0.44], [0.036, 1.036, -0.436], [0.046, 1.012, -0.43]], [0.008, 0.01, 0.004]), { ...Y, k: 0.004 }).add(sphere(0.017, 1.007, -0.446, 0.0085), { ...Y, k: 0.002 }).add(tube([[0, 0.99, -0.44], [0, 0.98, -0.466], [0, 0.962, -0.462], [0, 0.962, -0.445]], [0.012, 0.0105, 0.009, 0.007]), { ...B, k: 0.005 }).add((x, y, z) => { const q = z + 0.462 + (y - 0.97) * -0.12; return hypot(hypot(x, y - 0.912) - 0.052, q) - 0.0075 + 0.0012 * step(0.6, 1, sin(atan2(y - 0.912, x) * 26)); }, { ...B, b: [0, 0.912, -0.46, 0.07] }); S.add(place(h, { rot: [0, s * PI / 2 , 0] }), { k: 0.006, b: [-s * 0.44, 0.95, 0, 0.13] }); }
  // Ash bed and charcoal.
  const bed = turn([[0, 0.89], [0.3, 0.915], [0.37, 0.96], [0.405, 1.05], [0, 1.05]], 0.003);
  S.add((x, y, z) => max(bed(x, y, z), y - 1.0 - 0.035 * fbm(x * 6, 2, z * 6, 4) - 0.012 * noise(x * 40, 5, z * 40) + (x * x + z * z) * 0.12) * 0.85, { mat: ASH, k: 0.004 });
  const rnd = rng(77);
  for (let i = 0; i < 46; i++) {
    const lay = i < 30 ? 0 : i < 41 ? 1 : 2, r = Math.sqrt(rnd()) * [0.33, 0.21, 0.09][lay], a = rnd() * TAU, len = 0.028 + rnd() * 0.055, th = 0.017 + rnd() * 0.014, x0 = cos(a) * r, z0 = sin(a) * r, y0 = 1.012 + lay * 0.032 + rnd() * 0.008 - r * r * 0.12, yaw = rnd() * PI, pit = (rnd() - 0.5) * (0.4 + lay * 0.4), n = 5 + Math.floor(rnd() * 2), ph = rnd() * 9, live = rnd() < 0.3 + (0.3 - r) * 0.7;
    const cy = cos(yaw), sy = sin(yaw), cp = cos(pit), sp = sin(pit);
    const f = (x, y, z) => { x -= x0; y -= y0; z -= z0; const u0 = cy * x + sy * z, w = -sy * x + cy * z, u = cp * u0 + sp * y, v = -sp * u0 + cp * y; const b = atan2(v, w) + ph, s = TAU / n, q = b - s * Math.round(b / s), rr = hypot(v, w) * cos(q); const crack = 0.0022 * step(0.15, 0.02, abs(noise(u * 50 + ph, v * 50, w * 50))); return smax(rr - th * (1 + 0.12 * noise(u * 30 + ph, v * 30, w * 30)), abs(u + 0.004 * noise(v * 90, w * 90, ph)) - len, 0.004) * 0.8 + crack; };
    S.add(f, { b: [x0, y0, z0, hypot(len, th) * 1.25], k: 0.002, mat: (x, y, z) => { const hot = live ? clamp(step(1.055 + lay * 0.03, 1.0 + lay * 0.02, y) * 1.1 * step(-0.35, 0.25, noise(x * 26 + ph, y * 26, z * 26)) + step(0.12, 0.03, abs(noise((x - x0) * 50 + ph, (y - y0) * 50, (z - z0) * 50))) * 0.35) : 0; const ash = clamp(step(0.0, 0.5, noise(x * 22 + 3, y * 22 + ph, z * 22)) * 0.8 * (1 - hot)); return { c: [mix(mix(COAL.c[0], 0.4, ash), 0.62, hot), mix(mix(COAL.c[1], 0.385, ash), 0.17, hot), mix(mix(COAL.c[2], 0.36, ash), 0.035, hot)], r: mix(0.62, 0.95, ash), m: 0, d: 2, e: hot * 0.9 }; } });
  }
  patina(S, { seed: 52, size: 0.8, cover: 0.3, thick: 0.0016, blue: 0.2, extra(st, x, y, z, nx, ny, nz, ao, cav, metal) { if (metal > 0.4) { const q = step(0.84, 0.95, y) * clamp(0.35 - ny * 0.5) * 0.7; st.c = st.c.map((v, i) => mix(v, [0.05, 0.042, 0.035][i], q)); st.m *= 1 - q * 0.8; st.r = mix(st.r, 0.9, q); } } });
  return { sculpt: S, min: [-0.58, -0.015, -0.58], max: [0.58, 1.16, 0.58], voxel: 0.0032, tris: 40000, aoRadius: 0.12, cavity: 0.0055, meta: { fire: [0, 1.1, 0] } };
};
