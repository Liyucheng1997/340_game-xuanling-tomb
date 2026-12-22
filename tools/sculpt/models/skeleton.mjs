// Complete human skeletons. lying/armor: head towards -z on y=0. sitting: back to a wall at z=+0.3, legs to -z. crawl: dragging itself towards -z.
import { Sculpt, mat, mixMat, clamp, step, mix, abs, min, max, sin, cos, sqrt, PI, TAU, smin, smax, hypot, fbm, noise, ridged, rng, worley } from '../sdf.mjs';
import { Fast, Placed, E, Bx, T, shaft, M, ap, mul, rot, aim, add, vsub, nrm, cross, lerp3, rv } from './_rem_lib.mjs';
import { pose, BONE, STAIN } from './_rem_bones.mjs';
import { drape, remainsPaint } from './_rem_cloth.mjs';
export const variants = ['lying', 'sitting', 'crawl', 'armor'];

const R = (...a) => rot(...a);
export default (v) => {
  const S = new Fast(0.05, 0.13); let box, J, tris = 56000; const rnd = rng({ lying: 5, sitting: 9, crawl: 12, armor: 21 }[v]);
  if (v === 'lying' || v === 'armor') {
    const arm = v === 'armor';
    // Supine: body up (+y) becomes world -z, front (-z) becomes world +y.
    const base = [1, 0, 0, 0, 0, -1, 0, -1, 0].map((q, i) => q); // columns: x->x, y->-z, z->-y
    const P = { pelvis: M([0, 0.096, 0.02], mul(M([0, 0, 0], [1, 0, 0, 0, 0, -1, 0, 1, 0]), M([0, 0, 0], R(0, 0, 0))).r) };
    P.pelvis.r = [-1, 0, 0, 0, 0, -1, 0, -1, 0];
    P.bend = (t, i) => [i < 5 ? 0.045 : i < 17 ? -0.02 : 0.01, 0.0, (arm ? -0.008 : 0.012) * sin(t * 7)];
    P.tilt = -0.16; P.head = arm ? [0.1, -0.5, 0.05] : [0.12, 0.62, 0.05]; P.jaw = arm ? 0.55 : 0.4; P.jawTwist = 0.08; P.jawOff = [0, -0.006, 0.004];
    P.ribs = (i, s) => [0.16 + i * 0.012, 0, (s > 0 ? 0.1 : 0.06) + 0.02 * sin(i * 2.3 + s)]; P.sternumM = [0, -0.014, 0.0];
    P.cartilage = (i, s) => (arm ? i < 5 : (i * 3 + s) % 4 !== 0 && i < 6);
    P.broken = arm ? { r5a: 6, r6a: 7 } : { r7b: 7, r8a: 5 };
    P.jitter = (n) => (arm ? { r7a: M([0.03, 0.02, 0.03], R(0.5, 0.2, 0.3)) } : { r9b: M([-0.05, 0.05, 0.04], R(0.7, 0.1, -0.5)), r10a: M([0.05, -0.02, 0.05], R(0.6, 0.4, 0.4)) })[n] || null;
    P.armR = { hand: arm ? [-0.05, 0.215, -0.17] : [-0.33, 0.022, 0.12], pole: arm ? [-1, -0.25, 0.1] : [-0.7, 0.05, 0.3], palm: arm ? [0.1, -1, 0] : [0.15, 1, 0], elbowFront: [0, 1, 0], curl: arm ? [0.5, 0.75, 0.8, 0.85, 0.9] : [0.25, 0.5, 0.45, 0.6, 0.7], off: [-0.0, 0.0, 0.02], scap: [0.1, 0, 0] };
    P.armL = { hand: arm ? [0.37, 0.02, 0.05] : [0.06, 0.2, -0.13], pole: [1, -0.2, 0.2], palm: arm ? [0, 1, 0] : [0, -1, 0], elbowFront: [0, 1, 0], curl: arm ? [0.3, 0.4, 0.35, 0.4, 0.5] : [0.4, 0.55, 0.5, 0.5, 0.55], off: [0, 0, 0.02], dir: arm ? null : [-0.95, 0.0, -0.25] };
    P.legR = { foot: [-0.15, 0.05, 0.815], pole: [-0.35, 1, 0], up: [0, 0, -1], toe: [-0.62, 0.78, 0.1] }; P.legL = { foot: arm ? [0.2, 0.05, 0.79] : [0.12, 0.05, 0.815], pole: [0.5, 1, 0], up: [0, 0, -1], toe: [0.72, 0.68, 0.12] };
    J = pose(S, P);
    box = [[-0.54, -0.03, -0.92], [0.54, arm ? 0.68 : 0.32, 1.02]];
  } else if (v === 'sitting') {
    const P = { pelvis: M([0.02, 0.1, 0.1], R(0.5, 0.06, 0.02)) };
    P.tilt = -0.12; P.bend = (t, i) => i < 5 ? [-0.06, 0.01, 0.012] : i < 17 ? [-0.03, 0, 0.014] : [-0.035, 0.03, 0.035];
    P.head = [-0.16, 0.2, 0.16]; P.jaw = 0.62; P.jawTwist = -0.06; P.jawOff = [0, -0.006, 0.0];
    P.ribs = (i, s) => [0.08 + i * 0.01, 0, 0.09 + 0.025 * sin(i * 1.9 + s)]; P.cartilage = (i, s) => i < 6 && (i + s) % 5 !== 1; P.broken = { r6b: 7, r8a: 6 }; P.jitter = (n) => ({ r9a: M([0.0, -0.09, -0.02], R(0.8, 0.3, 0.1)) })[n] || null;
    P.armR = { hand: [0.36, 0.024, -0.16], pole: [0.6, 0.1, 0.8], palm: [0.0, 1, -0.2], elbowFront: [0, 0.8, -0.6], curl: [0.25, 0.42, 0.5, 0.55, 0.65], dir: [0.12, -0.02, -1], off: [-0.012, -0.03, -0.01] };
    P.armL = { hand: [-0.09, 0.205, -0.2], pole: [-0.9, -0.1, 0.5], palm: [0.2, -1, 0.1], elbowFront: [0.2, 0.7, -0.6], curl: [0.4, 0.35, 0.4, 0.4, 0.45], dir: [0.5, -0.35, -0.8], off: [0.012, -0.035, -0.01] };
    P.legR = { foot: [0.17, 0.052, -0.71], pole: [0.25, 1, 0], up: [0.05, 0.25, 1], toe: [0.5, 0.85, -0.2] }; P.legL = { foot: [-0.17, 0.072, -0.44], pole: [-0.42, 1, 0], up: [0.05, 0.98, 0.25], toe: [-0.3, 0.05, -1] };
    J = pose(S, P); box = [[-0.55, -0.03, -0.96], [0.55, 0.95, 0.34]];
  } else {
    // Prone, chest dragged off the floor on the left elbow, right arm clawing ahead.
    const P = { pelvis: M([0.03, 0.125, 0.3], mul(M([0, 0, 0], R(-1.45, 0, 0)), M([0, 0, 0], R(0, 0.12, 0.1))).r) };
    P.tilt = -0.05; P.bend = (t, i) => i < 5 ? [0.055, 0.015, -0.015] : i < 17 ? [0.012, 0.012, -0.012] : [0.1, 0, 0.01];
    P.head = [0.4, 0.12, 0.12]; P.jaw = 0.78; P.jawTwist = 0.1; P.jawOff = [0.002, -0.007, -0.004];
    P.ribs = (i, s) => [0.06, 0, 0.02 + 0.02 * sin(i * 2 + s)]; P.cartilage = (i, s) => i < 5; P.broken = { r7b: 7, r9a: 5 };
    P.armR = { hand: [0.2, 0.03, -0.93], pole: [0.8, 0.55, 0.1], palm: [0, -1, 0.15], elbowFront: [-0.1, 1, 0], curl: [0.45, 0.5, 0.42, 0.45, 0.62], dir: [-0.05, -0.02, -1], off: [0.0, 0.035, 0], spread: 0.16 };
    P.armL = { hand: [-0.33, 0.028, -0.56], pole: [-0.9, -0.1, 0.9], palm: [0, -1, 0], elbowFront: [0, 1, 0], curl: [0.4, 0.62, 0.7, 0.72, 0.8], dir: [0.45, -0.03, -0.9], off: [0, -0.01, 0] };
    P.legR = { foot: [0.17, 0.08, 1.02], pole: [0.75, -0.65, 0], up: [0.05, 0.25, -1], toe: [0.35, -0.55, 0.85], front: [0.3, -1, 0] }; P.legL = { foot: [-0.27, 0.06, 0.72], pole: [-1, -0.12, -0.3], up: [0.4, 0.3, -1], toe: [-0.75, -0.3, 0.6], front: [-0.8, -0.6, 0] };
    J = pose(S, P); box = [[-0.6, -0.03, -1.18], [0.6, 0.62, 1.22]];
  }
  drape(S, J, v); S.and((x, y, z) => -(y + 0.002), { k: 0.001 });
  remainsPaint(S, v);
  return { sculpt: S, min: box[0], max: box[1], voxel: v === 'crawl' ? 0.0025 : 0.0022, tris, aoRadius: 0.12, cavity: 0.004, normalWeight: 0.35, meta: Object.fromEntries(Object.entries({ head: J.head.p, handR: J.armR.wr, handL: J.armL.wr, pelvis: J.V[0].p }).map(([k, p]) => [k, p.map((q) => +q.toFixed(3))])) };
};
