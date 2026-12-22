// Shared kit for coffins, skeletons and remains: grid-culled sculpts, rigid placement, 2D relief canvases.
import { Sculpt, curve, polygon, clamp, step, mix, smin, smax, abs, sqrt, min, max, floor, sin, cos, PI, hypot, atan2 } from '../sdf.mjs';

// ------------------------------------------------------------ rigid frames { r: 9 row-major, p: 3 }
export const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const M = (p = [0, 0, 0], r = I3) => ({ p, r });
export const mulR = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]); return o; };
export const ap = (m, v) => [m.r[0] * v[0] + m.r[1] * v[1] + m.r[2] * v[2] + m.p[0], m.r[3] * v[0] + m.r[4] * v[1] + m.r[5] * v[2] + m.p[1], m.r[6] * v[0] + m.r[7] * v[1] + m.r[8] * v[2] + m.p[2]];
export const rv = (r, v) => [r[0] * v[0] + r[1] * v[1] + r[2] * v[2], r[3] * v[0] + r[4] * v[1] + r[5] * v[2], r[6] * v[0] + r[7] * v[1] + r[8] * v[2]];
export const mul = (a, b) => ({ r: mulR(a.r, b.r), p: ap(a, b.p) });
export const rot = (x = 0, y = 0, z = 0) => { // Rz * Ry * Rx
  const cx = cos(x), sx = sin(x), cy = cos(y), sy = sin(y), cz = cos(z), sz = sin(z);
  return mulR(mulR([cz, -sz, 0, sz, cz, 0, 0, 0, 1], [cy, 0, sy, 0, 1, 0, -sy, 0, cy]), [1, 0, 0, 0, cx, -sx, 0, sx, cx]);
};
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => sqrt(dot(a, a));
export const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const basis = (d, f) => { const y = nrm([-d[0], -d[1], -d[2]]); let z = [-f[0], -f[1], -f[2]]; z = nrm(add(z, y, -dot(z, y))); const x = cross(y, z); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
// Frame at p whose local vector `dl` points along world `dir`, local -z leaning to world `front`.
export const aim = (p, dir, front, dl = [0, -1, 0]) => { const L = basis(dl, [0, 0, -1]), W = basis(dir, front); return { p, r: mulR(W, [L[0], L[3], L[6], L[1], L[4], L[7], L[2], L[5], L[8]]) }; };
// Two-bone IK: returns the middle joint.
export const ik = (a, t, l1, l2, pole) => {
  let d = vsub(t, a), D = len(d); const L = min(D, (l1 + l2) * 0.9995); d = nrm(d); const c = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), h = l1 * sqrt(1 - c * c);
  const q = nrm(add(pole, d, -dot(pole, d))); const mid = add(add(a, d, l1 * c), q, h); return { mid, end: add(a, d, L) };
};

// ------------------------------------------------------------ bounded primitives
const bnd = (f, b) => { f.bound = b; return f; };
export const E = (cx, cy, cz, rx, ry, rz, r = null) => {
  const g = (x, y, z) => {
    x -= cx; y -= cy; z -= cz;
    if (r) { const a = r[0] * x + r[3] * y + r[6] * z, b = r[1] * x + r[4] * y + r[7] * z; z = r[2] * x + r[5] * y + r[8] * z; x = a; y = b; }
    const ax = x / rx, ay = y / ry, az = z / rz, k0 = sqrt(ax * ax + ay * ay + az * az), bx = ax / rx, by = ay / ry, bz = az / rz, k1 = sqrt(bx * bx + by * by + bz * bz);
    return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  };
  return bnd(g, [cx, cy, cz, max(rx, ry, rz)]);
};
export const Bx = (cx, cy, cz, hx, hy, hz, rd = 0, r = null) => bnd((x, y, z) => {
  x -= cx; y -= cy; z -= cz;
  if (r) { const a = r[0] * x + r[3] * y + r[6] * z, b = r[1] * x + r[4] * y + r[7] * z; z = r[2] * x + r[5] * y + r[8] * z; x = a; y = b; }
  const qx = abs(x) - hx + rd, qy = abs(y) - hy + rd, qz = abs(z) - hz + rd, a = max(qx, 0), b = max(qy, 0), c = max(qz, 0);
  return sqrt(a * a + b * b + c * c) + min(max(qx, qy, qz), 0) - rd;
}, [cx, cy, cz, sqrt(hx * hx + hy * hy + hz * hz)]);
// Bone shaft: capsule with flared ends. s<1 squashes nothing; pure radius profile.
export const shaft = (a, b, r0, rm, r1) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz || 1e-9;
  return bnd((x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * bx + py * by + pz * bz) / l2), e = h < 0.38 ? 1 - h / 0.38 : 0, f = h > 0.62 ? (h - 0.62) / 0.38 : 0, qx = px - bx * h, qy = py - by * h, qz = pz - bz * h; return sqrt(qx * qx + qy * qy + qz * qz) - (rm + (r0 - rm) * e * e * (3 - 2 * e) + (r1 - rm) * f * f * (3 - 2 * f)); },
    [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, sqrt(l2) / 2 + max(r0, r1, rm)]);
};
// Tube with anisotropic cross-section: metric squash m=[mx,my,mz] (<1 makes it taller along that axis).
export function T(pts, r, { n = 6, m = null } = {}) {
  const c = pts.length > 2 ? curve(pts, n) : pts, N = c.length, R = typeof r === 'number' ? () => r : typeof r === 'function' ? r : (t) => { const u = t * (r.length - 1), i = min(floor(u), r.length - 2); return mix(r[i], r[i + 1], u - i); };
  const rad = c.map((_, i) => R(i / (N - 1))), X = new Float64Array(N * 3); c.forEach((p, i) => X.set(p, i * 3));
  const [mx, my, mz] = m || [1, 1, 1], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], sm = min(mx, my, mz); c.forEach((p, i) => { for (let q = 0; q < 3; q++) { lo[q] = min(lo[q], p[q] - rad[i] / sm); hi[q] = max(hi[q], p[q] + rad[i] / sm); } });
  const g = (x, y, z) => {
    let best = 1e9, bs = 0;
    for (let i = 0; i < N - 1; i++) {
      const a = i * 3, bx = X[a + 3] - X[a], by = X[a + 4] - X[a + 1], bz = X[a + 5] - X[a + 2], px = x - X[a], py = y - X[a + 1], pz = z - X[a + 2];
      let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1e-9); h = h < 0 ? 0 : h > 1 ? 1 : h;
      const qx = (px - bx * h) * mx, qy = (py - by * h) * my, qz = (pz - bz * h) * mz, d = sqrt(qx * qx + qy * qy + qz * qz) - (rad[i] + (rad[i + 1] - rad[i]) * h);
      if (d < best) { best = d; bs = i + h; }
    }
    g.t = bs / (N - 1); return best;
  };
  g.pts = c; return bnd(g, [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2]);
}
// Thin plate made of triangles (exact unsigned distance minus thickness, th may be per-vertex average).
export function plate(verts, tris, th) {
  const L = tris.map((t) => { const [a, b, c] = t.map((i) => verts[i]), ba = vsub(b, a), cb = vsub(c, b), ac = vsub(a, c), n = cross(ba, ac); return { a, b, c, ba, cb, ac, n, e1: cross(ba, n), e2: cross(cb, n), e3: cross(ac, n), nn: dot(n, n), h: typeof th === 'number' ? [th, th, th] : t.map((i) => th[i]) }; });
  const seg = (e, p) => { const h = clamp(dot(e, p) / dot(e, e)), x = e[0] * h - p[0], y = e[1] * h - p[1], z = e[2] * h - p[2]; return x * x + y * y + z * z; };
  const f = (x, y, z) => {
    let best = 1e9; const p = [x, y, z];
    for (const t of L) {
      const pa = vsub(p, t.a), pb = vsub(p, t.b), pc = vsub(p, t.c), s = Math.sign(dot(t.e1, pa)) + Math.sign(dot(t.e2, pb)) + Math.sign(dot(t.e3, pc)), dn = dot(t.n, pa);
      const d2 = s < 2 && s > -2 ? min(seg(t.ba, pa), seg(t.cb, pb), seg(t.ac, pc)) : dn * dn / t.nn;
      let w0 = 1 / (len(pa) + 1e-4), w1 = 1 / (len(pb) + 1e-4), w2 = 1 / (len(pc) + 1e-4); const ws = w0 + w1 + w2;
      best = smin(best, sqrt(d2) - (t.h[0] * w0 + t.h[1] * w1 + t.h[2] * w2) / ws, 0.004);
    }
    return best;
  };
  const c = verts.reduce((s, v) => add(s, v, 1 / verts.length), [0, 0, 0]), mt = typeof th === 'number' ? th : max(...th);
  return bnd(f, [...c, max(...verts.map((v) => len(vsub(v, c)))) + mt + 0.003]);
}

// ------------------------------------------------------------ grid-culled sculpt
export class Fast extends Sculpt {
  constructor(cell = 0.05, margin = 0.13) { super(); this.cs = cell; this.mg = margin; this.cells = new Map(); this.lk = -1; this.ll = null; }
  list(x, y, z) {
    const c = this.cs, i = floor(x / c), j = floor(y / c), k = floor(z / c), key = (i + 512) + (j + 512) * 1024 + (k + 512) * 1048576;
    if (key === this.lk) return this.ll;
    let l = this.cells.get(key);
    if (!l) {
      const cx = (i + 0.5) * c, cy = (j + 0.5) * c, cz = (k + 0.5) * c, R = c * 0.867 + this.mg;
      l = this.parts.filter((p) => { const b = p.b; if (!b) return true; const dx = (p.sym ? abs(cx) : cx) - b[0], dy = cy - b[1], dz = cz - b[2]; return sqrt(dx * dx + dy * dy + dz * dz) - b[3] - R < p.k; });
      if (!l.some((p) => p.op === 0)) l = []; this.cells.set(key, l);
    }
    this.lk = key; return (this.ll = l);
  }
  d(x, y, z) {
    const l = this.list(x, y, z), mg = this.mg; if (!l.length) return mg;
    let d = 1e9; const ax = abs(x);
    for (let i = 0; i < l.length; i++) {
      const p = l[i], px = p.sym ? ax : x, b = p.b;
      if (b) { const dx = px - b[0], dy = y - b[1], dz = z - b[2], lo = sqrt(dx * dx + dy * dy + dz * dz) - b[3]; if (p.op === 0 ? lo > d + p.k || lo > mg + p.k : p.op === 1 && lo > p.k - d) continue; }
      const e = p.child ? p.child.d(px, y, z) : p.fn(px, y, z);
      d = p.op === 0 ? smin(d, e, p.k) : p.op === 1 ? smax(d, -e, p.k) : smax(d, e, p.k);
    }
    if (this.displace && abs(d) < 0.08) d += this.displace(x, y, z, d);
    return d < mg ? d : mg;
  }
  state(x, y, z, out) { const all = this.parts; this.parts = this.list(x, y, z).filter((p) => { const b = p.b; if (!b || p.op !== 0) return true; return hypot((p.sym ? abs(x) : x) - b[0], y - b[1], z - b[2]) - b[3] < 0.04 + p.k; }); const r = super.state(x, y, z, out); this.parts = all; return r; }
  get bound() { return this._b || (this._b = boundOf(this.parts)); }
}
export function boundOf(parts) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of parts) if (p.op === 0) { if (!p.b) return null; for (const s of p.sym ? [1, -1] : [1]) for (let q = 0; q < 3; q++) { const c = q === 0 ? p.b[0] * s : p.b[q]; lo[q] = min(lo[q], c - p.b[3]); hi[q] = max(hi[q], c + p.b[3]); } }
  return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2];
}
// Rigid (optionally mirrored / scaled) instance of a Sculpt or fn; keeps materials.
export class Placed extends Sculpt {
  constructor(child, m, { mirror = false, scale = 1, bound = null } = {}) {
    super(); this.ch = child; this.m = m; this.mi = mirror ? -1 : 1; this.sc = scale; this.isS = child instanceof Sculpt;
    const b = bound || child.bound; if (b) this.bound = [...ap(m, [b[0] * this.mi * scale, b[1] * scale, b[2] * scale]), b[3] * scale];
  }
  d(x, y, z) { const { r, p } = this.m, s = 1 / this.sc, a = (x - p[0]) * s, b = (y - p[1]) * s, c = (z - p[2]) * s, X = (r[0] * a + r[3] * b + r[6] * c) * this.mi, Y = r[1] * a + r[4] * b + r[7] * c, Z = r[2] * a + r[5] * b + r[8] * c; return (this.isS ? this.ch.d(X, Y, Z) : this.ch(X, Y, Z)) * this.sc; }
  state(x, y, z, out) { const { r, p } = this.m, s = 1 / this.sc, a = (x - p[0]) * s, b = (y - p[1]) * s, c = (z - p[2]) * s; return this.ch.state((r[0] * a + r[3] * b + r[6] * c) * this.mi, r[1] * a + r[4] * b + r[7] * c, r[2] * a + r[5] * b + r[8] * c, out) * this.sc; }
}

// ------------------------------------------------------------ 2D relief canvas (height + id), painted with strokes
export class Relief {
  constructor(u0, v0, u1, v1, res, wrap = false) {
    this.u0 = u0; this.v0 = v0; this.res = res; this.nu = wrap ? Math.round((u1 - u0) / res) : Math.ceil((u1 - u0) / res) + 1; this.nv = Math.ceil((v1 - v0) / res) + 1; this.wrap = wrap;
    const n = this.nu * this.nv; this.H = new Float32Array(n); this.I = new Uint8Array(n); this.D = new Float32Array(n).fill(1e9); this.Sx = new Float32Array(n); this.Q = new Float32Array(n); this.Rr = new Float32Array(n);
  }
  px(i, j) { if (this.wrap) i = ((i % this.nu) + this.nu) % this.nu; else if (i < 0 || i >= this.nu) return -1; return j < 0 || j >= this.nv ? -1 : i + j * this.nu; }
  // prof(s, q, r, inside, L) -> height; inside = distance to stroke edge (m).
  stroke(pts, r, prof, { id = 1, n = 8, gap = 0, mode = 'over', base = 0, clip = null } = {}) {
    const c = pts.length > 2 ? curve(pts, n) : pts, N = c.length, R = typeof r === 'number' ? () => r : typeof r === 'function' ? r : (t) => { const u = t * (r.length - 1), i = min(floor(u), r.length - 2); return mix(r[i], r[i + 1], u - i); };
    const Ls = [0]; for (let i = 1; i < N; i++) Ls.push(Ls[i - 1] + hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); const L = Ls[N - 1] || 1, res = this.res, touched = [];
    for (let i = 0; i < N - 1; i++) {
      const [ax, ay] = c[i], bx = c[i + 1][0] - ax, by = c[i + 1][1] - ay, l2 = bx * bx + by * by || 1e-12, l = sqrt(l2), ra = R(Ls[i] / L), rb = R(Ls[i + 1] / L), pad = max(ra, rb) + gap + res;
      const i0 = floor((min(ax, ax + bx) - pad - this.u0) / res), i1 = Math.ceil((max(ax, ax + bx) + pad - this.u0) / res), j0 = floor((min(ay, ay + by) - pad - this.v0) / res), j1 = Math.ceil((max(ay, ay + by) + pad - this.v0) / res);
      for (let j = j0; j <= j1; j++) for (let a = i0; a <= i1; a++) {
        const k = this.px(a, j); if (k < 0) continue; const px = this.u0 + a * res - ax, py = this.v0 + j * res - ay, h = clamp((px * bx + py * by) / l2), qx = px - bx * h, qy = py - by * h, d = sqrt(qx * qx + qy * qy), rr = ra + (rb - ra) * h, e = d - rr;
        if (e > gap + res) continue; if (this.D[k] === 1e9) touched.push(k); if (e < this.D[k]) { this.D[k] = e; this.Sx[k] = Ls[i] + l * h; this.Q[k] = (px * by - py * bx > 0 ? -d : d); this.Rr[k] = rr; }
      }
    }
    for (const k of touched) {
      const e = this.D[k]; this.D[k] = 1e9; if (clip && !clip(k)) continue;
      if (e < 0) { const v = base + prof(this.Sx[k], this.Q[k], this.Rr[k], -e, L); if (v !== v) continue; if (mode === 'over') { this.H[k] = v; this.I[k] = id; } else if (mode === 'add') { this.H[k] += v; if (id) this.I[k] = id; } else if (v > this.H[k]) { this.H[k] = v; this.I[k] = id; } }
      else if (gap && e < gap) { const f = step(0, 1, e / gap); this.H[k] = min(this.H[k], this.H[k] * f + base * (1 - f) * 0); if (e < gap * 0.6) this.I[k] = 0; }
    }
    return this;
  }
  fill(poly, prof, { id = 1, gap = 0, mode = 'over' } = {}) {
    const P = polygon(poly), us = poly.map((p) => p[0]), vs = poly.map((p) => p[1]), res = this.res;
    const i0 = floor((min(...us) - gap - this.u0) / res), i1 = Math.ceil((max(...us) + gap - this.u0) / res), j0 = floor((min(...vs) - gap - this.v0) / res), j1 = Math.ceil((max(...vs) + gap - this.v0) / res);
    for (let j = j0; j <= j1; j++) for (let a = i0; a <= i1; a++) { const k = this.px(a, j); if (k < 0) continue; const u = this.u0 + a * res, v = this.v0 + j * res, d = P(u, v); if (d < 0) { const h = prof(-d, u, v); if (mode === 'over' || h > this.H[k]) { this.H[k] = h; if (id) this.I[k] = id; } } else if (d < gap) { this.H[k] *= step(0, 1, d / gap); if (d < gap * 0.6) this.I[k] = 0; } }
    return this;
  }
  dot(u, v, r, prof, o) { return this.stroke([[u, v], [u + 1e-5, v]], r, prof, o); }
  each(fn) { for (let j = 0, k = 0; j < this.nv; j++) for (let i = 0; i < this.nu; i++, k++) { const h = fn(this.u0 + i * this.res, this.v0 + j * this.res, this.H[k], this.I[k], k); if (h !== undefined) this.H[k] = h; } return this; }
  blur(n = 1) { const { nu, nv } = this; for (let q = 0; q < n; q++) { const o = this.H.slice(); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const l = this.px(i - 1, j), r = this.px(i + 1, j), k = i + j * nu, u = j ? k - nu : k, d = j < nv - 1 ? k + nu : k; this.H[k] = (o[k] * 4 + o[l < 0 ? k : l] + o[r < 0 ? k : r] + o[u] + o[d]) / 8; } } return this; }
  h(u, v) {
    let a = (u - this.u0) / this.res, b = (v - this.v0) / this.res; if (!this.wrap) a = clamp(a, 0, this.nu - 1.001); b = clamp(b, 0, this.nv - 1.001);
    const i = floor(a), j = floor(b), f = a - i, g = b - j, W = this.nu, i0 = this.wrap ? ((i % W) + W) % W : i, i1 = this.wrap ? (i0 + 1) % W : i + 1, H = this.H, r0 = j * W, r1 = r0 + W;
    return (H[i0 + r0] * (1 - f) + H[i1 + r0] * f) * (1 - g) + (H[i0 + r1] * (1 - f) + H[i1 + r1] * f) * g;
  }
  id(u, v) { let i = Math.round((u - this.u0) / this.res); const j = clamp(Math.round((v - this.v0) / this.res), 0, this.nv - 1); if (this.wrap) i = ((i % this.nu) + this.nu) % this.nu; else i = clamp(i, 0, this.nu - 1); return this.I[i + j * this.nu]; }
}
// Stroke profiles.
export const flat = (h, e = 0.004) => (s, q, r, i) => h * step(0, e, i);
export const round = (h) => (s, q, r, i) => { const t = clamp(1 - i / max(r, 1e-5)); return h * sqrt(max(0, 1 - t * t)); };
export const dome = (h, e) => (i) => h * (1 - Math.exp(-i / e));

// ------------------------------------------------------------ Han ornament
const loc = (u, v, a, s, f = 1) => { const c = cos(a), n = sin(a); return ([x, y]) => [u + (x * c - y * f * n) * s, v + (x * n + y * f * c) * s]; };
// Comma-shaped cloud curl: spiral head that unrolls into a tapering tail.
export function curl(R, u, v, ang, s, f, prof, o = {}) {
  const P = loc(u, v, ang, s, f), pts = [], turns = o.turns || 1.55, tail = o.tail || 1.6;
  for (let i = 0; i <= 14; i++) { const t = i / 14, a = -PI / 2 - (1 - t) * turns * 2 * PI, r = 0.07 + 0.36 * t ** 1.25; pts.push([cos(a) * r, sin(a) * r + 0.0]); }
  pts.push([0.35 * tail, -0.42 + 0.02], [0.75 * tail, -0.28], [1.05 * tail, -0.02], [1.35 * tail, 0.12]);
  return R.stroke(pts.map(P), (t) => s * (t < 0.06 ? 0.09 : (0.07 + 0.045 * sin(PI * clamp(t * 1.25))) * (t > 0.62 ? 1 - (t - 0.62) / 0.4 : 1) + 0.006), prof, { n: 3, ...o });
}
// Dragon in profile on a relief canvas. pts run from neck to tail; w = half width of the body.
export function dragon2D(R, pts, w, { hs = 0.0025, id = 1, id2 = 2, legs = [0.2, 0.62], f = 1, gap = 0.01, head = 1, mane = true, scale = 1, edge = 0, claws = 1 } = {}) {
  const c = curve(pts, 10), N = c.length, at = (t) => { const x = clamp(t) * (N - 1), i = min(floor(x), N - 2), g = x - i, a = c[i], b = c[i + 1], d = nrm([b[0] - a[0], b[1] - a[1], 0]); return { p: [mix(a[0], b[0], g), mix(a[1], b[1], g)], a: atan2(d[1], d[0]) }; };
  const wid = (t) => w * (0.72 + 0.5 * sin(PI * clamp(t * 1.15 + 0.06))) * (t > 0.7 ? 1 - ((t - 0.7) / 0.3) ** 1.3 * 0.86 : 1), sl = w * 0.62 * scale, e = edge || hs * 1.6;
  // Far legs first, then dorsal fins, body, near legs.
  const leg = (t, side, near) => {
    const { p, a } = at(t), P = loc(p[0], p[1], a, w, side), H = hs * (near ? 1.05 : 0.6);
    R.stroke([[0, 0.3], [-0.6, 1.9], [0.7, 3.0]].map(P), [w * 0.62, w * 0.5, w * 0.3], round(H), { id, gap }); R.stroke([[0.7, 3.0], [1.1, 3.5], [1.3, 3.9]].map(P), w * 0.3, round(H), { id });
    if (claws) for (const [x, y, z] of [[2.9, 4.0, 0.3], [2.6, 4.9, 0.5], [1.6, 5.4, 0.4], [-0.1, 4.6, -0.2]]) R.stroke([[1.2, 3.8], [mix(1.2, x, 0.6), mix(3.8, y, 0.75)], [x, y - 0.35 + z * 0.1]].map(P), [w * 0.26, w * 0.2, w * 0.04], round(H), { id });
    R.stroke([[-0.5, 1.8], [-1.6, 2.3], [-2.4, 1.7]].map(P), [w * 0.25, w * 0.16, 0.001], round(H * 0.8), { id: id2 }); // leg flame
  };
  legs.forEach((t, i) => leg(t + 0.045, i % 2 ? f : -f, false));
  for (let i = 1; i < 26; i++) { const t = 0.02 + i / 26 * 0.88, { p, a } = at(t), P = loc(p[0], p[1], a, wid(t), -f); R.stroke([[0, 0.7], [0.5, 1.25], [1.25, 1.55]].map(P), [wid(t) * 0.34, wid(t) * 0.24, 0.0005], round(hs * 0.7), { id: id2 }); }
  const L = R; L.stroke(pts, wid, (s, q, r, i) => {
    const y = q / r * f, round_ = sqrt(max(0, 1 - y * y)), belly = step(0.28, 0.42, y); // belly plates vs overlapping scales
    const row = floor(y * 3.2 + 9), sx = s / sl + (row & 1) * 0.5, fx = sx - floor(sx), fy = y * 3.2 + 9 - row, sc = clamp(1 - hypot((fx - 0.55) * 1.35, (fy - 0.5) * 1.1) * 1.35), pl = abs(((s / (sl * 0.8)) % 1) - 0.5) * 2;
    return hs * (round_ * (0.86 + 0.14 * mix(0, 1, step(0, e, i)))) * step(0, e * 0.8, i) - hs * 0.2 * mix(1 - step(0, 0.5, sc), step(0.6, 1, pl), belly);
  }, { id, gap, n: 10 });
  legs.forEach((t, i) => leg(t, i % 2 ? -f : f, true));
  { const { p, a } = at(1), P = loc(p[0], p[1], a, w, f); for (const [x, y] of [[3.4, 1.8], [4.2, 0.2], [3.2, -1.5]]) R.stroke([[-0.4, 0], [x * 0.5, y * 0.9], [x, y * 0.7]].map(P), [w * 0.2, w * 0.36, 0.001], round(hs * 0.8), { id: id2 }); }
  if (!head) return;
  const { p, a } = at(0), k = w * 2.5 * head, P = loc(p[0], p[1], a + PI, k, -f), pf = (q) => q.map(P), g2 = gap * 0.8;
  if (mane) for (const [x, y, z, u] of [[-0.9, 0.75, -1.7, 0.55], [-1.0, 0.4, -1.95, 0.1], [-0.95, -0.1, -1.7, -0.5], [-0.7, -0.45, -1.2, -0.95]]) R.stroke(pf([[-0.1, y * 0.3], [x * 0.7, y], [z, u], [z - 0.35, u + 0.2]]), [k * 0.12, k * 0.11, k * 0.06, 0.0008], round(hs * 0.8), { id: id2, gap: g2 * 0.5 });
  R.stroke(pf([[-0.05, 0.25], [-0.45, 0.62], [-0.95, 0.72], [-1.35, 1.02]]), [k * 0.09, k * 0.075, k * 0.055, 0.001], round(hs * 1.2), { id, gap: g2 }); R.stroke(pf([[-0.55, 0.66], [-0.75, 0.95], [-0.72, 1.15]]), [k * 0.05, k * 0.035, 0.001], round(hs), { id });
  R.fill(pf([[-0.45, -0.1], [0.1, -0.1], [0.55, -0.24], [0.8, -0.12], [0.86, -0.22], [0.72, -0.42], [0.3, -0.46], [-0.1, -0.4], [-0.45, -0.3]]), dome(hs * 0.95, k * 0.05), { id, gap: g2 });
  R.fill(pf([[-0.55, -0.3], [-0.6, 0.25], [-0.2, 0.42], [0.08, 0.4], [0.25, 0.22], [0.6, 0.22], [0.78, 0.36], [1.0, 0.3], [1.06, 0.12], [0.98, -0.02], [0.75, 0.0], [0.4, 0.02], [0.12, -0.06], [-0.1, -0.12], [-0.25, -0.35]]), dome(hs * 1.35, k * 0.07), { id, gap: g2 * 0.6 });
  R.stroke(pf([[-0.15, 0.36], [0.08, 0.34], [0.3, 0.2]]), [k * 0.05, k * 0.07, k * 0.02], round(hs * 1.9), { id, mode: 'max' });
  R.dot(...P([0.06, 0.2]), k * 0.115, (s, q, r, i) => hs * 0.5, { id: 0 }); R.dot(...P([0.06, 0.2]), k * 0.08, round(hs * 1.7), { id: id2 }); R.dot(...P([0.88, 0.2]), k * 0.05, () => hs * 0.6, { id: 0 });
  for (const [x, y, d] of [[0.82, 0.0, -0.2], [0.55, 0.02, -0.12], [0.35, 0.0, -0.1], [0.68, -0.16, 0.13], [0.48, -0.2, 0.1]]) R.stroke(pf([[x, y], [x - 0.02, y + d]]), [k * 0.045, 0.0008], round(hs * 1.1), { id });
  R.stroke(pf([[0.05, -0.12], [0.5, -0.1], [0.95, -0.2], [1.2, -0.05]]), [k * 0.05, k * 0.06, k * 0.04, 0.001], round(hs * 0.8), { id: id2, mode: 'max' }); // tongue
  R.stroke(pf([[0.92, 0.26], [1.25, 0.55], [1.1, 0.95], [1.5, 1.15]]), [k * 0.045, k * 0.035, k * 0.025, 0.0006], round(hs), { id: id2 }); // whisker
  R.stroke(pf([[0.3, -0.42], [0.25, -0.75], [0.5, -0.95]]), [k * 0.09, k * 0.06, 0.001], round(hs * 0.8), { id: id2 }); // beard
}
export { loc };
// Scatter cloud curls into the empty space of a canvas, large to small, never overlapping what is there.
export function fillCurls(R, rnd, [u0, v0, u1, v1], sizes, ids, h, { gap = 0.008, dir = null, tries = 500, prof = null, sub = true } = {}) {
  let n = 0;
  for (const [s, count] of sizes) for (let t = 0, c = 0; t < tries && c < count; t++) {
    const u = mix(u0, u1, rnd()), v = mix(v0, v1, rnd()), a = (dir ? dir(u, v) : (rnd() < 0.5 ? 0 : PI)) + (rnd() - 0.5) * 1.1, f = rnd() < 0.5 ? 1 : -1, tail = 1.1 + rnd() * 0.9, P = loc(u, v, a, s, f), g = gap / s;
    let ok = true; const T0 = [];
    for (let q = 0; q < 14; q++) { const an = q / 14 * PI * 2; T0.push([cos(an) * (0.45 + g), sin(an) * (0.45 + g)], [cos(an) * 0.2, sin(an) * 0.2]); }
    for (let q = 0; q <= 5; q++) { const x = q / 5 * 1.35 * tail, y = q < 1 ? -0.42 : -0.42 + 0.54 * (q / 5) ** 1.6; T0.push([x, y - 0.12 - g], [x, y + 0.12 + g], [x, y]); }
    for (const p of T0) { const [a1, b1] = P(p); if (a1 < u0 || a1 > u1 || b1 < v0 || b1 > v1) { ok = false; break; } const k = R.px(Math.round((a1 - R.u0) / R.res), Math.round((b1 - R.v0) / R.res)); if (k < 0 || R.I[k] || R.H[k] > 1e-4) { ok = false; break; } }
    if (!ok) continue; const id = ids[floor(rnd() * ids.length)];
    curl(R, u, v, a, s, f, prof || flat(h, 0.003), { id, gap: 0.004, tail });
    if (sub && s > 0.07) { const w = P([0.75 * tail, -0.28]); curl(R, w[0], w[1], a + PI * 0.9 * 0, s * 0.42, -f, prof || flat(h, 0.003), { id, tail: 0.7 }); }
    c++; n++;
  }
  return n;
}
