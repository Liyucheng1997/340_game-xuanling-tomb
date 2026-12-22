// 血尸 — a flayed corpse: exposed muscle, tendons, a torn-open flank and lidless eyes.
import { Sculpt, ellipsoid, tube, box, sphere, xf, mat, mixMat, mix, fbm, noise, ridged, worley, clamp, step, abs, max, min, hypot, sin, cos } from '../sdf.mjs';
import { J, bones, HEADBONES, muscle, flesh, hand, foot, ribs, MUS, MUSD, TEN, FAT, CLOT, RIB, NAIL } from './_body.mjs';
import { cranium, mandible } from './_skull.mjs';
export const variants = ['body', 'head'];

const M = flesh(), T = flesh(0.3);
function body() {
  const S = new Sculpt(), add0 = S.add.bind(S); S.add = (f, o) => add0(f, { ...o, k: (o.k || 0) * 1.7 + 0.0012 });
  const C = { rig: ['chest', 'spine'], sym: 1 }, sh = J.shoulder, el = J.elbow, ha = J.hand, hp = J.hip, kn = J.knee, ft = J.foot;
  // Core mass.
  S.add(ellipsoid(0, 1.335, 0.03, 0.118, 0.165, 0.082), { mat: MUSD, rig: ['chest', 'spine'] })
    .add(ellipsoid(0, 1.09, 0.025, 0.09, 0.13, 0.058), { mat: MUSD, rig: ['spine', 'hips', 'chest'], k: 0.05 })
    .add(ellipsoid(0, 0.945, 0.012, 0.118, 0.075, 0.075), { mat: MUSD, rig: ['hips'], k: 0.04 });
  ribs(S, { from: 1, to: 10, k: 0.008, m: mixMat(RIB, MUS, 0.35) });
  // Torn flank: carve a cavity on the left and leave bare ribs across it.
  S.sub(ellipsoid(0.085, 1.225, -0.035, 0.07, 0.075, 0.07), { k: 0.014, mat: CLOT });
  ribs(S, { from: 5, to: 10, m: RIB, side: 1, r: 0.0058 });
  for (let i = 0; i < 7; i++) S.add(tube([[0.045 + noise(i, 1, 2) * 0.03, 1.29 - i * 0.014, -0.05], [0.07, 1.25 - i * 0.02, -0.03 + noise(i, 4, 1) * 0.03], [0.1, 1.2 - i * 0.012, -0.01]], 0.0022), { mat: TEN, rig: ['spine', 'chest'], k: 0.004 });
  S.add(tube([[0.03, 1.19, -0.02], [0.07, 1.17, -0.045], [0.05, 1.14, -0.055], [0.085, 1.125, -0.04], [0.06, 1.105, -0.05]], [0.013, 0.016, 0.014, 0.015, 0.01]), { mat: mat(0x4a1a1a, 0.25, 0, 0), rig: ['spine'], k: 0.006 });
  // Spine erectors and vertebral ridge.
  S.add(muscle([[0.028, 1.5, 0.075], [0.034, 1.3, 0.118], [0.03, 1.1, 0.075], [0.03, 0.95, 0.075]], [0.014, 0.024, 0.026, 0.02], { n: [0, 0, 1], s: 0.7 }), { ...C, mat: M, k: 0.012, rig: ['chest', 'spine', 'hips', 'neck'] });
  for (let i = 0; i < 15; i++) { const y = 1.5 - i * 0.037, z = i < 7 ? 0.105 + sin(i / 7 * 1.6) * 0.024 : 0.128 - (i - 7) * 0.0052; S.add(ellipsoid(0, y, z, 0.007, 0.012, 0.015), { mat: RIB, rig: ['chest', 'spine', 'hips'], k: 0.01, b: [0, y, z, 0.02] }); }
  // Chest: pectoral fan.
  for (let i = 0; i < 4; i++) { const y = 1.435 - i * 0.034; S.add(muscle([[0.012, y, -0.052 - i * 0.004], [0.075, y - 0.004, -0.064 - i * 0.002], [0.13, 1.41 - i * 0.012, -0.036], [0.19, 1.385 - i * 0.014, 0.01]], [0.013, 0.023, 0.021, 0.008], { n: [0.25, 0.1, -1], s: 0.55 }), { ...C, mat: T, k: 0.007, rig: ['chest', 'shoulder*'] }); }
  // Sternum, clavicle, scapula.
  S.add(box(0, 1.36, -0.062, 0.012, 0.075, 0.006, 0.005), { mat: TEN, rig: ['chest'], k: 0.012 })
    .add(tube([[0.014, 1.452, -0.05], [0.07, 1.468, -0.042], [0.12, 1.474, 0.0], [0.17, 1.468, 0.018]], [0.0095, 0.0075, 0.0072, 0.0095]), { ...C, mat: RIB, k: 0.006, rig: ['chest', 'shoulder*'] })
    .add(tube([[0.06, 1.4, 0.13], [0.11, 1.43, 0.125], [0.172, 1.465, 0.055]], [0.008, 0.009, 0.01]), { ...C, mat: mixMat(RIB, MUS, 0.4), k: 0.012 });
  // Serratus, lats, obliques, abs.
  for (let i = 0; i < 5; i++) S.add(muscle([[0.102 + i * 0.002, 1.31 - i * 0.03, -0.042], [0.135, 1.335 - i * 0.03, 0.0], [0.132, 1.36 - i * 0.025, 0.05]], [0.006, 0.0115, 0.008], { n: [1, 0, -0.3], s: 0.6 }), { ...C, sym: 0, mat: (x, y, z, f) => T(x, y, z, f), k: 0.004, rig: ['chest'], b: null }); 
  for (let i = 0; i < 5; i++) S.add((() => { const f = muscle([[-0.102 - i * 0.002, 1.31 - i * 0.03, -0.042], [-0.135, 1.335 - i * 0.03, 0.0], [-0.132, 1.36 - i * 0.025, 0.05]], [0.006, 0.0115, 0.008], { n: [-1, 0, -0.3], s: 0.6 }); return f; })(), { mat: T, k: 0.004, rig: ['chest'] });
  for (let i = 0; i < 4; i++) S.add(muscle([[0.03 + i * 0.006, 1.02 + i * 0.05, 0.09], [0.09, 1.12 + i * 0.05, 0.102], [0.138, 1.26 + i * 0.03, 0.07], [0.178, 1.38, 0.035]], [0.01, 0.023, 0.022, 0.009], { n: [0.5, 0, 1], s: 0.5 }), { ...C, mat: T, k: 0.008, rig: ['spine', 'chest', 'shoulder*'] });
  for (let i = 0; i < 4; i++) S.add(muscle([[-0.03 - i * 0.012, 0.965 + i * 0.004, -0.058 + i * 0.012], [-0.085, 1.05 + i * 0.014, -0.034 + i * 0.012], [-0.112, 1.16 + i * 0.012, 0.01 + i * 0.014]], [0.008, 0.018, 0.012], { n: [-1, 0, -0.7], s: 0.5 }), { mat: T, k: 0.007, rig: ['hips', 'spine', 'chest'] });
  for (let i = 0; i < 4; i++) S.add(muscle([[0.03 + i * 0.012, 0.965 + i * 0.004, -0.058 + i * 0.012], [0.082, 1.03 + i * 0.012, -0.03 + i * 0.012], [0.104, 1.1 + i * 0.012, 0.01 + i * 0.014]], [0.008, 0.017, 0.006], { n: [1, 0, -0.7], s: 0.5 }), { mat: T, k: 0.007, rig: ['hips', 'spine'] });
  for (const g of [1, -1]) for (let i = 0; i < 4; i++) { if (g > 0 && i < 2) continue; const y = 1.225 - i * 0.055; S.add(muscle([[g * 0.024, y + 0.028, -0.052 + i * 0.003], [g * 0.026, y, -0.062 + i * 0.004], [g * 0.024, y - 0.028, -0.052 + i * 0.004]], [0.013, 0.021, 0.013], { n: [0, 0, 1], s: 0.6 }), { mat: T, k: 0.005, rig: ['spine', 'chest', 'hips'] }); }
  // Neck.
  S.add(tube([[0, 1.45, 0.035], [0, 1.6, 0.025]], [0.036, 0.03]), { mat: MUSD, rig: ['neck', 'chest', 'head'], k: 0.03 })
    .add(muscle([[0.012, 1.455, -0.046], [0.035, 1.51, -0.022], [0.052, 1.585, 0.028]], [0.0075, 0.0125, 0.009], { freq: 1100 }), { ...C, mat: T, k: 0.005, rig: ['neck', 'chest', 'head'] })
    .add(tube([[0, 1.45, -0.045], [0, 1.53, -0.03], [0, 1.6, -0.028]], [0.013, 0.0125, 0.014]), { mat: (x, y, z) => mixMat(TEN, MUS, 0.45 + 0.4 * sin(y * 900)), rig: ['neck', 'chest', 'head'], k: 0.006 })
    .add(muscle([[0.022, 1.6, 0.062], [0.045, 1.53, 0.068], [0.1, 1.485, 0.05], [0.168, 1.472, 0.025]], [0.012, 0.019, 0.019, 0.008], { n: [0, 0.6, 1], s: 0.7 }), { ...C, mat: T, k: 0.01, rig: ['neck', 'chest', 'head'] })
    .add(muscle([[0.012, 1.46, 0.1], [0.06, 1.42, 0.122], [0.13, 1.44, 0.1], [0.172, 1.462, 0.05]], [0.01, 0.02, 0.018, 0.007], { n: [0, 0.2, 1], s: 0.5 }), { ...C, mat: T, k: 0.008, rig: ['chest', 'shoulder*'] });
  // Deltoid: three heads.
  const A = { sym: 1, mat: T, rig: ['shoulder*', 'chest'] };
  S.add(muscle([[0.13, 1.468, -0.012], [0.19, 1.44, -0.022], [0.225, 1.34, 0.01], [0.232, 1.29, 0.03]], [0.009, 0.023, 0.02, 0.007]), { ...A, k: 0.006 })
    .add(muscle([[0.165, 1.475, 0.02], [0.215, 1.44, 0.024], [0.242, 1.34, 0.03], [0.236, 1.28, 0.034]], [0.009, 0.025, 0.021, 0.007]), { ...A, k: 0.006 })
    .add(muscle([[0.14, 1.455, 0.085], [0.19, 1.43, 0.068], [0.225, 1.34, 0.052], [0.234, 1.29, 0.04]], [0.009, 0.023, 0.019, 0.007]), { ...A, k: 0.006 });
  // Upper arm.
  const L = (p, q, t, o = [0, 0, 0]) => [mix(p[0], q[0], t) + o[0], mix(p[1], q[1], t) + o[1], mix(p[2], q[2], t) + o[2]], AR = { sym: 1, mat: T, rig: ['shoulder*', 'elbow*'] };
  S.add(tube([sh, el], [0.017, 0.015]), { ...AR, mat: MUSD, k: 0.01 })
    .add(muscle([L(sh, el, 0.18, [0, 0, -0.018]), L(sh, el, 0.5, [-0.004, 0, -0.027]), L(sh, el, 0.8, [0, 0, -0.02]), L(sh, el, 1.08, [0.002, 0, -0.012])], [0.009, 0.0215, 0.017, 0.004]), { ...AR, k: 0.006 })
    .add(muscle([L(sh, el, 0.2, [-0.012, 0, -0.008]), L(sh, el, 0.5, [-0.02, 0, -0.012]), L(sh, el, 0.95, [-0.014, 0, -0.01])], [0.008, 0.016, 0.006]), { ...AR, k: 0.006 })
    .add(muscle([L(sh, el, 0.12, [0.0, 0, 0.022]), L(sh, el, 0.45, [0.01, 0, 0.026]), L(sh, el, 0.75, [0.006, 0, 0.022]), L(sh, el, 1.0, [0, 0, 0.018])], [0.01, 0.0215, 0.013, 0.0065]), { ...AR, k: 0.006 })
    .add(muscle([L(sh, el, 0.2, [-0.016, 0, 0.014]), L(sh, el, 0.5, [-0.018, 0, 0.018]), L(sh, el, 0.95, [-0.004, 0, 0.018])], [0.008, 0.0175, 0.006]), { ...AR, k: 0.006 })
    .add(ellipsoid(el[0], el[1], el[2] + 0.015, 0.0155, 0.018, 0.014), { ...AR, mat: mixMat(RIB, TEN, 0.5), k: 0.014, b: [el[0], el[1], el[2] + 0.015, 0.025] });
  // Forearm bundle: bellies near the elbow running into long tendons.
  const FR = { sym: 1, mat: flesh(0.42), rig: ['elbow*', 'hand*', 'shoulder*'] };
  S.add(tube([el, ha], [0.013, 0.012]), { ...FR, mat: MUSD, k: 0.01 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.4, ox = cos(a), oz = sin(a); S.add(muscle([L(el, ha, -0.06, [ox * 0.012, 0, oz * 0.012]), L(el, ha, 0.24, [ox * 0.02, 0, oz * 0.02]), L(el, ha, 0.52, [ox * 0.015, 0, oz * 0.016]), L(el, ha, 0.78, [ox * 0.008, 0, oz * 0.013]), L(el, ha, 1.02, [ox * 0.005, 0, oz * 0.014])], [0.006, 0.0125, 0.0095, 0.0045, 0.0034], { freq: 1200 }), { ...FR, k: 0.0035 }); }
  hand(S);
  // Pelvis, glutes and thighs.
  const G = { sym: 1, mat: T, rig: ['hips', 'hip*'] }, TH = { sym: 1, mat: T, rig: ['hip*', 'knee*', 'hips'] };
  S.add(tube([[0.055, 0.985, -0.056], [0.1, 1.018, -0.022], [0.118, 1.012, 0.03], [0.07, 0.99, 0.08]], [0.009, 0.0105, 0.011, 0.009]), { ...G, mat: mixMat(RIB, MUS, 0.25), k: 0.012 });
  for (let i = 0; i < 4; i++) S.add(muscle([[0.03 + i * 0.022, 0.99 - i * 0.004, 0.082 - i * 0.012], [0.075 + i * 0.012, 0.925, 0.088 - i * 0.014], [0.125, 0.855 - i * 0.004, 0.034]], [0.01, 0.026, 0.009]), { ...G, k: 0.007 });
  S.add(tube([hp, kn], [0.026, 0.017]), { ...TH, mat: MUSD, k: 0.012 })
    .add(muscle([[0.085, 0.985, -0.055], L(hp, kn, 0.35, [0, 0, -0.045]), L(hp, kn, 0.65, [0, 0, -0.038]), L(hp, kn, 0.95, [0, 0, -0.03])], [0.008, 0.026, 0.022, 0.008]), { ...TH, k: 0.006 })
    .add(muscle([L(hp, kn, 0.05, [0.04, 0, 0]), L(hp, kn, 0.4, [0.036, 0, -0.022]), L(hp, kn, 0.72, [0.026, 0, -0.022]), L(hp, kn, 0.98, [0.014, 0, -0.026])], [0.012, 0.029, 0.022, 0.007]), { ...TH, k: 0.006 })
    .add(muscle([L(hp, kn, 0.25, [-0.022, 0, -0.026]), L(hp, kn, 0.6, [-0.022, 0, -0.026]), L(hp, kn, 0.84, [-0.022, 0, -0.022]), L(hp, kn, 1.0, [-0.012, 0, -0.022])], [0.01, 0.02, 0.022, 0.007]), { ...TH, k: 0.006 })
    .add(muscle([[0.108, 0.99, -0.045], L(hp, kn, 0.3, [-0.018, 0, -0.04]), L(hp, kn, 0.7, [-0.034, 0, -0.008]), L(hp, kn, 1.04, [-0.018, 0, 0.004])], [0.005, 0.009, 0.009, 0.005]), { ...TH, k: 0.004 })
    .add(muscle([[0.03, 0.9, 0.0], L(hp, kn, 0.3, [-0.036, 0, 0.004]), L(hp, kn, 0.65, [-0.022, 0, 0.012])], [0.012, 0.027, 0.009]), { ...TH, k: 0.008 })
    .add(muscle([[0.065, 0.88, 0.055], L(hp, kn, 0.45, [-0.014, 0, 0.044]), L(hp, kn, 0.8, [-0.02, 0, 0.034]), L(hp, kn, 1.06, [-0.02, 0, 0.026])], [0.011, 0.024, 0.015, 0.005]), { ...TH, k: 0.006 })
    .add(muscle([[0.085, 0.88, 0.055], L(hp, kn, 0.45, [0.018, 0, 0.042]), L(hp, kn, 0.8, [0.02, 0, 0.032]), L(hp, kn, 1.06, [0.02, 0, 0.024])], [0.011, 0.024, 0.015, 0.005]), { ...TH, k: 0.006 });
  // Knee and shin.
  const SK = { sym: 1, mat: T, rig: ['knee*', 'foot*', 'hip*'] };
  S.add(ellipsoid(kn[0], kn[1] + 0.012, kn[2] - 0.034, 0.021, 0.024, 0.012), { ...SK, mat: mixMat(RIB, TEN, 0.4), k: 0.012, b: [kn[0], kn[1] + 0.012, kn[2] - 0.034, 0.03] })
    .add(tube([[kn[0], kn[1] - 0.012, kn[2] - 0.034], [kn[0], kn[1] - 0.055, kn[2] - 0.03]], [0.0075, 0.007]), { ...SK, mat: TEN, k: 0.006 })
    .add(tube([kn, ft], [0.02, 0.014]), { ...SK, mat: MUSD, k: 0.012 })
    .add(tube([L(kn, ft, 0.08, [-0.004, 0, -0.026]), L(kn, ft, 0.5, [-0.006, 0, -0.024]), L(kn, ft, 0.95, [-0.01, 0, -0.014])], [0.009, 0.0065, 0.007]), { ...SK, mat: RIB, k: 0.007 })
    .add(muscle([L(kn, ft, 0.04, [0.018, 0, -0.018]), L(kn, ft, 0.35, [0.014, 0, -0.026]), L(kn, ft, 0.7, [0.006, 0, -0.022]), L(kn, ft, 1.05, [-0.01, 0, -0.028])], [0.007, 0.0145, 0.007, 0.004]), { ...SK, k: 0.004 })
    .add(muscle([L(kn, ft, 0.05, [0.024, 0, 0.0]), L(kn, ft, 0.35, [0.026, 0, -0.004]), L(kn, ft, 0.75, [0.018, 0, 0.004]), L(kn, ft, 1.0, [0.022, 0, 0.012])], [0.007, 0.0125, 0.007, 0.0045]), { ...SK, k: 0.004 })
    .add(muscle([L(kn, ft, -0.05, [-0.02, 0, 0.018]), L(kn, ft, 0.25, [-0.018, 0, 0.042]), L(kn, ft, 0.55, [-0.008, 0, 0.034]), L(kn, ft, 0.95, [0, -0.01, 0.034])], [0.009, 0.0255, 0.013, 0.006]), { ...SK, k: 0.005 })
    .add(muscle([L(kn, ft, -0.05, [0.02, 0, 0.018]), L(kn, ft, 0.24, [0.018, 0, 0.04]), L(kn, ft, 0.52, [0.008, 0, 0.034]), L(kn, ft, 0.95, [0, -0.01, 0.034])], [0.009, 0.023, 0.012, 0.006]), { ...SK, k: 0.005 });
  foot(S);
  // Shreds of skin still hanging.
  const SKIN = mat(0x3a2c22, 0.6, 0, 0);
  for (const [p, l, w, n] of [[[-0.128, 1.33, -0.035], 0.2, 0.034, [-1, 0, -0.5]], [[0.133, 1.2, 0.03], 0.16, 0.026, [1, 0, 0.2]], [[-0.05, 1.06, 0.088], 0.19, 0.045, [0, 0, 1]], [[0.06, 0.99, -0.062], 0.21, 0.035, [0.4, 0, -1]], [[-0.13, 0.8, -0.03], 0.2, 0.026, [-1, 0, -0.4]]]) {
    const f = muscle([p, [p[0] * 1.06, p[1] - l * 0.5, p[2] * 1.2], [p[0] * 1.09, p[1] - l, p[2] * 1.25]], [w, w * 1.05, w * 0.55], { n, s: 0.09, fib: 0 });
    const g = (x, y, z) => max(f(x, y, z), 0.011 - 0.02 * abs(fbm(x * 40, y * 13, z * 40, 3)) - 0.02 * clamp((y - p[1] + l) / l)); g.bound = f.bound;
    S.add(g, { mat: SKIN, k: 0.003, rig: p[1] > 1.1 ? ['chest', 'spine'] : p[1] > 0.95 ? ['hips', 'spine'] : ['hipR', 'hips'] });
  }
  gore(S);
  return { sculpt: S, bones: bones(), min: [-0.52, -0.02, -0.26], max: [0.52, 1.66, 0.24], voxel: 0.0026, tris: 74000, aoRadius: 0.12, cavity: 0.005 };
}
function gore(S, scale = 1) {
  S.displace = (x, y, z) => fbm(x * 70, y * 70, z * 70, 2) * 0.0008 * scale;
  S.paint = (st, x, y, z, a, b, c, ao, cav) => {
    const n = fbm(x * 14, y * 14, z * 14, 4), f = fbm(x * 45, y * 22, z * 45, 3);
    // Yellow fat pads, black clots, dark crevices, glistening ridges.
    const fat = step(0.3, 0.55, fbm(x * 21 + 5, y * 21, z * 21, 3)) * 0.4; let m = mixMat(st, FAT, st.c[0] < 0.5 ? fat : 0);
    m = mixMat(m, CLOT, clamp((1 - ao) * 1.35 + max(0, n) * 0.85 - 0.08)); m = mixMat(m, CLOT, step(0.25, 0.6, f) * 0.5);
    const v = ridged(x * 26, y * 11, z * 26, 3); if (v > 0.93) m = mixMat(m, mat(0x24060a, 0.25, 0, 0), (v - 0.93) * 11);
    const bone = clamp((m.c[1] - 0.2) * 3); m = mixMat(m, mat(0x4a1610, 0.3, 0, 0), bone * clamp(0.62 + n * 0.9 + f * 0.5) * 0.85);
    st.c = m.c.map((q) => q * (0.86 + clamp(cav) * 0.5)); st.d = 0; st.r = clamp(m.r - 0.08 + n * 0.25, 0.14, 0.8); st.m = 0;
  };
}
const OPEN = 0.26;
function head() {
  const S = new Sculpt(), H = new Sculpt(), at = (p) => [p[0], p[1] + 0.045, p[2] - 0.012];
  const O = { rig: ['head'], sym: 1 }, JW = { rig: ['jaw', 'head'], sym: 1 }, sk = cranium({ skip: [4, 11] }), jw = mandible({ skip: [6, 9] }); const wrap = (P) => { const Q = new Sculpt(); for (const p of P.parts) Q.parts.push(p); return Q; };
  const place = (ch, rig, open = 0) => { const c = Math.cos(open), s = Math.sin(open), py = -0.022, pz = 0.002; const g = new Sculpt(); g.child = ch; g.d = (x, y, z) => { y -= 0.045; z += 0.012; const a = y - py, b = z - pz; return ch.d(x, py + c * a - s * b, pz + s * a + c * b); }; g.state = (x, y, z, o) => { y -= 0.045; z += 0.012; const a = y - py, b = z - pz; return ch.state(x, py + c * a - s * b, pz + s * a + c * b, o); }; S.add(g, { rig }); };
  place(wrap(sk), ['head']); place(wrap(jw), ['jaw'], OPEN);
  const jo = (p) => { const c = cos(OPEN), s = sin(OPEN), a = p[1] + 0.022, b = p[2] - 0.002; return [p[0], -0.022 + c * a + s * b, 0.002 - s * a + c * b]; };
  const B = flesh(0.2), m = (pts, r, o = {}) => muscle(pts.map(at), r, { freq: 1700, fib: 0.0004, ...o });
  // Scalp and temple muscle draped over the cranium.
  // Torn flesh: an offset of the skull itself whose thickness follows ragged noise.
  const RAW = (x, y, z) => mixMat(mat(0x4a120d, 0.35, 0, 0), mixMat(CLOT, FAT, step(0.1, 0.5, fbm(x * 50, y * 50, z * 50, 3)) * 0.35), clamp(0.45 + fbm(x * 38, y * 38, z * 38, 4) * 1.3));
  const flap = (g, bias, py) => (x, y, z) => { const n = fbm(x * 24 + 3, y * 24, z * 24, 4), fibre = ridged(x * 90, y * 34, z * 90, 3); return g(x, y, z) - 0.0052 * step(-0.12, 0.16, n + bias(x, y, z)) + 0.0036 - fibre * 0.0016; };
  S.add(flap((x, y, z) => sk.d(x, y - 0.045, z + 0.012), (x, y, z) => 0.18 - step(0.1, 0.17, y) * 0.25 - step(-0.004, -0.012, y) * step(-0.045, -0.06, z) * 1.2), { mat: RAW, rig: ['head'], k: 0.003 });
  S.add(flap((x, y, z) => S.parts[1].child.d(x, y, z), (x, y, z) => { const a = y - 0.045 + 0.022, b = z + 0.012 - 0.002, ly = -0.022 + cos(OPEN) * a - sin(OPEN) * b; return 0.14 - step(-0.09, -0.08, ly) * step(-0.02, -0.035, z) * 1.2; }), { mat: RAW, rig: ['jaw'], k: 0.003 });
  for (let i = 0; i < 6; i++) S.add(m([[0.071, 0.062 - i * 0.004 + (i % 2) * 0.003, 0.03 - i * 0.014], [0.0705 - i * 0.0022, 0.03, 0.004 - i * 0.0085], [0.058, -0.008, -0.022 - i * 0.002]], [0.004, 0.009, 0.004], { n: [1, 0, -0.2], s: 0.55 }), { ...O, mat: B, k: 0.003 });
  // Orbicularis rings, lidless eyes.
  const ring = (R, r, z) => { const p = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283; p.push([0.0315 + cos(a) * R * 1.08, -0.001 + sin(a) * R * 0.92, z + (cos(a) * 0.35 + 0.35) * R * 0.75 + abs(sin(a)) * 0.002]); } return m(p, [r, r], { seg: 2 }); };
  S.add(ring(0.0205, 0.0036, -0.0815), { ...O, mat: flesh(0.01), k: 0.003 }).add(ring(0.0168, 0.0028, -0.0795), { ...O, mat: flesh(0.01), k: 0.0025 });
  const eye = at([0.0312, -0.001, -0.0625]);
  S.add((x, y, z) => hypot(x - eye[0], y - eye[1], z - eye[2]) - 0.0136, { ...O, sym: 0, b: [...eye, 0.0145], k: 0, mat: (x, y, z) => { const r = hypot(x - eye[0] + 0.0012, y - eye[1] - 0.0022); const v = ridged(x * 190, y * 190, z * 190, 3); if (z > eye[2]) return MUSD; const W = mixMat(mat(0x9c957e, 0.12, 0, 0), mat(0x4a0e0a, 0.12, 0, 0), clamp((v - 0.72) * 3) * 0.8 + step(0.008, 0.013, r) * 0.6); return r < 0.0014 ? mat(0x1a1712, 0.08, 0, 0) : r < 0.0058 ? mixMat(mat(0xa8a894, 0.1, 0, 0), mat(0x747868, 0.1, 0, 0), step(0.0035, 0.0062, r) * 0.9 + noise(x * 900, y * 900, 0) * 0.3) : W; } });
  // The right eye is gone: a clotted socket with a dangling nerve.
  S.add(ellipsoid(-eye[0], eye[1] - 0.003, eye[2] + 0.004, 0.013, 0.011, 0.012), { mat: CLOT, rig: ['head'], k: 0.006 });
  S.add(tube([[-eye[0], eye[1], eye[2] - 0.004], [-eye[0] + 0.002, eye[1] - 0.008, eye[2] - 0.02], [-eye[0] - 0.004, eye[1] - 0.03, eye[2] - 0.0265], [-eye[0] - 0.002, eye[1] - 0.05, eye[2] - 0.024]], [0.0026, 0.0019, 0.0016, 0.0009]), { mat: mat(0x5a1a14, 0.2, 0, 0), rig: ['head'], k: 0.002 });
  // Face straps.
  for (const [a, b, c, r] of [[[0.045, -0.016, -0.064], [0.037, -0.036, -0.075], [0.026, -0.053, -0.082], 0.0052], [[0.051, -0.017, -0.06], [0.044, -0.042, -0.068], [0.03, -0.061, -0.078], 0.0055], [[0.024, -0.02, -0.088], [0.021, -0.036, -0.089], [0.018, -0.049, -0.089], 0.0045], [[0.012, -0.006, -0.091], [0.014, -0.028, -0.095], [0.013, -0.046, -0.092], 0.004]]) S.add(m([a, b, c], [r * 0.7, r, r * 0.55], { n: [0.5, 0, -1], s: 0.65 }), { ...O, mat: B, k: 0.003, rig: ['head'] });
  for (let i = 0; i < 4; i++) S.add(m([[0.058 - i * 0.0012, -0.017, -0.042 + i * 0.012], [0.058, -0.047, -0.03 + i * 0.01], jo([0.05, -0.081, -0.018 + i * 0.007])], [0.0055, 0.0092, 0.0055], { n: [1, 0, -0.3], s: 0.6 }), { ...JW, mat: B, k: 0.003 });
  // Lower face: chin straps, gum flesh, sinew strings bridging an open cheek.
  for (const [a, b, c, r] of [[[0.028, -0.082, -0.066], [0.02, -0.094, -0.081], [0.01, -0.103, -0.088], 0.005], [[0.012, -0.088, -0.085], [0.011, -0.097, -0.088], [0.008, -0.106, -0.087], 0.0046]]) S.add(m([a, b, c].map(jo), [r * 0.7, r, r * 0.6]), { ...JW, mat: B, k: 0.003, rig: ['jaw'] });
  for (let i = 0; i < 6; i++) S.add(tube([at([0.034 + i * 0.0036, -0.05, -0.062 + i * 0.008]), at([0.036 + i * 0.0034 + (i % 2) * 0.002, -0.07, -0.056 + i * 0.008]), at(jo([0.035 + i * 0.0032, -0.08, -0.054 + i * 0.0085]))], [0.0024, 0.0009 + (i % 3) * 0.0007, 0.0024]), { ...JW, mat: TEN, k: 0.0015 });
  for (const g of [1, -1]) { const pts = [[g * 0.052, -0.03, -0.03], [g * 0.05, -0.06, -0.034], [g * 0.042, -0.088, -0.04]].map(at), f = muscle(pts, [0.016, 0.017, 0.012], { n: [1, 0, 0], s: 0.12, fib: 0 }), q = (x, y, z) => max(f(x, y, z), 0.0036 - 0.012 * abs(fbm(x * 70 + g, y * 40, z * 70, 3))); q.bound = f.bound; S.add(q, { mat: RAW, rig: ['jaw', 'head'], k: 0.003 }); }
  // Tongue and throat.
  S.add(tube([at([0, -0.066, -0.005]), at(jo([0, -0.066, -0.04])), at(jo([0.004, -0.066, -0.066]))], [0.013, 0.0125, 0.007]), { mat: mat(0x3a1212, 0.2, 0, 0), rig: ['jaw'], k: 0.004 })
    .add(ellipsoid(0, -0.02, 0.012, 0.036, 0.034, 0.034), { mat: MUSD, rig: ['head'], k: 0.02 })
    .add(tube([[0, -0.01, 0.015], [0, -0.06, 0.018]], [0.034, 0.032]), { mat: MUSD, rig: ['head'], k: 0.015 });
  gore(S, 0.5); const p0 = S.paint; S.paint = (st, x, y, z, a, b, c, ao, cav) => { const ey = hypot(x - eye[0], y - eye[1], z - eye[2]) < 0.0141 && st.r < 0.13, tooth = st.c[0] > 0.7 && st.r < 0.45; if (ey) { st.r = 0.07; return; } if (tooth) { const k = clamp((1 - ao) * 1.9 + 0.18 + fbm(x * 60, y * 160, z * 60, 3) * 1.3 + step(0.3, -0.6, cav) * 0.6); const mm = mixMat(mixMat(st, mat(0x6e5a34, 0.3, 0, 0), 0.6), mat(0x2c0705, 0.3, 0, 0), k); st.c = mm.c; st.r = 0.25; return; } p0(st, x, y, z, a, b, c, ao, cav); };
  return { sculpt: S, bones: HEADBONES, min: [-0.1, -0.11, -0.13], max: [0.1, 0.18, 0.13], voxel: 0.00085, tris: 52000, aoRadius: 0.035, cavity: 0.002, normalWeight: 0.15 };
}
export default (v) => (v === 'head' ? head() : body());
