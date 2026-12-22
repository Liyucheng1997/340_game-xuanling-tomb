import { Sculpt, ellipsoid, sphere, box, tube, mat, fbm, noise, ridged, clamp, step, mix, abs, max, min, hypot, sin, cos, atan2, sqrt, floor, PI, TAU, smin, smax } from '../sdf.mjs';
import { tagged, tagOf, line2, raster, volute, leiwen, spline1, hexc, tintTo, gain, grime, cracks, spall } from './_stonekit.mjs';
// Tomb door leaves, 0.98 × 3.2 × 0.24. Origin at the bottom centre; pivot side +x, meeting edge -x. Both faces carved.
export const variants = ['stone', 'bronze'];
export const KNOCKER = [-0.26, 1.6]; // clear field for the pushou, both faces
const HX = 0.49, H = 3.2;
// Speed-up: skip distant strokes while rasterising.
const near = (f, m = 0.05) => { const [a, b, c, d] = f.box; return (x, y) => { const ox = max(a - x, x - c, 0), oy = max(b - y, y - d, 0), q = max(ox, oy); return q > 0.16 ? q - 0.09 : f(x, y); }; };
const L = (pts, r, n = 5) => near(line2(pts, r, n));
const disc = (cx, cy, r, ry = r) => (x, y) => (hypot((x - cx) / r, (y - cy) / ry) - 1) * min(r, ry);
const U = (fs) => (x, y) => { let d = 9; for (const f of fs) d = min(d, f(x, y)); return d; };
const curl = (cx, cy, r, turns, a0, dir, w, lead = []) => L([...lead, ...volute(cx, cy, r, turns, a0, dir, 0.2)], [w, w, w * 0.75, w * 0.6], 1);

// ------------------------------------------------------------ stone: pictorial relief (silhouette + incised line)
function stoneArt() {
  // --- Vermilion bird
  const feathers = [], quills = [];
  const plume = (pts, r, eye) => { feathers.push(L(pts, r)); quills.push(L(pts.slice(0, -1).concat([pts[pts.length - 1]]), 0)); if (eye) { feathers.push(disc(eye[0], eye[1], 0.034)); quills.push((x, y) => abs(hypot(x - eye[0], y - eye[1]) - 0.018)); } };
  for (let i = 0; i < 6; i++) { const a = mix(1.75, 0.35, i / 5), l = 0.5 - 0.035 * abs(i - 2), x0 = 0.02 + i * 0.012, y0 = 2.47 - i * 0.012; plume([[x0, y0], [x0 + cos(a) * l * 0.5 + 0.02, y0 + sin(a) * l * 0.45], [x0 + cos(a - 0.12) * l * 0.85, y0 + sin(a - 0.12) * l * 0.9], [min(0.385, x0 + cos(a - 0.35) * l), y0 + sin(a - 0.35) * l]], [0.02, 0.031, 0.027, 0.006]); }
  for (let i = 0; i < 4; i++) { const a = mix(2.05, 2.75, i / 3), l = 0.33 - i * 0.02; plume([[-0.05, 2.43], [-0.05 + cos(a) * l * 0.5, 2.43 + sin(a) * l * 0.35], [-0.05 + cos(a) * l * 0.88 - 0.01, 2.43 + sin(a) * l * 0.85], [-0.05 + cos(a) * l * 0.95, 2.43 + sin(a) * l * 1.12]], [0.018, 0.027, 0.022, 0.005]); }
  plume([[0.1, 2.37], [0.2, 2.33], [0.31, 2.38], [0.345, 2.47], [0.31, 2.52]], [0.028, 0.02, 0.016, 0.014], [0.305, 2.525]);
  plume([[0.1, 2.35], [0.2, 2.26], [0.32, 2.26], [0.37, 2.33]], [0.028, 0.02, 0.016, 0.012], [0.355, 2.35]);
  plume([[0.09, 2.33], [0.16, 2.2], [0.28, 2.15], [0.36, 2.19]], [0.026, 0.02, 0.016, 0.012], [0.35, 2.19]);
  const bird = U([L([[-0.1, 2.45], [-0.04, 2.37], [0.05, 2.35], [0.12, 2.37]], [0.05, 0.085, 0.082, 0.04]), L([[-0.09, 2.46], [-0.165, 2.55], [-0.12, 2.67], [-0.17, 2.78]], [0.056, 0.036, 0.028, 0.033]), disc(-0.18, 2.79, 0.041, 0.037), L([[-0.205, 2.795], [-0.245, 2.79], [-0.275, 2.765]], [0.021, 0.013, 0.003], 2), disc(-0.31, 2.755, 0.022),
    L([[-0.165, 2.82], [-0.13, 2.9], [-0.06, 2.93], [-0.04, 2.89]], [0.011, 0.01, 0.013, 0.008]), L([[-0.18, 2.825], [-0.18, 2.91], [-0.13, 2.98], [-0.09, 2.965]], [0.011, 0.01, 0.013, 0.008]), L([[-0.15, 2.8], [-0.09, 2.84], [-0.05, 2.82]], [0.011, 0.01, 0.007]),
    L([[-0.03, 2.3], [-0.075, 2.2], [-0.05, 2.09]], [0.024, 0.0125, 0.0115]), L([[-0.13, 2.085], [-0.05, 2.09], [0.0, 2.075]], [0.004, 0.012, 0.004], 2), L([[0.04, 2.29], [0.09, 2.2], [0.17, 2.13]], [0.024, 0.0125, 0.0115]), L([[0.1, 2.1], [0.17, 2.13], [0.215, 2.085]], [0.004, 0.012, 0.004], 2), L([[-0.16, 2.72], [-0.2, 2.7], [-0.19, 2.66]], [0.012, 0.012, 0.004], 3)]);
  const bLines = [(x, y) => abs(hypot(x + 0.19, y - 2.797) - 0.011), L([[-0.1, 2.5], [-0.13, 2.56], [-0.1, 2.66], [-0.14, 2.75]], 0), L([[0.02, 2.47], [0.03, 2.42], [0.1, 2.4]], 0), L([[-0.05, 2.43], [-0.02, 2.36], [0.06, 2.32]], 0), L([[-0.07, 2.4], [-0.03, 2.33], [0.03, 2.3]], 0)];
  const up = [U([bird, ...feathers]), U([...quills.map((q) => (x, y) => q(x, y) + (bird(x, y) < 0.004 ? 9 : 0)), ...bLines, (x, y) => abs(bird(x, y))])];
  // --- Dragon and tiger locked together, two serpentine bodies
  const T1 = (t) => [mix(0.215, 0.17, t) * sin(t * 7.85 + 0.3), 0.235 + t * 0.72], T2 = (t) => [-mix(0.215, 0.17, t) * sin(t * 7.85 + 0.3), 0.235 + t * 0.72], P = (f) => Array.from({ length: 29 }, (_, i) => f(i / 28));
  const rb = [0.012, 0.03, 0.045, 0.052, 0.056, 0.054, 0.046, 0.04], db = L(P(T1), rb, 1), tb = L(P(T2), rb, 1);
  const leg = (x, y, s, a) => { const c = cos(a), q = sin(a), p = (u, v) => [x + (u * c - v * q) * s, y + u * q + v * c]; return [L([p(0, 0), p(0.075, 0.035), p(0.125, -0.02)], [0.036, 0.025, 0.017]), ...[-0.5, 0.1, 0.7].map((k) => L([p(0.125, -0.02), p(0.16, -0.025 + k * 0.03), p(0.178, -0.05 + k * 0.05)], [0.012, 0.01, 0.002], 2))]; };
  const dHead = [L([[0.17, 0.97], [0.18, 1.05], [0.14, 1.1]], [0.042, 0.04, 0.046]), L([[0.14, 1.11], [0.06, 1.12], [0.02, 1.145]], [0.04, 0.02, 0.013]), L([[0.14, 1.08], [0.075, 1.06], [0.035, 1.05]], [0.032, 0.014, 0.006]), L([[0.16, 1.14], [0.23, 1.19], [0.31, 1.2], [0.33, 1.165]], [0.014, 0.013, 0.01, 0.004]), L([[0.18, 1.08], [0.26, 1.1], [0.31, 1.07]], [0.02, 0.016, 0.003]), L([[0.19, 1.04], [0.27, 1.03], [0.31, 0.98]], [0.02, 0.016, 0.003])];
  const tHead = [L([[-0.17, 0.97], [-0.185, 1.06]], [0.043, 0.05], 2), disc(-0.165, 1.09, 0.06, 0.054), L([[-0.13, 1.1], [-0.08, 1.105]], [0.035, 0.022], 2), L([[-0.14, 1.06], [-0.085, 1.045]], [0.024, 0.013], 2), disc(-0.205, 1.14, 0.023), disc(-0.15, 1.148, 0.02)];
  const dragon = U([db, ...dHead, ...leg(0.2, 0.72, 1, 0.55), ...leg(0.2, 0.36, 1, -0.45), ...leg(-0.2, 0.52, -1, 0.35)]), tiger = U([tb, ...tHead, ...leg(-0.2, 0.74, -1, 0.5), ...leg(-0.2, 0.36, -1, -0.5), ...leg(0.2, 0.5, 1, 0.35)]);
  const over = (y) => sin((y - 0.235) / 0.72 * 7.85 + 0.3 + 1.57) > 0; // which body passes in front at each crossing
  const dt = (x, y) => min(dragon(x, y), tiger(x, y));
  const dtLines = (x, y) => {
    const a = dragon(x, y), b = tiger(x, y), top = over(y) ? a : b, bot = over(y) ? b : a; let l = top > 0 && bot < 0.004 ? top : 9; const isD = top < 0 ? over(y) : a < 0;
    if (isD) { const w = db(x, y) < -0.004; if (w) { const u = (x + y) / 0.034, v = (y - x) / 0.034; l = min(l, min(abs(u - Math.round(u)), abs(v - Math.round(v))) * 0.024 + 0.001); } }
    else if (tb(x, y) < -0.004) { const s = sin(y * 118 + noise(x * 16, y * 6, 2) * 2.4) ; l = min(l, abs(s) * 0.012 + step(-0.03, -0.045, tb(x, y)) * 0.006); }
    return min(l, abs(hypot(x - 0.128, y - 1.118) - 0.011), abs(hypot(x + 0.135, y - 1.115) - 0.01));
  };
  // --- Drifting cloud volutes fill the voids
  const clouds = [];
  for (const [x, y, r, a, d] of [[-0.31, 2.98, 0.05, 0, 1], [-0.33, 2.33, 0.05, 1, -1], [-0.25, 2.16, 0.042, 2.5, 1], [0.32, 2.98, 0.035, 3, -1], [-0.31, 0.24, 0.05, 1, 1], [0.32, 0.22, 0.045, 2, -1], [-0.01, 0.4, 0.034, 0, 1], [0.0, 0.8, 0.034, 3, -1], [-0.33, 1.2, 0.04, 4, 1], [-0.345, 0.6, 0.036, 2, 1], [0.35, 0.88, 0.036, 1, -1], [0.345, 0.55, 0.034, 5, 1], [0.0, 1.2, 0.028, 1, 1], [-0.34, 2.62, 0.04, 2, 1]])
    clouds.push(curl(x, y, r, 1.35, a, d, 0.0105, [[x + cos(a) * r - sin(a) * r * d * -1.6 * 1, y + sin(a) * r - cos(a) * r * 1.2 * d]]));
  const cl = U(clouds);
  // --- Frames: lozenge lattice between plain fillets
  const frame = (x, y) => {
    const e = min(HX - abs(x), y, H - y), band = (c, w) => abs(e - c) - w; let m = 0;
    const loz = (u, v, w) => { const a = abs(u / 0.11 - Math.round(u / 0.11)) * 2, b = abs(v) / w; const q = a + b; return step(1.0, 0.9, q) * (1 - 0.8 * step(0.56, 0.4, q)); };
    if (e < 0.085) m = e < 0.016 || e > 0.07 ? 1 : (HX - abs(x) < min(y, H - y) ? loz(y, e - 0.043, 0.025) : loz(x, e - 0.043, 0.025));
    for (const c of [1.3, 1.92]) { const v = y - c; if (abs(v) < 0.04 && abs(x) < HX - 0.07) m = max(m, abs(v) > 0.027 ? 1 : loz(x, v, 0.024)); }
    return m;
  };
  return raster((x, y) => {
    let h = frame(x, y);
    if (abs(x) < HX - 0.08) {
      if (y > 1.98 && y < 3.11) { const s = up[0](x, y), c = cl(x, y); h = max(step(0.0035, -0.0035, s) - 0.72 * step(0.0065, 0.0025, up[1](x, y)) * step(0.004, -0.004, s), step(0.003, -0.003, c) * 0.75 * step(0.006, 0.012, s)); }
      else if (y > 0.09 && y < 1.25) { const s = dt(x, y), c = cl(x, y); h = max(step(0.0035, -0.0035, s) - 0.72 * step(0.0065, 0.0025, dtLines(x, y)) * step(0.004, -0.004, s), step(0.003, -0.003, c) * 0.75 * step(0.006, 0.012, s)); }
    }
    return h;
  }, -HX, 0, HX, H, 0.0025);
}
function stone() {
  const S = new Sculpt(), art = stoneArt(), M = tagged(mat(0x5d5d55, 0.86, 0, 2), 1), B = tagged(mat(0x6e6c62, 0.92, 0, 2), 2);
  const slab = box(0, H / 2, 0, HX, H / 2, 0.106, 0.012);
  // The pivot stile is rounded so the leaf can swing in its socket.
  S.add((x, y, z) => { const pv = hypot(x - (HX - 0.11), z) - 0.11, d = smax(slab(x, y, z), x > HX - 0.11 ? pv : -1, 0.01); return abs(z) > 0.07 ? d - art(x, y) * 0.0125 * step(0.07, 0.1, abs(z)) : d; }, { mat: M });
  const chips = [[-0.49, 0.03, -0.11, 0.1], [-0.49, 1.22, 0.11, 0.055], [-0.5, 2.5, -0.115, 0.05], [0.38, 3.2, -0.12, 0.08], [-0.42, 3.2, 0.12, 0.075], [0.2, 0.0, -0.13, 0.06], [-0.49, 1.98, -0.12, 0.045], [0.3, 0.02, 0.13, 0.08], [-0.5, 0.75, -0.11, 0.035]];
  for (const [x, y, z, r] of chips) S.sub((a, b, c) => ellipsoid(x, y, z, r, r * 1.15, r * 0.75)(a, b, c) + noise(a * 26, b * 26, c * 26) * 0.016 + noise(a * 80, b * 80, c * 80) * 0.004, { k: 0.002, mat: B, b: [x, y, z, r * 1.2 + 0.02] });
  S.and((x, y) => max(-HX - x, x - HX, -y, y - H), { k: 0.004 });
  const ck = [line2([[0.49, 2.02], [0.36, 1.9], [0.31, 1.76], [0.14, 1.69], [0.08, 1.52], [-0.04, 1.45], [-0.09, 1.28], [-0.22, 1.18], [-0.27, 1.02], [-0.49, 0.93]], 0, 1), line2([[0.14, 1.69], [0.02, 1.76], [-0.02, 1.86]], 0, 1), line2([[-0.22, 1.18], [-0.31, 1.24], [-0.49, 1.27]], 0, 1)];
  const crack = (x, y) => { const j = noise(x * 34, y * 34, 0) * 0.011 + noise(x * 95, y * 95, 3) * 0.004; return min(ck[0](x + j, y - j), ck[1](x - j, y + j) + 0.001, ck[2](x + j, y + j) + 0.001); };
  S.displace = (x, y, z) => {
    const f = abs(z) > 0.07 ? 1 : 0; let v = fbm(x * 7, y * 7, z * 7, 3) * 0.0035 + step(0.0075, 0.0015, crack(x, y)) * 0.011 * (z < 0 ? 1 : 0.8);
    const g = art(x, y); if (f && g < 0.1) v += 0.0016 * step(-0.1, 0.3, noise(x * 5, y * 5, z > 0 ? 9 : 3)) * sin((y + x * 0.45) * 210 + noise(x * 9, y * 9, 0) * 3);
    if (f) v += step(0.2, 0.45, noise(x * 3.1 + 7, y * 2.3, z > 0 ? 5 : 1)) * g * 0.007; // weathered-off relief
    return v;
  };
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => {
    const t = tagOf(st), g = abs(z) > 0.07 ? art(x, y) : 0, fl = abs(z) > 0.09 && g < 0.05 ? 0.35 : 1, n = fbm(x * 5, y * 5, z * 5, 2) * 0.7 + fbm(x * 13, y * 13, z * 13, 3) * 0.4 * fl, n2 = fbm(x * 34, y * 34, z * 34, 4) * fl, face = step(0.6, 0.9, abs(nz));
    gain(st, 0.86 + n * 0.35 + n2 * 0.25); if (t === 1 && face) { gain(st, mix(0.72, 1.14, g)); tintTo(st, hexc(0x6a261c), (1 - g) * step(-0.1, 0.35, noise(x * 3.7 + 2, y * 3.1, z * 3)) * 0.3); tintTo(st, hexc(0x191614), g * step(0.16, 0.3, n2 + n * 0.5) * 0.45, 0.7); }
    tintTo(st, [0.05, 0.045, 0.04], step(0.006, 0.001, crack(x, y)) * 0.85);
    tintTo(st, [0.2, 0.23, 0.16], step(0.05, 0.4, noise(x * 5, y * 3 + 4, z * 5) + n * 0.6) * step(1.1, 0.1, y) * 0.5); // damp algae
    const sm = step(0.34, 0.05, hypot(x + 0.26, (y - 1.45) * 0.8)); tintTo(st, [0.12, 0.1, 0.085], sm * 0.45 * (0.6 + n), 0.6); // hand grease round the knocker
    grime(st, x, y, z, nx, ny, nz, ao, cav, { wear: 0.18, soilK: 0.75, dustK: 0.6, streak: 0.45, soil: [0.15, 0.125, 0.095] });
  };
  return { sculpt: S, min: [-0.53, -0.04, -0.17], max: [0.53, 3.24, 0.17], voxel: 0.0038, tris: 52000, normalWeight: 0.3, aoRadius: 0.05, cavity: 0.006, lipschitz: 1.9, meta: { knocker: [...KNOCKER, -0.106], knockerBack: [...KNOCKER, 0.106] } };
}

// ------------------------------------------------------------ bronze: taotie halves meeting at the seam (x = -HX)
const ZONES = [2.44, 0.78], ZH = 0.56;
function bronzeArt() {
  // Coordinates: X from the seam, Y from the zone centre.
  const main = [
    [L([[0.0, 0.5], [0.0, 0.3], [0.0, 0.0], [0.0, -0.2]], [0.07, 0.1, 0.075, 0.115], 4), 0.95], // nose ridge
    [L([[0.09, -0.27], [0.19, -0.275], [0.225, -0.2], [0.17, -0.15], [0.13, -0.19]], [0.04, 0.046, 0.04, 0.028, 0.012], 5), 1.05], // nostril volute
    [L([[0.09, 0.08], [0.17, 0.15], [0.32, 0.215], [0.5, 0.265], [0.6, 0.215], [0.585, 0.14]], [0.03, 0.058, 0.066, 0.052, 0.034, 0.008], 5), 1.15], // brow
    [L([[0.13, 0.37], [0.3, 0.435], [0.55, 0.47], [0.76, 0.43], [0.86, 0.32], [0.82, 0.215], [0.72, 0.215], [0.705, 0.29]], [0.05, 0.072, 0.078, 0.075, 0.06, 0.05, 0.034, 0.012], 5), 1.15], // horn
    [L([[0.62, -0.03], [0.73, 0.04], [0.855, 0.07], [0.88, -0.04], [0.78, -0.09]], [0.036, 0.056, 0.05, 0.042, 0.014], 5), 0.85], // ear
    [L([[0.0, -0.36], [0.12, -0.35], [0.28, -0.31], [0.44, -0.3], [0.6, -0.34], [0.665, -0.44], [0.575, -0.5], [0.49, -0.46], [0.51, -0.4]], [0.042, 0.05, 0.062, 0.066, 0.058, 0.046, 0.036, 0.022, 0.008], 5), 1.15], // upper jaw
    [L([[0.52, -0.16], [0.68, -0.17], [0.82, -0.23], [0.89, -0.36], [0.83, -0.48], [0.72, -0.5]], [0.03, 0.054, 0.058, 0.052, 0.038, 0.01], 5), 0.9], // trunk and claw
    [L([[0.3, -0.185], [0.42, -0.165], [0.54, -0.08], [0.6, 0.02]], [0.008, 0.03, 0.026, 0.006], 4), 0.6]];
  const teeth = [[0.06, -0.4, 0.024, 0.1], [0.165, -0.39, 0.036, 0.17], [0.285, -0.35, 0.026, 0.14], [0.395, -0.335, 0.036, 0.2]].map(([x, y, r, l]) => L([[x, y], [x + 0.006, y - l * 0.5], [x - 0.004, y - l]], [r, r * 0.8, 0.002], 2));
  const spir = [curl(0.27, 0.425, 0.034, 1.3, 0, 1, 0), curl(0.79, 0.37, 0.036, 1.4, 1, -1, 0), curl(0.54, 0.455, 0.042, 1.4, 3, 1, 0), curl(0.36, -0.297, 0.036, 1.3, 2, 1, 0), curl(0.82, -0.27, 0.032, 1.3, 1, 1, 0), curl(0.36, 0.225, 0.034, 1.2, 2, -1, 0), curl(0.82, 0.03, 0.03, 1.2, 4, 1, 0), curl(0.14, -0.33, 0.022, 1.2, 0, 1, 0)];
  const rh = (X, Y) => abs(X) / 0.05 + abs(Y - 0.33) / 0.1; // forehead lozenge
  const C = 0.118, lw = line2(leiwen(0.045, 0.03), 0);
  const field = (x, y) => { // returns raised height 0..1.4
    const X = x + HX; let best = 0, dMin = 9;
    for (const c of ZONES) { const Y = y - c; if (abs(Y) > ZH + 0.02) continue;
      for (const [f, h] of main) { const d = f(X, Y); dMin = min(dMin, d); if (d < 0.004) { let v = h * (0.42 + 0.58 * sqrt(clamp(-d / 0.058))) * step(0.004, -0.004, d); v -= 0.17 * step(0.0045, 0.0015, abs(d + 0.013)); best = max(best, v); } }
      if (best > 0.3) for (const s of spir) best -= 0.2 * step(0.0062, 0.002, s(X, Y));
      const q = rh(X, Y); if (q < 1) best = max(best, 1.05 + 0.2 * (1 - q) - 0.25 * step(0.09, 0.04, abs(q - 0.6)));
      for (const f of teeth) { const d = f(X, Y); dMin = min(dMin, d); best = max(best, step(0.004, -0.004, d) * 0.8 * (0.6 + 0.4 * sqrt(clamp(-d / 0.02)))); } }
    const inZone = ZONES.some((c) => abs(y - c) < ZH - 0.01) && x < HX - 0.075;
    if (best <= 0 && inZone && dMin > 0.012) { const i = Math.round(x / C), j = Math.round(y / C), u = x - i * C, v = y - j * C; best = 0.15 * step(0.0088, 0.0048, lw(((i + j) & 1 ? 1 : -1) * u, v)) * step(0.012, 0.018, dMin); }
    // Fillets framing zones and the hinge stile.
    for (const c of [3.17, 1.86, 1.34, 0.03]) if (abs(y - c) < 0.012) best = max(best, 0.4 * step(0.012, 0.008, abs(y - c)));
    if (x > HX - 0.075 && x < HX - 0.055) best = max(best, 0.4); return best;
  };
  return raster(field, -HX, 0, HX, H, 0.0028);
}
const EYE = [0.345 - HX, 0.015];
// Claw rakes: [points, side(-1 front, +1 back), depth scale]
const rake = (x, y, dx, dy, bend, n, gap, sd, w) => Array.from({ length: n }, (_, i) => { const o = (i - (n - 1) / 2) * gap, l = 1 - 0.16 * abs(i - (n - 1) / 2) + 0.08 * (i & 1), nx = -dy / hypot(dx, dy), ny = dx / hypot(dx, dy), px = x + nx * o, py = y + ny * o; return [near(line2([[px, py], [px + dx * 0.35 * l + nx * bend, py + dy * 0.35 * l + ny * bend], [px + dx * 0.75 * l + nx * bend * 0.8, py + dy * 0.75 * l + ny * bend * 0.8], [px + dx * l, py + dy * l]], [0.002, w, w * 0.8, 0.0008], 5)), sd]; });
function bronze() {
  const S = new Sculpt(), art = bronzeArt(), BZ = tagged(mat(0x57462c, 0.5, 0.85, 3), 1), EY = tagged(mat(0x54432a, 0.34, 0.95, 3), 2), PIT = tagged(mat(0x0b0a08, 0.8, 0.2, 3), 3), BOSS = tagged(mat(0x54432a, 0.42, 0.9, 3), 4);
  // Everything on the back was done by something inside; the front carries the bulges and burst-through tears.
  const claws = [...rake(-0.25, 2.05, 0.42, -0.72, 0.05, 4, 0.062, 1, 0.0105), ...rake(0.2, 1.95, -0.52, -0.62, -0.04, 4, 0.058, 1, 0.0095), ...rake(-0.05, 1.05, 0.16, -0.72, 0.03, 4, 0.055, 1, 0.009), ...rake(-0.38, 1.35, 0.1, -0.6, -0.02, 3, 0.05, 1, 0.009), ...rake(-0.02, 1.86, 0.2, -0.42, 0.03, 4, 0.06, -1, 0.0062)];
  const rakeAt = (x, y, s) => { let d = 9; for (const [f, sd] of claws) if (sd === s) d = min(d, f(x, y)); return d; };
  const bulge = (x, y) => 0.03 * Math.exp(-(((x - 0.09) / 0.15) ** 2 + ((y - 1.64) / 0.19) ** 2)) + 0.02 * Math.exp(-(((x + 0.33) / 0.09) ** 2 + ((y - 1.12) / 0.12) ** 2)) + 0.016 * Math.exp(-(((x - 0.22) / 0.1) ** 2 + ((y - 1.98) / 0.1) ** 2));
  const warp = (fn) => (x, y, z) => fn(x, y, z + bulge(x, y));
  const TH = 0.072, slab = box(0, H / 2, 0, HX, H / 2, TH, 0.01);
  S.add(warp((x, y, z) => { const d = smax(slab(x, y, z), x > HX - 0.09 ? hypot(x - (HX - 0.09), z) - 0.09 : -1, 0.01); return abs(z) > 0.05 ? (d - art(x, y) * 0.033 * step(0.045, 0.07, abs(z))) * 0.8 : d; }), { mat: BZ });
  for (const c of ZONES) for (const s of [-1, 1]) {
    const [ex, ey] = [EYE[0], c + EYE[1]];
    // Eye: lidded almond with a bulging ball and drilled pupil.
    S.add(warp((x, y, z) => { const dx = x - ex, dy = y - ey - dx * 0.24, R = 0.066 + 0.05 * max(0, -dx / 0.1) ** 1.6 * 0 , w = hypot(dx / 1.7, dy) - 0.084; return (hypot(w, z * s - TH) - 0.021) * 0.7; }), { mat: BZ, k: 0.006, b: [ex, ey, s * TH, 0.21] })
      .add(warp(ellipsoid(ex, ey, s * (TH - 0.004), 0.082, 0.074, 0.058)), { mat: EY, k: 0.002, b: [ex, ey, s * TH, 0.11] })
      .sub(warp((x, y, z) => max(hypot(x - ex + 0.006, y - ey) - 0.0165, TH + 0.012 - z * s)), { k: 0.003, mat: PIT, b: [ex, ey, s * TH, 0.12] })
      .sub(warp((x, y, z) => max(abs(hypot(x - ex + 0.006, y - ey) - 0.04) - 0.0038, abs(z * s - TH - 0.042) - 0.014)), { k: 0.003, mat: PIT, b: [ex, ey, s * TH, 0.12] })
      .add(warp((x, y, z) => { const dy = y - c, w = 0.042 + 0.026 * step(0.1, -0.2, dy); return (hypot(max(0, abs(x + HX) - w * 0.4) , 0) + 0, smax(hypot((x + HX) / w, (z * s - TH + 0.005) / 0.044) - 1, abs(dy + 0.02) / 0.24 - 1, 0.3) * 0.032); }), { mat: BZ, k: 0.012, b: [-HX, c, s * TH, 0.32] })
      .sub(warp(ellipsoid(-HX + 0.115, c - 0.235, s * (TH + 0.025), 0.026, 0.018, 0.03)), { k: 0.006, mat: PIT, b: [-HX + 0.105, c - 0.215, s * TH, 0.07] });
  }
  // Nipple bosses (rutou) in rows; two are missing, leaving their tangs.
  const lost = new Set(['0,1,-1', '3,3,1', '3,4,-1']);
  [[3.09, 0], [0.11, 3]].forEach(([y, r]) => { for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const x = -0.41 + i * 0.187; if (lost.has(`${r},${i},${s}`)) { S.add(warp((a, b, c) => hypot(a - x, b - y, (c * s - TH) * 1.0) - 0.013 + noise(a * 90, b * 90, c * 90) * 0.004), { mat: PIT, k: 0.002, b: [x, y, s * TH, 0.05] }); continue; }
    S.add(warp((a, b, c) => { const q = hypot(a - x, b - y), h = c * s - TH, R = hypot(q / 0.0395, max(h, 0) / 0.036) - 1; return min(max(R * 0.032, -h - 0.01), hypot(q, h - 0.036) - 0.0105, hypot(q - 0.043, h) - 0.0055) * 0.85; }), { mat: BOSS, k: 0.003, b: [x, y, s * TH, 0.08] }); } });
  for (const y of [1.425, 1.6, 1.775]) for (const s of [-1, 1]) for (const x of [-0.03, 0.155, 0.34]) S.add(warp((a, b, c) => { const q = hypot(a - x, b - y), h = c * s - TH, R = hypot(q / 0.0395, max(h, 0) / 0.036) - 1; return min(max(R * 0.032, -h - 0.01), hypot(q, h - 0.036) - 0.0105, hypot(q - 0.043, h) - 0.0055) * 0.85; }), { mat: BOSS, k: 0.003, b: [x, y, s * TH + (s < 0 ? -0.03 : 0), 0.11] });
  S.and((x, y) => max(-HX - x, x - HX, -y, y - H), { k: 0.004 });
  S.displace = (x, y, z) => {
    const s = z < 0 ? -1 : 1, f = abs(z) > 0.045; let v = fbm(x * 9, y * 9, z * 9, 3) * 0.0028 - max(0, fbm(x * 30 + 3, y * 30, z * 30, 3) - 0.18) * 0.012 * step(0, 0.3, noise(x * 4, y * 4, z * 4 + 2));
    if (f) { const d = rakeAt(x + noise(x * 50, y * 50, 1) * 0.0025, y, s); if (d < 0.03) v += (s > 0 ? 0.021 : 0.015) * step(0.003, -0.008, d) - 0.0055 * step(0.016, 0.007, d) * step(-0.001, 0.004, d) * (0.7 + noise(x * 60, y * 60, 0)); }
    return v;
  };
  const G1 = hexc(0x54806a), G2 = hexc(0x2c4a3d), G3 = hexc(0x7b9a86), BK = hexc(0x0b0907), RAW = hexc(0x9a7a45);
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => {
    const t = tagOf(st); if (t === 3) return; const s = z < 0 ? -1 : 1, n = fbm(x * 7, y * 7, z * 7, 4), n2 = fbm(x * 28, y * 28, z * 28, 4), n3 = noise(x * 70, y * 70, z * 70), low = clamp((1 - ao) * 1.2 + max(0, -cav) * 0.5), hi = clamp(cav);
    gain(st, 0.9 + n * 0.45 + hi * 0.6); st.r += n2 * 0.2;
    const v = step(0.1, 0.34, n * 0.75 + n2 * 0.45 + low * 0.38 - hi * 0.28); tintTo(st, G2, v * 0.92, 0.88); st.m *= 1 - v * 0.85;
    const v2 = step(0.14, 0.34, n2 * 0.8 - n * 0.35 + low * 0.2 + n3 * 0.08); tintTo(st, G1, v2 * 0.85, 0.92); st.m *= 1 - v2 * 0.9; tintTo(st, G3, step(0.34, 0.5, n2 + n3 * 0.12) * 0.7, 0.95);
    // Black seepage: runs down from the meeting seam, the eyes, nostrils and every wound.
    const wob = noise(x * 6, y * 3.2, s) * 0.03, col = noise((x + wob) * 38, y * 0.9, s * 4) * 0.6 + noise((x + wob) * 90, y * 2, s) * 0.35; let src = step(0.15, 0, x + HX) * 0.75;
    for (const c of ZONES) { src = max(src, step(0.075, 0.02, abs(x - EYE[0] + wob)) * step(c + 0.03, c - 0.02, y) * step(c - 0.62, c - 0.1, y), step(0.05, 0.01, abs(x + HX - 0.11 + wob)) * step(c - 0.2, c - 0.24, y) * step(c - 0.6, c - 0.3, y)); }
    src = max(src, step(0.3, 0.05, abs(x - 0.08)) * step(1.7, 1.6, y) * step(0.75, 1.45, y) * 0.9);
    const run = clamp(src * 1.1 * step(-0.22, 0.16, col) + step(0.35, 0.05, y + n * 0.2) * 0.6) * clamp(1.25 - abs(ny)); tintTo(st, BK, run * 0.9, 0.34 + n2 * 0.2); st.m *= 1 - run * 0.8;
    if (abs(z) > 0.045) { const d = rakeAt(x + noise(x * 50, y * 50, 1) * 0.0025, y, s); const cut = step(0.009, 0.0, d); if (cut > 0) { tintTo(st, d < -0.003 ? hexc(0x2a1d10) : RAW, cut * 0.85, 0.38); st.m = mix(st.m, 0.95, cut * 0.9); } }
    tintTo(st, [0.12, 0.095, 0.065], clamp(low * 0.9 - 0.25) * 0.8, 0.95); tintTo(st, [0.3, 0.26, 0.2], step(0.6, 0.95, ny) * 0.6, 0.95); st.r = clamp(st.r, 0.24, 1); st.m = clamp(st.m);
  };
  return { sculpt: S, min: [-0.53, -0.04, -0.2], max: [0.53, 3.24, 0.2], voxel: 0.0038, tris: 52000, normalWeight: 0.35, aoRadius: 0.07, cavity: 0.007, lipschitz: 2.0, meta: { knocker: [...KNOCKER, -TH], eyes: ZONES.map((c) => [EYE[0], c + EYE[1], -TH - 0.05]) } };
}
export default (v) => (v === 'bronze' ? bronze() : stone());
