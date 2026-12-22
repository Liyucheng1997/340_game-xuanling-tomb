import { parentPort, workerData } from 'node:worker_threads';
import { clamp, hypot, sqrt, abs, PI } from './sdf.mjs';
const mod = await import(workerData.url);
const model = mod.default(workerData.variant), S = model.sculpt, vx = workerData.voxel, N = 16, [ox, oy, oz] = model.min;
const NX = 1 << 13;
const cellId = (i, j, k) => i + j * NX + k * NX * NX;
const DIRS = []; { const g = PI * (3 - sqrt(5)); for (let i = 0; i < 20; i++) { const z = 1 - (i + 0.5) / 20 * 0.92, r = sqrt(1 - z * z); DIRS.push([Math.cos(i * g) * r, Math.sin(i * g) * r, z]); } }
function gradient(x, y, z, e) {
  const a = S.d(x + e, y - e, z - e), b = S.d(x - e, y - e, z + e), c = S.d(x - e, y + e, z - e), d = S.d(x + e, y + e, z + e);
  let nx = a - b - c + d, ny = -a - b + c + d, nz = -a + b - c + d; const l = hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l, l / (4 * e)];
}
function block(bi, bj, bk, out) {
  const h = N * vx, cx = ox + (bi + 0.5) * h, cy = oy + (bj + 0.5) * h, cz = oz + (bk + 0.5) * h;
  if (abs(S.d(cx, cy, cz)) > h * 0.8661 * (model.lipschitz || 1.5) + vx * 2) return;
  const M = N + 1, v = new Float32Array(M * M * M); let neg = 0;
  for (let k = 0, q = 0; k < M; k++) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++, q++) { const d = S.d(ox + (bi * N + i) * vx, oy + (bj * N + j) * vx, oz + (bk * N + k) * vx); v[q] = d; if (d < 0) neg++; }
  if (!neg || neg === v.length) return;
  const at = (i, j, k) => v[i + j * M + k * M * M];
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let mask = 0; for (let c = 0; c < 8; c++) if (at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2)) < 0) mask |= 1 << c;
    const gi = bi * N + i, gj = bj * N + j, gk = bk * N + k;
    if (mask !== 0 && mask !== 255) {
      let sx = 0, sy = 0, sz = 0, n = 0;
      for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) {
        if (c & (1 << ax)) continue; const c2 = c | (1 << ax);
        if (((mask >> c) & 1) === ((mask >> c2) & 1)) continue;
        const i0 = c & 1, j0 = (c >> 1) & 1, k0 = c >> 2, d0 = at(i + i0, j + j0, k + k0), d1 = at(i + (c2 & 1), j + ((c2 >> 1) & 1), k + (c2 >> 2)), t = d0 / (d0 - d1);
        sx += i0 + (ax === 0 ? t : 0); sy += j0 + (ax === 1 ? t : 0); sz += k0 + (ax === 2 ? t : 0); n++;
      }
      let x = ox + (gi + sx / n) * vx, y = oy + (gj + sy / n) * vx, z = oz + (gk + sz / n) * vx;
      for (let it = 0; it < 2; it++) { const d = S.d(x, y, z), g = gradient(x, y, z, vx * 0.3), s = clamp(d / Math.max(g[3], 0.5), -vx * 0.6, vx * 0.6); x -= g[0] * s; y -= g[1] * s; z -= g[2] * s; }
      const g = gradient(x, y, z, vx * 0.5);
      out.id.push(cellId(gi, gj, gk)); out.pos.push(x, y, z); out.nor.push(g[0], g[1], g[2]);
    }
    // Quads for the three edges leaving grid point (i,j,k).
    const s0 = at(i, j, k) < 0;
    for (let ax = 0; ax < 3; ax++) {
      const s1 = at(i + (ax === 0), j + (ax === 1), k + (ax === 2)) < 0;
      if (s0 === s1) continue;
      const u = (ax + 1) % 3, w = (ax + 2) % 3, q = [];
      for (const [a, b] of [[0, 0], [-1, 0], [-1, -1], [0, -1]]) { const o = [gi, gj, gk]; o[u] += a; o[w] += b; q.push(o[0] < 0 || o[1] < 0 || o[2] < 0 ? -1 : cellId(...o)); }
      if (!s0) q.reverse();
      out.quad.push(...q);
    }
  }
}
// Final per-vertex bake: normal, ambient occlusion, cavity, colour and skin weights.
function shade(P) {
  const n = P.length / 3, nor = new Float32Array(n * 3), col = new Uint8Array(n * 4), aux = new Uint8Array(n * 4), rigged = !!model.bones;
  const si = rigged ? new Uint8Array(n * 4) : null, sw = rigged ? new Uint8Array(n * 4) : null, R = model.aoRadius || 0.25;
  const bi = rigged ? Object.fromEntries(model.bones.map((b, i) => [b.name, i])) : null;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], g = gradient(x, y, z, vx * 0.6), [a, b, c] = g;
    nor.set([a, b, c], i * 3);
    // Tangent frame and hemisphere AO by short sphere tracing.
    const s = c >= 0 ? 1 : -1, q = -1 / (s + c), w = a * b * q, t1 = [1 + s * a * a * q, s * w, -s * a], t2 = [w, s + b * b * q, -b];
    let occ = 0;
    for (const [u, v, e] of DIRS) {
      const dx = t1[0] * u + t2[0] * v + a * e, dy = t1[1] * u + t2[1] * v + b * e, dz = t1[2] * u + t2[2] * v + c * e; let t = vx * 1.5, hit = 0;
      for (let st = 0; st < 10 && t < R; st++) { const d = S.d(x + dx * t, y + dy * t, z + dz * t); if (d < vx * 0.25) { hit = 1 - t / R; break; } t += Math.max(d, vx); }
      occ += hit;
    }
    const ao = clamp(1 - occ / DIRS.length * 1.25), e1 = model.cavity || 0.012;
    // Cavity: >0 convex edge, <0 crevice.
    const cav = clamp((S.d(x + a * e1, y + b * e1, z + c * e1) - e1) / e1 * -6 + (S.d(x - a * e1, y - b * e1, z - c * e1) + e1) / e1 * 6, -1, 1) * -1;
    const st = { c: null }; S.state(x, y, z, st);
    st.c ||= [0.5, 0.5, 0.5]; st.r ??= 0.8; st.m ??= 0; st.d ??= 2; st.e ??= 0;
    if (S.paint) S.paint(st, x, y, z, a, b, c, ao, cav);
    for (let k = 0; k < 3; k++) col[i * 4 + k] = clamp(st.c[k]) * 255; col[i * 4 + 3] = clamp(st.r) * 255;
    aux[i * 4] = ao * 255; aux[i * 4 + 1] = clamp(st.m) * 255; aux[i * 4 + 2] = Math.round(st.d) * 85; aux[i * 4 + 3] = clamp(st.e) * 255;
    if (rigged) {
      const cand = []; const src = st.w || { [model.bones[0].name]: 1 };
      for (const name in src) { const id = bi[name]; if (id === undefined || src[name] < 0.01) continue; const B = model.bones[id], p0 = B.pos, p1 = B.end || B.pos; const vx_ = p1[0] - p0[0], vy = p1[1] - p0[1], vz = p1[2] - p0[2], hh = clamp(((x - p0[0]) * vx_ + (y - p0[1]) * vy + (z - p0[2]) * vz) / (vx_ * vx_ + vy * vy + vz * vz || 1e-9)); const dd = hypot(x - p0[0] - vx_ * hh, y - p0[1] - vy * hh, z - p0[2] - vz * hh); cand.push([id, src[name] / Math.pow(dd + 0.01, B.fall || 5)]); }
      cand.sort((p, q2) => q2[1] - p[1]); cand.length = Math.min(4, cand.length); const tot = cand.reduce((p, q2) => p + q2[1], 0) || 1; let left = 255;
      cand.forEach(([id, ww], k) => { si[i * 4 + k] = id; const v = k === cand.length - 1 ? left : Math.min(left, Math.round(ww / tot * 255)); sw[i * 4 + k] = v; left -= v; });
    }
  }
  return { nor, col, aux, si, sw };
}
parentPort.on('message', (msg) => {
  if (msg.type === 'mesh') { const out = { id: [], pos: [], nor: [], quad: [] }; for (const b of msg.blocks) block(b[0], b[1], b[2], out); parentPort.postMessage({ id: new Float64Array(out.id), pos: new Float32Array(out.pos), nor: new Float32Array(out.nor), quad: new Float64Array(out.quad) }); }
  else parentPort.postMessage(shade(msg.pos));
});
parentPort.postMessage('ready');
