// Drops bones one by one onto a height map so that piles rest believably.
import { clamp, max, min, abs, sqrt, hypot, sin, cos, TAU, PI, floor } from '../sdf.mjs';
import { Fast, Placed, M, aim, rot, mul, mulR, nrm, vsub } from './_rem_lib.mjs';
import { femur, tibia, humerus, ulna, radius, scapula, pelvis, vertebra, rib, ribPts, skullTop, jaw, FEM, TIB, HUM, ULN, SPINE } from './_rem_bones.mjs';
export class Pile {
  constructor(S, ground, R = 0.8, rnd) { this.S = S; this.n = Math.ceil(R / 0.005) + 1; this.R = R; this.H = new Float32Array((this.n * 2 + 1) ** 2); this.w = this.n * 2 + 1; this.r = rnd; for (let j = 0; j < this.w; j++) for (let i = 0; i < this.w; i++) this.H[i + j * this.w] = ground((i - this.n) * 0.01, (j - this.n) * 0.01); }
  at(x, z) { return this.H[clamp(Math.round(x / 0.01) + this.n, 0, this.w - 1) + clamp(Math.round(z / 0.01) + this.n, 0, this.w - 1) * this.w]; }
  raise(x, z, r, y) { const k = Math.ceil(r / 0.01); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const d = hypot(i, j) * 0.01; if (d > r) continue; const a = clamp(Math.round(x / 0.01) + this.n + i, 0, this.w - 1) + clamp(Math.round(z / 0.01) + this.n + j, 0, this.w - 1) * this.w; this.H[a] = max(this.H[a], y + sqrt(max(0, r * r - d * d)) * 0.9); } }
  restSphere(x, z, r, s = 0.9) { let y = 0; const k = Math.ceil(r / 0.01); for (let j = -k; j <= k; j += 2) for (let i = -k; i <= k; i += 2) { const d = hypot(i, j) * 0.01; if (d < r * s) y = max(y, this.at(x + i * 0.01, z + j * 0.01) + sqrt(r * r - d * d) - 0.004); } return y; }
  // Long bone centred near x,z along angle a: rests on the hull edge that carries its midpoint; the lowest of several tries wins.
  long(bone, dl, r, x0, z0, a0, sink = 0.008, tries = 14) {
    const L = hypot(...dl), N = 24; let best = null;
    for (let q = 0; q < tries; q++) {
      const x = x0 + (q ? (this.r() - 0.5) * 0.16 : 0), z = z0 + (q ? (this.r() - 0.5) * 0.16 : 0), a = a0 + (q ? (this.r() - 0.5) * 1.6 : 0), dx = cos(a), dz = sin(a), P = [];
      for (let i = 0; i <= N; i++) { const t = (i / N - 0.5) * L; let h = 0; for (const o of [-r * 0.7, 0, r * 0.7]) h = max(h, this.at(x + dx * t - dz * o, z + dz * t + dx * o) - (o ? r * 0.35 : 0)); P.push([t, h + r - sink]); }
      let b = null; for (let i = 0; i <= N; i++) for (let j = i + 1; j <= N; j++) { const [t0, h0] = P[i], [t1, h1] = P[j]; if (t0 > 0 || t1 < 0) continue; const m = (h1 - h0) / (t1 - t0); if (abs(m) > 0.55) continue; const y = h0 - m * t0; if (P.every(([t, h]) => h <= y + m * t + 1e-4) && (!b || y < b[0])) b = [y, m]; }
      if (!b) continue; const gap = P.reduce((s, [t, h]) => s + (b[0] + b[1] * t - h), 0) / N, cost = b[0] + gap * 1.2 + max(0, hypot(x, z) - 0.33) * 0.4; if (!best || cost < best.cost) best = { cost, b, x, z, dx, dz };
    }
    if (!best) return; const { b, x, z, dx, dz } = best, p0 = [x - dx * L / 2, b[0] - b[1] * L / 2, z - dz * L / 2], d = nrm([dx, b[1], dz]), f = nrm([-dz * cos(this.r() * TAU), 0.3 + this.r(), dx * cos(this.r() * TAU)]);
    for (let i = 0; i <= 40; i++) { const t = i / 40; this.raise(p0[0] + dx * L * t, p0[2] + dz * L * t, r, p0[1] + d[1] * L * t); }
    this.put(bone, aim(p0, d, f, dl), { mirror: false }); return p0;
  }
  put(b, m, o) { const q = new Placed(b, m, o); this.S.add(q, { b: q.bound, k: 0.0008 }); return q; }
  ball(bone, r, x, z, R, c = [0, 0, 0], squash = 1, sink = 0.004) { let y = 9; { const x0 = x, z0 = z; for (let q = 0; q < 12; q++) { const a = x0 + (q ? (this.r() - 0.5) * 0.12 : 0), b = z0 + (q ? (this.r() - 0.5) * 0.12 : 0), h = this.restSphere(a, b, r); if (h < y) { y = h; x = a; z = b; } } y -= sink; } const o = [R[0] * c[0] + R[1] * c[1] + R[2] * c[2], R[3] * c[0] + R[4] * c[1] + R[5] * c[2], R[6] * c[0] + R[7] * c[1] + R[8] * c[2]]; this.raise(x, z, r * 0.92, y * squash); const m = M([x - o[0], y - o[1], z - o[2]], R); this.put(bone, m); return m; }
  flat(bone, r, th, x, z, R, c = [0, 0, 0]) { { const x0 = x, z0 = z; let lo = 9; for (let q = 0; q < 8; q++) { const a = x0 + (q ? (this.r() - 0.5) * 0.14 : 0), b = z0 + (q ? (this.r() - 0.5) * 0.14 : 0); let m = 0; for (let i = 0; i < 12; i++) { const t = i * 2.4, d = r * sqrt(i / 12); m = max(m, this.at(a + cos(t) * d, b + sin(t) * d)); } if (m < lo) { lo = m; x = a; z = b; } } } let y = 0, n = 0, s = 0; for (let q = 0; q < 24; q++) { const a = q * 2.4, d = r * sqrt(q / 24), h = this.at(x + cos(a) * d, z + sin(a) * d); y = max(y, h); s += h; n++; } y = y * 0.42 + s / n * 0.58 + th * 0.4; for (let q = 0; q < 16; q++) { const a = q * 2.4, d = r * sqrt(q / 16) * 0.85; this.raise(x + cos(a) * d, z + sin(a) * d, 0.012, y + th * 0.3); } const o = [R[0] * c[0] + R[1] * c[1] + R[2] * c[2], R[3] * c[0] + R[4] * c[1] + R[5] * c[2], R[6] * c[0] + R[7] * c[1] + R[8] * c[2]]; this.put(bone, M([x - o[0], y - o[1], z - o[2]], R)); }
}
export const SET = { femur: [femur, FEM, 0.021], tibia: [tibia, TIB, 0.02], humerus: [humerus, HUM, 0.019], ulna: [ulna, ULN, 0.01], radius: [radius, ULN, 0.012] };
