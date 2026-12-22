// Han lacquered coffin after the Mawangdui nested coffins. Head end faces -z.
// body: origin at floor centre, rim slopes from y=0.78 (head) to y=0.62 (foot). lid: place at (0, 0.70, 0), underside follows the rim.
import { Sculpt, mat, mixMat, fbm, noise, ridged, clamp, step, mix, abs, min, max, sin, cos, sqrt, PI, TAU, smin, smax, hypot, rng, atan2, floor } from '../sdf.mjs';
import { Relief, flat, round, curl, dragon2D, fillCurls, T, loc } from './_rem_lib.mjs';
export const variants = ['body-red', 'body-black', 'lid-red', 'lid-black'];

const HL = 1.15, zt = (z) => (z + HL) / (2 * HL), hw = (z) => mix(0.43, 0.35, zt(z)), top = (z) => mix(0.78, 0.62, zt(z)), YB = 0.06, VS = 0.64;
const HOOP = [-0.6, 0.64], G = 0.0026; // painted relief height

// Lozenge / key-fret border between v0..v1 running along u.
function border(R, u0, u1, v0, v1, id = 1, vert = false) {
  const P = vert ? ([a, b]) => [b, a] : (p) => p, h = v1 - v0, m = (v0 + v1) / 2, f = flat(G, 0.002), n = Math.round((u1 - u0) / (h * 1.9)), w = (u1 - u0) / n;
  for (const v of [v0, v1]) R.stroke([P([u0, v]), P([u1, v])], 0.0042, f, { id });
  for (let i = 0; i < n; i++) {
    const c = u0 + (i + 0.5) * w, a = w * 0.46, b = h * 0.36;
    if (i % 2) R.stroke([[c - a, m], [c, m + b], [c + a, m], [c, m - b], [c - a, m]].map(P), 0.0042, f, { id, n: 1 }).dot(...P([c, m]), 0.007, f, { id: 2 });
    else R.stroke([[c - a * 0.7, m - b], [c - a * 0.7, m + b], [c + a * 0.6, m + b], [c + a * 0.6, m - b * 0.35], [c - a * 0.12, m - b * 0.35], [c - a * 0.12, m + b * 0.3]].map(P), 0.004, f, { id: 2, n: 1 });
  }
}
const ribbon = (R, pts, r, id = 1) => { R.stroke(pts, (t) => r * (0.25 + 0.75 * sin(PI * t) ** 0.6), (s, q, rr, i) => G * step(0, 0.003, i) * (abs(q) < rr * 0.28 && rr > 0.01 ? 0.35 : 1), { id, gap: 0.006 }); };
// Horned spirit striding through the clouds.
function spirit(R, u, v, s, f, id = 5) {
  const P = loc(u, v, 0, s, f > 0 ? 1 : 1), q = (l) => l.map(([x, y]) => P([x * f, y])), o = { id, gap: 0.004 }, p = round(G * 1.5);
  R.stroke(q([[0.1, 0.4], [-0.15, 0.1], [0.05, -0.25], [0.5, -0.4], [0.75, -0.85]]), [s * 0.13, s * 0.17, s * 0.14, s * 0.1, s * 0.05], p, o);
  R.stroke(q([[0.0, -0.2], [-0.45, -0.35], [-0.8, -0.2], [-1.05, -0.5]]), [s * 0.13, s * 0.1, s * 0.08, s * 0.04], p, o);
  R.stroke(q([[0.0, 0.32], [0.45, 0.25], [0.7, 0.6]]), [s * 0.08, s * 0.065, s * 0.05], p, o); R.stroke(q([[-0.05, 0.3], [-0.5, 0.45], [-0.6, 0.85]]), [s * 0.08, s * 0.065, s * 0.05], p, o);
  R.stroke(q([[0.95, 0.35], [0.75, 0.6], [0.62, 0.95], [0.9, 1.2], [0.7, 1.4]]), [0.0006, s * 0.05, s * 0.05, s * 0.05, s * 0.03], p, { id: 2, gap: 0.003 }); // snake in hand
  R.stroke(q([[-0.1, 0.1], [-0.7, 0.05], [-1.15, 0.35]]), [s * 0.1, s * 0.07, 0.0006], p, { id: 2 });
  R.dot(...P([0.16 * f, 0.62]), s * 0.21, p, o); R.stroke(q([[0.28, 0.56], [0.45, 0.5]]), [s * 0.1, s * 0.05], p, { id });
  for (const k of [-1, 1]) R.stroke(q([[0.16 + k * 0.08, 0.78], [0.12 + k * 0.32, 0.98], [0.05 + k * 0.22, 1.28]]), [s * 0.055, s * 0.045, 0.0006], p, { id: 1 });
  R.dot(...P([0.22 * f, 0.64]), s * 0.05, () => 0, { id: 0 });
}
function bi(R, u, v, r) { // jade bi disc with grain bosses
  R.dot(u, v, r, (s, q, rr, i) => { const d = r - i; return d < r * 0.3 ? 0.0004 : G * 1.6 * step(0, 0.003, i) * (abs(d - r * 0.88) < 0.004 || abs(d - r * 0.4) < 0.004 ? 0.4 : 1); }, { id: 5, gap: 0.006 });
  for (let k = 0; k < 2; k++) { const n = [9, 14][k], rr = r * [0.53, 0.73][k]; for (let i = 0; i < n; i++) R.dot(u + cos(i / n * TAU + k) * rr, v + sin(i / n * TAU + k) * rr, r * 0.062, round(G * 1.1), { id: 5, mode: 'add' }); }
}
const curls = (R, list, f = flat(G, 0.003)) => { for (const [u, v, a, s, k, id = 1, tail] of list) curl(R, u, v, a, s, k, f, { id, gap: 0.005, tail }); };
const bronzeBand = (R, u, v0, v1, w = 0.024) => { R.stroke([[u, v0], [u, v1]], w, (s, q, r, i) => 0.0048 * step(0, 0.002, i) * (abs(abs(q) - w * 0.72) < 0.0025 ? 0.55 : 1), { id: 3 }); for (let v = v0 + 0.035; v < v1; v += 0.082) R.dot(u, v, 0.0145, round(0.011), { id: 3, mode: 'max' }); };
function cornerPlate(R, u, v, fu, fv, s = 0.15) { // cloud-edged bronze corner
  const p = [[-0.05, -0.05], [1, -0.05], [1.02, 0.12], [0.86, 0.2], [0.8, 0.34], [0.62, 0.3], [0.5, 0.36], [0.47, 0.5], [0.34, 0.6], [0.36, 0.78], [0.22, 0.86], [0.12, 1.02], [-0.05, 1]].map(([a, b]) => [u + a * s * fu, v + b * s * fv]);
  R.fill(p, (d) => 0.0048 * step(0, 0.002, d) * (abs(d - 0.009) < 0.002 ? 0.6 : 1), { id: 3 });
  for (const [a, b] of [[0.17, 0.17], [0.8, 0.09], [0.1, 0.8], [0.42, 0.22], [0.2, 0.46]]) R.dot(u + a * s * fu, v + b * s * fv, 0.0135, round(0.011), { id: 3, mode: 'max' });
}

function sidePanel(black) {
  const R = new Relief(-HL, 0, HL, VS, 0.0022), L = HL;
  const rnd = rng(black ? 7 : 21), area = [-L + 0.085, 0.082, L - 0.085, VS - 0.082];
  for (const z of HOOP) R.stroke([[z, 0], [z, VS]], 0.03, () => 0.0005, { id: 7 }); // keep clear for the hoops
  if (black) {
    dragon2D(R, [[-0.33, 0.33], [-0.2, 0.42], [-0.06, 0.4], [0.06, 0.26], [0.2, 0.2], [0.36, 0.28], [0.5, 0.4], [0.64, 0.42], [0.78, 0.32], [0.88, 0.22], [1.0, 0.2]], 0.04, { hs: G * 2.0, id: 1, id2: 2, legs: [0.19, 0.55], f: 1, gap: 0.009, head: 1.12 });
    spirit(R, -0.86, 0.33, 0.12, 1); spirit(R, -0.13, 0.19, 0.075, -1); spirit(R, 0.33, 0.46, 0.066, 1);
    fillCurls(R, rnd, area, [[0.125, 7], [0.09, 9], [0.062, 13], [0.042, 14]], [1, 1, 5, 2], G);
  } else {
    for (const f of [-1, 1]) dragon2D(R, [[0.22, 0.42], [0.31, 0.47], [0.41, 0.4], [0.39, 0.25], [0.25, 0.155], [0.09, 0.22], [0.0, 0.33], [-0.1, 0.44], [-0.24, 0.5]].map(([u, v]) => f > 0 ? [u + 0.11, v] : [-u - 0.11, v]), 0.031, { hs: G * 2.0, id: 1, id2: 2, legs: [0.17, 0.52], f, gap: 0.009, head: 1.12 });
    bi(R, 0, 0.33, 0.085); for (const f of [-1, 1]) spirit(R, f * 0.88, 0.34, 0.12, -f);
    fillCurls(R, rnd, area, [[0.125, 6], [0.09, 9], [0.062, 13], [0.042, 14]], [1, 1, 5, 2], G);
  }
  // Frame: rails, geometric bands, bronze.
  R.each((u, v, h, id, k) => { const e = min(v, VS - v, L - abs(u)); if (e < 0.078 || id === 7) { R.I[k] = 0; return 0; } return h; });
  border(R, -L + 0.09, L - 0.09, 0.022, 0.066); border(R, -L + 0.09, L - 0.09, VS - 0.066, VS - 0.022);
  border(R, 0.08, VS - 0.08, -L + 0.024, -L + 0.07, 1, true); border(R, 0.08, VS - 0.08, L - 0.07, L - 0.024, 1, true);
  for (const z of HOOP) bronzeBand(R, z, 0.004, VS - 0.004);
  for (const a of [-1, 1]) for (const b of [0, 1]) cornerPlate(R, a * L, b * VS, -a, b ? -1 : 1);
  return R;
}
function beastMask(R, cy, s) { // bronze pushou, symmetric
  const S = (pts, r, h, o = {}) => { for (const f of [-1, 1]) R.stroke(pts.map(([x, y]) => [x * f * s, cy + y * s]), Array.isArray(r) ? r.map((q) => q * s) : r * s, typeof h === 'function' ? h : round(h), { id: 3, mode: 'max', ...o }); };
  for (const f of [1, -1]) R.fill([[0, 0.62], [0.2, 0.72], [0.52, 0.62], [0.95, 0.95], [0.78, 0.45], [0.86, 0.1], [0.66, -0.3], [0.46, -0.58], [0.2, -0.72], [0, -0.7]].map(([x, y]) => [x * f * s, cy + y * s]), (d) => 0.012 * (1 - Math.exp(-(d + 0.002) / 0.02)) + 0.003, { id: 3, gap: 0.006, mode: 'max' });
  S([[0.14, 0.5], [0.5, 0.78], [0.86, 1.02], [0.62, 1.3], [0.36, 1.12]], [0.1, 0.12, 0.1, 0.07, 0.02], 0.02); // horns curling in
  S([[0.06, 0.3], [0.3, 0.42], [0.62, 0.34], [0.78, 0.55]], [0.07, 0.1, 0.09, 0.01], 0.026); // brows
  S([[0.0, 0.62], [0.0, 0.95], [0.1, 1.2]], [0.13, 0.1, 0.005], 0.02); S([[0, 0.3], [0, 0.0]], [0.09, 0.13], 0.03); S([[0.02, -0.06], [0.14, -0.1], [0.2, 0.02]], [0.11, 0.09, 0.03], 0.028); // crest, nose
  S([[0.72, 0.2], [0.98, 0.32], [1.05, 0.62]], [0.09, 0.08, 0.005], 0.014); // ears
  for (const f of [-1, 1]) { R.dot(0.36 * f * s, cy + 0.14 * s, 0.185 * s, () => 0.006, { id: 6 }); R.dot(0.36 * f * s, cy + 0.14 * s, 0.135 * s, round(0.024), { id: 3 }); R.dot(0.33 * f * s, cy + 0.12 * s, 0.045 * s, () => 0.012, { id: 6 }); }
  S([[0, -0.26], [0.3, -0.24], [0.52, -0.12]], [0.075, 0.075, 0.02], 0.024); // upper lip
  for (const f of [-1, 1]) R.fill([[0, -0.32], [0.42, -0.27], [0.38, -0.52], [0.18, -0.62], [0, -0.62]].map(([x, y]) => [x * f * s, cy + y * s]), () => 0.004, { id: 6 });
  for (const [x, l] of [[0.06, 0.12], [0.18, 0.12], [0.32, 0.3]]) S([[x, -0.3], [x * 1.04, -0.3 - l]], [0.055, 0.008], 0.02);
  for (const [x, l] of [[0.1, 0.11], [0.22, 0.12]]) S([[x, -0.62], [x, -0.62 + l]], [0.05, 0.008], 0.016);
  S([[0, -0.68], [0.24, -0.64], [0.5, -0.42], [0.7, -0.1]], [0.07, 0.07, 0.06, 0.02], 0.02);
  for (const [x, y, u, v] of [[0.72, -0.05, 1.05, -0.12], [0.64, -0.3, 0.92, -0.5], [0.46, -0.56, 0.62, -0.86]]) S([[x, y], [(x + u) / 2, (y + v) / 2 + 0.05], [u, v]], [0.08, 0.07, 0.004], 0.013);
}
function endPanel(black, head) {
  const H = head ? 0.72 : 0.56, W = head ? 0.36 : 0.28, R = new Relief(-W - 0.06, 0, W + 0.06, H, 0.0022), cy = H * 0.52;
  if (head) {
    const l = [[0.25, 0.6, 1.2, 0.07, 1, 1], [0.27, 0.13, -0.2, 0.075, -1, 1], [0.13, 0.13, 3.0, 0.06, 1, 5], [0.12, 0.62, 0.5, 0.05, 1, 5]]; curls(R, l); curls(R, l.map(([u, v, a, s, k, i]) => [-u, v, PI - a, s, -k, i])); beastMask(R, cy + 0.01, 0.175);
  } else { bi(R, 0, cy, 0.09); const l = [[0.16, 0.42, 0.9, 0.065, 1, 1], [0.17, 0.15, -0.5, 0.065, -1, 1], [0.04, 0.44, 1.4, 0.05, 1, 2]]; curls(R, l); curls(R, l.map(([u, v, a, s, k, i]) => [-u, v, PI - a, s, -k, i])); }
  fillCurls(R, rng(head ? 5 : 8), [-W + 0.066, 0.066, W - 0.066, H - 0.066], [[0.06, 6], [0.045, 12], [0.034, 10]], [1, 5, 2], G);
  R.each((u, v, h, id, k) => { if (min(v, H - v, W - abs(u)) < 0.062 && id !== 3) { R.I[k] = 0; return 0; } return h; });
  border(R, -W + 0.06, W - 0.06, 0.012, 0.05); border(R, -W + 0.06, W - 0.06, H - 0.05, H - 0.012); border(R, 0.06, H - 0.06, -W + 0.012, -W + 0.05, 1, true); border(R, 0.06, H - 0.06, W - 0.05, W - 0.012, 1, true);
  return R;
}
function lidTop(black) {
  const L = 1.25, R = new Relief(-L, -0.5, L, 0.5, 0.0024);
  const rnd = rng(black ? 3 : 14), area = [-L + 0.1, -0.41, L - 0.1, 0.41];
  for (const z of HOOP) R.stroke([[z, -0.5], [z, 0.5]], 0.032, () => 0.0005, { id: 7 });
  if (black) {
    ribbon(R, [[-1.12, -0.12], [-0.85, -0.3], [-0.55, -0.1], [-0.25, 0.22], [0.05, 0.03], [0.3, -0.28], [0.6, -0.12], [0.85, 0.22], [1.12, 0]], 0.017, 2);
    ribbon(R, [[-1.12, 0.12], [-0.85, 0.32], [-0.55, 0.12], [-0.25, -0.2], [0.05, -0.05], [0.3, 0.28], [0.6, 0.12], [0.85, -0.2], [1.1, 0.04]], 0.03);
    curls(R, [[-0.86, 0.17, PI, 0.14, 1], [-0.24, -0.06, 0, 0.13, -1], [0.3, 0.13, PI, 0.14, 1], [0.86, -0.06, 0, 0.13, -1]]);
    spirit(R, -0.86, -0.08, 0.13, 1); spirit(R, 0.32, -0.1, 0.14, -1); spirit(R, -0.02, 0.24, 0.12, 1); spirit(R, 0.62, 0.3, 0.1, -1); spirit(R, -0.52, -0.28, 0.1, 1); bi(R, -0.42, 0.29, 0.09);
    fillCurls(R, rnd, area, [[0.14, 9], [0.1, 14], [0.07, 16], [0.05, 16]], [1, 1, 5, 2], G);
  } else {
    dragon2D(R, [[-0.36, -0.02], [-0.2, 0.13], [-0.02, 0.14], [0.12, -0.04], [0.26, -0.15], [0.42, -0.06], [0.56, 0.12], [0.72, 0.13], [0.84, -0.05], [0.96, -0.1], [1.08, 0.04]], 0.054, { hs: G * 2.4, id: 1, id2: 2, legs: [0.2, 0.58], gap: 0.011, head: 1.15 });
    bi(R, -0.86, 0, 0.13); fillCurls(R, rnd, area, [[0.14, 8], [0.1, 14], [0.07, 16], [0.05, 16]], [1, 1, 5, 2], G);
  }
  R.each((u, v, h, id, k) => { if (L - abs(u) < 0.1 || abs(v) > 0.415 || id === 7) { R.I[k] = 0; return 0; } return h; });
  for (const s of [-1, 1]) border(R, -L + 0.1, L - 0.1, min(s * 0.43, s * 0.485), max(s * 0.43, s * 0.485)); border(R, -0.4, 0.4, -L + 0.035, -L + 0.085, 1, true); border(R, -0.4, 0.4, L - 0.085, L - 0.035, 1, true);
  for (const z of HOOP) bronzeBand(R, z, -0.5, 0.5, 0.026);
  for (const a of [-1, 1]) for (const b of [-1, 1]) cornerPlate(R, a * L, b * 0.5, -a, -b, 0.17);
  return R;
}

const LAC = { r: mat(0x5a130c, 0.36, 0, 3), b: mat(0x0d0a09, 0.3, 0, 3), in: mat(0x3a0e09, 0.5, 0, 3) }, GOLD = mat(0x967544, 0.4, 0.5, 3), WOOD = mat(0x3d2d20, 0.93, 0, 2), WOODL = mat(0x6e5a43, 0.95, 0, 2), GREY = mat(0x4c574b, 0.55, 0, 3);
const BRZ = mat(0x3f3a26, 0.5, 0.75, 3), RUST = mat(0x33574a, 0.9, 0.05, 3), BLOOD = mat(0x120805, 0.34, 0, 3), STONE = mat(0x3a3733, 0.92, 0, 2);
// Lacquer loss: 0 intact, 1 bare wood. Shared by geometry and colour.
const loss = (x, y, z, bias) => fbm(x * 4.2 + 3, y * 4.2, z * 3.1, 3) + 0.38 * noise(x * 17, y * 17, z * 9) + 0.12 * noise(x * 60, y * 60, z * 40) + bias;

const pool = (x, y, z) => step(0.16, -0.08, hypot(x * 1.8, (z + 0.05) * 0.62) - 0.5 + fbm(x * 7, 3, z * 7, 4) * 0.34 + 0.05 * noise(x * 40, 1, z * 40)), tideAt = (x, z) => 0.3 + 0.07 * noise(x * 4, 2, z * 3.4) + 0.02 * noise(x * 19, 5, z * 19);
export default (variant) => {
  const [part, col] = variant.split('-'), black = col === 'black', S = new Sculpt(), seed = black ? 11 : 0;
  const grain = (x, y, z) => ridged(x * 26 + seed, y * 26, z * 2.2, 3) - 0.75;
  const lost = (n) => step(0.23, 0.27, n), curlUp = (n) => step(0.13, 0.225, n) * (1 - step(0.228, 0.25, n));
  let info; // (x,y,z) -> { id, bias, h }
  let model;
  if (part === 'body') {
    const side = sidePanel(black), eh = endPanel(black, true), ef = endPanel(black, false);
    const uvSide = (y, z) => [clamp(z, -HL, HL), (y - YB) / (top(z) - YB) * VS], uvEnd = (x, y, hd) => { const hh = (hd ? 0.78 : 0.62) - YB; return [x, (y - YB) / hh * (hd ? 0.72 : 0.56)]; };
    const edgeBias = (x, y, z) => { const v = (y - YB) / (top(z) - YB), u = abs(z) / HL; return -0.13 + 0.26 * step(0.16, 0.0, v) + 0.12 * step(0.88, 1, v) + 0.14 * step(0.9, 1, u); };
    info = (x, y, z) => { const inner = abs(x) < hw(z) - 0.02 && abs(z) < 1.075 && y > 0.1; if (y < YB + 0.004 && (abs(x) > hw(z) - 0.01 || abs(z) > 1.12)) return { base: 1, id: 0, h: 0 }; if (inner) return { inner: 1, id: 0, h: 0 }; if (abs(z) > 1.095 && abs(x) < hw(z) - 0.03) { const R = z < 0 ? eh : ef, [u, v] = uvEnd(x, y, z < 0); return { id: R.id(u, v), h: R.h(u, v), bias: edgeBias(0, y, z) - 0.15 }; } const [u, v] = uvSide(y, z); return { id: side.id(u, v), h: side.h(u, v), bias: edgeBias(x, y, z) }; };
    const f = (x, y, z) => {
      const ax = abs(x), W = hw(z), Y = top(z), v = clamp((y - YB) / (Y - YB)); let sx = ax - W - 0.012 * sin(PI * v), hx = 0, hz = 0, pn = 1;
      const near = abs(sx) < 0.05 || abs(abs(z) - HL) < 0.09;
      if (near && abs(sx) < 0.05) { const [u, q] = uvSide(y, z); hx = side.h(u, q); if (side.id(u, q) !== 3) { const n = loss(x, y, z, edgeBias(x, y, z)), l = lost(n); hx = hx * (1 - l) - l * (0.0022 + 0.003 * max(0, grain(x, y, z))) + curlUp(n) * 0.0016; } }
      sx -= hx;
      let sz = abs(z) - HL; if (abs(sz) < 0.09) { const R = z < 0 ? eh : ef, [u, q] = uvEnd(x, y, z < 0), rec = step(W - 0.045, W - 0.06, ax) * step(0.0, 0.02, v - 0.03) * step(1, 0.985, v + 0.02); let h = R.h(u, q); if (R.id(u, q) !== 3) { const n = loss(x, y, z, edgeBias(0, y, z) - 0.12), l = lost(n); h = h * (1 - l) - l * 0.0025 + curlUp(n) * 0.0014; } sz += rec * 0.03 - h * rec; }
      const r = 0.011, qx = sx + r, qy = max(y - Y, YB - 0.01 - y) + r, qz = sz + r; let d = hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
      const ix = ax - W + 0.07, iz = abs(z) - HL + 0.085, fl = abs(y - 0.18) < 0.03, crust = fl ? 0.0035 * step(0.35, 0.6, pool(x, y, z)) + 0.003 * step(0.88, 0.98, pool(x, y, z)) : 0.0028 * step(0.012, 0.003, abs(y - tideAt(x, z))) + 0.0016 * step(0.0, -0.006, y - tideAt(x, z)) + 0.002 * step(0.3, 0.42, noise(x * 22, y * 1.4, z * 22)) * step(0.62, 0.5, y), iy = 0.18 + crust * 1.6 * (fl ? 1 : 0) + 0.004 * noise(x * 6, 1, z * 6) - y; const seam = fl ? 0 : -0.0032 * (step(0.005, 0.0015, abs(y - 0.44 - 0.01 * sin(z * 5))) + (ax > W - 0.11 ? step(0.005, 0.0015, abs(abs(z + 0.12) - 0.42)) : 0)); d = smax(d, -smax(smax(ix, iz, 0.02) + (fl ? 0 : crust + seam), iy, 0.02), 0.008);
      const bx = ax - 0.5 + 0.006, bz = abs(z) - 1.25 + 0.006, by = abs(y - 0.03) - 0.03 + 0.006, chip = 0.012 * step(0.1, 0.5, noise(x * 9, y * 9, z * 9)); d = smin(d, hypot(max(bx + chip, 0), max(by, 0), max(bz + chip, 0)) + min(max(bx + chip, by, bz + chip), 0) - 0.006, 0.004);
      return d;
    };
    S.add(f);
    // Rim cracks and split boards.
    const cr = (pts, r, m) => { const t = T(pts, r, { m }); S.sub(t, { k: 0.004, b: t.bound }); };
    cr([[0.40, 0.70, -0.62], [0.405, 0.66, -0.3], [0.40, 0.672, 0.02], [0.39, 0.65, 0.35]], [0.0005, 0.007, 0.006, 0.0005], [0.32, 1.3, 1]);
    cr([[-0.42, 0.22, -1.14], [-0.42, 0.235, -0.85], [-0.41, 0.225, -0.5]], [0.008, 0.006, 0.0005], [0.35, 1.3, 1]); cr([[-0.35, 0.42, 1.14], [-0.37, 0.41, 0.8], [-0.375, 0.42, 0.45]], [0.007, 0.005, 0.0005], [0.35, 1.3, 1]);
    cr([[0.13, 0.75, -1.12], [0.12, 0.6, -1.12], [0.135, 0.52, -1.12]], [0.007, 0.004, 0.0005], [1.3, 1, 0.4]);
    for (const [sx, y0, z0, ln, sl] of [[1, 0.6, -0.72, 0.17, 0.3], [1, 0.56, -0.5, 0.12, -0.15], [-1, 0.62, -0.66, 0.2, 0.2], [-1, 0.52, -0.3, 0.1, 0.5], [1, 0.5, 0.3, 0.1, -0.3]]) for (let i = 0; i < 4; i++) { const z = z0 + i * 0.024, X = (q) => sx * (hw(q) - 0.0695), l = ln * [0.8, 1, 0.95, 0.7][i]; cr([[X(z), y0, z], [X(z), y0 - l * 0.5, z + l * sl * 0.4], [X(z), y0 - l, z + l * sl]], [0.0015, 0.0062, 0.0005], [1, 1, 1]); } // nail gouges inside
    // Ring held by the mask.
    { const c = [0, 0.345, -1.158], R0 = 0.056, t = (x, y, z) => hypot(hypot(x - c[0], y - c[1]) - R0, (z - c[2] - (y - c[1]) * -0.16)) - 0.0092; S.add(t, { b: [...c, 0.08], k: 0.002, mat: { ...BRZ } }); }
    model = { min: [-0.53, -0.02, -1.29], max: [0.53, 0.82, 1.29], tris: 48000 };
  } else {
    const R = lidTop(black), L = 1.25, wz = (z) => mix(0.49, 0.40, (z + L) / (2 * L)), bot = (z) => top(z) - 0.7, lift = (z) => 0.035 * step(-0.7, -1.25, z) + 0.012 * step(0.8, 1.25, z);
    const bite = (x, y, z) => 0.035 * step(0.22, 0.6, noise(x > 0 ? 5 : 9, 0, z * 5.5)) + 0.012 * step(0, 0.7, noise(x > 0 ? 5 : 9, y * 8, z * 22));
    const ends = (x, y) => { const q = hypot(x * 0.72, y + 0.16) + 0.01 * noise(x * 9, y * 9, 4), a = q / 0.02, f = a - floor(a); return clamp(1 - abs(f - 0.5) * 3.2) + 1.6 * step(0.05, 0.0, abs(atan2(x, y + 0.16) - 0.35 * noise(1, y * 6, 2)) * 1.2); }; // half-log growth rings and heart split
    const arch = (t) => 0.092 + 0.135 * max(0, 1 - t * t) ** 0.62;
    const eb = (x, y, z) => { const t = abs(x) / wz(z); return -0.14 + 0.3 * step(0.8, 1.0, t) + 0.16 * step(1.05, 1.25, abs(z)); };
    info = (x, y, z) => { const t = clamp(x / wz(z), -1, 1), yy = y - bot(z) - lift(z); if (abs(z) > 1.238 && yy < arch(t) - 0.012) return { id: 0, h: 0, bias: 0.3, end: 1 }; if (yy < arch(t) * 0.6 && abs(t) < 0.94 && abs(z) < 1.22) return { inner: 1, id: 0, h: 0 }; if (yy < 0.08) return { id: 0, h: 0, bias: eb(x, y, z), edge: 1 }; return { id: R.id(z, t * 0.5), h: R.h(z, t * 0.5), bias: eb(x, y, z) }; };
    S.add((x, y, z) => {
      const W = wz(z), t = clamp(x / W, -1, 1), b = bot(z) + lift(z), yy = y - b; let h = 0; const at = arch(t), dy0 = yy - at;
      if (abs(dy0) < 0.05 || abs(abs(x) - W) < 0.05) { h = R.h(z, t * 0.5); if (R.id(z, t * 0.5) !== 3) { const n = loss(x, y, z, eb(x, y, z)), l = lost(n); h = h * (1 - l) - l * (0.0022 + 0.003 * max(0, grain(x, y, z))) + curlUp(n) * 0.0016; } }
      const slope = sqrt(1 + (t * 0.55) ** 2), dt = (yy - at) / slope - h, be = abs(abs(x) - W) < 0.09 || abs(abs(z) - L) < 0.09 ? bite(x, y, z) : 0, dx = abs(x) - W + be * 0.9 - h * 0.4, dz = abs(z) - L + (abs(abs(z) - L) < 0.09 ? 0.02 * step(0, 0.6, noise(x * 6, y * 5, z > 0 ? 3 : 8)) + ends(x, yy) * 0.0035 : 0), r = 0.01;
      const qx = dx + r, qy = max(dt, -yy) + r, qz = dz + r; let d = hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
      const u = x / (W - 0.09); d = smax(d, -max(abs(x) - W + 0.09, abs(z) - 1.1, (yy - 0.085 * max(0, 1 - u * u)) * 0.8), 0.01); // hollowed underside
      return d;
    });
    const cr = (pts, r, m) => { const t = T(pts, r, { m }); S.sub(t, { k: 0.004, b: t.bound }); }, yt = (x, z) => bot(z) + lift(z) + arch(clamp(x / wz(z), -1, 1));
    const line = (l, r, m = [1.2, 0.3, 1]) => cr(l.map(([x, z]) => [x, yt(x, z), z]), r, m);
    for (const [x0, z0, ln, sl] of [[-0.12, -0.95, 0.2, 0.2], [0.1, -0.9, 0.24, -0.15], [0.02, -0.6, 0.14, 0.3], [-0.16, -0.55, 0.12, -0.3]]) for (let i = 0; i < 4; i++) { const x = x0 + i * 0.024, l = ln * [0.8, 1, 0.95, 0.7][i], yu = (q, z) => bot(z) + lift(z) + 0.085 * (1 - (q / (wz(z) - 0.09)) ** 2) + 0.001; cr([[x, z0], [x + l * sl * 0.4, z0 + l / 2], [x + l * sl, z0 + l]].map(([q, z]) => [q, yu(q, z), z]), [0.0015, 0.0066, 0.0005], [1, 1, 1]); } // someone tried to get out
    line([[0.2, -1.26], [0.215, -1.0], [0.2, -0.75], [0.22, -0.45]], [0.011, 0.007, 0.005, 0.0004]); line([[-0.27, 1.26], [-0.28, 0.95], [-0.26, 0.6], [-0.275, 0.1]], [0.01, 0.006, 0.005, 0.0004]); line([[-0.09, -1.26], [-0.1, -1.05], [-0.09, -0.85]], [0.008, 0.005, 0.0004]);
    model = { min: [-0.55, -0.12, -1.3], max: [0.55, 0.36, 1.3], tris: 44000 };
  }
  S.paint = (st, x, y, z, nx, ny, nz, ao, cav) => {
    const f = info(x, y, z), n1 = fbm(x * 7 + seed, y * 7, z * 7, 4), n2 = fbm(x * 30, y * 30, z * 30, 3), gr = grain(x, y, z); let m;
    const wood = mixMat(WOOD, WOODL, clamp(0.35 + gr * 1.6 + n1 * 0.6)); wood.c = wood.c.map((v) => v * (0.62 + 0.5 * ao));
    if (st.m > 0.5 || f.id === 3 || f.id === 6) { // verdigris bronze
      m = mixMat(BRZ, RUST, clamp(step(-0.05, 0.4, n1 + n2 * 0.7) * 0.8 + clamp(-cav) * 0.7)); if (cav > 0.25) m = mixMat(m, mat(0x9a7c45, 0.35, 0.9, 3), clamp(cav - 0.2) * 0.7 * (1 - step(0, 0.4, n1)));
      if (f.id === 6 && st.m <= 0.5) m = mat(0x0a0907, 0.8, 0.1, 3); m.c = m.c.map((v) => v * (0.5 + 0.5 * ao));
    } else if (f.base) { m = mixMat(STONE, mat(0x1c1a17, 0.95, 0, 2), clamp(0.3 + n1 * 1.4 + (1 - ao))); }
    else if (f.inner) {
      m = mixMat(LAC.in, wood, part === 'body' ? 0.12 : 0.35); // corpse liquor pooled on the floor, tide lines up the walls
      if (part === 'body') {
        const up = step(0.35, 0.8, abs(ny)), td = y - tideAt(x, z), pl = pool(x, y, z), run = step(0.28, 0.42, noise(x * 22, y * 1.4, z * 22)) * step(0.62, 0.5, y);
        m = mixMat(m, BLOOD, clamp(mix(max(step(0.004, -0.004, td) * 0.8, run * 0.75), 0.25 + step(0.3, 0.6, pl) * 0.7, up))); m = mixMat(m, mat(0x4a3a24, 0.8, 0, 2), clamp(step(0.013, 0.004, abs(td)) * (1 - up) * 0.75 + up * step(0.2, 0.42, pl) * step(0.66, 0.45, pl) * 0.7));
        if (y > 0.6) m = mixMat(m, wood, step(0.4, 0.9, ny) * 0.6);
      } else m = mixMat(m, BLOOD, step(0.0, 0.35, n1) * 0.7);
      if (cav < -0.45) m = mixMat(m, WOODL, 0.7);
      m.c = m.c.map((v) => v * (0.55 + 0.45 * ao));
    } else {
      const n = loss(x, y, z, f.bias ?? 0), l = lost(n), base = black ? LAC.b : LAC.r;
      m = { ...base, c: base.c.map((v) => v * (0.85 + n1 * 0.7)) };
      if (f.id && f.h > G * 0.35) { const P = f.id === 1 ? (black ? GOLD : mixMat(GOLD, mat(0x0d0a08, 0.4, 0, 0), step(0.45, 0.3, f.h / G) * 0.8)) : f.id === 2 ? (black ? mat(0x6a1a11, 0.42, 0, 3) : mat(0x120d0b, 0.36, 0, 0)) : GREY; m = mixMat(m, P, clamp(0.95 - step(0.05, 0.5, n2 + n1 * 0.4) * 0.55)); } // worn gilding
      m = mixMat(m, wood, l); if (f.end) { m = mixMat(WOOD, WOODL, clamp(0.4 + n1 + cav * 0.5)); m = mixMat(m, mat(0x0f0a07, 0.95, 0, 2), clamp(-cav * 1.2 + (1 - ao))); } if (l < 0.5 && curlUp(n) > 0.3) m = mixMat(m, WOODL, curlUp(n) * 0.35);
      m = mixMat(m, mat(0x241c14, 0.9, 0, 2), clamp((1 - ao) * 0.8 + clamp(-cav) * 0.5 + step(0.3, 0.0, y) * 0.0)); // grime
      const dust = step(0.55, 0.95, ny) * clamp(0.32 + n1 * 0.7); m = mixMat(m, mat(0x5a5044, 0.97, 0, 2), dust * 0.55);
      const drip = step(0.3, 0.62, noise(x * 16, y * 0.9, z * 16)) * (1 - step(0.4, 0.8, abs(ny))) * 0.5; m = mixMat(m, mat(0x0c0806, 0.45, 0, 0), drip);
    }
    Object.assign(st, m, { c: [...m.c] });
  };
  return { sculpt: S, voxel: 0.0036, aoRadius: 0.16, cavity: 0.006, lipschitz: 2, normalWeight: 0.7, ...model, meta: part === 'body' ? { lidY: 0.7, innerY: 0.18 } : { restY: 0.7 } };
};
