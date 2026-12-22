// Shared bronze-casting kit: patina, cast ornament (leiwen / taotie / panchi) and placement helpers.
import { Sculpt, mat, mixMat, fbm, noise, worley, clamp, mix, step, smin, smax, curve, polygon, abs, max, min, hypot, sqrt, sin, cos, floor, atan2, PI, TAU } from '../sdf.mjs';
export const BRONZE = mat(0x6b4f2a, 0.4, 1, 3), GOLD = mat(0xb98a3a, 0.28, 0.98, 3), IRON = mat(0x4a2a1a, 0.85, 0.5, 3), GREASE = mat(0x756a49, 0.4, 0, 0), SHELL = mat(0x9c9378, 0.35, 0, 0), SOOT = mat(0x15110d, 0.95, 0, 2);
export const frac = (v) => v - floor(v);
export const V3 = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s] };

// ------------------------------------------------------------ placement
// Wrap a Sculpt in a coordinate map (metric up to `scale`), keeping its materials.
export function mapped(S, map, scale = 1) {
  const M = new Sculpt(), p = [0, 0, 0];
  M.d = (x, y, z) => { map(x, y, z, p); return S.d(p[0], p[1], p[2]) * scale; };
  M.state = (x, y, z, out) => { map(x, y, z, p); return S.state(p[0], p[1], p[2], out) * scale; };
  return M;
}
// Rigid placement: local -> world is rotX, rotY, rotZ, then translate.
export function place(S, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, mirror = false } = {}) {
  const [a, b, c] = rot, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c), s = 1 / scale;
  return mapped(S, (x, y, z, p) => {
    x -= pos[0]; y -= pos[1]; z -= pos[2];
    let t = cc * x + sc * y; y = -sc * x + cc * y; x = t;
    t = cb * x - sb * z; z = sb * x + cb * z; x = t;
    t = ca * y + sa * z; z = -sa * y + ca * z; y = t;
    p[0] = (mirror ? -x : x) * s; p[1] = y * s; p[2] = z * s;
  }, scale);
}
// Forward transform matching place(), for anchors.
export function fwd(v, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}) {
  let [x, y, z] = v.map((q) => q * scale); const [a, b, c] = rot; let t;
  t = cos(a) * y - sin(a) * z; z = sin(a) * y + cos(a) * z; y = t;
  t = cos(b) * x + sin(b) * z; z = -sin(b) * x + cos(b) * z; x = t;
  t = cos(c) * x - sin(c) * y; y = sin(c) * x + cos(c) * y; x = t;
  return [x + pos[0], y + pos[1], z + pos[2]];
}
// n-fold rotational copies; copy 0 points to -z rotated by phase (about +y, towards +x).
export const spin = (S, n, phase = 0) => mapped(S, (x, y, z, p) => { let b = atan2(x, -z) - phase; const s = TAU / n; b -= s * Math.round(b / s); const r = hypot(x, z); p[0] = r * sin(b); p[1] = y; p[2] = -r * cos(b); });
export const spinF = (f, n, phase = 0) => (x, y, z) => { let b = atan2(x, -z) - phase; const s = TAU / n; b -= s * Math.round(b / s); const r = hypot(x, z); return f(r * sin(b), y, -r * cos(b)); };
// Local frame at origin o with outward axis -z rotated by yaw (towards +x).
export const yawRot = (yaw) => [0, -yaw, 0];

// ------------------------------------------------------------ 2D tools
// Rasterise a 2D function into a bilinear lookup.
export function raster(fn, x0, y0, x1, y1, nx, ny, wrapX = false) {
  const A = new Float32Array((nx + 1) * (ny + 1)), W = nx + 1, sx = nx / (x1 - x0), sy = ny / (y1 - y0);
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) A[i + j * W] = fn(x0 + i / sx, y0 + j / sy);
  return (x, y) => {
    x = (x - x0) * sx; y = clamp((y - y0) * sy, 0, ny - 1e-4); if (wrapX) { x -= floor(x / nx) * nx; if (x >= nx) x = 0; } else x = clamp(x, 0, nx - 1e-4);
    const i = floor(x), j = floor(y), u = x - i, v = y - j, q = i + j * W;
    return (A[q] * (1 - u) + A[q + 1] * u) * (1 - v) + (A[q + W] * (1 - u) + A[q + W + 1] * u) * v;
  };
}
// Lathe with a rasterised profile distance (fast even for long smooth profiles).
export function turn(profile, res = 0.003) {
  // Points on the axis are pushed across it so the axis itself is not a surface.
  const p = polygon(profile.map(([r, y]) => [r <= 1e-6 ? -1 : r, y])); let R = 0, lo = 1e9, hi = -1e9; for (const [r, y] of profile) { R = max(R, r); lo = min(lo, y); hi = max(hi, y); }
  const g = 0.12 * max(R, hi - lo) + res * 4, f = raster(p, 0, lo - g, R + g, hi + g, Math.ceil((R + g) / res), Math.ceil((hi - lo + 2 * g) / res));
  return (x, y, z) => { const r = hypot(x, z), cr = min(r, R + g), cy = clamp(y, lo - g, hi + g), e = hypot(r - cr, y - cy); return f(cr, cy) + e; };
}
export const smoothProfile = (pts, n = 5) => curve(pts, n);
// Variable-width 2D stroke; returns signed distance, sets .t (0..1 along) and .q (distance / local radius).
export function stroke2(pts, r, n = 8) {
  const c = pts.length > 2 ? curve(pts, n) : pts, N = c.length, R = c.map((_, i) => { const u = i / (N - 1) * (r.length - 1), k = min(floor(u), r.length - 2); return mix(r[k], r[k + 1], u - k); });
  let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; c.forEach((p, i) => { bx0 = min(bx0, p[0] - R[i]); by0 = min(by0, p[1] - R[i]); bx1 = max(bx1, p[0] + R[i]); by1 = max(by1, p[1] + R[i]); });
  const mg = 0.6 * max(...R);
  const f = (x, y) => {
    let b = 1e9, t = 0, w = 1; const ox = max(bx0 - x, x - bx1, 0), oy = max(by0 - y, y - by1, 0); if (ox + oy > mg) { f.t = 0; f.w = 1; return hypot(ox, oy) + 1e-6; }
    for (let i = 0; i < N - 1; i++) {
      const ex = c[i + 1][0] - c[i][0], ey = c[i + 1][1] - c[i][1], wx = x - c[i][0], wy = y - c[i][1], h = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-12)), rr = R[i] + (R[i + 1] - R[i]) * h, d = hypot(wx - ex * h, wy - ey * h) - rr;
      if (d < b) { b = d; t = (i + h) / (N - 1); w = rr; }
    }
    f.t = t; f.w = w; return b;
  };
  return f;
}
// Raised, domed stroke with an engraved centre channel. 0 = ground, 1 = full height.
export const ridgeStroke = (s, bevel = 0.05, groove = 0.16) => (x, y) => { const d = s(x, y); if (d > 0) return 0; const q = -d / s.w; return step(0, bevel, -d) * (0.72 + 0.28 * min(1, q * 1.3)) - (s.w > groove * 0.6 ? 0.34 * step(0.13, 0.02, abs(q - 0.62)) : 0); };

// Thunder pattern: alternating square spirals. Returns 0 (groove) .. 1 (line).
export function leiwen(u, v, cell, turns = 2) {
  let x = u / cell, y = v / cell; const i = floor(x), j = floor(y); x = (x - i) * 2 - 1; y = (y - j) * 2 - 1; if ((i + j) & 1) x = -x; if (j & 1) y = -y;
  const ax = abs(x), ay = abs(y), rho = max(ax, ay); let a;
  if (ax > ay) a = x > 0 ? y / x / 8 : 0.5 + y / x / 8; else a = y > 0 ? 0.25 - x / (y || 1e-9) / 8 : 0.75 - x / (y || -1e-9) / 8;
  const s = frac(rho * turns - a), e = abs(s - 0.5) * 2;
  return max(step(0.3, 0.7, e) * step(0.98, 0.9, rho), step(0.9, 1, rho) * 0.9);
}
// Round cloud scrolls.
export function yunwen(u, v, cell, turns = 2) {
  let x = u / cell, y = v / cell; const i = floor(x), j = floor(y); x = (x - i) * 2 - 1; y = (y - j) * 2 - 1; if ((i + j) & 1) x = -x;
  const r = hypot(x, y), s = frac(r * turns - atan2(y, x) / TAU); return step(0.3, 0.7, abs(s - 0.5) * 2) * step(1.05, 0.95, r);
}

// ------------------------------------------------------------ taotie
// Half of a bodied taotie. Units: belt half-height = 1, u from 0 (nose ridge) to 3.85. Returns relief 0..1.6 with leiwen ground.
export function taotieHalf({ ground = 0.34, turns = 1.75, body = true } = {}) {
  const S = (p, r, n) => ridgeStroke(stroke2(p, r, n)), L = [];
  // Forehead shield, nose bridge and nostril scroll.
  L.push([S([[0, 1.0], [0, 0.6], [0, 0.1], [0, -0.35]], [0.1, 0.24, 0.17, 0.26]), 1.1]);
  L.push([S([[0.12, -0.42], [0.36, -0.5], [0.5, -0.32], [0.36, -0.18], [0.27, -0.3]], [0.16, 0.13, 0.1, 0.07, 0.05]), 1.2]);
  // Horn: heavy ram scroll.
  L.push([S([[0.36, 0.5], [0.72, 0.66], [1.2, 0.8], [1.72, 0.72], [1.98, 0.36], [1.72, 0.1], [1.46, 0.24], [1.56, 0.44], [1.72, 0.38]], [0.1, 0.15, 0.19, 0.19, 0.16, 0.13, 0.1, 0.07, 0.03], 10), 1.35]);
  // Brow over the eye.
  L.push([S([[0.34, 0.2], [0.62, 0.4], [1.0, 0.42], [1.34, 0.2]], [0.05, 0.1, 0.09, 0.03]), 1.0]);
  // Upper jaw with rolled corner.
  L.push([S([[0.3, -0.66], [0.75, -0.58], [1.2, -0.46], [1.62, -0.5], [1.86, -0.74], [1.66, -0.93], [1.44, -0.8]], [0.12, 0.12, 0.13, 0.13, 0.1, 0.07, 0.04]), 1.15]);
  // Ear.
  L.push([S([[1.52, -0.18], [1.8, -0.06], [2.12, -0.12], [2.24, 0.1], [2.1, 0.2]], [0.13, 0.13, 0.1, 0.06, 0.03]), 1.0]);
  if (body) {
    L.push([S([[2.14, -0.42], [2.44, -0.02], [2.62, 0.42], [3.0, 0.72], [3.46, 0.66], [3.62, 0.3], [3.36, 0.08], [3.12, 0.24], [3.26, 0.42]], [0.1, 0.16, 0.18, 0.18, 0.15, 0.12, 0.09, 0.06, 0.03], 10), 1.15]);
    L.push([S([[2.4, -0.2], [2.7, -0.3], [2.86, -0.6], [2.6, -0.8], [2.3, -0.84]], [0.1, 0.15, 0.12, 0.1, 0.03]), 1.1]);
    L.push([S([[2.8, -0.56], [3.14, -0.44], [3.46, -0.52], [3.6, -0.8]], [0.1, 0.09, 0.08, 0.02]), 1.0]);
    L.push([S([[2.76, -0.76], [3.02, -0.8], [3.24, -0.74], [3.32, -0.94]], [0.09, 0.08, 0.07, 0.02]), 1.0]);
    L.push([S([[2.24, 0.62], [2.42, 0.82], [2.2, 0.92]], [0.05, 0.08, 0.03]), 0.9]);
  }
  const fang = [polygon([[0.5, -0.7], [0.72, -0.7], [0.66, -0.98]]), polygon([[0.98, -0.62], [1.24, -0.6], [1.06, -0.98]])];
  const eye = (u, v) => { const x = u - 0.86, y = v - 0.04 - x * 0.16; return hypot(x / 0.46, y / (0.23 * (1 - 0.35 * abs(x) / 0.46))) - 1; };
  return (u, v) => {
    let h = 0; for (const [f, k] of L) h = max(h, f(u, v) * k);
    for (const f of fang) h = max(h, step(0, 0.05, -f(u, v)) * 1.05);
    const e = eye(u, v); if (e < 0.32) { h = step(0.32, 0.2, e) * 0.95 - step(0.1, 0, e) * 0.55; const q = hypot(u - 0.88, (v - 0.045) * 1.05) / 0.215; if (q < 1) h = 0.45 + 1.25 * sqrt(1 - q * q) - 0.5 * step(0.2, 0.1, abs(u - 0.88) / 0.215) * step(0.75, 0.55, q); }
    if (h < 0.05 && ground > 0) h = max(h, leiwen(u, v + 1, 0.285, turns) * ground);
    return h;
  };
}
// Interlaced serpents on a w x 1 tile (periodic in u).
export function panchi(w = 2) {
  const mk = (ox, fl) => { const p = [[0, 0.16], [0.24, 0.12], [0.42, 0.34], [0.3, 0.62], [0.5, 0.86], [0.78, 0.8], [0.8, 0.54], [0.62, 0.42], [0.72, 0.2], [0.98, 0.14]].map(([x, y]) => [x * w * 0.62 + ox, fl ? 1 - y : y]); return stroke2(p, [0.02, 0.055, 0.07, 0.075, 0.075, 0.075, 0.07, 0.065, 0.075, 0.1]); };
  const A = []; for (const o of [-w, 0, w]) A.push(mk(o, false), mk(o + w * 0.5, true));
  return (u, v) => { let h = 0; A.forEach((s, i) => { const d = s(u, v); if (d < 0) { const q = -d / s.w; let k = step(0, 0.02, -d) * (0.7 + 0.3 * q) * (0.85 + 0.15 * sin(s.t * 14 + i * 2)) - 0.3 * step(0.2, 0.05, abs(q - 0.55)) - 0.14 * step(0.6, 1, sin(s.t * 150)) * step(0.7, 0.9, q); if (s.t > 0.95 && q > 0.45) k -= 0.35; h = max(h, k); } }); return h; };
}

// ------------------------------------------------------------ patina
const C = { brown: [0.2, 0.14, 0.075], gold: [0.5, 0.36, 0.17], black: [0.075, 0.075, 0.06], film: [0.2, 0.235, 0.17], grey: [0.33, 0.39, 0.32], mala: [0.14, 0.285, 0.215], pale: [0.45, 0.53, 0.44], azur: [0.13, 0.225, 0.31], red: [0.27, 0.095, 0.05], soil: [0.2, 0.155, 0.105] };
const lerp3 = (a, b, t) => { a[0] += (b[0] - a[0]) * t; a[1] += (b[1] - a[1]) * t; a[2] += (b[2] - a[2]) * t; };
// size: typical object size in metres (sets patch scale); thick: crust thickness; cover: 0..1 rust coverage.
export function patina(S, { gold = 0.6, seed = 0, size = 1, cover = 0.45, thick = 0.0015, blue = 0.4, soil = 1, polish = 1, streak = 1, pit = 1, extra = null, disp = null } = {}) {
  const f = 2.3 / size, thr = 0.34 - cover * 0.72;
  const field = (x, y, z) => { const w = noise(x * f * 0.7 + seed + 9, y * f * 0.7, z * f * 0.7) * 0.6; return fbm(x * f + seed + w, y * f * 0.8 + w, z * f + 3 - w, 4) + noise(x * f * 9, y * f * 9 + seed, z * f * 9) * 0.07; };
  const reach = thick * 5 + (disp ? 0.02 : 0);
  S.displace = (x, y, z, d) => {
    if (abs(d) > reach) return 0;
    const w = field(x, y, z), r = step(thr - 0.05, thr + 0.07, w);
    let h = r > 0 ? r * thick * (0.55 + 0.75 * noise(x * f * 14 + 3, y * f * 14, z * f * 14 + seed) + 0.8 * step(0.1, 0.4, noise(x * f * 5 + seed, y * f * 5, z * f * 5))) : 0;
    if (r < 1 && pit) { const q = noise(x * f * 11, y * f * 11 + 7, z * f * 11 + seed); h -= (1 - r) * thick * 0.6 * step(0.35, 0.6, q) * pit; }
    if (disp) h += disp(x, y, z);
    return -h;
  };
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => {
    const metal = clamp(st.m), keep = { c: [...st.c], r: st.r, m: st.m };
    if (metal > 0.02) {
      const w = field(x, y, z), up = clamp(ny), ec = clamp(cav * 1.3), cr = clamp(-cav * 1.2), n2 = noise(x * f * 3.3 + 5, y * f * 3.3 + seed, z * f * 3.3), n3 = noise(x * f * 13, y * f * 13, z * f * 13 + seed);
      const run = streak ? fbm(x * f * 6 + seed, y * f * 0.55, z * f * 6, 3) * streak : 0;
      const loc = thr + ec * 0.16 - cr * 0.2 - (1 - ao) * 0.22 - max(0, run) * 0.25, rust = step(loc - 0.07, loc + 0.05, w), c = [...C.brown];
      lerp3(c, C.black, step(-0.1, 0.35, n2) * 0.7);
      lerp3(c, C.gold, clamp((ec * 0.95 + 0.2 + n3 * 0.2) * polish) * 0.9);
      let m = 0.86, r = 0.42 - ec * 0.12 * polish + n3 * 0.06;
      const film = clamp(0.3 + (w - thr) * 1.5 + cr * 0.7 + n2 * 0.35 - ec * 0.55); lerp3(c, C.film, film); m = mix(m, 0.35, film); r = mix(r, 0.68, film);
      const edge = step(loc - 0.16, loc - 0.03, w) * (1 - rust) * step(-0.1, 0.3, n2 + n3 * 0.4); lerp3(c, C.red, edge * 0.75); m = mix(m, 0.2, edge * 0.8); r = mix(r, 0.8, edge * 0.8);
      const g = [...C.grey]; lerp3(g, C.mala, step(-0.18, 0.3, n2 + n3 * 0.3)); lerp3(g, C.pale, step(0.18, 0.55, n3 + (w - loc) * 0.5) * 0.65);
      const bl = step(0.62 - blue * 0.6, 0.8 - blue * 0.6, noise(x * f * 1.7 + 31, y * f * 1.7 + seed, z * f * 1.7) + n3 * 0.18); lerp3(g, C.azur, bl * 0.8);
      lerp3(c, g, rust); m = mix(m, 0.07, rust); r = mix(r, 0.87 + n3 * 0.06, rust);
      const s = clamp(((1 - ao) * 0.9 + cr * 0.55 + up * up * 0.35 * (0.6 + n2) - 0.22 + n3 * 0.15) * soil); lerp3(c, C.soil, s * 0.75); m = mix(m, 0, s * 0.8); r = mix(r, 0.95, s * 0.8);
      const au = clamp((keep.c[0] - 0.45) / 0.2) * step(0.12 - gold * 0.7, 0.24 - gold * 0.7, n2 + n3 * 0.35 - cr * 0.25 - ec * 0.12); // gilding / foil, worn through in patches
      if (au > 0) { const q = [0.74, 0.52, 0.2]; lerp3(q, [0.36, 0.21, 0.09], clamp(cr * 0.8 + (1 - ao) * 0.5 + n3 * 0.2)); lerp3(q, C.grey, step(0.35, 0.7, noise(x * f * 6, y * f * 6 + 40, z * f * 6)) * 0.35); lerp3(c, q, au); m = mix(m, 0.97, au); r = mix(r, 0.3 + n3 * 0.08 + cr * 0.3, au); }
      const k = 1 + n3 * 0.16 + run * 0.35; for (let i = 0; i < 3; i++) st.c[i] = mix(keep.c[i], c[i] * k, metal);
      st.r = mix(keep.r, r, metal); st.m = mix(0, m, metal); st.d = 3;
    }
    if (extra) extra(st, x, y, z, nx, ny, nz, ao, cav, metal);
  };
  return S;
}

// Overlapping scales / covert feathers: 0..1 ramp rising towards each free edge.
export function scales(u, v, quill = 0.25) {
  const j0 = floor(v); let best = 0;
  for (let j = j0; j >= j0 - 1; j--) { const x = frac(u + (j & 1) * 0.5) * 2 - 1, y = v - j, e = 1.35 - 0.55 * x * x - y - (abs(x) > 0.96 ? 0.2 : 0); if (e > 0) { const h = (0.45 + 0.55 * min(1, y / 1.1)) * step(0, 0.14, e) - quill * step(0.16, 0.05, abs(x)) * step(0.15, 0.4, e); best = max(best, h - (j0 - j) * 0.0); } }
  return best;
}
// Running cloud-scroll frieze on a unit tile (periodic in u). Returns 0..1.
let _cb = null;
export function cloudBand() {
  if (_cb) return _cb;
  const a = [ridgeStroke(stroke2([[-0.3, 0.08], [0.0, 0.1], [0.3, 0.2], [0.46, 0.5], [0.36, 0.8], [0.14, 0.82], [0.06, 0.62], [0.16, 0.48], [0.26, 0.58]], [0.02, 0.07, 0.085, 0.085, 0.08, 0.07, 0.06, 0.05, 0.03], 9), 0.04), ridgeStroke(stroke2([[0.42, 0.42], [0.62, 0.3], [0.76, 0.42], [0.7, 0.56], [0.6, 0.5]], [0.05, 0.06, 0.055, 0.045, 0.025], 8), 0.04), ridgeStroke(stroke2([[0.44, 0.7], [0.64, 0.86], [0.86, 0.84], [0.92, 0.66]], [0.04, 0.06, 0.05, 0.01], 8), 0.04)];
  return (_cb = raster((x, y) => { let h = 0; for (const o of [-1, 0, 1]) for (const f of a) h = max(h, f(x - o, y)); return h; }, 0, 0, 1, 1, 200, 200, true));
}
