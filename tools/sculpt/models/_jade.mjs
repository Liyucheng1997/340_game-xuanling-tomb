// Jade surface: veined body colour, russet soil staining, chalky calcification, polished highlights.
import { fbm, noise, ridged, worley, clamp, mix, step, max, abs } from '../sdf.mjs';
export const JADE = { c: [0.46, 0.52, 0.4], r: 0.2, m: 0, d: 0, e: 0 }, WHITEJADE = { c: [0.7, 0.69, 0.58], r: 0.2, m: 0, d: 0, e: 0 };
export function jade(S, { seed = 0, size = 0.2, russet = 0.4, chalk = 0.3, disp = 0.0002, grime = 0.7, extra = null } = {}) {
  const f = 3 / size;
  S.displace = (x, y, z) => fbm(x * f * 5 + seed, y * f * 5, z * f * 5, 3) * disp;
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => {
    if (st.m < 0.3 && st.d === 0) {
      const c = st.c, a = fbm(x * f + seed, y * f, z * f, 5), v = ridged(x * f * 0.9 + a + 3, y * f * 0.9 + seed, z * f * 0.9, 4), fine = noise(x * f * 14, y * f * 14, z * f * 14 + seed);
      const crack = step(0.93, 0.985, v), ru = clamp(step(0.32 - russet * 0.55, 0.62 - russet * 0.4, a + noise(x * f * 3, y * f * 3 + 8, z * f * 3) * 0.25) * 0.8 + crack * 0.7), ck = step(0.42 - chalk * 0.6, 0.62 - chalk * 0.6, fbm(x * f * 0.8 + 21, y * f * 0.8 + seed, z * f * 0.8, 4) + fine * 0.06);
      for (let i = 0; i < 3; i++) c[i] *= 0.9 + a * 0.4 + fine * 0.05;
      const R = [0.3, 0.155, 0.065], K = [0.66, 0.63, 0.53], D = [0.13, 0.095, 0.06], dirt = clamp((1 - ao) * 0.55 + clamp(-cav) * 0.5 - 0.2) * grime;
      for (let i = 0; i < 3; i++) { c[i] = mix(c[i], R[i] * (1 + fine * 0.3), ru * 0.8); c[i] = mix(c[i], K[i] * (0.9 + fine * 0.15), ck * 0.75); c[i] = mix(c[i], D[i], dirt); c[i] += clamp(cav) * 0.05; }
      st.r = mix(mix(mix(0.17, 0.32, ru), 0.62, ck), 0.85, dirt);
    }
    if (extra) extra(st, x, y, z, nx, ny, nz, ao, cav);
  };
  return S;
}
