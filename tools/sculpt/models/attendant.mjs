import { Sculpt, ellipsoid, sphere, tube, cone, cylinder, mat, fbm, noise, ridged, clamp, step, mix, abs, max, min, hypot, sin, cos, atan2, sqrt, floor, PI, TAU, xf, smin, smax, curve } from '../sdf.mjs';
import { tagged, tagOf, line2, seg2, cracks, spall, hexc, tintTo, gain, grime, spline1 } from './_stonekit.mjs';
// Han painted-pottery maid in a wrapped quju robe, hands folded inside the sleeves. Neck break at y=1.30.
const T = { robe: 1, sleeve: 2, collar: 3, skin: 4, clay: 5, shoe: 6, sash: 7 };
const M = (h, r, t) => tagged(mat(h, r, 0, 2), t);
const ROBE = M(0x8d8474, 0.85, T.robe), SLEEVE = M(0x8d8474, 0.85, T.sleeve), SKIN = M(0xada593, 0.8, T.skin), CLAY = M(0x4e4a44, 0.92, T.clay), SHOE = M(0x1d1a18, 0.7, T.shoe), SASH = M(0x211b19, 0.75, T.sash);
// Body profile: half width, half depth, centre z by height.
const RX = spline1([[-0.05, 0.3], [0, 0.29], [0.03, 0.272], [0.08, 0.235], [0.16, 0.193], [0.3, 0.158], [0.48, 0.146], [0.66, 0.151], [0.8, 0.153], [0.92, 0.13], [1.0, 0.118], [1.08, 0.125], [1.16, 0.137], [1.2, 0.133], [1.235, 0.1], [1.262, 0.062], [1.3, 0.05]]);
const RZ = spline1([[-0.05, 0.29], [0, 0.28], [0.03, 0.26], [0.08, 0.224], [0.16, 0.183], [0.3, 0.147], [0.48, 0.13], [0.66, 0.13], [0.8, 0.128], [0.92, 0.108], [1.0, 0.098], [1.08, 0.105], [1.16, 0.1], [1.2, 0.086], [1.235, 0.07], [1.262, 0.056], [1.3, 0.05]]);
const CZ = spline1([[0, 0.035], [0.2, 0.02], [0.5, 0.0], [0.8, 0.008], [1.0, 0.016], [1.15, 0.012], [1.3, 0]]);
const PITCH = 0.262, Y0 = 1.0, YEND = 0.2, BAND = 0.052;
const theta = (x, y, z) => atan2(x, -(z - CZ(y)));          // 0 front, + toward +x (the wearer's right)
// Last hem: climbs steeply behind the hip so the cloth ends in a curved swallow-tail.
const lastHem = (x, y, z) => { const th = theta(x, y, z); return Y0 - PITCH * (th / TAU + 0.5) - 2 * PITCH + PITCH * step(2.2, PI, th) + 0.006 * sin(th * 5); };
// Spiral hem of the wrapped robe. Returns [distance above the nearest edge below, turn index].
const wrap = (x, y, z) => { const th = theta(x, y, z), s = y - (Y0 - PITCH * (th / TAU + 0.5)) + 0.012 * sin(th * 2 + 0.6), k = floor(s / PITCH); const fl = y - lastHem(x, y, z); return [fl > 0 && fl < BAND ? fl : s - k * PITCH, k]; };
const pleat = (x, y, z) => { // vertical folds of the flared under-skirt
  const th = theta(x, y, z), w = th + 0.12 * noise(cos(th) * 2, sin(th) * 2, y * 2.5) + 0.05 * sin(y * 9 + th * 3), A = 0.021 * step(0.42, 0.02, y);
  const f = (n, p) => { const c = cos(w * n + p); return 1 - sqrt(abs(c)) * 1.35; }; return A * (0.7 * f(8.5, 0.4) + 0.4 * f(13.5, 1.9)) + 0.25 * A * cos(w * 34);
};
function bodyD(x, y, z) {
  const rx = RX(y), tr = z > 0 ? 1 + 0.34 * step(0.2, 0.0, y) : 1, rz = RZ(y) * tr, zz = z - CZ(y), q = hypot(x / rx, zz / rz), g = hypot(x / (rx * rx), zz / (rz * rz)) / max(q, 1e-3);
  return (q - 1) / max(g, 1e-3) * 0.82;
}
// Lapels: front projection, wearer's left lapel lies on top and runs down to +x.
const LAP = [line2([[-0.055, 1.268], [-0.03, 1.215], [0.02, 1.13], [0.075, 1.04], [0.13, 0.97]], 0, 5), line2([[0.055, 1.268], [0.03, 1.215], [-0.012, 1.145], [-0.04, 1.1]], 0, 5)];
const lapU = spline1([[0.97, 0.13], [1.04, 0.075], [1.13, 0.02], [1.215, -0.03], [1.268, -0.055]]), lapV = spline1([[1.1, -0.04], [1.145, -0.012], [1.215, 0.03], [1.268, 0.055]]);
// Collar layers: returns [height offset, kind 0 none / 1 outer band / 2,3 inner layers]
function collar(x, y, z) {
  if (z > 0.0 || y < 0.97) return [0, 0]; const f = 0.74, a = (x - lapU(y)) * f, b = (lapV(y) - x) * f, w = 0.024;
  if (a < 0) return a > -w ? [0.0055, 1] : [0.0, 0];
  if (y > 1.09 && b > 0) return b < 0.013 + 0.013 && a > 0 ? (a < 0.012 ? [-0.001, 3] : [-0.004, b < 0.013 ? 2 : 3]) : a < 0.012 ? [-0.001, 3] : a < 0.024 ? [-0.0045, 2] : [-0.0085, 0];
  return b > -w && y > 1.09 ? [0.001, 1] : [-0.004, 0];
}
const collarH = (x, y, z) => { // smooth relief of the same layers
  if (z > 0.0 || y < 0.96) return 0; const f = 0.74, a = (x - lapU(y)) * f, b = (lapV(y) - x) * f, w = 0.024, s = (v, c) => step(c - 0.003, c + 0.003, v), m = min(a, b), up = step(1.085, 1.1, y);
  return step(0.96, 0.98, y) * (0.0055 * s(a, -w) - s(a, 0) * (0.0075 - up * 0.005 * s(b, -w) + up * s(b, 0) * (0.004 + 0.0035 * s(m, 0.012) + 0.0035 * s(m, 0.024))));
};
// Sleeves: forearm path mirrored; hanging cloth is a tapered curtain below it.
const ARM = curve([[0.128, 1.168, 0.008], [0.16, 1.075, 0.016], [0.168, 0.985, -0.012], [0.115, 0.952, -0.118], [0.0, 0.945, -0.178]], 5);
function sleeve(ax, y, z) {
  let bd = 1e9, bt = 0, by = 0; // nearest point on the horizontal projection
  let arm = 1e9; const N = ARM.length;
  for (let i = 0; i < N - 1; i++) {
    const a = ARM[i], b = ARM[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], px = ax - a[0], py = y - a[1], pz = z - a[2], t = (i + clamp((px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez))) / (N - 1), h = t * (N - 1) - i;
    const r = 0.049 - 0.007 * sin(t * PI); arm = min(arm, hypot(px - ex * h, py - ey * h, pz - ez * h) - r);
    if (i >= 9) { const h2 = clamp((px * ex + pz * ez) / (ex * ex + ez * ez + 1e-9)), d = hypot(px - ex * h2, pz - ez * h2); if (d < bd) { bd = d; bt = (i + h2 - 9) / (N - 10); by = a[1] + ey * h2; } }
  }
  const drop = by - y, L = 0.205 + 0.095 * sin(bt * PI * 0.9 + 0.35) - 0.03 * step(0.75, 1, bt) + 0.007 * sin(bt * 17), th = mix(0.044, 0.021, clamp(drop / L)) + 0.007 * step(0.7, 1, drop / L);
  const fn = noise(ax * 9, y * 9, z * 9), fold = 0.0065 * (1 - 2 * sqrt(abs(cos((drop + 0.55 * (bt - 0.45) ** 2 * L * 3) * 34 + 1.3 * fn)))) * step(0.02, 0.09, drop) * (0.55 + fn) + 0.005 * cos(bt * 24 + drop * 9) * step(0.09, 0.2, drop) + 0.0028 * (1 - 2 * sqrt(abs(cos((drop + 0.8 * (bt - 0.6) ** 2 * L * 3) * 61 + 2.2 * fn)))) * step(0.03, 0.1, drop) * step(-0.25, 0.2, noise(ax * 17 + 4, y * 13, z * 17));
  const cur = max(bd - th + fold, drop - L, -drop - 0.03);
  return [smin(arm, cur * 0.8, 0.04), bt, drop, L];
}
export default () => {
  const S = new Sculpt();
  const skirt = (x, y, z) => { let d = bodyD(x, y, z); const [f, k] = y < 1.02 ? wrap(x, y, z) : [0.1, 0], onBody = step(1.0, 0.95, y);
    // layered cloth: each turn stands proud of the one below; under-skirt pleats appear below the last hem.
    const edgeLast = lastHem(x, y, z), below = step(0.0, -0.01, y - edgeLast);
    const t = f / PITCH, layer = (0.0105 * (1 - t) + 0.0035 * step(BAND + 0.003, BAND - 0.003, f) + 0.014 * step(PITCH - 0.007, PITCH, f)) * onBody;
    d -= mix(layer, -0.004, below); d += pleat(x, y, z) * mix(0.35, 1, below);
    // diagonal tension folds following the wrap
    { const nn = noise(x * 5 + 1, y * 5, z * 5), th = theta(x, y, z); d += onBody * (1 - below) * step(0.2, 0.4, t) * (0.0042 * (1 - 2.2 * sqrt(abs(cos((t * 1.9 + 0.55 * nn + 0.12 * sin(th * 1.5)) * PI)))) * (0.4 + clamp(noise(cos(th) * 1.7, y * 3, sin(th) * 1.7) + 0.4)) + 0.0018 * cos((t * 5.3 + nn * 1.4) * TAU) * step(-0.1, 0.3, noise(x * 7, y * 7 + 5, z * 7))); }
    if (y > 0.95) d -= collarH(x, y, z); return max(d * 0.85, -y, smax(y - 1.268 - z * 0.25, -hypot(x, z) + 0.0 , 0) * 0.9); };
  S.add(skirt, { mat: ROBE });
  // Sash with a hanging knot at the back hip.
  S.add((x, y, z) => { const rx = RX(y) + 0.011, rz = RZ(y) + 0.011, zz = z - CZ(y), q = hypot(x / rx, zz / rz); return max((q - 1) * min(rx, rz) + 0.0016 * cos(y * 420), abs(y - 0.985 + 0.012 * sin(theta(x, y, z))) - 0.02) * 0.9; }, { mat: SASH, k: 0.004 });
  // Sleeves + cuffs.
  S.add((x, y, z) => { const ax = abs(x), [d, bt, drop] = sleeve(ax, y, z); return (d - 0.0045 * step(0.038, 0.033, ax) * (z < -0.1 ? 1 : 0) + 0.02 * step(0.007, 0, ax) * step(-0.05, 0.02, drop + 0.05)) * 0.8; }, { mat: SLEEVE, k: 0.012, b: [0, 0.93, -0.08, 0.36] });
  // Neck stub with socket.
  S.add(tube([[0, 1.2, 0.006], [0, 1.27, 0.0], [0, 1.34, 0]], [0.05, 0.04, 0.038]), { mat: SKIN, k: 0.004 }).and((x, y, z) => y - 1.3 + noise(x * 90, 7, z * 90) * 0.0012, { k: 0.002, mat: CLAY }).sub(cylinder(0, 1.29, 0, 0.0285, 0.045), { k: 0.002, mat: CLAY });
  // Shoe tips.
  for (const sd of [1, -1]) S.add(ellipsoid(0.058 * sd, 0.03, -0.235 - (sd > 0 ? 0.006 : 0), 0.036, 0.026, 0.06), { mat: SHOE, k: 0.004 }).add(tube([[0.058 * sd, 0.035, -0.27], [0.058 * sd, 0.05, -0.29], [0.058 * sd, 0.068, -0.287]], [0.022, 0.014, 0.006]), { mat: SHOE, k: 0.01 });
  // Breaks: hem, sleeve corner, shoulder.
  const lossesAt = [[-0.24, 0.03, -0.19, 0.075], [0.31, 0.04, 0.12, 0.06], [0.12, 0.66, -0.15, 0.05], [-0.165, 1.19, 0.0, 0.026], [-0.05, 0.72, -0.21, 0.03], [0.1, 0.02, 0.36, 0.07]];
  for (const [x, y, z, r] of lossesAt) S.sub((a, b, c) => ellipsoid(x, y, z, r, r * 0.8, r)(a, b, c) + noise(a * 38, b * 38, c * 38) * 0.011 + noise(a * 110, b * 110, c * 110) * 0.003, { k: 0.002, mat: CLAY, b: [x, y, z, r + 0.02] });
  // One long firing crack through skirt, hip and chest.
  const CR = line2([[-0.13, 0.0], [-0.1, 0.09], [-0.12, 0.17], [-0.07, 0.27], [-0.085, 0.36], [-0.03, 0.45], [-0.045, 0.55], [0.01, 0.64], [-0.005, 0.7]]), CR2 = line2([[-0.07, 0.27], [-0.01, 0.23], [0.03, 0.25]]);
  const crackAt = (x, y, z) => z < -0.02 ? min(CR(x + noise(x * 60, y * 60, 0) * 0.005, y), CR2(x, y + noise(x * 60, y * 60, 0) * 0.005)) : 9;
  S.displace = (x, y, z) => fbm(x * 22, y * 22, z * 22, 4) * 0.002 + step(0.0045, 0.001, crackAt(x, y, z)) * 0.007 + cracks(x, y, z, 5, 0.0045, 11) * 0.004 * step(0.08, 0.3, noise(x * 4 + 2, y * 4, z * 4)) + spall(x, y, z, 11, 0.86, 4) * 0.0035;
  const RED = hexc(0x6b1f18), INK = hexc(0x171311), WHITE = hexc(0xafa796), PINK = hexc(0x7d3d33);
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => {
    const t = tagOf(st), n = fbm(x * 14, y * 14, z * 14, 4), n2 = fbm(x * 40, y * 40, z * 40, 3), clay = [0.27 + n * 0.09, 0.255 + n * 0.09, 0.235 + n * 0.08];
    const L = n * 0.9 + n2 * 0.35 + noise(x * 5, y * 4, z * 5 + 3) * 0.55 + step(0.35, 0.0, y) * 0.35; let keep = 1 - step(0.17, 0.205, L), base = null, k2 = 1;
    if (t === T.clay) base = null;
    else if (t === T.robe) {
      const [f, k] = y < 1.0 ? wrap(x, y, z) : [1, 0], edgeLast = lastHem(x, y, z), th = theta(x, y, z);
      if (y >= 0.97) { const c = collar(x, y, z)[1]; base = c === 1 ? RED : c === 2 ? WHITE : c === 3 ? INK : WHITE; }
      else if (y < edgeLast) base = y < 0.05 ? INK : RED.map((v) => v * 0.8);
      else if (f < BAND) { const u = (th * 0.17) / 0.045, a = abs(u - Math.round(u)) * 2, b = abs(f / BAND - 0.5) * 2; base = a + b < 0.62 ? WHITE : (a + b < 0.86 || b > 0.84) ? INK : RED; }
      else { base = WHITE; // scattered cloud sprigs in thin cinnabar
        const s = noise(th * 7 + 3, y * 16, 1.5); if (abs(s) < 0.035 && noise(th * 3, y * 5, 7) > 0.05) base = PINK; }
    } else if (t === T.sleeve) { const ax = abs(x); base = ax < 0.034 && z < -0.1 ? (abs(ax - 0.022) < 0.004 ? INK : RED) : WHITE; const s = noise(x * 13 + 3, y * 15, z * 13); if (base === WHITE && abs(s) < 0.035 && noise(x * 7, y * 7, z * 7 + 2) > 0.05) base = PINK; }
    else if (t === T.skin) base = WHITE; else if (t === T.sash) base = INK; else base = INK;
    st.c = clay.slice(); st.r = 0.93;
    if (base) { tintTo(st, hexc(0x8f8675), (1 - step(0.23, 0.27, L)) * 0.4, 0.9); tintTo(st, base.map((v) => v * (0.92 + n2 * 0.5)), keep * 0.93, base === INK ? 0.62 : 0.8); }
    tintTo(st, [0.05, 0.035, 0.03], step(0.0035, 0.001, crackAt(x, y, z)) * 0.9);
    grime(st, x, y, z, nx, ny, nz, ao, cav, { wear: 0.05, soilK: 0.6, dustK: 0.3, streak: 0.22, soil: [0.15, 0.115, 0.08] });
    tintTo(st, [0.13, 0.1, 0.07], step(0.28, 0.0, y + n * 0.15) * 0.55);
  };
  return { sculpt: S, min: [-0.36, -0.015, -0.37], max: [0.36, 1.33, 0.43], voxel: 0.0034, tris: 48000, normalWeight: 0.3, aoRadius: 0.14, cavity: 0.007, lipschitz: 1.7 };
};
