// The spirit tree: three-peaked mountain base, spiralling dragon, nine drooping branches hung with bells and masks.
import { Sculpt, ellipsoid, sphere, box, cone, tube, torus, xf, polygon, fbm, noise, clamp, mix, step, smin, smax, abs, max, min, hypot, sin, cos, pow, sqrt, atan2, PI, TAU } from '../sdf.mjs';
import { BRONZE, GOLD, SHELL, patina, place, spin, fwd, turn, smoothProfile, leiwen, yunwen, frac, scales, raster, stroke2, ridgeStroke } from './_bronze.mjs';
import { maskHead, dragonHead, serpent, claw, kneeler } from './_beasts.mjs';
const B = { mat: BRONZE }, Y = { mat: BRONZE, sym: 1 };
export const TIERS = [{ y: 2.72, reach: 1.62, phase: PI / 3 }, { y: 4.32, reach: 1.36, phase: 0 }, { y: 5.72, reach: 1.06, phase: PI / 2 }];
const trunkR = (y) => 0.145 - 0.085 * clamp((y - 1.1) / 6);

const hook = [ridgeStroke(stroke2([[0.02, 0.98], [0.1, 0.7], [0.32, 0.62], [0.44, 0.8], [0.32, 0.93], [0.22, 0.82]], [0.03, 0.07, 0.075, 0.07, 0.055, 0.03])), ridgeStroke(stroke2([[0.1, 0.72], [0.02, 0.5], [0.12, 0.28], [0.3, 0.3], [0.28, 0.44]], [0.05, 0.065, 0.06, 0.05, 0.025]))];
function bell(s = 1) { // hangs from the origin
  const S = new Sculpt();
  S.add(torus(0, -0.018, 0, 0.018, 0.007, 'z'), B)
    .add(turn([[0, -0.034], [0.032, -0.038], [0.044, -0.06], [0.05, -0.11], [0.062, -0.165], [0.07, -0.185], [0.055, -0.187], [0.036, -0.12], [0.02, -0.075], [0, -0.07]], 0.0015), { ...B, k: 0.006 })
    .add(torus(0, -0.075, 0, 0.0475, 0.006), { ...B, k: 0.003 }).add(torus(0, -0.15, 0, 0.0595, 0.006), { ...B, k: 0.003 })
    .add(cone([0, -0.06, 0], [0, -0.205, 0], 0.006, 0.007), B).add(sphere(0, -0.207, 0, 0.016), { ...B, k: 0.005 });
  return place(S, { scale: s });
}
const BP = [[0.03, 0.02], [0.24, 0.23], [0.5, 0.37], [0.72, 0.36], [0.9, 0.17], [1.0, -0.12], [0.985, -0.4], [0.86, -0.55], [0.76, -0.47], [0.79, -0.39]]; // branch curve in units of reach (out, up)
const FL = 2; // crest index carrying the flower
function branch(L, seed) { // outward -z from the trunk axis, tier height at y=0
  const S = new Sculpt(), w = (i) => 0.05 * sin(i * 1.7 + seed), P = BP.map(([o, u], i) => [w(i) * L * 0.6 * (i ? 1 : 0), u * L * 0.86, -o * L]), k = 0.72 + 0.28 * L / 1.6;
  const br = tube(P, [0.056 * k, 0.05 * k, 0.046 * k, 0.04 * k, 0.036 * k, 0.032 * k, 0.028 * k, 0.024 * k, 0.017 * k, 0.008], { n: 7 });
  const f = (x, y, z) => { const d = br(x, y, z); return d < 0.03 ? d - 0.005 * step(0.55, 0.95, sin(br.t * 70)) * step(0.02, 0.1, br.t) : d; }; f.bound = br.bound; S.add(f, B);
  // Flower holder: stalk, sepals, open calyx with a flat seat.
  const [fx, fy, fz] = P[FL], top = fy + 0.3 * k;
  S.add(tube([[fx, fy, fz], [fx, fy + 0.07 * k, fz]], [0.036 * k, 0.026 * k]), { ...B, k: 0.03 });
  S.add(xf(turn([[0, 0.03], [0.03, 0.06], [0.026, 0.1], [0.055, 0.15], [0.085, 0.2], [0.092, 0.238], [0.075, 0.25], [0.066, 0.3], [0, 0.3]], 0.002), { pos: [fx, fy, fz], scale: k }), { ...B, k: 0.01, b: [fx, fy + 0.17 * k, fz, 0.2 * k] });
  const petal = new Sculpt(); petal.add(tube([[0, 0.1, -0.03], [0, 0.17, -0.085], [0, 0.23, -0.13], [0, 0.215, -0.175], [0, 0.175, -0.18]], [0.02, 0.034, 0.03, 0.018, 0.006]), B);
  S.add(place(spin(petal, 6, 0.3), { pos: [fx, fy, fz], scale: k }), { k: 0.01, b: [fx, fy + 0.17 * k, fz, 0.23 * k] });
  // Fruit at the drooping tip with sepals and a hooked point.
  const [gx, gy, gz] = P[7];
  S.add(tube([[gx, gy + 0.01, gz], [gx, gy - 0.09 * k, gz - 0.012], [gx, gy - 0.17 * k, gz], [gx, gy - 0.25 * k, gz + 0.03]], [0.03 * k, 0.062 * k, 0.045 * k, 0.006]), { ...B, k: 0.02 });
  S.add(place(spin(petal, 4, 0.2), { pos: [gx, gy + 0.09 * k, gz], rot: [PI, 0, 0], scale: k * 0.85 }), { k: 0.012, b: [gx, gy - 0.05 * k, gz, 0.2 * k] });
  // Knife-blade leaves.
  const leaf = (pts, wd, nrm) => { const t = tube(pts, [wd * 0.35, wd, wd * 0.8, 0.004], { n: 6 }); void nrm; const c0 = pts[1]; const g = (x, y, z) => { const d = t(x, y, z); return smax(d, abs((x - c0[0]) * 0.98 + (y - c0[1]) * 0.12) - 0.009, 0.006) - 0.003; }; g.bound = t.bound; S.add(g, { ...B, k: 0.014 }); };
  leaf([[P[3][0], P[3][1], P[3][2]], [P[3][0], P[3][1] + 0.14 * k, P[3][2] - 0.11 * k], [P[3][0], P[3][1] + 0.12 * k, P[3][2] - 0.26 * k], [P[3][0], P[3][1] + 0.0, P[3][2] - 0.34 * k]], 0.05 * k);
  leaf([[P[1][0], P[1][1], P[1][2]], [P[1][0], P[1][1] + 0.14 * k, P[1][2] - 0.02 * k], [P[1][0], P[1][1] + 0.27 * k, P[1][2] - 0.09 * k], [P[1][0], P[1][1] + 0.34 * k, P[1][2] - 0.19 * k]], 0.045 * k);
  leaf([[P[5][0], P[5][1], P[5][2]], [P[5][0], P[5][1] + 0.05 * k, P[5][2] - 0.11 * k], [P[5][0], P[5][1] - 0.04 * k, P[5][2] - 0.2 * k], [P[5][0], P[5][1] - 0.17 * k, P[5][2] - 0.21 * k]], 0.045 * k);
  // Openwork halo ring half way along the arm.
  const h = [(P[1][0] + P[2][0]) / 2, (P[1][1] + P[2][1]) / 2 + 0.01, (P[1][2] + P[2][2]) / 2], halo = new Sculpt();
  halo.add(torus(0, 0, 0, 0.105, 0.012, 'z'), B); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; halo.add(cone([cos(a) * 0.05, sin(a) * 0.05, 0], [cos(a) * 0.135, sin(a) * 0.135, 0], 0.009, 0.007), { ...B, k: 0.006 }); }
  S.add(place(halo, { pos: h, rot: [0.62, 0, 0], scale: k * 1.45 }), { k: 0.006, b: [...h, 0.23 * k] });
  // Hangings: chain, bells and little faces.
  const hang = (i, t, len, what, s) => {
    const a = P[i], b = P[i + 1], p = [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], e = p[1] - 0.03 - len;
    for (let y = p[1] - 0.045, q = 0; y > e + 0.012; y -= 0.031, q++) S.add(q & 1 ? torus(p[0], y, p[2], 0.0135, 0.0058, 'x') : torus(p[0], y, p[2], 0.0135, 0.0058, 'z'), { ...B, b: [p[0], y, p[2], 0.025] });
    if (what) S.add(place(what, { pos: [p[0], e, p[2]], scale: s, rot: [0.05 * sin(seed + i), seed + i, 0.08 * cos(seed * 2 + i)] }), { b: [p[0], e - 0.1 * s, p[2], 0.14 * s] });
  };
  hang(3, 0.55, 0.13, bell(), k * 1.05); hang(5, 0.7, 0.07, bell(), k * 0.85);
  const face = new Sculpt(); face.add(place(maskHead({ m: BRONZE, face: BRONZE, eye: SHELL, hollow: true }), { pos: [0, -0.115, 0], scale: 0.2 }), {});
  const a = P[2], b = P[3], p = [mix(a[0], b[0], 0.45), mix(a[1], b[1], 0.45), mix(a[2], b[2], 0.45)];
  hang(2, 0.45, 0.16, null, 1); S.add(place(face, { pos: [p[0], p[1] - 0.18, p[2]], scale: k * 1.1, rot: [0.12, 0.12 * sin(seed), 0.06 * cos(seed)] }), { b: [p[0], p[1] - 0.31, p[2], 0.19] });
  S.anchor = { flower: [fx, top, fz], bells: [3, 5].map((i, q) => { const t = [0.55, 0.7][q]; return [mix(P[i][0], P[i + 1][0], t), mix(P[i][1], P[i + 1][1], t) - [0.16, 0.1][q], mix(P[i][2], P[i + 1][2], t)]; }) };
  return S;
}
function mountain() { // folded sector: arch opening towards -z
  const S = new Sculpt(), Rm = (y) => 0.15 + 0.83 * pow(clamp(1 - y / 1.34), 1.5), H = 1.34;
  const prof = smoothProfile([...Array(12)].map((_, i) => { const y = i / 11 * H; return [Rm(y), y]; }), 3), outer = turn([[0, -0.05], [Rm(0), -0.05], ...prof, [0, H]], 0.006);
  const tun = (x, y, z) => { const w = 0.43, e = hypot(x / w, max(y, 0) / 0.72); return (e - 1) * 0.42; };
  const cloud = raster((u, v) => yunwen(u, v, 0.21, 1.6), 0, 0, 0.84, 0.84, 340, 340, true);
  S.add((x, y, z) => {
    let d = outer(x, y, z); if (d > 0.09) return d; const t = tun(x, y, z), a = atan2(x, -z);
    const rim = step(0.062, 0.05, t) * step(-0.02, 0, t); let h = 0.02 * rim;
    if (t > 0.062) { const u = (abs(a) - 0.2) * 0.62 + 0.4, v = y + 0.02; h = max(h, 0.013 * cloud(u, v - 0.84 * Math.floor(v / 0.84)) * step(0.06, 0.08, t) * step(1.25, 1.15, y)); }
    d -= h; d = smax(d, -(outer(x, y, z) + 0.065), 0.01); // shell
    return smax(d, -t, 0.012) * 0.85;
  }, B);
  return S;
}
export default () => {
  const S = new Sculpt();
  // Ground ring with thunder pattern.
  S.add((x, y, z) => { const r = hypot(x, z), a = atan2(z, x), d = hypot(max(abs(r - 0.985) - 0.075, 0), max(abs(y - 0.06) - 0.06, 0)) + min(max(abs(r - 0.985) - 0.075, abs(y - 0.06) - 0.06), 0) - 0.004; return abs(d) < 0.03 && r > 1.02 ? d - 0.009 * leiwen(a * 1.0504, y - 0.012, TAU * 1.0504 / 66, 1.75) * step(0.012, 0.02, y) * step(0.115, 0.105, y) : d; }, { ...B, b: [0, 0.06, 0, 1.08] });
  S.add(spin(mountain(), 3, PI / 3), { k: 0.02, b: [0, 0.6, 0, 1.25] });
  const tw = raster((u, v) => { let h = 0; for (const o of [-1, 0, 1]) for (const f of hook) h = max(h, f(u - o, v), f(u - o - 0.5, 1 - v)); return h; }, 0, 0, 1, 1, 160, 160, true), twr = tw; void twr;
  // Trunk with fluting, twisted vines and swollen nodes.
  S.add((x, y, z) => {
    if (y < 0.9 || y > 7.2) return hypot(max(hypot(x, z) - 0.1, 0), max(0.95 - y, y - 7.15, 0)) + 0.01;
    const r = hypot(x, z), R = trunkR(y), a = atan2(z, x); if (r > R + 0.3) return r - R - 0.12;
    let n = 0; for (const t of TIERS) { const q = (y - t.y) / 0.13; n = max(n, 0.075 * Math.exp(-q * q) * (1 + 0.25 * cos(a * 12)) , 0.03 * step(0.03, 0.015, abs(y - t.y - 0.21)), 0.03 * step(0.03, 0.015, abs(y - t.y + 0.19))); }
    const v1 = hypot(abs(((a / TAU * 2 + y * 1.15) % 1 + 1) % 1 - 0.5) * R * PI, 0), vine = 0.024 * sqrt(max(0, 1 - (v1 / 0.026) ** 2));
    const v2 = abs(((a / TAU * 3 - y * 0.8) % 1 + 1) % 1 - 0.5) * R * TAU / 3, vine2 = 0.013 * sqrt(max(0, 1 - (v2 / 0.016) ** 2));
    return (max(r - R - n - max(vine, vine2) - 0.005 * noise(x * 14, y * 2, z * 14) - 0.009 * tw(a / TAU * 4, frac(y / 0.24)) * step(0.12, 0.2, min(abs(y - 2.72), abs(y - 4.32), abs(y - 5.72))), 0.95 - y, y - 7.15)) * 0.72;
  }, { ...B, k: 0.03 });
  const flowers = [], bells = [];
  TIERS.forEach((t, i) => {
    const br = branch(t.reach, i * 2.1 + 1), rot = (p, a) => [p[0] * cos(a) - p[2] * sin(a), p[1] + t.y, p[0] * sin(a) + p[2] * cos(a)];
    S.add(place(spin(br, 3, t.phase), { pos: [0, t.y, 0] }), { k: 0.03, b: [0, t.y - 0.05, 0, t.reach * 1.2 + 0.1] });
    // Protruding-eyed masks grown into the trunk between the branches.
    const sc = [0.5, 0.42, 0.34][i], mk = new Sculpt(); mk.add(place(maskHead({ m: BRONZE, face: i === 1 ? GOLD : BRONZE, eye: SHELL, stalk: [0.42, 0.3, 0.42][i], cap: true }), { pos: [0, 0, -trunkR(t.y) - sc * 0.08], rot: [-0.16, 0, 0], scale: sc }), { b: [0, 0, -trunkR(t.y) - sc * 0.25, sc * 0.95] });
    S.add(place(spin(mk, 3, t.phase + PI / 3), { pos: [0, t.y + 0.02 - sc * 0.62, 0] }), { k: 0.02, b: [0, t.y - sc * 0.62, 0, 0.75] });
    for (let q = 0; q < 3; q++) { const a = t.phase + q * TAU / 3; const f = rot(br.anchor.flower, a); flowers.push([...f.map((v) => +v.toFixed(3)), +(-a).toFixed(3)]); for (const b of br.anchor.bells) bells.push(rot(b, a).map((v) => +v.toFixed(3))); }
  });
  // Finial: flame calyx holding a five-spoked sun wheel.
  const fin = new Sculpt(); fin.add(tube([[0, 6.75, -0.03], [0, 6.92, -0.12], [0, 7.02, -0.2], [0, 6.97, -0.27], [0, 6.9, -0.25]], [0.03, 0.045, 0.036, 0.02, 0.006]), B); S.add(spin(fin, 5, 0.2), { k: 0.02, b: [0, 6.9, 0, 0.36] });
  S.add(torus(0, 7.2, 0, 0.27, 0.026, 'z'), { ...B, k: 0.012, b: [0, 7.2, 0, 0.31] }).add(ellipsoid(0, 7.2, 0, 0.1, 0.1, 0.055), { ...B, k: 0.015 }).add(ellipsoid(0, 7.2, -0.05, 0.055, 0.03, 0.03), { mat: SHELL, k: 0.004 });
  for (let i = 0; i < 5; i++) { const a = PI / 2 + i / 5 * TAU; S.add(cone([cos(a) * 0.08, 7.2 + sin(a) * 0.08, 0], [cos(a) * 0.265, 7.2 + sin(a) * 0.265, 0], 0.022, 0.017), { ...B, k: 0.012, b: [cos(a) * 0.17, 7.2 + sin(a) * 0.17, 0, 0.13] }); }
  // Dragon: tail high on the trunk, two and a half turns down, over the front ridge, head reared at the visitor.
  const pts = [], turns = 2.5; for (let i = 0; i <= 26; i++) { const t = i / 26, a = -turns * TAU * (1 - t), y = mix(4.05, 1.5, t), r = mix(0.12, 0.275, pow(t, 0.7)); pts.push([sin(a) * r, y + 0.03 * sin(i), -cos(a) * r]); }
  pts.push([0.02, 1.24, -0.4], [0.03, 0.93, -0.55], [0.0, 0.66, -0.8], [-0.05, 0.56, -1.07], [-0.02, 0.72, -1.3], [0.02, 1.0, -1.3], [0.01, 1.2, -1.24], [0, 1.27, -1.28]);
  const back = (p) => { const r = hypot(p[0], p[2]) || 1, q = step(1.0, 0.8, p[1]) * step(-0.9, -1.1, p[2]), nk = step(-1.05, -1.25, p[2]) * step(0.65, 0.9, p[1]); return [p[0] / r * (1 - nk), 0.3 + q, p[2] / r * (1 - nk) * (1 - q * 0.7) + nk * 1.2]; };
  S.add(serpent(pts, [0.016, 0.036, 0.055, 0.068, 0.08, 0.09, 0.097, 0.1, 0.1, 0.092, 0.085], { n: 5, cell: 0.07, around: 11, relief: 0.13, fin: 0.55, finPitch: 1.5, ref: back }), { ...B, k: 0.02 });
  S.add(place(dragonHead({ eye: SHELL }), { pos: [0, 1.32, -1.48], scale: 0.5, rot: [-0.1, 0, 0] }), { k: 0.03, b: [0, 1.36, -1.5, 0.6] });
  const cl = claw(); // forelegs grip the ring, hind legs the trunk
  S.add(tube([[0.05, 0.64, -0.92], [0.2, 0.66, -0.9], [0.3, 0.46, -0.93], [0.31, 0.22, -0.98], [0.32, 0.17, -0.99]], [0.075, 0.066, 0.052, 0.042, 0.04]), { ...Y, k: 0.04 }).add(place(cl, { pos: [0.32, 0.115, -1.0], rot: [0, -0.25, 0], scale: 0.17 }), { sym: 1, k: 0.02, b: [0.32, 0.15, -1.02, 0.28] });
  S.add(tube([[0.3, 0.44, -0.9], [0.36, 0.5, -0.8], [0.4, 0.62, -0.74]], [0.04, 0.03, 0.005]), { ...Y, k: 0.02 }); // elbow plume
  S.add(tube([[0.06, 1.5, -0.3], [0.24, 1.55, -0.34], [0.33, 1.32, -0.36], [0.31, 1.14, -0.33]], [0.066, 0.055, 0.042, 0.034]), { ...Y, k: 0.035 }).add(place(cl, { pos: [0.31, 1.03, -0.33], rot: [0.9, -0.5, 0], scale: 0.14 }), { sym: 1, k: 0.02, b: [0.31, 1.06, -0.36, 0.25] });
  // Attendants kneeling under the arches.
  const kn = kneeler({ m: BRONZE, face: GOLD, eye: SHELL, hand: [0.07, 0.47, -0.27], elbow: [0.25, 0.42, -0.04], headTilt: 0.1 });
  S.add(spin(place(kn, { pos: [0, 0.11, -0.7], scale: 0.52 }), 3, PI / 3), { k: 0.02, b: [0, 0.4, 0, 1.15] });
  S.add(spin((() => { const p = new Sculpt(); p.add(box(0, 0.05, -0.72, 0.17, 0.07, 0.24, 0.02), B); return p; })(), 3, PI / 3), { k: 0.015, b: [0, 0.05, 0, 1.1] });
  S.and((x, y, z) => -y, { k: 0.01 });
  patina(S, { seed: 21, size: 2.1, cover: 0.5, thick: 0.005, gold: 0.55, blue: 0.35, streak: 1, extra(st, x, y, z, nx, ny, nz, ao, cav, metal) { if (metal < 0.5) { const k = clamp(0.6 + 0.45 * ao + noise(x * 40, y * 40, z * 40) * 0.4, 0.3, 1.05); st.c = st.c.map((v, i) => v * k * (i === 2 ? k : 1)); } } });
  return { sculpt: S, min: [-1.95, -0.04, -2.05], max: [1.95, 7.56, 1.95], voxel: 0.0085, tris: 150000, aoRadius: 0.4, cavity: 0.014, meta: { flowers, bells, dragonMouth: [0, 1.24, -1.78], top: [0, 7.2, 0] } };
};
