// Heaped ossuary wall, 2 m wide, back plane at z=0, faces -z, ragged top between 1.6 and 2.1 m.
// Skulls and bones are dropped one by one with periodic x, so neighbouring units interlock at x=+-1.
import { mat, fbm, noise, clamp, step, mix, abs, min, max, sin, cos, sqrt, PI, TAU, hypot, rng } from '../sdf.mjs';
import { Fast, Placed, M, rot, mul, mulR, T, E, shaft, aim, nrm, ap, lerp3 } from './_rem_lib.mjs';
import { skullTop, skullLite, jaw, femur, tibia, humerus, radius, ulna, hand, rib, ribPts, scapula, pelvis, FEM, TIB, HUM, ULN, STAIN } from './_rem_bones.mjs';
import { remainsPaint, sheet, hull, HEMP, RED, INK } from './_rem_cloth.mjs';
const per = (x, y, z, f) => fbm(cos(x * PI) * f + 3, y * f * PI, sin(x * PI) * f + z, 3); // noise that repeats every 2 m
const topAt = (x) => 1.86 + 0.15 * sin(x * PI + 0.7) + 0.1 * sin(x * TAU + 2.1) + 0.05 * sin(x * PI * 5 + 1);
const VOIDS = [[-0.36, 1.2, 0.3, 0.19], [0.52, 0.62, 0.19, 0.21], [0.72, 1.56, 0.15, 0.1]], hole = (x, y) => { let d = 9; for (const [a, b, r, s] of VOIDS) d = min(d, hypot((x - a) / r, (y - b) / s) - 1); return d + 0.35 * noise(x * 6, y * 6, 4); };
const wrap = (d) => d - 2 * Math.round(d / 2);
// Cranium with the vault smashed in.
const smashed = (() => { let S; return () => { if (S) return S; S = new Fast(0.03, 0.13); S.parts = [...skullLite().parts]; S.sub(E(0, 0.05, 0.02, 0.0625, 0.0575, 0.079), { k: 0.002, mat: STAIN }).sub((x, y, z) => hypot((x - 0.03) / 1.0, (y - 0.112) / 0.95, (z + 0.012) / 1.15) - 0.05 - 0.009 * noise(x * 70, y * 70, z * 70), { k: 0.001, b: [0.03, 0.112, -0.012, 0.075] }); S._b = [0, 0.015, 0, 0.13]; return S; }; })();
export default () => {
  const S = new Fast(0.05, 0.14), r = rng(1961), earth = mat(0x2a2219, 0.97, 0, 2), C = []; // C: packed discs {x,y,r}
  const bulge = (x, y) => 0.055 * per(x, y, 1, 0.8);
  const depth = (x, y) => max(0.035, 0.165 + bulge(x, y) + 0.05 * per(x, y, 9, 1.6) + 0.012 * noise(x * 22, y * 22, 3) - 0.17 * step(0.25, -0.35, hole(x, y)));
  S.add((x, y, z) => max((-z - depth(x, y)) * 0.75, z, abs(x) - 1, -y, (y - topAt(x) + 0.07 - 0.05 * noise(x * 7, 4, z * 9) + 0.2 * step(-0.05, -0.2, z) * 0.4) * 0.9), { mat: earth });
  const put = (b, m, o = {}, k = 0.002) => { const q = new Placed(b, m, o); S.add(q, { b: q.bound, k }); return q; };
  const fall = (x, R) => { let y = R * 0.8; for (const c of C) { const d = abs(wrap(x - c.x)), s = (c.r + R) * 0.93; if (d < s) y = max(y, c.y + sqrt(s * s - d * d)); } return y; };
  const settle = (x, R) => { let y = fall(x, R); for (let i = 0; i < 40; i++) { const a = fall(x - 0.008, R), b = fall(x + 0.008, R); if (a < y - 1e-4 && a <= b) { x -= 0.008; y = a; } else if (b < y - 1e-4) { x += 0.008; y = b; } else break; } return [wrap(x), y]; };
  const lowest = (R, n) => { let best = null; for (let i = 0; i < n; i++) { const p = settle(-1 + r() * 2, R); if (!best || p[1] - topAt(p[0]) < best[1] - topAt(best[0])) best = p; } return best; };
  const inVoid = (x, y) => hole(x, y) < -0.02;
  // One skull in a random attitude.
  const skull = (x, y, s, z, mode = r()) => {
    const g = () => (r() + r() - 1); let yaw = g() * 0.8, pit = g() * 0.55, rol = g() * 0.75;
    if (mode < 0.24) yaw = (r() < 0.5 ? -1 : 1) * (1.15 + r() * 0.8); else if (mode < 0.38) pit = 0.95 + r() * 0.6; else if (mode < 0.52) rol = PI + g() * 0.8; else if (mode < 0.6) yaw = PI + g() * 0.7; else if (mode < 0.68) pit = -0.75 - r() * 0.5;
    const R = mulR(rot(0, 0, rol), mulR(rot(0, yaw, 0), rot(pit, 0, 0))), c = [0, 0.03, 0.006].map((q) => q * s), m = { r: R, p: [x - R[0] * c[0] - R[1] * c[1] - R[2] * c[2], y - R[3] * c[0] - R[4] * c[1] - R[5] * c[2], z - R[6] * c[0] - R[7] * c[1] - R[8] * c[2]] }, q = r();
    put(q < 0.3 ? skullTop(1) : q < 0.45 ? smashed() : skullLite(), m, { scale: s }); if (mode > 0.6 && r() < 0.34) put(jaw(), mul(m, M([0, -0.004 - r() * 0.006, 0], rot(-r() * 0.4, 0, g() * 0.15))), { scale: s });
  };
  const LONG = [[femur, FEM, 0.022], [tibia, TIB, 0.02], [humerus, HUM, 0.018], [ulna, ULN, 0.012], [radius, ULN, 0.013]];
  // Bone wedged across the face, dropped as a chain of discs.
  const across = () => {
    const [b, l, w] = LONG[r() * LONG.length | 0], L = hypot(...l), a = (r() - 0.5) * 1.5, dx = cos(a) * L, dy = sin(a) * L; let best = null;
    for (let q = 0; q < 10; q++) { const x = -1 + r() * 2; let y = 0; for (let i = 0; i <= 10; i++) y = max(y, fall(wrap(x + dx * i / 10), w) - dy * i / 10); const e = y + dy / 2 - topAt(wrap(x + dx / 2)); if (!best || e < best[2]) best = [x, y, e]; }
    const [x, y, e] = best; if (e > -0.12) return; const xm = wrap(x + dx / 2) - dx / 2, z = -0.245 - bulge(xm, y) - r() * 0.05; if (inVoid(xm + dx / 2, y + dy / 2)) return;
    for (let i = 0; i <= 12; i++) C.push({ x: wrap(xm + dx * i / 12), y: y + dy * i / 12, r: w * 0.75 }); const fl = r() < 0.5, p = fl ? [xm + dx, y + dy, z] : [xm, y, z], s = fl ? -1 : 1, tz = (r() - 0.5) * 0.16; put(b(), aim(p, nrm([s * dx, s * dy, s * tz]), nrm([r() - 0.5, r() - 0.5, -0.6]), l), {}, 0.001);
  };
  const poke = () => { const [b, l] = LONG[r() * 3 | 0], R = 0.031, [x, y] = lowest(R, 4); if (y > topAt(x) - 0.06 || inVoid(x, y)) return; C.push({ x, y, r: R }); const L = hypot(...l), out = -0.26 - bulge(x, y) - r() * r() * 0.12, d = nrm([(r() - 0.5) * 0.7, (r() - 0.5) * 0.5, -1]), f = r() < 0.35 ? -1 : 1, o = f < 0 ? [x, y, out] : [x - d[0] * L, y - d[1] * L, out - d[2] * L]; put(b(), aim(o, d.map((q) => q * f), [cos(r() * 6), sin(r() * 6), 0.01], l), {}, 0.001); };
  const skulls = [];
  for (let i = 0, miss = 0; i < 420 && miss < 45; i++) {
    const q = r(); if (q < 0.1) { across(); continue; } if (q < 0.2) { poke(); if (r() < 0.6) poke(); continue; }
    const s = 0.87 + 0.3 * r() ** 0.9, R = 0.0735 * s, [x, y] = lowest(R, 5); if (y > topAt(x) - 0.03) { miss++; continue; } C.push({ x, y, r: R }); const z = -0.185 - bulge(x, y) - (r() + r() - 1) * 0.05; skulls.push([x, y, s, z]); if (!inVoid(x, y)) skull(x, y, s, z);
  }
  // Collapsed pockets: slumped earth, a few tumbled skulls and loose bones at the foot of each.
  for (const [cx, cy, rx, ry] of VOIDS) {
    const base = cy - ry * 0.72; S.add((x, y, z) => { const t = base + 0.045 * noise(x * 11, 2, z * 11) + (z + 0.2) * 0.55, e = (hypot((x - cx) / (rx * 1.02), (y - base + 0.05) / 0.12, (z + 0.06) / 0.19) - 1) * 0.11 + 0.035 * noise(x * 13, y * 13, z * 13) + 0.012 * noise(x * 36, y * 36, z * 36); return max(y - t, e) * 0.7; }, { mat: earth, k: 0.03, b: [cx, base - 0.04, -0.1, rx * 1.25 + 0.14] });
    const n = rx > 0.2 ? 3 : 1; for (let i = 0; i < n; i++) { const s = 0.88 + r() * 0.24, x = cx + (n > 1 ? (i - 1) * rx * 0.52 : 0.03) + (r() - 0.5) * 0.05; skull(x, base + 0.055 * s + (i === 1 ? 0.012 : 0), s, -0.15 - (i % 2) * 0.05, [0.3, 0.9, 0.45][i]); }
    for (let i = 0; i < 9; i++) { const x = cx + (r() - 0.5) * rx * 1.7, y = base + 0.012 + r() * 0.03, z = -0.12 - r() * 0.16, a = r() * TAU, l = 0.03 + r() * 0.06; S.add(shaft([x, y, z], [x + cos(a) * l, y + (r() - 0.5) * 0.02, z + sin(a) * l * 0.6], 0.0068, 0.0038, 0.006), { mat: mat(0xb9a67f, 0.72, 0, 2), k: 0.001 }); }
  }
  put(tibia(), aim([-0.62, 1.32, -0.12], nrm([0.86, -0.42, -0.3]), [0, 0, -1], TIB)); put(femur(), aim([0.66, 0.84, -0.12], nrm([-0.5, -0.72, -0.34]), [0.2, 0, -1], FEM)); // fallen shafts bridging the gaps
  { // something reached out of the largest gap
    const e = [-0.27, 1.17, -0.27], d = nrm([0.14, -0.05, -1]), u = nrm([0.1, -1, 0.1]), q0 = [0, 1, 2].map((i) => e[i] - d[i] * 0.255); put(ulna(), aim(q0, d, u)); put(radius(), aim(q0, d, u)); put(hand([0.35, 0.35, 0.3, 0.42, 0.55], 0.16), aim([0, 1, 2].map((i) => e[i] + d[i] * 0.006), nrm([0.1, -0.5, -1]), u));
  }
  // Ribs, shoulder blades and hip bones stuffed between the skulls.
  for (let i = 0; i < 34; i++) { const x = -0.98 + r() * 1.96, y = 0.08 + r() * (topAt(x) - 0.2), q = r(); if (inVoid(x, y)) continue; const z = -0.235 - bulge(x, y) - r() * 0.03, [b, c] = q < 0.72 ? (() => { const k = 2 + (r() * 7 | 0), p = ribPts(k); return [rib(k), p[6]]; })() : q < 0.9 ? [scapula(), [-0.05, -0.03, 0.04]] : [pelvis(), [0.09, 0.07, 0.0]], R = rot(PI / 2 + (r() - 0.5) * 1.0, (r() - 0.5) * 1.2, r() * TAU); put(b, { r: R, p: [x - R[0] * c[0] - R[1] * c[1] - R[2] * c[2], y - R[3] * c[0] - R[4] * c[1] - R[5] * c[2], z - R[6] * c[0] - R[7] * c[1] - R[8] * c[2]] }, {}, 0.001); }
  // Rotten shrouds hanging over the heap.
  for (const [cx, cy, w, l, mt, sd] of [[-0.66, 0.78, 0.13, 0.27, HEMP, 5], [0.2, 1.42, 0.12, 0.24, RED, 12], [0.12, 0.42, 0.15, 0.16, INK, 21], [0.86, 1.08, 0.09, 0.22, HEMP, 33]]) {
    const near = skulls.filter(([x, y]) => abs(x - cx) < w + 0.12 && abs(y - cy) < l + 0.12); if (!near.length) continue; const h0 = hull(near.map(([x, y, s, z]) => [[x, y, z - 0.012], [x, y, z - 0.02], 0.08 * s, 0.08 * s]), { k: 0.09 }), h = (x, y, z) => min(h0(x, y, z), z + 0.2 > 0 ? 0.03 : 9);
    sheet(S, { h: h0, off: 0.007, th: 0.0036, mt, seed: sd, holes: 0.2, tear: 0.07, fold: [0.011, 13, 2.6, 6], b: [cx, cy, -0.25, l + 0.13], region: (x, y, z) => max(abs(x - cx - 0.05 * sin(y * 7 + sd)) - w * (0.7 + 0.3 * step(cy - l, cy + l, y)), abs(y - cy) - l, z + 0.17) });
  }
  S.and((x, y, z) => max(z, -y), { k: 0 });
  remainsPaint(S, 71); S.displace = null; const bp = S.paint;
  S.paint = (st, x, y, z, a, b, c, ao, cav) => {
    if (st.d === 2 && st.r > 0.94 && st.c[0] < 0.2) { const n = fbm(x * 12, y * 12, z * 12, 4); st.c = [0.15, 0.118, 0.086].map((q) => q * (0.62 + 0.45 * ao + n * 0.75)); st.r = 0.97; return; }
    const cl = st.d === 1; bp(st, x, y, z, a, b, c, ao, cav); if (cl) return;
    const out = -z - depth(x, y), g = step(0.0, 0.07, out + 0.03 * noise(x * 24, y * 24, z * 24)), soil = step(0.25, 0.55, fbm(x * 7 + 9, y * 7, z * 7, 3) + b * 0.18) * 0.55; // earth clings to everything near the bank
    st.c = st.c.map((q, i) => mix([0.12, 0.092, 0.064][i], q, 0.18 + 0.82 * g)); st.c = st.c.map((q, i) => mix(q, [0.17, 0.132, 0.095][i], soil)); st.r = mix(st.r, 0.95, soil); const tone = 0.72 + 0.5 * (0.5 + noise(x * 4.3, y * 4.3, 2)); st.c = st.c.map((q) => q * tone);
  };
  return { sculpt: S, min: [-1.24, -0.03, -0.54], max: [1.24, 2.22, 0.03], voxel: 0.004, tris: 84000, aoRadius: 0.12, cavity: 0.006, normalWeight: 0.35 };
};
