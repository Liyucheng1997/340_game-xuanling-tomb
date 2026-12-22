// SDF sculpting kit: primitives, noise and a Sculpt tree with smooth blending,
// per-part materials and skin rigs. Units are metres, y is up, models face -z.
export const { sin, cos, abs, sqrt, min, max, hypot, floor, atan2, PI, exp, pow, sign, acos } = Math;
export const TAU = PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { if (k <= 0) return a < b ? a : b; const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ------------------------------------------------------------ noise
const PERM = new Uint8Array(512);
{ const r = rng(1337), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const grad = (h, x, y, z) => { const u = (h & 15) < 8 ? x : y, v = (h & 15) < 4 ? y : (h & 15) === 12 || (h & 15) === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
// Gradient noise in about [-1, 1].
export function noise(x, y, z) {
  const xi = floor(x), yi = floor(y), zi = floor(z), X = xi & 255, Y = yi & 255, Z = zi & 255;
  x -= xi; y -= yi; z -= zi;
  const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
  const A = PERM[X] + Y, AA = PERM[A] + Z, AB = PERM[A + 1] + Z, B = PERM[X + 1] + Y, BA = PERM[B] + Z, BB = PERM[B + 1] + Z;
  const l = (t, a, b) => a + t * (b - a);
  return l(w, l(v, l(u, grad(PERM[AA], x, y, z), grad(PERM[BA], x - 1, y, z)), l(u, grad(PERM[AB], x, y - 1, z), grad(PERM[BB], x - 1, y - 1, z))),
    l(v, l(u, grad(PERM[AA + 1], x, y, z - 1), grad(PERM[BA + 1], x - 1, y, z - 1)), l(u, grad(PERM[AB + 1], x, y - 1, z - 1), grad(PERM[BB + 1], x - 1, y - 1, z - 1))));
}
export const fbm = (x, y, z, oct = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += noise(x, y, z) * a; n += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; } return s / n; };
export const ridged = (x, y, z, oct = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += (1 - abs(noise(x, y, z))) * a; n += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; } return s / n; };
// Worley noise -> [F1, F2, cell id 0..1].
const W = [0, 0, 0];
export function worley(x, y, z, jitter = 1) {
  const xi = floor(x), yi = floor(y), zi = floor(z); let f1 = 9, f2 = 9, id = 0;
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const h = PERM[(PERM[(PERM[(xi + i) & 255] + yi + j) & 255] + zi + k) & 255], h2 = PERM[h + 1], h3 = PERM[h + 7];
    const dx = xi + i + 0.5 + (h / 255 - 0.5) * jitter - x, dy = yi + j + 0.5 + (h2 / 255 - 0.5) * jitter - y, dz = zi + k + 0.5 + (h3 / 255 - 0.5) * jitter - z;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < f1) { f2 = f1; f1 = d; id = h; } else if (d < f2) f2 = d;
  }
  W[0] = sqrt(f1); W[1] = sqrt(f2); W[2] = id / 255; return W;
}

// ------------------------------------------------------------ primitives: (x,y,z) => distance
export const sphere = (cx, cy, cz, r) => (x, y, z) => hypot(x - cx, y - cy, z - cz) - r;
export const ellipsoid = (cx, cy, cz, rx, ry, rz) => (x, y, z) => {
  x -= cx; y -= cy; z -= cz;
  const k0 = sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2), k1 = sqrt((x / (rx * rx)) ** 2 + (y / (ry * ry)) ** 2 + (z / (rz * rz)) ** 2);
  return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
};
export const box = (cx, cy, cz, hx, hy, hz, r = 0) => (x, y, z) => {
  const qx = abs(x - cx) - hx + r, qy = abs(y - cy) - hy + r, qz = abs(z - cz) - hz + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};
// Tapered capsule from a to b (radius ra -> rb).
export const cone = (a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz || 1e-9;
  return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * bx + py * by + pz * bz) / l2); return hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h); };
};
// Flattened tapered capsule: cross-section squashed along direction n by factor s (<1).
export const flatCone = (a, b, ra, rb, n, s) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz || 1e-9, nl = hypot(...n), nx = n[0] / nl, ny = n[1] / nl, nz = n[2] / nl;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * bx + py * by + pz * bz) / l2);
    let qx = px - bx * h, qy = py - by * h, qz = pz - bz * h; const t = qx * nx + qy * ny + qz * nz, e = t / s - t;
    qx += nx * e; qy += ny * e; qz += nz * e;
    return (hypot(qx, qy, qz) - (ra + (rb - ra) * h)) * s;
  };
};
// Smooth tube through points; r is a number, array per point, or fn(t 0..1). Points are resampled with Catmull-Rom.
export function curve(pts, n = 6) {
  const out = [], P = (i) => pts[clamp(i, 0, pts.length - 1)];
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) {
    const t = k / n, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)));
  }
  out.push(pts[pts.length - 1].slice()); return out;
}
export function tube(pts, r, { n = 6, k = 0, flat = null } = {}) {
  const c = pts.length > 2 ? curve(pts, n) : pts, N = c.length;
  const R = typeof r === 'function' ? r : Array.isArray(r) ? (t) => { const u = t * (r.length - 1), i = min(floor(u), r.length - 2); return mix(r[i], r[i + 1], u - i); } : () => r;
  const X = new Float64Array(N * 3), rad = new Float64Array(N); c.forEach((p, i) => { X.set(p, i * 3); rad[i] = R(i / (N - 1)); });
  const L = new Float64Array(N); for (let i = 1; i < N; i++) L[i] = L[i - 1] + hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1], c[i][2] - c[i - 1][2]);
  const f = (x, y, z) => {
    let best = 1e9, bs = 0, bt = 0;
    for (let i = 0; i < N - 1; i++) {
      const a = i * 3, bx = X[a + 3] - X[a], by = X[a + 4] - X[a + 1], bz = X[a + 5] - X[a + 2], px = x - X[a], py = y - X[a + 1], pz = z - X[a + 2];
      const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1e-9)), qx = px - bx * h, qy = py - by * h, qz = pz - bz * h;
      const d = sqrt(qx * qx + qy * qy + qz * qz) - (rad[i] + (rad[i + 1] - rad[i]) * h);
      if (k > 0) { best = smin(best, d, k); if (d < best + k) { bs = i; bt = h; } } else if (d < best) { best = d; bs = i; bt = h; }
    }
    f.t = (L[bs] + (L[bs + 1] - L[bs]) * bt) / L[N - 1]; f.len = L[N - 1];
    return best;
  };
  // Bounding sphere for culling.
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; c.forEach((p, i) => { for (let q = 0; q < 3; q++) { lo[q] = min(lo[q], p[q] - rad[i]); hi[q] = max(hi[q], p[q] + rad[i]); } });
  f.bound = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2];
  return f;
}
export const torus = (cx, cy, cz, R, r, axis = 'y') => (x, y, z) => { x -= cx; y -= cy; z -= cz; const [a, b, c] = axis === 'y' ? [x, z, y] : axis === 'x' ? [y, z, x] : [x, y, z]; return hypot(hypot(a, b) - R, c) - r; };
export const cylinder = (cx, cy, cz, r, hh, round = 0, axis = 'y') => (x, y, z) => { x -= cx; y -= cy; z -= cz; const [a, b, c] = axis === 'y' ? [x, z, y] : axis === 'x' ? [y, z, x] : [x, y, z]; const dx = hypot(a, b) - r + round, dy = abs(c) - hh + round; return min(max(dx, dy), 0) + hypot(max(dx, 0), max(dy, 0)) - round; };
export const plane = (nx, ny, nz, h) => (x, y, z) => x * nx + y * ny + z * nz - h;
// 2D polygon distance (points [x,y]).
export const polygon = (v) => (x, y) => {
  let d = 1e18, s = 1;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
    const ex = v[j][0] - v[i][0], ey = v[j][1] - v[i][1], wx = x - v[i][0], wy = y - v[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-12)), bx = wx - ex * t, by = wy - ey * t;
    d = min(d, bx * bx + by * by);
    const a = y >= v[i][1], b = y < v[j][1], c = ex * wy > ey * wx;
    if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * sqrt(d);
};
// Lathe a closed [radius, y] profile around the y axis.
export const lathe = (profile, cx = 0, cy = 0, cz = 0) => { const p = polygon(profile); return (x, y, z) => p(hypot(x - cx, z - cz), y - cy); };
// Extrude a 2D polygon (x,y) along z by half-depth hz.
export const extrude = (poly, hz, round = 0) => { const p = typeof poly === 'function' ? poly : polygon(poly); return (x, y, z) => { const a = p(x, y) + round, b = abs(z) - hz + round; return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - round; }; };

// ------------------------------------------------------------ domain operators
export function xf(fn, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}) {
  // rot = [rx, ry, rz] applied X then Y then Z; evaluates the inverse.
  const [a, b, c] = rot, ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b), cc = cos(c), sc = sin(c), s = 1 / scale;
  const g = (x, y, z) => {
    x -= pos[0]; y -= pos[1]; z -= pos[2];
    let t = cc * x + sc * y; y = -sc * x + cc * y; x = t;
    t = cb * x - sb * z; z = sb * x + cb * z; x = t;
    t = ca * y + sa * z; z = -sa * y + ca * z; y = t;
    return fn(x * s, y * s, z * s) * scale;
  };
  return g;
}
export const symX = (fn) => (x, y, z) => fn(abs(x), y, z);
export const shell = (fn, t) => (x, y, z) => abs(fn(x, y, z)) - t;
export const inter = (a, b, k = 0) => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
export const union = (list, k = 0) => (x, y, z) => { let d = 1e9; for (const f of list) d = smin(d, f(x, y, z), k); return d; };
export const cut = (a, b, k = 0) => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);
export const polar = (fn, n) => (x, y, z) => { const a = atan2(z, x), s = TAU / n, b = a - s * Math.round(a / s), r = hypot(x, z); return fn(r * cos(b), y, r * sin(b)); };

// ------------------------------------------------------------ sculpt tree
// Material = { c:[r,g,b] sRGB 0..1, r:roughness, m:metalness, d:detail layer 0..3, e:emissive 0..1 }
// Detail layers: 0 skin/pores, 1 woven cloth, 2 stone/earth grain, 3 metal pitting.
export class Sculpt {
  constructor() { this.parts = []; this.displace = null; this.paint = null; this.bones = null; }
  _part(op, fn, o = {}) {
    const p = { op, fn: fn instanceof Sculpt ? null : fn, child: fn instanceof Sculpt ? fn : null, k: o.k || 0, mat: o.mat || null, rig: o.rig || null, sym: !!o.sym, b: o.b || (fn && fn.bound) || null };
    this.parts.push(p); return this;
  }
  add(fn, o) { return this._part(0, fn, o); }   // smooth union. o = {k, mat, rig, sym, b:[cx,cy,cz,r]}
  sub(fn, o) { return this._part(1, fn, o); }   // carve; mat (optional) colours the carved surface
  and(fn, o) { return this._part(2, fn, o); }   // intersect
  d(x, y, z) {
    let d = 1e9; const ax = abs(x);
    for (const p of this.parts) {
      const px = p.sym ? ax : x, b = p.b;
      if (b) { const lo = hypot(px - b[0], y - b[1], z - b[2]) - b[3]; if (p.op === 0 ? lo > d + p.k : p.op === 1 && lo > p.k - d) continue; }
      const e = p.child ? p.child.d(px, y, z) : p.fn(px, y, z);
      d = p.op === 0 ? smin(d, e, p.k) : p.op === 1 ? smax(d, -e, p.k) : smax(d, e, p.k);
    }
    if (this.displace && abs(d) < 0.08) d += this.displace(x, y, z, d);
    return d;
  }
  // Blended surface state at a point: out = { c:[..], r, m, d, e, rig:Map }
  state(x, y, z, out) {
    let d = 1e9; const ax = abs(x); out.w = null;
    for (const p of this.parts) {
      const px = p.sym ? ax : x, b = p.b;
      if (b) { const lo = hypot(px - b[0], y - b[1], z - b[2]) - b[3]; if (p.op === 0 ? lo > d + p.k : p.op === 1 && lo > p.k - d) continue; }
      let e, st = null;
      if (p.child) { st = {}; e = p.child.state(px, y, z, st); } else e = p.fn(px, y, z);
      const k = max(p.k, 1e-4), v = p.op === 1 ? -e : e;
      const h = p.op === 0 ? clamp(0.5 + 0.5 * (d - v) / k) : clamp(0.5 + 0.5 * (v - d) / k);
      d = p.op === 0 ? smin(d, e, p.k) : p.op === 1 ? smax(d, -e, p.k) : smax(d, e, p.k);
      if (h <= 0) continue;
      const m = st?.c ? st : p.mat && (typeof p.mat === 'function' ? p.mat(px, y, z, p.fn) : p.mat);
      if (m) {
        if (!out.c || h >= 1) { out.c = [...m.c]; out.r = m.r ?? 0.8; out.m = m.m ?? 0; out.d = m.d ?? 2; out.e = m.e ?? 0; }
        else { for (let q = 0; q < 3; q++) out.c[q] = mix(out.c[q], m.c[q], h); out.r = mix(out.r, m.r ?? 0.8, h); out.m = mix(out.m, m.m ?? 0, h); out.e = mix(out.e, m.e ?? 0, h); if (h > 0.5) out.d = m.d ?? 2; }
      }
      const rig = st?.w || p.rig;
      if (rig && p.op === 0) {
        const w = {}; if (out.w) for (const n in out.w) w[n] = out.w[n] * (1 - h);
        if (Array.isArray(rig)) for (const n of rig) { const nn = n.replace('*', x >= 0 ? 'L' : 'R'); w[nn] = max(w[nn] || 0, h); } else for (const n in rig) w[n] = max(w[n] || 0, rig[n] * h);
        out.w = w;
      }
    }
    return d;
  }
}
export const mat = (hex, r = 0.8, m = 0, d = 2, e = 0) => ({ c: [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255], r, m, d, e });
export const mixMat = (a, b, t) => ({ c: a.c.map((v, i) => mix(v, b.c[i], t)), r: mix(a.r, b.r, t), m: mix(a.m, b.m, t), d: t > 0.5 ? b.d : a.d, e: mix(a.e || 0, b.e || 0, t) });
