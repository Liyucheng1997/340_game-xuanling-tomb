import { Sculpt, tube, curve, flatCone, ellipsoid, clamp, mix, step, noise, fbm, ridged, worley, sin, cos, abs, min, max, hypot, floor, sqrt, PI, TAU, smin } from '../sdf.mjs';
// Shared helpers for the stone / clay figures: rigidly placed sub-sculpts, rasterised 2D ornament, weathering.

// A Sculpt used as a part under a rigid transform + uniform scale (rot = [rx, ry, rz], X then Y then Z).
export class Placed extends Sculpt {
  constructor(src, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}) {
    super(); this.src = src; this.p = pos; this.s = 1 / scale; const [a, b, c] = rot;
    const ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c);
    this.f = (x, y, z) => { x -= pos[0]; y -= pos[1]; z -= pos[2]; let t = cc * x + sc * y; y = -sc * x + cc * y; x = t; t = cb * x - sb * z; z = sb * x + cb * z; x = t; t = ca * y + sa * z; z = -sa * y + ca * z; const k = this.s; return [x * k, t * k, z * k]; };
    // Forward map (model → parent), for anchors.
    this.fwd = ([x, y, z]) => { x *= scale; y *= scale; z *= scale; let t = ca * y - sa * z; z = sa * y + ca * z; y = t; t = cb * x + sb * z; z = -sb * x + cb * z; x = t; t = cc * x - sc * y; y = sc * x + cc * y; x = t; return [x + pos[0], y + pos[1], z + pos[2]]; };
  }
  d(x, y, z) { const q = this.f(x, y, z); return this.src.d(q[0], q[1], q[2]) / this.s; }
  state(x, y, z, out) { const q = this.f(x, y, z); return this.src.state(q[0], q[1], q[2], out) / this.s; }
}
// Material tags survive blending in the fraction of the detail layer (d = layer + tag / 100).
export const tagged = (m, tag) => ({ ...m, d: floor(m.d ?? 2) + tag / 100 });
export const tagOf = (st) => Math.round((st.d - floor(st.d)) * 100);

// Bilinear raster of a 2D function; repeat = tile in u.
export function raster(fn, u0, v0, u1, v1, res, repeat = false) {
  const nx = Math.ceil((u1 - u0) / res) + 1, ny = Math.ceil((v1 - v0) / res) + 1, D = new Float32Array(nx * ny), rx = (u1 - u0) / (nx - 1), ry = (v1 - v0) / (ny - 1);
  for (let j = 0, q = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) D[q] = fn(u0 + i * rx, v0 + j * ry);
  return (u, v) => {
    if (repeat) { const w = u1 - u0; u = u0 + (((u - u0) % w) + w) % w; }
    const a = clamp((u - u0) / rx, 0, nx - 1.001), b = clamp((v - v0) / ry, 0, ny - 1.001), i = floor(a), j = floor(b), s = a - i, t = b - j, q = j * nx + i;
    return (D[q] * (1 - s) + D[q + 1] * s) * (1 - t) + (D[q + nx] * (1 - s) + D[q + nx + 1] * s) * t;
  };
}
export const seg2 = (x, y, ax, ay, bx, by) => { const ex = bx - ax, ey = by - ay, h = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1e-12)); return hypot(x - ax - ex * h, y - ay - ey * h); };
// Distance to a 2D polyline, optional taper radius array (interpolated along points).
export function line2(pts, r = 0, smooth = 0) {
  const P = smooth ? curve(pts, smooth) : pts, N = P.length, R = Array.isArray(r) ? (t) => { const u = t * (r.length - 1), i = min(floor(u), r.length - 2); return mix(r[i], r[i + 1], u - i); } : () => r;
  const bx0 = min(...P.map((p) => p[0])), bx1 = max(...P.map((p) => p[0])), by0 = min(...P.map((p) => p[1])), by1 = max(...P.map((p) => p[1]));
  const f = (x, y) => {
    let d = 1e9;
    for (let i = 0; i < N - 1; i++) { const a = P[i], b = P[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], h = clamp(((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1e-12)); d = min(d, hypot(x - a[0] - ex * h, y - a[1] - ey * h) - R((i + h) / (N - 1))); }
    return d;
  };
  f.box = [bx0, by0, bx1, by1]; return f;
}
// Square-spiral "thunder" cell centred at 0, half size h, pitch p -> polyline.
export function leiwen(h, p) {
  const pts = [[-h, -h], [h, -h]]; let a = h; let left = -h, bot = -h, right = h, top = h; const _ = a;
  while (true) { pts.push([right, top]); left += p; if (left >= right) break; pts.push([left, top]); bot += p; if (bot >= top) break; pts.push([left, bot]); right -= p; if (right <= left) break; pts.push([right, bot]); top -= p; if (top <= bot) break; }
  return pts;
}
// Archimedean volute polyline: from outer radius r0 inwards over n turns.
export function volute(cx, cy, r0, turns, a0 = 0, dir = 1, inner = 0.12) {
  const pts = [], n = Math.ceil(turns * 14); for (let i = 0; i <= n; i++) { const t = i / n, r = r0 * (1 - t * (1 - inner)), a = a0 + dir * t * turns * TAU; pts.push([cx + cos(a) * r, cy + sin(a) * r]); } return pts;
}
// Hair / flame / feather lock: tapered flattened tube. n = flattening direction, g = incised strand count, gd = strand depth.
export function lock(pts, r0, n, s = 0.5, taper = [0.75, 1, 0.8, 0.45, 0.08], g = 0, gd = 0.0035, seg = 4) {
  const P = pts.length > 2 ? curve(pts, seg) : pts, N = P.length, nl = hypot(...n), nx = n[0] / nl, ny = n[1] / nl, nz = n[2] / nl, C = [];
  const R = (t) => { const u = t * (taper.length - 1), i = min(floor(u), taper.length - 2); return r0 * mix(taper[i], taper[i + 1], u - i); };
  for (let i = 0; i < N - 1; i++) {
    const a = P[i], bx = P[i + 1][0] - a[0], by = P[i + 1][1] - a[1], bz = P[i + 1][2] - a[2]; let sx = by * nz - bz * ny, sy = bz * nx - bx * nz, sz = bx * ny - by * nx; const l = hypot(sx, sy, sz) || 1;
    C.push([a[0], a[1], a[2], bx, by, bz, 1 / (bx * bx + by * by + bz * bz || 1e-9), R(i / (N - 1)), R((i + 1) / (N - 1)), sx / l, sy / l, sz / l]);
  }
  const f = (x, y, z) => {
    let d = 1e9, w = 0, rr = 1;
    for (const c of C) {
      const px = x - c[0], py = y - c[1], pz = z - c[2], h = clamp((px * c[3] + py * c[4] + pz * c[5]) * c[6]); let qx = px - c[3] * h, qy = py - c[4] * h, qz = pz - c[5] * h; const t = qx * nx + qy * ny + qz * nz, e = t / s - t, ux = qx + nx * e, uy = qy + ny * e, uz = qz + nz * e, r = c[7] + (c[8] - c[7]) * h, v = (sqrt(ux * ux + uy * uy + uz * uz) - r) * s;
      if (v < d) { d = v; if (g) { w = (qx * c[9] + qy * c[10] + qz * c[11]) / (r + 1e-4); rr = r; } }
    }
    if (g && d < 0.03) d += gd * min(1, rr / r0 * 1.6) * (1 - abs(cos(clamp(w, -1.2, 1.2) * PI * 0.5 * g)));
    return d;
  };
  f.bound = tube(pts, r0 * 1.05).bound; return f;
}
// Weathering displacement: broad wobble, fine grain, thin wandering cracks.
export const cracks = (x, y, z, f, w, seed = 0) => { const n = noise(x * f * 2.3 + seed, y * f * 2.3, z * f * 2.3) * 0.35; const q = worley(x * f + n + seed, y * f + n * 1.3, z * f - n); return 1 - step(0, w * f, q[1] - q[0]); };
export const hexc = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
export const tintTo = (st, c, t, r) => { t = clamp(t); if (t <= 0) return; for (let i = 0; i < 3; i++) st.c[i] = mix(st.c[i], c[i], t); if (r !== undefined) st.r = mix(st.r, r, t); };
export const gain = (st, k) => { for (let i = 0; i < 3; i++) st.c[i] *= k; };
// Generic burial grime: soil in crevices, dust on top, vertical water streaks, worn edges.
export function grime(st, x, y, z, nx, ny, nz, ao, cav, { soil = [0.17, 0.125, 0.08], dust = [0.36, 0.31, 0.24], wear = 0.12, soilK = 1, dustK = 0.5, streak = 0.35, seed = 0 } = {}) {
  const n = fbm(x * 9 + seed, y * 9, z * 9, 4);
  gain(st, 1 + n * 0.3);
  const s = noise(x * 22 + seed, y * 1.6, z * 22) * 0.6 + noise(x * 51, y * 3.1 + seed, z * 51) * 0.4;
  gain(st, 1 - step(0.05, 0.4, s) * streak * clamp(1 - abs(ny)));
  tintTo(st, dust, step(0.45, 0.95, ny + n * 0.5) * dustK * clamp(ao * 1.2), 0.95);
  tintTo(st, soil, clamp((1 - ao) * 1.1 - 0.18 + max(0, -cav) * 0.55 + n * 0.3) * soilK, 0.95);
  const e = max(0, cav) * wear * (0.6 + n); for (let i = 0; i < 3; i++) st.c[i] += e; st.r -= max(0, cav) * 0.12;
}
export { floor, PI, TAU };
// Shallow spalled flakes: 0..1 depth, sparse.
export const spall = (x, y, z, f, thr = 0.62, seed = 0) => { const q = worley(x * f + seed + noise(x * f * 3, y * f * 3, z * f * 3) * 0.25, y * f, z * f + noise(y * f * 3, z * f * 3, x * f * 3) * 0.25); return q[2] > thr ? step(0.42, 0.3, q[0]) : 0; };
// Imbricated scales: u across, v along (tips toward -v); returns raised height 0..1.
export function scales(u, v, w, h) {
  let best = 0; const j0 = floor(v / h);
  for (let j = j0 + 1; j >= j0 - 1; j--) { const off = (j & 1) * 0.5, i = Math.round(u / w - off), a = (u / w - off - i) * 2, b = (v - j * h) / h; // b: 0 at tip row, rising to root
    const e = 1 - hypot(a, clamp((0.75 - b) / 0.75, 0, 9)); if (e > 0 && b < 2) { best = max(best, step(0, 0.16, e) * (0.45 + 0.55 * clamp(1 - b * 0.7)) - 0.12 * step(0.12, 0.0, abs(a))); break; } }
  return best;
}
// 1D Hermite spline through [x, y] knots (x ascending).
export const spline1 = (kn) => { const n = kn.length, m = kn.map((_, i) => i === 0 ? (kn[1][1] - kn[0][1]) / (kn[1][0] - kn[0][0]) : i === n - 1 ? (kn[n - 1][1] - kn[n - 2][1]) / (kn[n - 1][0] - kn[n - 2][0]) : (kn[i + 1][1] - kn[i - 1][1]) / (kn[i + 1][0] - kn[i - 1][0]));
  return (x) => { if (x <= kn[0][0]) return kn[0][1]; if (x >= kn[n - 1][0]) return kn[n - 1][1]; let i = 0; while (x > kn[i + 1][0]) i++; const h = kn[i + 1][0] - kn[i][0], t = (x - kn[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * kn[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * kn[i + 1][1] + (t3 - t2) * h * m[i + 1]; }; };
