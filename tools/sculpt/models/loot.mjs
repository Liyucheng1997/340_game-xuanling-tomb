// Collectable grave goods and tomb-raiding kit. Life size, resting on y=0.
import { Sculpt, ellipsoid, sphere, box, cone, flatCone, tube, torus, curve, xf, polygon, fbm, noise, ridged, worley, rng, clamp, mix, step, smin, smax, abs, max, min, hypot, sin, cos, pow, sqrt, atan2, PI, TAU } from '../sdf.mjs';
import { BRONZE, GOLD, IRON, SHELL, patina, place, spin, spinF, turn, smoothProfile, raster, leiwen, yunwen, cloudBand, panchi, scales, frac, stroke2, ridgeStroke, taotieHalf } from './_bronze.mjs';
import { dragonHead, serpent, maskHead } from './_beasts.mjs';
import { JADE, WHITEJADE, jade } from './_jade.mjs';
export const variants = ['mirror', 'bi', 'cup', 'seal', 'sword', 'mask', 'bell', 'figurine', 'tiger', 'birdkey', 'jademask', 'tigerweight', 'spear', 'hoof', 'nailkey', 'rice', 'mojin'];
const B = { mat: BRONZE }, Y = { mat: BRONZE, sym: 1 }, G = { mat: GOLD }, O = {};
const out = (S, lo, hi, voxel, tris, o = {}) => ({ sculpt: S, min: lo, max: hi, voxel, tris, aoRadius: 0.05, cavity: voxel * 2, ...o });
const lerpC = (st, c, k) => { for (let i = 0; i < 3; i++) st.c[i] = mix(st.c[i], c[i], k); };

// Coiled-serpent mirror, back up.
O.mirror = () => {
  const S = new Sculpt(), R = 0.13, pn = raster(panchi(2), 0, 0, 2, 1, 520, 260, true);
  const relief = (x, z) => {
    const r = hypot(x, z), a = atan2(z, x); let h = 0;
    if (r < 0.03) { const p = 0.0165 + 0.0085 * pow(abs(cos(a * 2)), 0.6) - abs(r - 0) , q = abs(cos(a * 2)); h = 0.0016 * step(0, 0.002, p) * (q > 0.06 ? 1 : 0.4) - 0.0008 * step(0.0016, 0.0005, abs(p - 0.004)); }
    h = max(h, 0.0021 * step(0.0022, 0.0012, abs(r - 0.0325)), 0.0021 * step(0.0022, 0.0012, abs(r - 0.083)));
    if (r > 0.0345 && r < 0.081) h = max(h, 0.0026 * pn(a / TAU * 8, (r - 0.0348) / 0.046) + 0.0004 * leiwen(x + 1, z + 1, 0.006, 1.5));
    if (r > 0.085 && r < 0.103) { const q = frac(a / TAU * 16) * 2 - 1, arc = 0.0905 + 0.0085 * sqrt(max(0, 1 - q * q)); h = max(h, r < arc ? 0.0024 : 0.0006 * step(0.45, 0.55, frac(a / TAU * 144))); }
    if (r > 0.103 && r < 0.109) h = max(h, 0.0021 * step(0.0024, 0.001, abs(r - 0.106)) * (0.55 + 0.45 * step(-0.2, 0.2, sin(a * 120 + r * 900))));
    if (r > 0.1085) h = max(h, 0.0042 * step(0.1085, 0.1105, r) - 0.0012 * step(0.004, 0.0, R - r));
    return h;
  };
  S.add((x, y, z) => { const r = hypot(x, z), d = max(r - R, y - 0.0042, -y); return abs(d) < 0.012 && r < R ? smax(r - R, max(y - 0.0042 - relief(x, z), -y), 0.0015) * 0.8 : hypot(max(r - R, 0), max(y - 0.0042, -y, 0)) + min(d, 0); }, B);
  S.add((x, y, z) => smax(hypot(x, (y - 0.0035) * 1.15, z) - 0.0118, -hypot(y - 0.0075, z) + 0.0031, 0.001), { ...B, k: 0.001, b: [0, 0.005, 0, 0.016] }); // pierced boss
  patina(S, { seed: 71, size: 0.26, cover: 0.24, thick: 0.0005, blue: 0.35, gold: 0.8, polish: 0.7, extra(st, x, y, z, nx, ny, nz, ao, cav, m) { const k = step(0.35, 0.7, st.m); lerpC(st, [0.47 + cav * 0.15, 0.475 + cav * 0.15, 0.455 + cav * 0.13], k * 0.8); st.r = mix(st.r, 0.24, k * 0.7); } });
  return out(S, [-0.136, -0.003, -0.136], [0.136, 0.019, 0.136], 0.0009, 20000, { cavity: 0.0014, normalWeight: 0.8 });
};
// Green jade disc with sprouting-grain bosses.
O.bi = () => {
  const S = new Sculpt(), s = 0.0098;
  const grain = (x, z) => { let h = 0; const j0 = Math.round(z / (s * 0.866)); for (let j = j0 - 1; j <= j0 + 1; j++) { const ox = (j & 1) * s * 0.5, i0 = Math.round((x - ox) / s); for (let i = i0 - 1; i <= i0 + 1; i++) { const cx = i * s + ox, cz = j * s * 0.866, R = hypot(cx, cz); if (R < 0.0395 || R > 0.1165) continue; const dx = x - cx, dz = z - cz, d = hypot(dx, dz), a = atan2(dz, dx); h = max(h, 0.0021 * sqrt(max(0, 1 - (d / 0.0036) ** 2)), 0.0011 * step(0.0011, 0.0003, abs(d - 0.0031 - 0.0011 * clamp(a / PI))) * step(-0.3, 0.2, a)); } } return h; };
  S.add((x, y, z) => { const r = hypot(x, z), e = max(r - 0.13, 0.029 - r), rim = max(step(0.0405, 0.0375, r), step(0.1155, 0.1185, r)); const h = 0.0095 + (e < 0 ? max(rim * 0.0021, grain(x, z)) : 0.0021), d = smax(e, max(y - h, -y), 0.0022); return d * 0.8; }, { mat: JADE });
  S.sub(ellipsoid(0.118, 0.014, 0.062, 0.012, 0.0045, 0.008), { k: 0.002 }).sub(xf(box(0, 0, 0, 0.0004, 0.02, 0.034), { pos: [-0.085, 0.012, 0.045], rot: [0, 0.9, 0] }), { k: 0.0012, b: [-0.085, 0.012, 0.045, 0.045] }); // chip, hairline
  jade(S, { seed: 5, size: 0.26, russet: 0.55, chalk: 0.34, disp: 0.00012 });
  return out(S, [-0.136, -0.003, -0.136], [0.136, 0.018, 0.136], 0.001, 17000, { cavity: 0.0016 });
};
const INGOLD = { ...GOLD }, SILVER = { c: [0.6, 0.6, 0.58], r: 0.3, m: 0.95, d: 3, e: 0 };
// Winged cup with gold and silver inlay.
O.cup = () => {
  const S = new Sculpt(), cb = cloudBand(), A = 0.082, W = 0.056, H = 0.047;
  const ov = (x, y, z, o) => { const t = clamp(y / H), f = pow(sin(clamp(t * 0.93 + 0.07) * PI / 2), 0.62); return (hypot(x / (W * f + o), z / (A * f + o)) - 1) * (W * f + o) * 0.86; };
  const bodyM = (x, y, z) => { // inlay
    const a = atan2(x / W, z / A), v = (y - 0.012) / 0.024; if (hypot(x / W, z / A) > 0.55 && ov(x, y, z, 0) > -0.0012 && v > 0 && v < 1) { const h = cb(a / TAU * 12, v); if (h > 0.35) return h > 0 && (Math.floor(a / TAU * 12) & 1) ? SILVER : INGOLD; } return abs(y - 0.0395) < 0.0013 || abs(y - 0.0095) < 0.0011 ? INGOLD : BRONZE; };
  S.add((x, y, z) => { const d = ov(x, y, z, 0), v = (y - 0.012) / 0.024, a = atan2(x / W, z / A), h = abs(d) < 0.006 && v > 0 && v < 1 ? 0.0005 * step(0.25, 0.45, cb(a / TAU * 12, v)) : 0; return smax(d - h, max(y - H, 0.0035 - y), 0.002); }, { mat: bodyM });
  S.add((x, y, z) => { const e = (hypot(x / 0.0265, z / 0.04) - 1) * 0.0265; return max(abs(e - (y - 0.006) * -0.25) - 0.0032, y - 0.012, -y); }, B); // foot
  // Crescent ears.
  const ear = (x, z) => max((hypot((x - 0.043) / 0.034, z / 0.053) - 1) * 0.034, -(hypot(x / (W - 0.004), z / (A - 0.004)) - 1) * W * 0.8);
  S.add((x, y, z) => { const e = ear(abs(x), z), h = 0.0425 + 0.004 * clamp((abs(x) - 0.05) / 0.03); const q = -e, inl = y > h && (abs(q - 0.0036) < 0.0013 || (q > 0.006 && cb((z + 1) / 0.026, clamp((abs(x) - 0.052) / 0.022)) > 0.35)); return smax(e, abs(y - h) - 0.0024 - (inl ? 0.0005 : 0), 0.0015); }, { k: 0.0015, mat: (x, y, z) => { const e = -ear(abs(x), z); return y > 0.043 && (abs(e - 0.0036) < 0.0015 || (e > 0.0058 && cb((z + 1) / 0.026, clamp((abs(x) - 0.052) / 0.022)) > 0.3)) ? INGOLD : BRONZE; } });
  S.sub((x, y, z) => smax(ov(x, y - 0.0005, z, -0.0032), 0.0065 - y, 0.004), { k: 0.0012, mat: { c: [0.3, 0.05, 0.035], r: 0.35, m: 0, d: 2, e: 0 } }); // red-lacquered inside
  patina(S, { seed: 83, size: 0.15, cover: 0.2, thick: 0.0004, gold: 1.5, blue: 0.25, polish: 0.6, extra(st, x, y, z, nx, ny, nz, ao, cav, m) { if (m < 0.1) { const n = fbm(x * 60, y * 60, z * 60, 4), k = step(0.05, 0.25, n); lerpC(st, [0.07, 0.055, 0.045], k * 0.85); st.r = mix(0.35, 0.8, k); } } });
  return out(S, [-0.082, -0.002, -0.088], [0.082, 0.056, 0.088], 0.0008, 15000, { cavity: 0.0014 });
};
// White jade seal, chi-dragon knob, one corner made good in gold.
O.seal = () => {
  const S = new Sculpt(), cb = cloudBand(), h = 0.05, corner = (x, y, z) => (x * 0.62 + z * -0.62 + (y - 0.02) * -0.3 - 0.049 + 0.0025 * noise(x * 150, y * 150, z * 150));
  S.add((x, y, z) => { const d = box(0, 0.022, 0, h, 0.022, h, 0.0035)(x, y, z); if (abs(d) > 0.006) return d; const face = abs(x) > abs(z) ? z : x, v = (y - 0.008) / 0.026; return d - (v > 0 && v < 1 && abs(face) < 0.045 ? 0.0011 * cb((face + 0.0465) / 0.031, v) : 0); }, { mat: (x, y, z) => (corner(x, y, z) > 0 ? GOLD : WHITEJADE) });
  S.add(box(0, 0.047, 0, 0.036, 0.004, 0.036, 0.003), { mat: WHITEJADE, k: 0.006 });
  const p = [[0.012, 0.055, 0.03], [-0.022, 0.056, 0.03], [-0.031, 0.058, 0.004], [-0.018, 0.063, -0.02], [0.012, 0.067, -0.021], [0.027, 0.07, 0.002], [0.012, 0.079, 0.015], [-0.006, 0.086, 0.006], [-0.004, 0.089, -0.012]];
  S.add(serpent(p, [0.0025, 0.0065, 0.0085, 0.0095, 0.0105, 0.0105, 0.0095], { n: 7, cell: 0.0062, around: 9, relief: 0.1, fin: 0.4, ref: (q) => [q[0], 0.035, q[2]] }), { mat: WHITEJADE, k: 0.004 });
  S.add(place(dragonHead({ m: WHITEJADE, eye: WHITEJADE, whisker: false }), { pos: [-0.003, 0.091, -0.02], scale: 0.05, rot: [-0.05, 0.12, 0] }), { k: 0.003, b: [0, 0.094, -0.022, 0.06] });
  for (const [x, z, a] of [[0.029, -0.022, 0.6], [-0.034, -0.012, -0.8], [0.03, 0.022, 2.2], [-0.025, 0.033, 3.6]]) S.add(tube([[x * 0.7, 0.066, z * 0.6], [x * 1.05, 0.064, z * 0.95], [x, 0.054, z], [x + sin(a) * 0.009, 0.0525, z - cos(a) * 0.009]], [0.0055, 0.0045, 0.0036, 0.004]), { mat: WHITEJADE, k: 0.003 });
  jade(S, { seed: 9, size: 0.12, russet: 0.22, chalk: 0.1, extra(st, x, y, z, nx, ny, nz, ao, cav) { if (st.m > 0.3) { const n = noise(x * 200, y * 200, z * 200); st.c = [0.72 + n * 0.08, 0.5 + n * 0.06, 0.18]; st.r = 0.28 + clamp(-cav) * 0.4; } } });
  return out(S, [-0.054, -0.003, -0.08], [0.054, 0.134, 0.054], 0.0008, 17000, { cavity: 0.0014 });
};
// Lozenge-patterned bronze sword, point towards -z.
O.sword = () => {
  const S = new Sculpt(), cy = 0.0185, wid = (t) => 0.0245 - 0.0045 * step(0.0, 0.62, t) + 0.0022 * step(0.55, 0.76, t) * step(0.95, 0.76, t) - 0.0262 * pow(clamp((t - 0.78) / 0.21), 1.7);
  const loz = (x, z) => { const u = (x + z) / 0.021, v = (x - z) / 0.021; return min(abs(frac(u) - 0.5), abs(frac(v) - 0.5)); };
  S.add((x, y, z) => { const t = (0.17 - z) / 0.482; if (t < -0.04 || t > 1.05) return hypot(max(abs(x) - 0.024, 0), max(abs(y - cy) - 0.005, 0), max(z - 0.18, -0.312 - z, 0)) + 0.002; const w0 = wid(clamp(t)), w = max(w0, 0.0006), a = abs(x), th = 0.0052 * clamp(w / 0.022, 0.25, 1), nick = 0.0009 * step(0.62, 0.8, noise(z * 160, x > 0 ? 3 : 8, 1)); let e = abs(y - cy) - th * clamp(1.0 - 0.55 * a / w - 0.45 * step(0.72, 1, a / w)) + 0.0006 * step(0.0014, 0.0006, abs(a - w * 0.72)); e -= 0.0008 * step(0.0022, 0.0006, a); if (y > cy && a < w * 0.7) e += 0.0005 * step(0.1, 0.06, loz(x, z)); return smax(smax(e * 0.9, a - w0 + nick, 0.0006), max(-z - 0.312, z - 0.172), 0.002) * 0.85; }, { mat: (x, y, z) => { const t = (0.17 - z) / 0.482, w = wid(clamp(t)); return abs(x) < w * 0.7 && y > cy && loz(x, z) < 0.09 ? { c: [0.085, 0.07, 0.05], r: 0.62, m: 0.02, d: 3, e: 0 } : BRONZE; } });
  // Guard with turquoise and gilt beast mask.
  S.add((x, y, z) => smax(max(abs(x) - 0.0275 + abs(z - 0.177) * 0.35, abs(y - cy) - 0.0112 + abs(x) * 0.12), abs(z - 0.178 + 0.0065 * step(0.012, 0.0, abs(x))) - 0.0092, 0.0025), { ...B, k: 0.001 });
  S.add(ellipsoid(0.013, cy + 0.0098, 0.177, 0.0055, 0.0022, 0.0042), { mat: { c: [0.12, 0.42, 0.4], r: 0.35, m: 0, d: 0, e: 0 }, sym: 1, k: 0.0004 }).add(tube([[0.004, cy + 0.0108, 0.183], [0.012, cy + 0.011, 0.1845], [0.021, cy + 0.009, 0.181]], 0.0014), { ...G, sym: 1, k: 0.0006 });
  // Grip with two collars, ghost of silk binding, dished pommel.
  S.add((x, y, z) => { const t = (z - 0.186) / 0.1, r = hypot(x, (y - cy) * 1.18); if (z < 0.18 || z > 0.292) return hypot(max(r - 0.01, 0), max(0.186 - z, z - 0.286, 0)) + 0.001; const ring = max(step(0.0045, 0.0032, abs(z - 0.218)), step(0.0045, 0.0032, abs(z - 0.247))); return max(r - 0.0088 - 0.0025 * abs(t - 0.5) - ring * 0.0052 + ring * 0.0014 * step(0.0014, 0.0006, abs(abs(z - 0.2325) - 0.0145)) - (1 - ring) * 0.0005 * sin((z * 1.0 + atan2(x, y - cy) * 0.0006) * 2600), z - 0.288, 0.184 - z) * 0.85; }, { ...B, k: 0.0015 });
  S.add((x, y, z) => { const r = hypot(x, y - cy), prof = 0.0105 + (z - 0.284) * 0.52; return smax(r - min(prof, 0.0182), max(0.281 - z, z - 0.3035 + 0.0042 * step(0.0165, 0.004, r) - 0.0012 * step(0.0011, 0.0004, abs(frac(r / 0.0042) - 0.5) * 0.0042)), 0.0012) * 0.85; }, { ...B, k: 0.0015 });
  patina(S, { seed: 97, size: 0.42, cover: 0.1, thick: 0.0005, blue: 0.4, polish: 1.35, gold: 1.4 });
  return out(S, [-0.033, -0.002, -0.32], [0.033, 0.042, 0.309], 0.0009, 17000, { cavity: 0.0015, aoRadius: 0.03, normalWeight: 0.8 });
};
// Smiling death mask of beaten gold, face up, chin towards -z.
O.mask = () => {
  const F = new Sculpt(), g = { mat: GOLD }, y2 = { mat: GOLD, sym: 1 };
  F.add(ellipsoid(0, 0.02, 0.06, 0.39, 0.5, 0.36), g).add(ellipsoid(0, -0.22, -0.02, 0.27, 0.25, 0.25), { ...g, k: 0.12 }).add(ellipsoid(0, 0.24, -0.06, 0.3, 0.2, 0.22), { ...g, k: 0.12 })
    .add(ellipsoid(0.185, -0.1, -0.2, 0.1, 0.09, 0.07), { ...y2, k: 0.08 }).add(ellipsoid(0, -0.4, -0.18, 0.075, 0.06, 0.06), { ...g, k: 0.07 })
    .sub(ellipsoid(0.16, 0.075, -0.36, 0.115, 0.06, 0.07), { k: 0.06, sym: 1 })
    .add(xf(ellipsoid(0, 0, 0, 0.098, 0.05, 0.055), { pos: [0.165, 0.055, -0.27], rot: [0, -0.25, 0.1] }), { ...y2, k: 0.025, b: [0.165, 0.055, -0.27, 0.13] })
    .add(tube([[0.04, 0.13, -0.325], [0.12, 0.21, -0.32], [0.22, 0.205, -0.265], [0.31, 0.1, -0.15]], [0.014, 0.022, 0.02, 0.007]), { ...y2, k: 0.018 })
    .add(tube([[0, 0.13, -0.325], [0, 0.03, -0.365], [0, -0.08, -0.41], [0, -0.115, -0.395]], [0.03, 0.035, 0.048, 0.035]), { ...g, k: 0.035 }).add(ellipsoid(0.048, -0.1, -0.355, 0.036, 0.03, 0.036), { ...y2, k: 0.025 })
    .add(tube([[0, -0.215, -0.345], [0.035, -0.202, -0.342], [0.1, -0.21, -0.305], [0.165, -0.165, -0.25]], [0.024, 0.024, 0.018, 0.006]), { ...y2, k: 0.014 }).add(tube([[0, -0.268, -0.33], [0.06, -0.26, -0.315], [0.12, -0.222, -0.285], [0.165, -0.17, -0.25]], [0.03, 0.027, 0.016, 0.005]), { ...y2, k: 0.014 })
    .sub(tube([[0, -0.238, -0.37], [0.07, -0.232, -0.345], [0.13, -0.2, -0.305], [0.185, -0.148, -0.245]], [0.0085, 0.0085, 0.0075, 0.004]), { k: 0.008, sym: 1 })
    .sub(tube([[0.135, -0.09, -0.36], [0.19, -0.16, -0.3], [0.195, -0.23, -0.25]], [0.006, 0.01, 0.004]), { k: 0.03, sym: 1 }) // smile fold
    .add(xf(ellipsoid(0, 0, 0, 0.035, 0.17, 0.085), { pos: [0.4, 0.02, 0.0], rot: [0, 0.75, -0.1] }), { ...y2, k: 0.03, b: [0.4, 0.02, 0.0, 0.2] }).sub(xf(ellipsoid(0, 0, 0, 0.025, 0.12, 0.05), { pos: [0.42, 0.03, -0.035], rot: [0, 0.75, -0.1] }), { k: 0.015, sym: 1, b: [0.42, 0.03, -0.035, 0.14] })
    .add(tube([[0, 0.4, -0.235], [0.14, 0.375, -0.22], [0.28, 0.28, -0.14], [0.35, 0.16, -0.05]], 0.014), { ...y2, k: 0.01 });
  const L = new Sculpt(), sc = 0.265;
  const crumple = (x, y, z) => 0.012 * (ridged(x * 5, y * 5, z * 5 + 2, 3) - 0.6) + 0.02 * fbm(x * 2.2 + 4, y * 2.2, z * 2.2, 2);
  L.add((x, y, z) => { const d = F.d(x, y, z) + crumple(x, y, z); return max(abs(d + 0.007) - 0.0075, z - 0.02 - 0.05 * noise(x * 4, y * 4, 3) - 0.02 * noise(x * 14, y * 14, 5)) * 0.85; }, g);
  L.sub(tube([[0.085, 0.045, -0.36], [0.135, 0.068, -0.35], [0.2, 0.063, -0.31], [0.255, 0.028, -0.24]], [0.004, 0.0115, 0.011, 0.003]), { k: 0.004, sym: 1 }); // smiling eye slits
  L.sub((x, y, z) => max(-(x * 0.6 + y * 0.75 - 0.45 + 0.03 * noise(x * 16, y * 16, 1)), 0.1 - x), { k: 0.004 }); // torn temple
  for (const [x, y] of [[0.36, 0.2], [0.33, -0.22]]) L.sub(cone([x, y, -0.4], [x, y, 0.2], 0.012), { k: 0.003, sym: 1 });
  const S = place(L, { pos: [0, 0.0155, 0], rot: [PI / 2, 0, 0], scale: sc }), T = new Sculpt(); T.add(S, {});
  T.displace = (x, y, z) => 0.0003 * noise(x * 180, y * 180, z * 180);
  T.paint = (st, x, y, z, nx, ny, nz, ao, cav) => { const n = fbm(x * 22, y * 22, z * 22, 4), f = noise(x * 150, y * 150, z * 150), ru = clamp(step(0.12, 0.4, n) * 0.55 + clamp(-cav) * 0.6 + (1 - ao) * 0.6 + f * 0.12), so = step(0.22, 0.42, fbm(x * 30 + 9, y * 30, z * 30, 3)) * (0.5 + 0.5 * ny); st.c = [0.9 + cav * 0.08, 0.7 + cav * 0.07, 0.36]; lerpC(st, [0.5, 0.27, 0.11], ru * 0.7); lerpC(st, [0.21, 0.16, 0.11], so * 0.55); st.m = mix(0.98, 0.3, so * 0.7); st.r = mix(0.27, 0.6, clamp(ru * 0.5 + so * 0.5)); st.d = 3; };
  return out(T, [-0.13, -0.014, -0.145], [0.13, 0.145, 0.145], 0.0013, 17000, { cavity: 0.0025, aoRadius: 0.04, lipschitz: 2 });
};
// Yong bell lying on its side.
const yong = () => { // upright, mouth at y=0, body 0..0.19, handle to 0.3
  const S = new Sculpt(), cb = cloudBand(), H = 0.19, half = (y) => mix(0.078, 0.061, y / H), dep = (y) => mix(0.058, 0.046, y / H);
  const lens = (x, z, a, b) => { const R = (a * a + b * b) / (2 * b); return hypot(x, abs(z) + R - b) - R; };
  const mouth = (x) => 0.026 * (1 - (x / 0.078) ** 2);
  const orn = (x, y) => { const u = abs(x), a = half(y) * 0.94; let h = 0; if (y > 0.075 && y < 0.182) { const c = u < 0.0125, v = (y - 0.079) / 0.099; const fr = max(step(0.0016, 0.0008, abs(u - 0.0135)), step(0.0016, 0.0008, abs(y - 0.0765)), step(0.0016, 0.0008, abs(y - 0.181)), step(0.0016, 0.0008, abs(u - a))); h = fr * 0.0014; if (!c && u < a) { const t = v * 5 - 0.5 + 0.5; if ((Math.floor(t) & 1) === 1) h = max(h, 0.0013 * cb((u - 0.0145) / 0.019, frac(t))); } } else if (y < 0.066 && y > mouth(x) + 0.008) { const s = tao(u / 0.0265, clamp((y - 0.043) / 0.024, -1, 1)); h = s * 0.0016 * step(0.058, 0.05, u); } return h; };
  const tao = raster(taotieHalf({ body: false, ground: 0, turns: 1.5 }), 0, -1, 2.6, 1, 340, 260);
  S.add((x, y, z) => { const a = half(clamp(y, 0, H)), b = dep(clamp(y, 0, H)), d = lens(x, z, a, b) * 0.92; if (abs(d) > 0.02 || y > H + 0.02 || y < -0.02) return max(d, y - H, -y) * 0.8; const wall = max(d - orn(x, y), -(d + 0.0055)); return smax(max(y > H - 0.006 ? d : wall, mouth(x) - y), y - H, 0.0015) * 0.85; }, B);
  for (const r of [0, 1, 2]) for (const c of [0, 1, 2]) { const y = 0.089 + r * 0.0395, a = half(y), x = 0.0225 + c * (a * 0.94 - 0.027) / 2.1, b = dep(y), R = (a * a + b * b) / (2 * b), zz = sqrt(max(0, R * R - x * x)) - R + b; for (const s of [1, -1]) S.add(cone([x, y, s * zz], [x * 1.05, y, s * (zz + 0.0135)], 0.0048, 0.0036), { ...Y, k: 0.0015, b: [x, y, s * (zz + 0.006), 0.013] }); }
  S.add(tube([[0, H, 0], [0, 0.24, 0], [0, 0.298, 0]], [0.0155, 0.0135, 0.0115]), { ...B, k: 0.003 }).add((x, y, z) => hypot(hypot(x, z) - 0.0155, y - 0.212) - 0.0038, { ...B, k: 0.002, b: [0, 0.212, 0, 0.022] }).add(torus(0, 0.212, -0.024, 0.0095, 0.0032, 'x'), { ...B, k: 0.002 }).add((x, y, z) => hypot(hypot(x, z) - 0.013, y - 0.262) - 0.0022, { ...B, k: 0.002, b: [0, 0.262, 0, 0.018] });
  return S;
};
O.bell = () => {
  const S = new Sculpt(); S.add(place(yong(), { pos: [0.02, 0.0565, 0.13], rot: [-PI / 2 + 0.045, 0.5, 0] }), {});
  patina(S, { seed: 101, size: 0.27, cover: 0.38, thick: 0.0008, blue: 0.4 });
  return out(S, [-0.19, -0.004, -0.17], [0.13, 0.13, 0.18], 0.0013, 18000, { cavity: 0.002 });
};
// Jade sleeve-dancer pendant, standing.
O.figurine = () => {
  const S = new Sculpt(), J = { mat: WHITEJADE }, fl = (pts, r, w = 0.011, o = {}) => { const t = tube(pts, r, { n: 8 }), f = (x, y, z) => smax(t(x, y, z), abs(z) - w, 0.005); f.bound = t.bound; S.add(f, { ...J, k: 0.004, ...o }); return t; };
  // Skirt sweeping to one side, bent waist.
  const sk = tube([[0.004, 0.108, 0], [0.012, 0.085, 0], [0.008, 0.05, 0], [-0.004, 0.02, 0], [-0.02, 0.008, 0]], [0.0125, 0.017, 0.022, 0.029, 0.03], { n: 8 });
  S.add((x, y, z) => { const d = smax(sk(x, y, z), abs(z) - 0.0135, 0.006); if (d > 0.01) return smax(d, 0.0045 - y, 0.003); const u = x - 0.008 + (0.1 - y) * (0.1 - y) * 3; return smax(d + 0.0016 * step(0.35, 0.95, sin(u * 520 + sin(y * 60) * 0.8)) * step(0.095, 0.07, y), 0.0045 - y, 0.003); }, { ...J, b: [0, 0.055, 0, 0.09] });
  fl([[-0.03, 0.012, 0], [-0.052, 0.012, 0], [-0.066, 0.024, 0], [-0.058, 0.036, 0], [-0.05, 0.029, 0]], [0.011, 0.009, 0.0075, 0.0055, 0.003], 0.009);
  fl([[0.018, 0.012, 0], [0.04, 0.009, 0], [0.052, 0.02, 0], [0.044, 0.029, 0]], [0.01, 0.008, 0.0065, 0.003], 0.009);
  S.add(box(-0.004, 0.0035, 0, 0.042, 0.0035, 0.018, 0.003), { ...J, k: 0.004 });
  S.add(tube([[0.004, 0.105, 0], [0.001, 0.122, 0], [-0.006, 0.142, 0]], [0.0115, 0.0145, 0.0135]), { ...J, k: 0.006 });
  S.add((x, y, z) => hypot(hypot(x - 0.0035, z) - 0.0115, y - 0.1075) - 0.0024, { ...J, k: 0.002, b: [0.0035, 0.1075, 0, 0.016] }); // sash
  fl([[0.006, 0.106, -0.012], [0.012, 0.09, -0.0135], [0.008, 0.066, -0.0135], [0.016, 0.052, -0.013]], [0.0025, 0.0032, 0.0032, 0.0015], 0.018, { k: 0.0015 });
  // Sleeves: one thrown over the head, one curling at the hip.
  fl([[-0.014, 0.143, 0], [-0.034, 0.156, 0], [-0.038, 0.182, 0], [-0.012, 0.2, 0], [0.024, 0.194, 0], [0.043, 0.168, 0], [0.047, 0.138, 0], [0.057, 0.124, 0], [0.066, 0.134, 0], [0.06, 0.142, 0]], [0.0085, 0.0075, 0.0068, 0.0066, 0.0072, 0.0085, 0.0095, 0.0085, 0.006, 0.003], 0.0078);
  fl([[0.006, 0.14, 0], [0.026, 0.126, 0], [0.031, 0.104, 0], [0.022, 0.086, -0.004], [0.034, 0.07, -0.003], [0.054, 0.072, 0], [0.058, 0.09, 0], [0.047, 0.094, 0]], [0.0085, 0.0075, 0.0072, 0.0075, 0.0095, 0.0085, 0.006, 0.003], 0.0085);
  // Head: calm oval face, hair drawn to a side bun.
  S.add(tube([[-0.006, 0.142, 0], [-0.007, 0.154, 0]], 0.0052), { ...J, k: 0.004 }).add(ellipsoid(-0.007, 0.168, -0.001, 0.0118, 0.0145, 0.0118), { ...J, k: 0.003 });
  S.add((x, y, z) => { const d = ellipsoid(-0.007, 0.17, 0.0015, 0.0135, 0.0155, 0.0128)(x, y, z); return max(d + 0.0005 * step(0, 0.9, sin((x + 0.007) * 1500)), -(y - 0.1765 + z * 0.9 + abs(x + 0.007) * 0.55)) ; }, { ...J, k: 0.001 }).add(ellipsoid(0.007, 0.178, 0.006, 0.008, 0.0065, 0.007), { ...J, k: 0.003 });
  const e = place((() => { const F = new Sculpt(), j = { ...J, sym: 1 }; F.add(cone([0, 0.0025, -0.0118], [0, -0.0025, -0.0132], 0.0009, 0.0016), { ...J, k: 0.002 }).add(tube([[0.0015, 0.0045, -0.012], [0.005, 0.0052, -0.0112], [0.0082, 0.0035, -0.0088]], 0.0006), { ...j, k: 0.001 }).add(ellipsoid(0.0046, 0.0018, -0.0108, 0.0026, 0.0011, 0.0014), { ...j, k: 0.0005 }).add(ellipsoid(0, -0.0068, -0.0112, 0.0024, 0.0013, 0.0014), { ...J, k: 0.0006 }); return F; })(), { pos: [-0.007, 0.1675, 0], rot: [0, 0.15, 0.06] });
  S.add(e, { k: 0.0012, b: [-0.007, 0.168, -0.01, 0.014] });
  jade(S, { seed: 14, size: 0.16, russet: 0.38, chalk: 0.22 });
  return out(S, [-0.08, -0.003, -0.024], [0.078, 0.212, 0.024], 0.0008, 14000, { cavity: 0.0014 });
};
// Tiger shape shared by the tally and the weight. Unit length, standing low, facing -z.
const tigerBody = (m, stripe) => {
  const S = new Sculpt(), M = { mat: m }, T = { mat: m, sym: 1 };
  const bt = tube([[0, 0.2, 0.36], [0, 0.235, 0.2], [0, 0.205, 0.0], [0, 0.235, -0.18], [0, 0.27, -0.3]], [0.1, 0.115, 0.1, 0.118, 0.095], { n: 8 });
  const f = (x, y, z) => { const d = bt(x, y, z); return d < 0.03 ? stripe(d, bt.t, x, y, z) : d; }; f.bound = bt.bound; S.add(f, M);
  S.add(ellipsoid(0.075, 0.2, 0.26, 0.062, 0.115, 0.12), { ...T, k: 0.05 }).add(ellipsoid(0.08, 0.21, -0.19, 0.055, 0.11, 0.095), { ...T, k: 0.05 })
    .add(tube([[0.09, 0.15, 0.3], [0.095, 0.075, 0.22], [0.09, 0.035, 0.3], [0.09, 0.03, 0.19]], [0.06, 0.045, 0.032, 0.036]), { ...T, k: 0.03 })
    .add(tube([[0.09, 0.15, -0.2], [0.095, 0.07, -0.13], [0.092, 0.035, -0.19], [0.09, 0.032, -0.29]], [0.055, 0.042, 0.034, 0.038]), { ...T, k: 0.03 })
    .add(tube([[0, 0.24, 0.42], [0, 0.32, 0.5], [0, 0.43, 0.47], [0, 0.46, 0.36], [0, 0.4, 0.32], [0, 0.375, 0.37]], [0.045, 0.036, 0.033, 0.03, 0.026, 0.014]), { ...M, k: 0.04 });
  // Head.
  S.add(ellipsoid(0, 0.3, -0.38, 0.105, 0.1, 0.105), { ...M, k: 0.04 }).add(box(0, 0.275, -0.47, 0.062, 0.05, 0.055, 0.035), { ...M, k: 0.03 }).add(tube([[0, 0.215, -0.38], [0, 0.2, -0.47], [0, 0.205, -0.5]], [0.045, 0.036, 0.028]), { ...M, k: 0.02 })
    .sub((x, y, z) => max(abs(y - 0.238 - z * -0.02) - 0.009, abs(x) - 0.09, z + 0.42), { k: 0.01, b: [0, 0.24, -0.5, 0.13] })
    .add(cone([0.036, 0.25, -0.505], [0.034, 0.212, -0.512], 0.011, 0.003), { ...T, k: 0.004 }).add(ellipsoid(0, 0.31, -0.52, 0.03, 0.02, 0.02), { ...M, k: 0.012 })
    .add(ellipsoid(0.05, 0.337, -0.464, 0.021, 0.018, 0.018), { mat: GOLD, sym: 1, k: 0.002 }).add(tube([[0.018, 0.352, -0.475], [0.05, 0.37, -0.468], [0.084, 0.345, -0.435]], 0.0105), { ...T, k: 0.007 })
    .add(ellipsoid(0.085, 0.385, -0.345, 0.036, 0.044, 0.02), { ...T, k: 0.014 }).sub(ellipsoid(0.088, 0.39, -0.367, 0.022, 0.028, 0.014), { k: 0.01, sym: 1 }).add(ellipsoid(0.08, 0.27, -0.41, 0.035, 0.05, 0.045), { ...T, k: 0.03 });
  for (let i = 0; i < 3; i++) S.add(cone([0.07 + i * 0.02, 0.03, -0.31], [0.068 + i * 0.022, 0.018, -0.345], 0.0135, 0.007), { ...T, k: 0.008 });
  return S;
};
// Gold-inlaid tiger tally, split down the spine.
O.tiger = () => {
  const S = new Sculpt(), s = 0.2, glyph = (z, v) => { const c = floorish(z / 0.052), u = frac(z / 0.052), h = (k) => frac(sin(c * 12.98 + k * 78.2) * 437.5); if (u < 0.12 || u > 0.9 || v < 0.05 || v > 0.95) return false; const q = abs(v - 0.2 - 0.12 * h(1)) < 0.045 || abs(v - 0.5 - 0.1 * h(2)) < 0.045 || (h(3) > 0.4 && abs(v - 0.82) < 0.045), p = abs(u - 0.5) < 0.07 || (h(4) > 0.35 && abs(u - 0.24) < 0.06 && v > 0.4) || (h(5) > 0.45 && abs(u - 0.78) < 0.06 && v < 0.72); return q || p; };
  const floorish = Math.floor;
  const inl = (x, y, z) => { const v = (y - 0.165) / 0.13; if (abs(x) > 0.05 && z > -0.13 && z < 0.2 && v > 0 && v < 1) return glyph(z, v); if (z > 0.2 && z < 0.44) return abs(frac((z + y * 0.6) / 0.055) - 0.5) < 0.17 && y > 0.12 && y < 0.36 && abs(x) > 0.03; if (z > -0.34 && z < -0.14 && y > 0.12 && y < 0.36) return abs(frac((z - y * 0.5) / 0.055) - 0.5) < 0.17 && abs(x) > 0.03; return false; };
  const T = tigerBody((x, y, z) => (inl(x, y, z) ? { c: [0.85, 0.63, 0.27], r: 0.25, m: 0.97, d: 3, e: 0 } : { c: [0.42, 0.31, 0.16], r: 0.4, m: 1, d: 3, e: 0 }), (d, t, x, y, z) => d - (inl(x, y, z) ? 0.0045 : 0));
  const T2 = new Sculpt(); T2.add(T, {}).sub((x, y, z) => (abs(x) > 0.05 ? abs(x) : max(abs(x) - 0.0045, -T.d(x, y, z) - 0.014)), { k: 0.003, mat: { c: [0.06, 0.05, 0.035], r: 0.9, m: 0, d: 2, e: 0 } });
  S.add(place(T2, { scale: s }), {});
  patina(S, { seed: 113, size: 0.19, cover: 0.16, thick: 0.0004, gold: 1.6, blue: 0.3 });
  return out(S, [-0.036, -0.002, -0.112], [0.036, 0.1, 0.112], 0.0009, 15000, { cavity: 0.0015 });
};
// Gilt tiger mat-weight, curled asleep with its head on its flank.
O.tigerweight = () => {
  const S = new Sculpt(), M = { mat: GOLD }, bt = tube([[-0.02, 0.026, -0.02], [-0.034, 0.03, 0.006], [-0.018, 0.034, 0.032], [0.014, 0.035, 0.034], [0.036, 0.032, 0.01], [0.03, 0.027, -0.018]], [0.016, 0.0215, 0.0235, 0.025, 0.0235, 0.017], { n: 8 });
  const f = (x, y, z) => { const d = bt(x, y, z); return d < 0.006 ? d + 0.0013 * step(0.35, 0.8, sin(bt.t * 62 + sin(y * 190) * 0.9)) * step(0.018, 0.026, y) : d; }; f.bound = bt.bound; S.add(f, M);
  S.add(ellipsoid(0, 0.022, 0.006, 0.034, 0.022, 0.03), { ...M, k: 0.012 });
  S.add(tube([[0.03, 0.02, -0.02], [0.018, 0.012, -0.044], [-0.008, 0.009, -0.05], [-0.034, 0.009, -0.042], [-0.05, 0.01, -0.02], [-0.052, 0.013, 0.0], [-0.047, 0.018, 0.008]], [0.0095, 0.0075, 0.0068, 0.0065, 0.0062, 0.0058, 0.0035], { n: 8 }), { ...M, k: 0.004 }); // tail
  S.add(tube([[0.044, 0.026, 0.008], [0.052, 0.014, -0.008], [0.046, 0.008, -0.026], [0.036, 0.007, -0.034]], [0.014, 0.01, 0.0075, 0.0085]), { ...M, k: 0.006 }).add(tube([[-0.034, 0.024, -0.016], [-0.03, 0.012, -0.034], [-0.012, 0.009, -0.038]], [0.012, 0.0085, 0.0085]), { ...M, k: 0.006 });
  const H = tigerHead(M); S.add(place(H, { pos: [-0.012, 0.043, -0.012], rot: [0.25, 0.35, 0.12], scale: 0.17 }), { k: 0.004, b: [-0.012, 0.043, -0.014, 0.036] });
  S.add(turn([[0, 0], [0.047, 0], [0.047, 0.006], [0, 0.006]], 0.0008), { ...M, k: 0.006 });
  patina(S, { seed: 127, size: 0.12, cover: 0.14, thick: 0.0003, gold: 0.78, blue: 0.2 });
  return out(S, [-0.064, -0.002, -0.064], [0.066, 0.082, 0.066], 0.0007, 15000, { cavity: 0.0012 });
};
const tigerHead = (M) => { const S = new Sculpt(), T = { ...M, sym: 1 };
  S.add(ellipsoid(0, 0.0, 0.0, 0.112, 0.1, 0.11), M).add(ellipsoid(0.03, -0.035, -0.098, 0.038, 0.032, 0.036), { ...T, k: 0.02 }).add(ellipsoid(0, -0.062, -0.08, 0.035, 0.024, 0.035), { ...M, k: 0.012 }).add(tube([[0, 0.03, -0.095], [0, -0.008, -0.122]], [0.022, 0.024]), { ...M, k: 0.02 })
    .add(tube([[0.026, 0.02, -0.104], [0.05, 0.026, -0.098], [0.075, 0.016, -0.078]], [0.008, 0.012, 0.006]), { ...T, k: 0.006 }).sub(tube([[0.03, 0.014, -0.118], [0.052, 0.016, -0.108], [0.074, 0.008, -0.088]], 0.0045), { k: 0.004, sym: 1 })
    .add(ellipsoid(0.082, 0.085, 0.01, 0.036, 0.042, 0.02), { ...T, k: 0.012 }).sub(ellipsoid(0.085, 0.088, -0.012, 0.022, 0.027, 0.014), { k: 0.008, sym: 1 }).add(ellipsoid(0.085, -0.02, -0.02, 0.035, 0.055, 0.05), { ...T, k: 0.03 });
  for (let i = 0; i < 3; i++) S.sub(tube([[0.0, 0.05 + i * 0.022, -0.096 + i * 0.018], [0.025 + i * 0.006, 0.055 + i * 0.021, -0.088 + i * 0.018]], 0.0055), { k: 0.005, sym: 1 }); for (let i = 0; i < 2; i++) S.sub(tube([[0.075, -0.012 - i * 0.026, -0.082], [0.115, -0.004 - i * 0.03, -0.03]], 0.005), { k: 0.005, sym: 1 });
  return S; };
// Dark-bird key, lying flat; bit towards +z.
O.birdkey = () => {
  const S = new Sculpt(), y0 = 0.011, cb = cloudBand();
  const wp = polygon([[0.006, -0.088], [0.03, -0.094], [0.058, -0.078], [0.074, -0.048], [0.077, -0.016], [0.066, -0.026], [0.058, -0.012], [0.049, -0.03], [0.038, -0.02], [0.03, -0.04], [0.012, -0.044]]);
  S.add((x, y, z) => { const a = abs(x), d = wp(a, z), e = -d, yy = y0 + a * a * 1.4 - 0.0025; let h = 0; if (e > 0) { const q = atan2(z + 0.11, a - 0.0) * 1.0, f = frac(hypot(a - 0.012, z + 0.02) / 0.0085); h = z < -0.066 - a * 0.1 + 0.014 ? 0.0012 * scales(a / 0.0082, (z + 0.12) / 0.0078, 0.25) : 0.0011 * step(0, 0.25, f) * step(1, 0.75, f); void q; h = max(h, 0.0012 * step(0.0014, 0.0008, abs(e - 0.0012))); } return smax(d, abs(y - yy) - 0.0024 - (y > yy ? h : 0), 0.0016) * 0.8; }, { ...B, k: 0.003 });
  const body = tube([[0, y0 + 0.004, -0.112], [0, y0 + 0.003, -0.082], [0, y0, -0.05], [0, y0 - 0.001, -0.01], [0, y0 - 0.002, 0.03]], [0.0095, 0.0135, 0.0125, 0.0085, 0.0062], { n: 8 });
  S.add((x, y, z) => { const d = body(x, y, z); return d < 0.006 ? d - 0.0011 * scales(atan2(x, y - y0) / TAU * 11, (z + 0.14) / 0.0078, 0.25) * step(0.022, 0.0, z) : d; }, { ...B, k: 0.003, b: body.bound });
  S.add(ellipsoid(0, y0 + 0.006, -0.122, 0.0098, 0.0092, 0.0118), { ...B, k: 0.004 }).add(tube([[0, y0 + 0.006, -0.13], [0, y0 + 0.004, -0.142], [0, y0 - 0.002, -0.15]], [0.0058, 0.0036, 0.001]), { ...B, k: 0.002 }).add(ellipsoid(0.0078, y0 + 0.0092, -0.1255, 0.0026, 0.0026, 0.0026), { ...G, sym: 1, k: 0.0006 })
    .add(tube([[0, y0 + 0.014, -0.122], [0, y0 + 0.0185, -0.11], [0, y0 + 0.016, -0.098], [0, y0 + 0.0125, -0.1]], [0.0032, 0.003, 0.0024, 0.001]), { ...B, k: 0.002 });
  S.add((x, y, z) => hypot(hypot(x, y - y0 - 0.0035) - 0.0128, z + 0.1045) - 0.0016, { ...G, k: 0.0008, b: [0, y0 + 0.003, -0.1045, 0.018] }); // gold collar
  // Shank with twisted flutes and forked tail framing it, then the bit.
  S.add((x, y, z) => { if (z < 0.01 || z > 0.128) return hypot(hypot(x, y - y0), max(0.012 - z, z - 0.126, 0)) - 0.0045; const a = atan2(x, y - y0), r = hypot(x, y - y0), n = max(step(0.0032, 0.002, abs(z - 0.036)), step(0.0032, 0.002, abs(z - 0.082))); return (r - 0.0056 - 0.0026 * n - (1 - n) * 0.0008 * cos(a * 5 + z * 260)) * 0.8; }, { ...B, k: 0.002, b: [0, y0, 0.07, 0.072] });
  S.add(tube([[0.004, y0 - 0.002, 0.018], [0.017, y0 - 0.002, 0.036], [0.026, y0 - 0.002, 0.066], [0.02, y0 - 0.002, 0.074], [0.017, y0 - 0.002, 0.066]], [0.0052, 0.0046, 0.0034, 0.0026, 0.0015]), { ...Y, k: 0.003 });
  const bit = polygon([[-0.004, 0.092], [0.03, 0.092], [0.03, 0.099], [0.02, 0.099], [0.02, 0.105], [0.034, 0.105], [0.034, 0.112], [0.024, 0.112], [0.024, 0.117], [0.03, 0.117], [0.03, 0.126], [-0.02, 0.126], [-0.02, 0.119], [-0.011, 0.119], [-0.011, 0.111], [-0.022, 0.111], [-0.022, 0.103], [-0.004, 0.103]]);
  S.add((x, y, z) => smax(bit(x, z), abs(y - y0) - 0.0042, 0.0008), { ...B, k: 0.0015 });
  patina(S, { seed: 131, size: 0.2, cover: 0.14, thick: 0.0004, gold: 1.4, blue: 0.4 });
  return out(S, [-0.084, -0.002, -0.156], [0.084, 0.034, 0.134], 0.0009, 15000, { cavity: 0.0015 });
};
// Face cover of jade plates wired onto rotten silk; one eye is gone. Chin towards -z.
O.jademask = () => {
  const S = new Sculpt(), CL = { c: [0.13, 0.075, 0.045], r: 0.95, m: 0, d: 1, e: 0 };
  // u = x, v = up the face (chin -0.125 .. brow 0.125).
  const P = [ // [points, thickness, mirrored]
    [[[-0.03, 0.118], [0.03, 0.118], [0.036, 0.083], [0.0, 0.07], [-0.036, 0.083]], 0.0045, 0], // brow plaque
    [[[0.034, 0.117], [0.066, 0.104], [0.075, 0.08], [0.04, 0.083]], 0.004, 1],
    [[[0.01, 0.062], [0.026, 0.075], [0.055, 0.076], [0.084, 0.06], [0.08, 0.052], [0.052, 0.063], [0.026, 0.06]], 0.0048, 1], // eyebrow
    [[[0.018, 0.03], [0.034, 0.049], [0.054, 0.05], [0.077, 0.037], [0.058, 0.021], [0.036, 0.019]], 0.0052, 2], // eye (left one missing)
    [[[-0.0075, 0.062], [0.0075, 0.062], [0.0095, 0.02], [0.019, -0.014], [0.012, -0.024], [-0.012, -0.024], [-0.019, -0.014], [-0.0095, 0.02]], 0.0125, 0], // nose
    [[[0.024, 0.014], [0.05, 0.013], [0.052, -0.022], [0.026, -0.02]], 0.004, 1], [[[0.056, 0.014], [0.084, 0.026], [0.083, -0.014], [0.058, -0.022]], 0.004, 1],
    [[[-0.033, -0.037], [-0.012, -0.031], [0, -0.034], [0.012, -0.031], [0.033, -0.037], [0.024, -0.049], [0, -0.052], [-0.024, -0.049]], 0.0062, 0], // mouth
    [[[0.022, -0.026], [0.05, -0.028], [0.046, -0.054], [0.03, -0.053], [0.039, -0.038]], 0.004, 1], [[[0.055, -0.028], [0.08, -0.021], [0.068, -0.06], [0.051, -0.055]], 0.004, 1],
    [[[-0.025, -0.058], [0.025, -0.058], [0.021, -0.083], [-0.021, -0.083]], 0.0045, 0], [[[0.03, -0.059], [0.062, -0.065], [0.045, -0.092], [0.026, -0.085]], 0.004, 1],
    [[[-0.022, -0.088], [0.022, -0.088], [0.03, -0.1], [0.012, -0.12], [-0.012, -0.12], [-0.03, -0.1]], 0.0048, 0], [[[0.079, 0.077], [0.09, 0.055], [0.1, 0.03], [0.104, 0.052], [0.088, 0.082]], 0.0036, 1],
    [[[0.09, 0.02], [0.103, 0.022], [0.1, -0.02], [0.088, -0.018]], 0.0036, 1],
  ].map(([q, t, m], i) => ({ f: polygon(q), t, m, c: q.reduce((a, b) => [a[0] + b[0] / q.length, a[1] + b[1] / q.length], [0, 0]), q, i }));
  const dome = (x, z) => -0.0035 + 0.034 * max(0, 1 - (x / 0.125) ** 2 - (z / 0.155) ** 2);
  const out2 = (x, z) => (hypot(x / 0.108, (z + 0.002) / 0.129) - 1) * 0.108 + 0.004 * noise(x * 60, z * 60, 3) + 0.002 * noise(x * 200, z * 200, 7);
  S.add((x, y, z) => { const e = out2(x, z), h = dome(x, z) - 0.001 + 0.0008 * noise(x * 90, z * 90, 1); return smax(e, max(y - h, h - 0.0035 - y), 0.001) * 0.75; }, { mat: CL });
  for (const p of P) for (const s of p.m === 1 ? [1, -1] : p.m === 2 ? [1] : [1]) {
    const w = (k) => frac(sin(p.i * 41.3 + s * 7.7 + k * 13.1) * 917.3) - 0.5, cx = p.c[0] * s, cz = p.c[1], tx = w(1) * 0.07, tz = w(2) * 0.07, lift = 0.0008 + 0.0008 * w(3), eye = p.i === 3, nose = p.i === 4, mouth = p.i === 7, R = max(...p.q.map(([a, b]) => hypot(a - p.c[0], b - p.c[1])));
    const y0 = dome(cx, cz), gx = (dome(cx + 0.002, cz) - dome(cx - 0.002, cz)) / 0.004, gz = (dome(cx, cz + 0.002) - dome(cx, cz - 0.002)) / 0.004;
    S.add((x, y, z) => { const e = p.f(x * s, z), base = nose || p.i === 7 ? dome(x, z) : y0 + gx * (x - cx) + gz * (z - cz) + tx * (x - cx) + tz * (z - cz); let t = p.t; const q = clamp(-e / 0.008);
      if (nose) t = 0.004 + 0.011 * step(0.055, -0.012, z) * (1 - (abs(x) / 0.02) ** 1.5) - 0.002 * step(0.0025, 0.001, hypot(abs(x) - 0.0075, z + 0.02)); else t *= 0.75 + 0.25 * q;
      if (eye) { const r = hypot((x - 0.048) * 0.9, z - 0.034); t += 0.0022 * step(0.0098, 0.0084, r) - 0.0014 * step(0.0012, 0.0004, abs(r - 0.0112)); }
      if (mouth) t -= 0.0028 * step(0.0014, 0.0005, abs(z + 0.0415 + x * x * 3)); else if (!eye && !nose) t -= 0.0007 * step(0.0007, 0.0002, abs(-e - 0.0032));
      const top = base + lift + t; return smax(e, max(y - top, base - 0.001 - y), 0.0013) * 0.8; }, { mat: { c: [0.44 + w(4) * 0.12, 0.51 + w(5) * 0.08, 0.4 + w(6) * 0.1], r: 0.2, m: 0, d: 0, e: 0 }, b: [cx, y0 + 0.005, cz, R + 0.012] });
    // Gold wire ties through drilled corners.
    if (!nose) p.q.forEach(([a, b], k) => { if (k % 2) return; const dx = p.c[0] - a, dz = p.c[1] - b, l = hypot(dx, dz), px = (a + dx / l * 0.0028) * s, pz = b + dz / l * 0.0028, ox = (a - dx / l * 0.0035) * s, oz = b - dz / l * 0.0035, yy = y0 + gx * (px - cx) + gz * (pz - cz) + tx * (px - cx) + tz * (pz - cz) + lift + p.t * 0.8; S.add(tube([[px, yy - 0.0012, pz], [px, yy + 0.0011, pz], [(px + ox) / 2, yy + 0.0009, (pz + oz) / 2], [ox, dome(ox, oz) + 0.0004, oz]], 0.0008), { mat: { c: [0.75, 0.53, 0.2], r: 0.3, m: 0.97, d: 3, e: 0 }, k: 0.0003 }); });
  }
  // Loose wire over the empty socket.
  S.add(tube([[-0.018, 0.038, 0.032], [-0.03, 0.043, 0.04], [-0.041, 0.041, 0.034], [-0.037, 0.039, 0.024], [-0.045, 0.037, 0.02]], 0.0008), { mat: { c: [0.7, 0.48, 0.18], r: 0.32, m: 0.97, d: 3, e: 0 } });
  jade(S, { seed: 23, size: 0.2, russet: 0.4, chalk: 0.32, disp: 0.0001, extra(st, x, y, z, nx, ny, nz, ao) { if (st.d === 1) { const n = noise(x * 70, y * 70, z * 70); st.c = st.c.map((v) => v * (0.8 + n * 0.5) * (0.6 + 0.4 * ao)); } } });
  return out(S, [-0.118, -0.008, -0.138], [0.118, 0.062, 0.138], 0.0009, 18000, { cavity: 0.0014, normalWeight: 0.6 });
};
// Yue spearhead: leaf blade, deep fullers, swallow-tail socket.
O.spear = () => {
  const S = new Sculpt(), cy = 0.0165, wid = (z) => { const t = (0.075 - z) / 0.225; return 0.029 * pow(sin(clamp(t * 0.83 + 0.17) * PI), 0.62) * (1 - 0.32 * step(0.25, 0.62, t) * step(0.95, 0.6, t)) * pow(clamp((1.02 - t) / 0.3), 0.6) - 0.0006; };
  const pat = (x, z) => { const u = (abs(x) + z) / 0.0105, v = (abs(x) - z) / 0.0105; return min(abs(frac(u) - 0.5), abs(frac(v) - 0.5)); };
  S.add((x, y, z) => { if (z > 0.09 || z < -0.16) return hypot(max(abs(x) - 0.02, 0), max(abs(y - cy) - 0.006, 0), max(z - 0.085, -0.152 - z, 0)) + 0.002; const w = wid(z), a = abs(x), t = (0.075 - z) / 0.225, spine = 0.0072 * step(1.02, 0.7, t); let th = 0.0038 * clamp(1 - a / max(w, 0.001)) + 0.0007 + max(0, spine - a * 0.95); th -= 0.0016 * step(0.0026, 0.001, abs(a - 0.0085)) * step(0.85, 0.7, t) * step(0.02, 0.1, t); const top = y > cy && a > 0.0105 && a < w - 0.0022; if (top) th -= 0.0004 * step(0.1, 0.06, pat(x, z)); return smax(smax(abs(y - cy) - th, a - w + 0.0008 * step(0.6, 0.8, noise(z * 170, x > 0 ? 4 : 9, 2)), 0.0005), max(z - 0.082, -z - 0.151), 0.002) * 0.8; }, { mat: (x, y, z) => (y > cy && abs(x) > 0.0105 && abs(x) < wid(z) - 0.0022 && pat(x, z) < 0.09 ? { c: [0.09, 0.075, 0.055], r: 0.6, m: 0.02, d: 3, e: 0 } : BRONZE) });
  // Socket: lozenge section, swallow-tail mouth, face and ring.
  S.add((x, y, z) => { if (z < 0.03 || z > 0.156) return hypot(max(hypot(x, y - cy) - 0.012, 0), max(0.04 - z, z - 0.15, 0)) + 0.002; const t = clamp((z - 0.04) / 0.11), rx = mix(0.009, 0.0178, t), ry = mix(0.0078, 0.0146, t), d = (pow(pow(abs(x) / rx, 1.6) + pow(abs(y - cy) / ry, 1.6), 0.625) - 1) * ry, mouth = 0.128 + 0.02 * pow(abs(x) / 0.0178, 1.4), ring = max(step(0.0026, 0.0015, abs(z - 0.073)), step(0.0022, 0.0012, abs(z - 0.081)), 0.8 * step(0.0024, 0.0012, abs(z - mouth + 0.0035))), cl = z > 0.086 && z < 0.12 ? 0.0011 * cloudBand()(atan2(x, y - cy) / TAU * 5 + 0.5, (z - 0.086) / 0.034) : 0; return smax(max(d - ring * 0.0016 - cl, -(d + 0.0032) - (z < 0.095 ? 9 : 0)), z - mouth, 0.0008) * 0.75; }, { ...B, k: 0.003 });
  S.add(tube([[0, cy + 0.0095, 0.078], [0, cy + 0.0175, 0.0835], [0, cy + 0.018, 0.0925], [0, cy + 0.011, 0.098]], 0.0023), { ...B, k: 0.002 });
  patina(S, { seed: 139, size: 0.26, cover: 0.16, thick: 0.0005, blue: 0.45, polish: 1.3 });
  return out(S, [-0.036, -0.002, -0.158], [0.036, 0.04, 0.156], 0.0008, 15000, { cavity: 0.0014, normalWeight: 0.7 });
};
// Black donkey hoof: shrivelled horn, matted hair, torn hide and snapped bone. Sole on y=0.
O.hoof = () => {
  const S = new Sculpt(), HORN = { c: [0.055, 0.048, 0.042], r: 0.42, m: 0, d: 2, e: 0 }, HIDE = { c: [0.085, 0.06, 0.042], r: 0.85, m: 0, d: 1, e: 0 }, MEAT = { c: [0.16, 0.05, 0.035], r: 0.55, m: 0, d: 0, e: 0 }, BN = { c: [0.6, 0.5, 0.34], r: 0.6, m: 0, d: 2, e: 0 };
  const ax = (y) => [0.0, 0.012 + (y - 0.0) * 0.18 - 0.012 * step(0.05, 0.1, y)];
  S.add((x, y, z) => { const t = clamp(y / 0.052), cz = mix(-0.006, 0.012, t), rx = mix(0.0355, 0.026, t), rz = mix(0.043, 0.029, t), a = atan2(x, -(z - cz)); let e = (hypot(x / rx, (z - cz) / rz) - 1) * 0.034; const heel = step(0.5, 0.9, -cos(a)); e += 0.006 * step(0.22, 0.05, abs(abs(a) - PI)) * step(0.05, 0.0, y); e -= 0.0011 * sin(y * 620 + sin(a * 2) * 1.4 + noise(x * 60, y * 40, z * 60) * 1.5) * (1 - heel * 0.5) + 0.0009 * noise(a * 9, y * 12, 3); const cr = step(0.05, 0.015, abs(a - 0.42 - 0.12 * noise(y * 60, 1, 2))) * step(0.045, 0.02, y); return smax(e + cr * 0.0035, max(y - 0.054 + 0.004 * cos(a), -y), 0.003) * 0.85; }, { mat: HORN });
  S.sub(ellipsoid(0, -0.001, 0.0, 0.024, 0.005, 0.03), { k: 0.003 });
  // Coronet and fetlock, skin sunk between the tendons.
  const pas = tube([[0, 0.046, 0.012], [0, 0.066, 0.016], [0, 0.086, 0.016], [0, 0.104, 0.012]], [0.0255, 0.0205, 0.0235, 0.0165]);
  S.add((x, y, z) => { const d = pas(x, y, z); if (d > 0.012) return d; const a = atan2(x, z); return d - 0.0014 * noise(a * 3.5, y * 50, 2) - 0.0007 * sin(a * 22 + noise(x * 80, y * 30, z * 80) * 5) * step(0.2, 0.5, noise(a * 2, y * 25, 9) + 0.4) + 0.0032 * step(0.4, 0.1, abs(abs(a) - 0.9)) * step(0.06, 0.075, y); }, { mat: HIDE, k: 0.005 });
  const rnd = rng(404); // hanks of hair over the coronet and at the back
  for (let i = 0; i < 46; i++) { const back = i % 3 === 0, a = back ? PI + (rnd() - 0.5) * 1.6 : rnd() * TAU, y = back ? 0.082 + rnd() * 0.014 : 0.054 + rnd() * 0.04, r = back ? 0.021 : mix(0.0245, 0.0205, (y - 0.054) / 0.04), L = back ? 0.034 + rnd() * 0.022 : 0.013 + rnd() * 0.014, c = -cos(a), s = sin(a), o = back ? 0.014 : 0.0065, b = a + (rnd() - 0.5) * 0.5, c2 = -cos(b), s2 = sin(b); S.add(tube([[s * (r - 0.003), y, c * (r - 0.003) + 0.014], [s2 * (r + o * 0.7), y - L * 0.35, c2 * (r + o * 0.7) + 0.013], [s2 * (r + o), y - L, c2 * (r + o) + 0.012]], [0.0027, 0.0021, 0.0004]), { mat: { c: [0.05 + rnd() * 0.05, 0.036 + rnd() * 0.03, 0.026], r: 0.75, m: 0, d: 1, e: 0 }, k: 0.0022 }); }
  // Torn top.
  S.sub((x, y, z) => (0.102 + 0.006 * noise(x * 110, z * 110, 4) + 0.003 * sin(atan2(x, z - 0.012) * 5) - y) * 0.7, { k: 0.0015, mat: MEAT }).sub(sphere(0, 0.107, 0.012, 0.0115), { k: 0.003, mat: MEAT });
  S.add((x, y, z) => { const r = hypot(x * 0.95, z - 0.012), top = 0.115 + 0.006 * noise(x * 160 + 3, z * 160, 1) + (x + z - 0.012) * 0.35; return smax(max(r - 0.0088 - 0.0008 * noise(x * 90, y * 60, z * 90), 0.0042 - r), max(y - top, 0.085 - y), 0.001) * 0.75; }, { mat: BN, k: 0.0012 });
  S.displace = (x, y, z) => fbm(x * 130, y * 130, z * 130, 3) * 0.0006;
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => { const n = fbm(x * 55, y * 55, z * 55, 4), e = clamp(cav), g = clamp(-cav); const bone = st.c[0] > 0.4; st.c = st.c.map((v, i) => v * (1 + n * 0.7) * (0.55 + 0.45 * ao) + e * [0.07, 0.055, 0.04][i]); if (bone) lerpC(st, [0.22, 0.11, 0.06], clamp(0.25 + n + (1 - ao))); if (y < 0.055 && !bone) { lerpC(st, [0.2, 0.17, 0.13], step(0.15, 0.4, n) * 0.55); st.r = mix(st.r, 0.8, step(0.1, 0.4, n)); } lerpC(st, [0.16, 0.125, 0.085], clamp(g * 0.5 + step(0.02, 0.0, y) * 0.7)); };
  return out(S, [-0.05, -0.002, -0.062], [0.05, 0.128, 0.066], 0.0008, 14000, { cavity: 0.0014 });
};
// Hooked rod for lifting the self-locking door stone.
O.nailkey = () => {
  const S = new Sculpt(), I = { mat: IRON }, y0 = 0.0085;
  const sq = (pts, a, b) => { for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], L = hypot(dx, dz), ux = dx / L, uz = dz / L; S.add((x, y, z) => { const u = (x - p[0]) * ux + (z - p[1]) * uz - L / 2, v = -(x - p[0]) * uz + (z - p[1]) * ux, tw = 0; return hypot(max(abs(u) - L / 2 - a * 0.6, 0), max(abs(v) - a, 0), max(abs(y - y0 - tw) - b, 0)) + min(max(abs(u) - L / 2 - a * 0.6, abs(v) - a, abs(y - y0) - b), 0) - 0.0012; }, { ...I, k: 0.0035, b: [(p[0] + q[0]) / 2, y0, (p[1] + q[1]) / 2, L / 2 + 0.018] }); } };
  sq([[0.0, 0.05], [0.002, -0.07]], 0.0052, 0.0044);
  sq([[0.002, -0.07], [0.03, -0.074], [0.031, -0.124], [-0.03, -0.126], [-0.029, -0.09]], 0.005, 0.0044); // squared hook that cradles the stone bar
  // Twisted grip and eye.
  S.add((x, y, z) => { if (z < 0.035 || z > 0.108) return hypot(max(hypot(x, y - y0) - 0.005, 0), max(0.04 - z, z - 0.104, 0)) + 0.001; const a = (z - 0.04) * 95, c = cos(a), s = sin(a), u = c * x + s * (y - y0), v = -s * x + c * (y - y0); return (max(abs(u), abs(v)) - 0.0056) * 0.62; }, { ...I, k: 0.003 });
  S.add((x, y, z) => hypot(hypot(x, z - 0.1185) - 0.0118, (y - y0) * 1.0) - 0.0042, { ...I, k: 0.003, b: [0, y0, 0.1185, 0.018] });
  for (const z of [0.036, 0.034]) S.add(box(0, y0, z, 0.0078, 0.0068, 0.0036, 0.001), { ...I, k: 0.002 });
  const pit = (x, y, z) => fbm(x * 95, y * 95, z * 95, 4), fl = (x, y, z) => step(0.05, 0.22, fbm(x * 45 + 7, y * 45, z * 45, 3));
  S.displace = (x, y, z, d) => (abs(d) > 0.008 ? 0 : -0.0011 * fl(x, y, z) * (0.6 + noise(x * 260, y * 260, z * 260) * 0.6) - 0.0011 * pit(x, y, z));
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => { const f = fl(x, y, z), n = pit(x, y, z), n2 = noise(x * 210, y * 210, z * 210); st.c = [0.115, 0.095, 0.08]; st.m = 0.55; st.r = 0.62; lerpC(st, [0.31, 0.135, 0.055], clamp(0.35 + n * 1.3 + f * 0.4)); lerpC(st, [0.45, 0.225, 0.085], clamp(step(0.1, 0.5, n2 + n) * 0.6)); lerpC(st, [0.09, 0.05, 0.035], clamp(-cav * 0.7 + (1 - ao) * 0.6)); st.m = 0.3 * (1 - f); st.r = 0.85; const e = clamp(cav - 0.35) * (1 - f); lerpC(st, [0.34, 0.31, 0.28], e * 0.8); st.m = mix(st.m, 0.8, e); st.r = mix(st.r, 0.45, e); st.d = 3; };
  return out(S, [-0.044, -0.003, -0.136], [0.046, 0.022, 0.138], 0.0009, 12000, { cavity: 0.0014 });
};
// Bag of glutinous rice, neck roped, a few handfuls spilled.
O.rice = () => {
  const S = new Sculpt(), CLOTH = { c: [0.52, 0.455, 0.335], r: 0.93, m: 0, d: 1, e: 0 }, ROPE = { c: [0.36, 0.26, 0.15], r: 0.9, m: 0, d: 1, e: 0 }, RICE = { c: [0.72, 0.69, 0.6], r: 0.45, m: 0, d: 0, e: 0 };
  const prof = turn(smoothProfile([[0, 0.0], [0.055, 0.0], [0.074, 0.01], [0.08, 0.04], [0.071, 0.08], [0.045, 0.112], [0.02, 0.132], [0.0165, 0.143], [0.021, 0.152], [0.038, 0.175], [0.05, 0.196], [0, 0.196]], 4), 0.0015);
  S.add((x, y, z) => { const lean = 0.05 * y * y / 0.04, X = x - lean * 0.12 - 0.006 * noise(y * 16, 1, 1), Z = z + 0.006 * noise(y * 14, 5, 1), a = atan2(X, Z), nk = Math.exp(-(((y - 0.14) / 0.045) ** 2)), up = step(0.142, 0.19, y); let d = prof(X, y, Z); if (abs(d) > 0.03) return d;
    const fold = 0.0062 * nk * sin(a * 11 + noise(a * 2, y * 9, 4) * 2.5) * step(0.0, 0.02, hypot(X, Z)) + up * 0.0085 * sin(a * 5 + 1.3 + sin(a * 2)) + 0.004 * step(0.12, 0.05, y) * noise(X * 28 + 4, y * 30, Z * 28) + 0.0022 * ridged(X * 24, y * 36, Z * 24, 2) * step(0.1, 0.06, y); d -= fold; d = smax(d, y - 0.19 - 0.006 * sin(a * 3 + 1), 0.002); return y > 0.146 ? max(d, -(d + 0.0032 + 0.0) - 0.02 * step(0.156, 0.147, y)) * 0.6 : d * 0.62; }, { mat: CLOTH });
  S.displace = (x, y, z) => 0; S.displace = null;
  // Rope: two and a half twisted turns and a tail.
  const rp = [[0.006, 0.136, -0.0195], [0.0235, 0.1365, 0.0], [0.004, 0.1385, 0.021], [-0.016, 0.14, 0.004], [-0.004, 0.1415, -0.0185], [0.0185, 0.1425, -0.009], [0.021, 0.144, 0.01], [0.0, 0.145, 0.02], [-0.015, 0.1445, -0.003], [0.002, 0.142, -0.0215], [0.012, 0.13, -0.034], [0.018, 0.105, -0.057], [0.014, 0.08, -0.078], [0.004, 0.06, -0.083]].map(([x, y, z], i) => (i < 10 ? [x * 1.2, y, z * 1.2] : i === 10 ? [x, y, z * 1.06] : [x, y, z]));
  const rt = tube(rp, 0.004, { n: 7 }), rt2 = tube([[0.003, 0.143, -0.022], [-0.012, 0.137, -0.033], [-0.02, 0.118, -0.05], [-0.015, 0.103, -0.062]], [0.0034, 0.0034, 0.0034, 0.004], { n: 7 });
  for (const t of [rt, rt2]) { const f = (x, y, z) => { const d = t(x, y, z); return d < 0.004 ? d + 0.0009 * abs(sin(t.t * t.len * 520 + atan2(y - 0.14, x + z))) : d; }; f.bound = t.bound; S.add(f, { mat: ROPE, k: 0.0012 }); }
  S.add(ellipsoid(0.002, 0.143, -0.0235, 0.0068, 0.0058, 0.0052), { mat: ROPE, k: 0.002 });
  const rnd = rng(9); for (let i = 0; i < 95; i++) { const pile = i < 60, a = pile ? 0.55 + (rnd() - 0.5) * 0.9 : rnd() * TAU, r = pile ? 0.078 + Math.sqrt(rnd()) * 0.028 : 0.085 + rnd() * 0.035, x = sin(a) * r, z = -cos(a) * r, y = 0.0014 + (pile ? rnd() * 0.005 * step(0.108, 0.082, r) : 0), b = rnd() * TAU, L = 0.0024; S.add(cone([x - cos(b) * L, y, z - sin(b) * L], [x + cos(b) * L, y + (rnd() - 0.4) * 0.0016, z + sin(b) * L], 0.0015, 0.0012), { mat: RICE, b: [x, y, z, 0.0048] }); }
  S.sub(ellipsoid(0.043, 0.012, -0.066, 0.008, 0.0055, 0.006), { k: 0.002, mat: { c: [0.05, 0.04, 0.03], r: 1, m: 0, d: 1, e: 0 } });
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => { const n = fbm(x * 26, y * 26, z * 26, 4), w = noise(x * 600, y * 600, z * 600); if (st.d === 1) { st.c = st.c.map((v, i) => v * (0.95 + n * 0.55 + w * 0.08) * [1, 1, 0.96][i] + clamp(cav) * 0.05); const wet = step(0.055, 0.01, y + n * 0.03); lerpC(st, [0.1, 0.075, 0.05], clamp(wet * 0.6 + (1 - ao) * 0.6 + clamp(-cav) * 0.3 + step(0.15, 0.4, fbm(x * 14 + 6, y * 14, z * 14, 3)) * 0.45, 0, 0.85)); } else st.c = st.c.map((v) => v * (0.8 + 0.25 * ao + n * 0.2)); };
  return out(S, [-0.125, -0.002, -0.125], [0.125, 0.205, 0.125], 0.00115, 18000, { cavity: 0.002, lipschitz: 2 });
};
// Mojin talisman: drilled pangolin claw, gold-wired collar, seal characters, hide cord. Lies flat, point towards -z.
O.mojin = () => {
  const S = new Sculpt(), CLAW = { c: [0.05, 0.043, 0.04], r: 0.2, m: 0, d: 0, e: 0 }, CORD = { c: [0.13, 0.075, 0.045], r: 0.8, m: 0, d: 1, e: 0 }, y0 = 0.012, GW = { mat: { c: [0.86, 0.63, 0.26], r: 0.24, m: 0.98, d: 3, e: 0 } };
  const cl = tube([[0, y0 + 0.001, 0.022], [0, y0 + 0.001, 0.0], [0, y0 + 0.0005, -0.025], [0, y0 - 0.002, -0.05], [0.0, y0 - 0.0075, -0.072]], [0.0135, 0.0142, 0.012, 0.0078, 0.0008], { n: 9 });
  // Characters engraved on the upper face, two stacked glyphs in seal style (strokes as [x0,z0,x1,z1], reading from the collar).
  const st = [[-6, 9, -6, -1], [-8.2, 6.4, -4, 6.4], [-8, 1.6, -4, 3], [-2.6, 8.6, 7, 8.6], [-1, 8.6, -1, 5], [6.2, 8.6, 6.2, 5], [2.4, 9.6, 2.4, 5], [-1, 6.6, 6.2, 6.6], [-1, 5, 6.2, 5], [2.5, 5, 2.5, -1], [-2, 2.8, 7, 2.8], [2.5, 2.8, -2, -0.6], [2.5, 2.8, 7, -0.6]].map((s) => s.map((v, i) => (i & 1 ? v * 0.0012 - 0.0125 : v * 0.0012))).concat([[0, 7.5, -6.5, 3], [0, 7.5, 6.5, 3], [-3.6, 3.4, 3.6, 3.4], [-5, 0.6, 5, 0.6], [0, 4.6, 0, -3.4], [-3.8, -0.8, -2.4, -2.6], [3.8, -0.8, 2.4, -2.6], [-6, -3.6, 6, -3.6]].map((s) => s.map((v, i) => (i & 1 ? v * 0.00112 - 0.0248 : v * 0.00112))));
  const glyph = (x, z) => { x = -x; let d = 1; for (const [a, b, c, e] of st) { const dx = c - a, dz = e - b, h = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)); d = min(d, hypot(x - a - dx * h, z - b - dz * h)); } return d; };
  S.add((x, y, z) => { const d = cl(x, y, z); if (d > 0.008) return d; const facet = max(abs(x) * 0.9 + abs(y - y0) * 0.5 - mix(0.0085, 0.0128, clamp((z + 0.06) / 0.07)), -1); void facet; const top = y > y0 && z < 0.001 && z > -0.031 ? 0.0012 * step(0.0009, 0.0004, glyph(x, z)) : 0; return smax(d, y - y0 - 0.0098 + step(-0.03, -0.07, z) * 0.006, 0.0015) + top + 0.00025 * sin(z * 900 + abs(x) * 260) * step(-0.028, -0.036, z); }, { mat: (x, y, z) => (y > y0 + 0.004 && z < 0.001 && z > -0.031 && glyph(x, z) < 0.0008 ? GW.mat : CLAW), b: cl.bound });
  // Gold collar: wire turns, filigree cap and loop.
  for (let i = 0; i < 6; i++) { const z = 0.0065 + i * 0.0025; S.add((x, y, q) => hypot(hypot(x, y - y0 - 0.001) - 0.0142, q - z - 0.0006 * sin(atan2(x, y - y0))) - 0.00145, { ...GW, k: 0.0004, b: [0, y0, z, 0.018] }); }
  S.add((x, y, z) => { const q = tube.length, a = atan2(x, y - y0 - 0.001), r = hypot(x, y - y0 - 0.001); void q; const t = clamp((z - 0.021) / 0.013), R = 0.0145 * sqrt(max(0.02, 1 - t * t * 0.9)); return smax(r - R - 0.0008 * step(0.3, 0.8, sin(a * 9 + z * 700)), max(0.0205 - z, z - 0.0345), 0.0015) * 0.8; }, { ...GW, k: 0.0006 });
  const tz = 0.0045; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; S.add(cone([sin(a) * 0.0142, y0 + 0.001 + cos(a) * 0.0142, tz + 0.001], [sin(a) * 0.0132, y0 + 0.001 + cos(a) * 0.0132, tz - 0.0052], 0.0013, 0.0005), { ...GW, k: 0.0005 }); } // granulated teeth gripping the claw
  S.add(torus(0, y0, 0.0385, 0.005, 0.0017, 'y'), { ...GW, k: 0.0008 });
  // Hide cord lying in a loose loop with a knot and bead.
  const cp = [[0, y0, 0.0385], [0.004, 0.006, 0.049], [0.022, 0.0026, 0.057], [0.046, 0.0022, 0.05], [0.056, 0.0022, 0.022], [0.05, 0.0022, -0.012], [0.032, 0.0022, -0.035], [0.024, 0.0024, -0.058], [0.036, 0.0022, -0.07]], cq = [[0, y0, 0.0385], [-0.006, 0.006, 0.05], [-0.026, 0.0026, 0.054], [-0.044, 0.0022, 0.038], [-0.04, 0.0022, 0.012], [-0.028, 0.0022, -0.004], [-0.034, 0.0022, -0.028], [-0.05, 0.0024, -0.04]];
  for (const p of [cp, cq]) { const t = tube(p, 0.0021, { n: 8 }), f = (x, y, z) => { const d = t(x, y, z); return d < 0.003 ? d + 0.0005 * abs(sin(t.t * t.len * 700 + x * 300)) : d; }; f.bound = t.bound; S.add(f, { mat: CORD, k: 0.0006 }); }
  S.add(ellipsoid(0.001, 0.0065, 0.0475, 0.0052, 0.0042, 0.0038), { mat: CORD, k: 0.0015 }).add((x, y, z) => hypot(hypot(x + 0.044, z - 0.036), (y - 0.0048) * 1.1) - 0.0052, { mat: { c: [0.42, 0.13, 0.06], r: 0.3, m: 0, d: 0, e: 0 }, k: 0.0004 });
  S.paint = (s, x, y, z, nx, ny, nz, ao, cav) => { const n = fbm(x * 90, y * 90, z * 90, 4), g = clamp(-cav); if (s.m > 0.5 && z < 0.0005) { s.c = [0.95, 0.72, 0.32]; s.m = 0.9; s.r = 0.35; } else if (s.m > 0.5) { lerpC(s, [0.38, 0.2, 0.08], clamp(g * 0.7 + (1 - ao) * 0.5 + n * 0.3)); s.r += g * 0.3; } else if (s.d === 0 && s.c[0] < 0.2) { const w = clamp(cav) * 0.6 + step(-0.03, -0.075, z) * 0.5; s.c = s.c.map((v, i) => v * (1 + n) + w * [0.15, 0.115, 0.08][i]); s.r = 0.2 + max(0, n) * 0.35; } else s.c = s.c.map((v) => v * (0.75 + n * 0.5 + clamp(cav) * 0.4) * (0.5 + 0.5 * ao)); };
  return out(S, [-0.064, -0.002, -0.08], [0.064, 0.032, 0.066], 0.00055, 17000, { cavity: 0.0009, aoRadius: 0.025, normalWeight: 0.6 });
};
export default (v) => O[v]();
