// Rotted cloth, armour scraps, arrows and the shared ageing paint for remains.
import { Sculpt, mat, mixMat, clamp, step, mix, abs, min, max, sin, cos, sqrt, PI, TAU, smin, smax, hypot, fbm, noise, ridged, floor, rng } from '../sdf.mjs';
import { STAIN } from './_skull.mjs';
import { Fast, Placed, E, Bx, T, shaft, plate, M, ap, mul, rot, aim, add, vsub, nrm, cross, lerp3, rv, len } from './_rem_lib.mjs';
export const HEMP = mat(0x4b4234, 0.95, 0, 1), RED = mat(0x431c16, 0.93, 0, 1), INK = mat(0x2e3236, 0.93, 0, 1), IRON = mat(0x6a4027, 0.8, 0.3, 3), BRONZE = mat(0x3f5a48, 0.75, 0.35, 3), OLDWOOD = mat(0x3c2b1d, 0.9, 0, 2);

// Smooth support surface made of tapered capsules (plus optional floor / wall).
export function hull(caps, { k = 0.045, floorY = null, wall = null, squash = null } = {}) {
  const C = caps.map(([a, b, ra, rb = ra]) => { const d = vsub(b, a); return [...a, ...d, d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, ra, rb - ra]; });
  return (x, y, z) => {
    let d = 1e9; for (const c of C) { const px = x - c[0], py = y - c[1], pz = z - c[2]; let h = (px * c[3] + py * c[4] + pz * c[5]) / c[6]; h = h < 0 ? 0 : h > 1 ? 1 : h; const qx = px - c[3] * h, qy = py - c[4] * h, qz = pz - c[5] * h; d = smin(d, sqrt(qx * qx + qy * qy + qz * qz) - c[7] - c[8] * h, k); }
    if (floorY !== null) d = smin(d, y - floorY, k); if (wall !== null) d = smin(d, wall - z, k); return d;
  };
}
// A sheet lying on a support surface, torn by noise. region(x,y,z) < 0 inside (metres).
export function sheet(S, { h, off = 0.004, th = 0.0027, region, holes = 0.12, tear = 0.05, fold = [0.008, 9, 9, 9], mt = HEMP, b = null, seed = 0, k = 0.0015 }) {
  const [amp, fx, fy, fz] = fold;
  S.add((x, y, z) => {
    let d = h(x, y, z) - off; if (abs(d) > 0.05) return abs(d) - 0.035;
    const w = noise(x * 5 + seed, y * 5, z * 5) * 0.8, f = ridged(x * fx + w + seed, y * fy + w, z * fz, 2) - 0.72; const lo = mix(0.3, 1, step(0.012, 0.07, y)); d -= lo * amp * f * 2.2 + lo * amp * 0.12 * noise(x * 30, y * 30, z * 30 + seed);
    let m = region(x, y, z) + tear * fbm(x * 9 + seed, y * 9, z * 9, 2) * 2.0 + 0.006 * noise(x * 55, y * 55, z * 55);
    const n = fbm(x * 6 + 5 + seed, y * 6, z * 6, 2) + 0.12 * noise(x * 28, y * 28, z * 28); m = smax(m, (n - holes) * 0.11, 0.004); // holes
    return smax(abs(d) - th, m, 0.002) * 0.8;
  }, { k, mat: mt, b });
}
const roughCap = (a, b, ra, rb) => [a, b, ra, rb];
export function arrow(S, tip, dir, L, { snapped = false, fl = true } = {}) {
  const d = nrm(dir), e = add(tip, d, L), A = new Fast(0.04, 0.13), w = 0.0046;
  A.add(T([tip, add(lerp3(tip, e, 0.5), [0.003, 0, 0.002]), e], w, { n: 4 }), { mat: OLDWOOD });
  const s = nrm(cross(d, [0.3, 0.9, 0.2])), t = cross(d, s);
  if (fl && !snapped) for (let i = 0; i < 3; i++) { const a = i * TAU / 3, q = add([s[0] * cos(a), s[1] * cos(a), s[2] * cos(a)], t, sin(a)), p0 = add(tip, d, L - 0.03), p1 = add(tip, d, L - 0.125); A.add(plate([p0, p1, add(add(p1, q, 0.0155), d, 0.03), add(add(p0, q, 0.0165), d, -0.012)], [[0, 1, 2], [0, 2, 3]], 0.0013 + 0.0004), { mat: mat(0x39332a, 0.95, 0, 1), k: 0.001 }); }
  if (snapped) for (let i = 0; i < 4; i++) A.add(shaft(e, add(add(e, d, 0.012 + 0.009 * (i % 3)), s, 0.003 * (i - 1.5)), 0.0028, 0.0018, 0.0008), { mat: OLDWOOD, k: 0.002 });
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3, q = add([s[0] * cos(a), s[1] * cos(a), s[2] * cos(a)], t, sin(a)); A.add(plate([add(tip, d, -0.045), add(tip, d, 0.012), add(add(tip, d, 0.008), q, 0.0125)], [[0, 1, 2]], [0.0008, 0.0022, 0.0014]), { mat: BRONZE, k: 0.002 }); }
  S.add(A, { b: A.bound });
}
// Lamellar armour (zhajia): overlapping iron plates riding on a support surface. uv(x,y,z) -> [across, along] in metres.
export function lamellar(S, { h, uv, region, off = 0.006, pw = 0.034, ph = 0.044, miss = 0.25, b, seed = 1 }) {
  const hash = (i, j) => { const v = sin(i * 127.1 + j * 311.7 + seed * 17.3) * 43758.5453; return v - floor(v); };
  S.add((x, y, z) => {
    const d0 = h(x, y, z) - off; if (abs(d0) > 0.045) return abs(d0) - 0.03; const [u, v] = uv(x, y, z); let best = 0.03;
    const r0 = floor(v / ph); for (let r = r0 - 1; r <= r0 + 1; r++) { const s = (r & 1) * 0.5, c0 = floor(u / pw + s); for (let c = c0 - 1; c <= c0 + 1; c++) {
      const H = hash(r, c), cu = (c + 0.5 - s) * pw, cv = (r + 0.5) * ph; if (H < miss) continue; const [px, py, pz] = [cu, cv, 0], reg = region(cu, cv); if (reg + 0.03 * (hash(c, r + 9) - 0.5) > 0) continue;
      const a = (hash(r + 3, c) - 0.5) * (H > 0.85 ? 0.7 : 0.12), du0 = u - px, dv0 = v - py - (H > 0.85 ? 0.01 : 0), du = du0 * cos(a) + dv0 * sin(a), dv = dv0 * cos(a) - du0 * sin(a), hw = pw * 0.54, hh = ph * 0.68;
      const lift = 0.0032 * (dv / hh) + 0.0024 * (du / hw) + (hash(c, r) - 0.5) * 0.002 + 0.0035 * (1 - (du / hw) ** 2) * 0.5, n = d0 - lift - 0.004;
      const rr = 0.009, qx = abs(du) - hw + rr, qy = abs(dv) - hh + rr, e = hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - rr + 0.004 * noise(u * 90, v * 90, r) * (H > 0.5 ? 1.6 : 0.6);
      let q = smax(abs(n) - 0.0021, e, 0.0012); for (const [hx, hy] of [[0.45, 0.62], [-0.45, 0.62], [0, -0.55]]) q = max(q, 0.0022 - hypot(du - hx * hw, dv - hy * hh)); best = min(best, q);
    } }
    return best * 0.75;
  }, { mat: IRON, b, k: 0.001 });
}
export function drape(S, J, v) {
  const Vp = (i) => J.V[i].p, fr = (i, q) => add(Vp(i), rv(J.V[i].r, q)); // point in vertebra frame
  if (v === 'lying' || v === 'armor') {
    const caps = [[fr(12, [0.05, 0, -0.06]), fr(7, [0.055, 0, -0.055]), 0.095], [fr(12, [-0.05, 0, -0.06]), fr(7, [-0.055, 0, -0.055]), 0.095], [fr(5, [0.03, 0, -0.03]), fr(1, [0.03, 0, -0.02]), 0.055], [fr(5, [-0.03, 0, -0.03]), fr(1, [-0.03, 0, -0.02]), 0.055], [[-0.1, 0.09, 0.0], [0.1, 0.09, 0.0], 0.075], [J.legR.hip, J.legR.kn, 0.045, 0.036], [J.legL.hip, J.legL.kn, 0.045, 0.036], [J.legR.kn, J.legR.an, 0.034, 0.03], [J.legL.kn, J.legL.an, 0.034, 0.03]];
    const h = hull(caps, { k: 0.05, floorY: 0.0 });
    if (v === 'lying') {
      sheet(S, { h, off: 0.006, mt: RED, seed: 3, holes: 0.2, tear: 0.07, fold: [0.009, 13, 8, 3.2], b: [0.0, 0.08, 0.2, 0.62], region: (x, y, z) => max(abs(x + 0.06 - 0.1 * sin(z * 5)) - 0.17 - 0.08 * step(0.1, 0.4, z), -0.05 - z + x * 0.5, z - 0.4 - x * 0.6) });
      sheet(S, { h, off: 0.005, mt: RED, seed: 11, holes: 0.12, tear: 0.05, fold: [0.007, 9, 9, 9], b: [0.15, 0.1, -0.45, 0.3], region: (x, y, z) => hypot((x - 0.2), (z + 0.4)) - 0.1 });
      const sl = hull([[J.armR.sh, J.armR.el, 0.03, 0.026], [J.armR.el, J.armR.wr, 0.026, 0.022]], { k: 0.03, floorY: 0 }); sheet(S, { h: sl, off: 0.004, mt: RED, seed: 17, holes: 0.12, tear: 0.05, fold: [0.006, 12, 12, 14], b: [...lerp3(J.armR.sh, J.armR.wr, 0.5), 0.34], region: (x, y, z) => { const c = lerp3(J.armR.sh, J.armR.wr, 0.55); return max(abs(z - c[2]) - 0.13, hypot(x - c[0], y - 0.03) - 0.1); } });
      S.add(T([[-0.05, 0.158, 0.02], [0.0, 0.176, 0.024], [0.035, 0.172, 0.022], [0.05, 0.16, 0.02]], [0.0045, 0.0065, 0.005, 0.004]), { k: 0.002, mat: BRONZE }).add(E(-0.05, 0.158, 0.02, 0.011, 0.007, 0.011), { k: 0.004, mat: BRONZE }); // belt hook
    } else {
      const uv = (x, y, z) => [x + (x > 0 ? 1 : -1) * max(0, 0.12 - y) * 0.9, z];
      sheet(S, { h, off: 0.001, mt: HEMP, seed: 23, holes: 0.1, tear: 0.06, fold: [0.007, 12, 8, 4], b: [0, 0.08, 0.1, 0.5], region: (x, y, z) => max(abs(x) - 0.17, -0.08 - z, z - 0.4 - x * 0.5) });
      lamellar(S, { h, uv, off: 0.008, miss: 0.3, b: [0, 0.1, -0.24, 0.42], region: (u, w) => max(abs(u + 0.02) - 0.2 + 0.05 * sin(w * 20), -0.5 - w, w - 0.02 - 0.05 * sin(u * 22)) + (hypot(u - 0.07, w + 0.2) < 0.085 ? 0.1 : 0) });
      lamellar(S, { h, uv, off: 0.007, pw: 0.04, ph: 0.05, miss: 0.35, seed: 4, b: [0, 0.08, 0.22, 0.36], region: (u, w) => max(abs(abs(u) - 0.1) - 0.075, 0.07 - w, w - 0.34) });
      const sh = hull([[J.armL.sh, J.armL.el, 0.045, 0.034]], { k: 0.03, floorY: 0 }); lamellar(S, { h: sh, uv, off: 0.006, pw: 0.036, ph: 0.04, miss: 0.15, seed: 8, b: [...lerp3(J.armL.sh, J.armL.el, 0.3), 0.2], region: (u, w) => max(abs(u - J.armL.sh[0]) - 0.07, abs(w - J.armL.sh[2] - 0.06) - 0.08) });
      const r = rng(77); for (let i = 0; i < 20; i++) { const a = r() * TAU, q = 0.24 + r() * 0.16, x = cos(a) * q * 1.1, z = -0.2 + sin(a) * q * 1.5; S.add(Bx(x, 0.006 + r() * 0.004, z, 0.017, 0.0022, 0.028, 0.002, rot((r() - 0.5) * 0.25, r() * 6, (r() - 0.5) * 0.25)), { mat: IRON }); }
      arrow(S, fr(13, [0.045, 0.0, -0.075]), [0.22, 1, 0.3], 0.44); arrow(S, fr(10, [-0.055, 0.0, -0.08]), [-0.38, 1, -0.1], 0.36); arrow(S, fr(8, [0.03, 0.0, -0.07]), [0.1, 1, 0.42], 0.17, { snapped: true });
      S.add(T([[0.13, 0.009, 0.42], [0.18, 0.0085, 0.45], [0.3, 0.008, 0.52]], 0.0045), { mat: OLDWOOD }); // snapped shaft on the floor
      // Ring-pommel iron dao under the left hand.
      const D = new Fast(0.05, 0.13), m = M([0.405, 0.012, 0.33], rot(0, 0.07, 0)); D.add(plate([[-0.014, 0, -0.42], [0.013, 0, -0.42], [0.014, 0, 0.36], [-0.013, 0, 0.32]], [[0, 1, 2], [0, 2, 3]], [0.0028, 0.0045, 0.0042, 0.0024]), { mat: IRON }).add(Bx(0, 0, -0.49, 0.0125, 0.0085, 0.085, 0.006), { mat: OLDWOOD, k: 0.003 });
      const ring = (x, y, z) => hypot(hypot(x, z + 0.6) - 0.021, y) - 0.0055; ring.bound = [0, 0, -0.6, 0.03]; D.add(ring, { mat: IRON, k: 0.003 }).add(Bx(0, 0, -0.41, 0.018, 0.009, 0.006, 0.003), { mat: BRONZE, k: 0.002 }); const q = new Placed(D, m); S.add(q, { b: q.bound });
    }
  } else if (v === 'sitting') {
    const caps = [[fr(13, [0.05, 0, -0.07]), fr(8, [0.05, 0, -0.06]), 0.085], [fr(13, [-0.05, 0, -0.07]), fr(8, [-0.05, 0, -0.06]), 0.085], [fr(6, [0, 0, -0.03]), fr(1, [0, 0, -0.02]), 0.07], [[-0.1, 0.1, 0.1], [0.12, 0.1, 0.1], 0.085], [J.legR.hip, J.legR.kn, 0.055, 0.042], [J.legL.hip, J.legL.kn, 0.055, 0.042], [J.legR.kn, J.legR.an, 0.036, 0.03], [J.legL.kn, J.legL.an, 0.036, 0.03], [J.armR.sh, J.armR.el, 0.04, 0.03], [J.armL.sh, J.armL.el, 0.04, 0.03]];
    const h = hull(caps, { k: 0.05, floorY: 0 });
    sheet(S, { h, off: 0.006, mt: INK, seed: 5, holes: 0.16, tear: 0.07, fold: [0.01, 11, 5, 5], b: [0, 0.15, -0.12, 0.45], region: (x, y, z) => max(abs(x - 0.06) - 0.2, y - 0.22, z - 0.2, -0.32 - z + x * 0.5) });
    sheet(S, { h, off: 0.006, mt: INK, seed: 9, holes: 0.13, tear: 0.07, fold: [0.008, 12, 4, 12], b: [0.13, 0.45, 0.1, 0.36], region: (x, y, z) => max(hypot(x - 0.17, (y - 0.47) * 0.62, z - 0.12) - 0.15, -(y - 0.24)) });
    sheet(S, { h, off: 0.006, mt: INK, seed: 14, holes: 0.08, tear: 0.06, fold: [0.008, 12, 4, 12], b: [-0.16, 0.45, 0.1, 0.32], region: (x, y, z) => hypot(x + 0.19, (y - 0.44) * 0.7, z - 0.12) - 0.115 });
  } else {
    const caps = [[fr(13, [0.05, 0, -0.06]), fr(7, [0.05, 0, -0.05]), 0.092], [fr(13, [-0.05, 0, -0.06]), fr(7, [-0.05, 0, -0.05]), 0.092], [fr(6, [0, 0, -0.02]), fr(1, [0, 0, -0.02]), 0.07], [ap(J.V[0], [-0.09, -0.08, -0.03]), ap(J.V[0], [0.09, -0.08, -0.03]), 0.068], [J.legR.hip, J.legR.kn, 0.05, 0.04], [J.legL.hip, J.legL.kn, 0.05, 0.04], [J.legR.kn, J.legR.an, 0.034, 0.028], [J.legL.kn, J.legL.an, 0.034, 0.028], [J.armR.sh, J.armR.el, 0.04, 0.03], [J.armL.sh, J.armL.el, 0.04, 0.03]];
    const h = hull(caps, { k: 0.05, floorY: 0 });
    sheet(S, { h, off: 0.006, mt: HEMP, seed: 6, holes: 0.14, tear: 0.08, fold: [0.01, 13, 8, 3.5], b: [0, 0.12, 0.4, 0.45], region: (x, y, z) => max(abs(x) - 0.22 + 0.05 * sin(z * 9), 0.2 - z + x * 0.4, z - 0.6 - x * 0.5) });
    sheet(S, { h, off: 0.006, mt: HEMP, seed: 19, holes: 0.12, tear: 0.07, fold: [0.008, 10, 9, 6], b: [0, 0.25, -0.12, 0.42], region: (x, y, z) => max(hypot(x + 0.09, z + 0.12) - 0.13, -(y - 0.13)) });
  }
}
export function remainsPaint(S, v) {
  const seed = { lying: 0, sitting: 7, crawl: 13, armor: 22 }[v] ?? (typeof v === 'number' ? v : 0);
  S.displace = (x, y, z) => fbm(x * 70 + seed, y * 70, z * 70, 2) * 0.0008;
  S.paint = (st, x, y, z, a, b, c, ao, cav) => {
    const n = fbm(x * 9 + seed, y * 9, z * 9, 4), f = fbm(x * 55, y * 55 + seed, z * 55, 3);
    if (st.d === 1) { const s = mixMat(st, mat(0x15100b, 0.96, 0, 1), clamp((1 - ao) * 0.55 + step(0.0, 0.5, n) * 0.55)), t = mixMat(s, mat(0x5a4c39, 0.97, 0, 1), clamp(max(0, cav) * 0.5 + step(0.1, 0.5, -n) * 0.35)); st.c = t.c.map((q) => q * (1 + f * 0.5)); st.r = 0.95; return; }
    if (st.d === 3) { const iron = st.c[0] > st.c[1], s = iron ? mixMat(st, mat(0x7a3f1c, 0.97, 0, 3), clamp(0.35 + n * 1.2 + f)) : mixMat(st, mat(0x27301f, 0.55, 0.7, 3), clamp(0.45 + n * 1.5 - f)); const t = mixMat(s, mat(0x120b07, 0.95, 0, 3), clamp((1 - ao) * 0.6 + clamp(-cav) * 0.6)); st.c = t.c.map((q) => q * (1 + max(0, cav) * 0.6)); st.r = t.r; st.m = t.m; return; }
    const dark = clamp((1 - ao) * 1.0 + clamp(-cav) * 0.65 + step(-0.05, 0.4, n) * 0.55 + max(0, f) * 0.4 + step(0.045, 0, y) * 0.35); const s = mixMat(st, STAIN, dark * 0.86), dry = step(0.0, 0.35, -n) * clamp(b * 0.5 + 0.5) * 0.35;
    st.c = s.c.map((q, i) => mix(q, [0.62, 0.58, 0.49][i], dry) * (0.82 + f * 0.3) + max(0, cav) * 0.05); st.r = s.r; const g = step(0.12, 0.42, fbm(x * 6 + 4 + seed, y * 6, z * 6, 3)) * 0.4; st.c = [st.c[0] * (1 - g * 0.45), st.c[1] * (1 - g * 0.18), st.c[2] * (1 - g * 0.5)];
  };
  return S;
}
