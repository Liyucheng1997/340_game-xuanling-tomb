import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL, cellAt, floorAt } from '../game/grid.js';
import { noise3, smoothstep } from '../core/rng.js';
import { materials } from '../gfx/materials.js';
import { model, has } from './models.js';

// Converts the tile grid into a continuous tomb shell: floors, walls, brick vaults,
// step faces between rooms of different height, pits and a looters' shaft.
const SHAFT_TOP = 16;
const PIT_DEPTH = -4;

class Bucket {
  constructor(material) { this.material = material; this.pos = []; this.uv = []; this.col = []; }
  // Parametric patch F(s,t) -> [x,y,z]; `facing` is the side the surface must face.
  patch(F, ns, nt, facing, uvFn, aoFn, disp) {
    const P = [];
    for (let j = 0; j <= nt; j++) for (let i = 0; i <= ns; i++) P.push(F(i / ns, j / nt));
    const idx = (i, j) => j * (ns + 1) + i;
    const v = (p) => {
      const d = disp ? disp(p) : null;
      const q = d ? [p[0] + d[0], p[1] + d[1], p[2] + d[2]] : p;
      const [u, w] = uvFn(p);
      const a = aoFn ? aoFn(p) : 1;
      return { q, u, w, a };
    };
    for (let j = 0; j < nt; j++) for (let i = 0; i < ns; i++) {
      const a = P[idx(i, j)], b = P[idx(i + 1, j)], c = P[idx(i + 1, j + 1)], d = P[idx(i, j + 1)];
      this.tri(a, b, c, facing, v); this.tri(a, c, d, facing, v);
    }
  }
  tri(a, b, c, facing, v) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-10) return;
    const f = facing(a);
    const order = nx * f[0] + ny * f[1] + nz * f[2] >= 0 ? [a, b, c] : [a, c, b];
    for (const p of order) {
      const r = v(p);
      this.pos.push(...r.q); this.uv.push(r.u, r.w); this.col.push(r.a, r.a, r.a);
    }
  }
  mesh() {
    if (!this.pos.length) return null;
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g = mergeVertices(g, 1e-4);
    g.computeVertexNormals();
    const m = new T.Mesh(g, this.material);
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    return m;
  }
}

function top(cell) { return cell.floor.shaft ? SHAFT_TOP : cell.floor.h; }
const bottom = (cell) => (cell.floor.pit ? PIT_DEPTH : 0);
const spring = (cell) => cell.floor.h - CELL / 2;

// Ceiling height of `cell` along boundary direction `dir`, at world coordinate s along that boundary.
function profile(cell, dir, s) {
  if (!cell.arch) return top(cell);
  const endOfArch = (cell.arch === 'z' && (dir === 'n' || dir === 's')) || (cell.arch === 'x' && (dir === 'e' || dir === 'w'));
  if (!endOfArch) return spring(cell);
  const center = cell.arch === 'z' ? (cell.c + 0.5) * CELL : (cell.r + 0.5) * CELL;
  const u = (s - center) / (CELL / 2);
  return spring(cell) + Math.sqrt(Math.max(0, 1 - u * u)) * (CELL / 2);
}

export function buildShell(grid) {
  const M = materials();
  const buckets = {
    wall: new Bucket(M.wall), ashlar: new Bucket(M.ashlar), earth: new Bucket(M.earth), earthFloor: new Bucket(M.earthFloor), floor: new Bucket(M.floor), ceiling: new Bucket(M.ceiling),
    stars: new Bucket(M.stars), sand: new Bucket(M.sandFloor), pit: new Bucket(M.pitFloor), trim: new Bucket(M.ashlarDark), frieze: new Bucket(M.frieze),
  };
  const isEarth = (cell) => cell?.floor?.style === 'earth';
  const grand = (cell) => ['hall', 'stars', 'sand'].includes(cell?.floor?.style);
  const wallBucket = (cell) => (isEarth(cell) ? buckets.earth : grand(cell) ? buckets.ashlar : buckets.wall);
  // Axis-aligned masonry block with per-face world UVs.
  const block = (b, x0, y0, z0, x1, y1, z1, ao = 1, skip = '') => {
    const A = () => ao, nx = Math.max(1, Math.round((x1 - x0) / 1.2)), nz = Math.max(1, Math.round((z1 - z0) / 1.2));
    if (!skip.includes('s')) b.patch((s, t) => [x0 + (x1 - x0) * s, y0 + (y1 - y0) * t, z1], nx, 1, () => [0, 0, 1], (p) => [p[0], p[1]], A);
    if (!skip.includes('n')) b.patch((s, t) => [x0 + (x1 - x0) * s, y0 + (y1 - y0) * t, z0], nx, 1, () => [0, 0, -1], (p) => [p[0], p[1]], A);
    if (!skip.includes('e')) b.patch((s, t) => [x1, y0 + (y1 - y0) * t, z0 + (z1 - z0) * s], nz, 1, () => [1, 0, 0], (p) => [p[2], p[1]], A);
    if (!skip.includes('w')) b.patch((s, t) => [x0, y0 + (y1 - y0) * t, z0 + (z1 - z0) * s], nz, 1, () => [-1, 0, 0], (p) => [p[2], p[1]], A);
    if (!skip.includes('t')) b.patch((s, t) => [x0 + (x1 - x0) * s, y1, z0 + (z1 - z0) * t], nx, nz, () => [0, 1, 0], (p) => [p[0], p[2]], A);
    if (!skip.includes('b')) b.patch((s, t) => [x0 + (x1 - x0) * s, y0, z0 + (z1 - z0) * t], nx, nz, () => [0, -1, 0], (p) => [p[0], p[2]], A);
  };

  // Earth displacement fades out next to masonry so seams stay watertight.
  const earthWeight = (x, z) => {
    const c = Math.floor(x / CELL), r = Math.floor(z / CELL);
    let d = 9;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const n = cellAt(grid, c + dc, r + dr);
      if (!n?.floor || isEarth(n)) continue;
      const x0 = n.c * CELL, z0 = n.r * CELL, dx = Math.max(x0 - x, 0, x - x0 - CELL), dz = Math.max(z0 - z, 0, z - z0 - CELL);
      d = Math.min(d, Math.hypot(dx, dz));
    }
    return smoothstep(0.05, 0.7, d);
  };
  const earthDisp = (p) => {
    const w = earthWeight(p[0], p[2]);
    if (w <= 0) return null;
    const k = 1.1, amp = 0.2 * w, yk = smoothstep(0.02, 0.5, p[1]);
    const N = (q) => (noise3(p[0] * k, p[1] * k, p[2] * k, q) - 0.5) * 2 * amp + (noise3(p[0] * 3.7, p[1] * 3.7, p[2] * 3.7, q + 5) - 0.5) * 0.15 * w + (noise3(p[0] * 9, p[1] * 9, p[2] * 9, q + 9) - 0.5) * 0.045 * w;
    return [N(1), N(2) * (0.18 + 0.82 * yk), N(3)];
  };

  const aoWall = (low, high) => (p) => (0.42 + 0.58 * smoothstep(low, low + 1.2, p[1])) * (0.62 + 0.38 * smoothstep(0, 0.9, high - p[1]));

  for (const cell of grid.cells) {
    if (!cell.floor) continue;
    const { c, r } = cell, x0 = c * CELL, z0 = r * CELL, x1 = x0 + CELL, z1 = z0 + CELL;
    const earth = isEarth(cell), disp = earth ? earthDisp : null;
    const walls = {};
    for (const d of ['n', 's', 'w', 'e']) {
      const [dc, dr] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[d];
      walls[d] = !floorAt(grid, c + dc, r + dr);
    }
    const edgeDist = (x, z) => {
      let d = 9;
      if (walls.n) d = Math.min(d, z - z0); if (walls.s) d = Math.min(d, z1 - z);
      if (walls.w) d = Math.min(d, x - x0); if (walls.e) d = Math.min(d, x1 - x);
      return d;
    };

    // Floor.
    const fy = bottom(cell);
    const floorBucket = cell.floor.pit ? buckets.pit : earth ? buckets.earthFloor : cell.floor.style === 'sand' ? buckets.sand : buckets.floor;
    const fsub = earth ? 14 : 4;
    floorBucket.patch((s, t) => [x0 + s * CELL, fy, z0 + t * CELL], fsub, fsub, () => [0, 1, 0], (p) => [p[0], p[2]],
      (p) => (0.4 + 0.6 * smoothstep(0, 0.95, edgeDist(p[0], p[2]))) * (cell.floor.pit ? 0.6 : 1), disp);

    // Ceiling.
    if (cell.arch) {
      const sp = spring(cell), R = CELL / 2;
      const along = cell.arch === 'z';
      buckets.wall.patch((s, t) => {
        const th = s * Math.PI, a = t * CELL;
        return along ? [x0 + R - Math.cos(th) * R, sp + Math.sin(th) * R, z0 + a] : [x0 + a, sp + Math.sin(th) * R, z0 + R - Math.cos(th) * R];
      }, 20, 2, (p) => (along ? [x0 + R - p[0], sp - p[1], 0] : [0, sp - p[1], z0 + R - p[2]]),
      (p) => (along ? [p[2], Math.acos(Math.max(-1, Math.min(1, (x0 + R - p[0]) / R))) * R] : [p[0], Math.acos(Math.max(-1, Math.min(1, (z0 + R - p[2]) / R))) * R]),
      (p) => 0.55 + 0.45 * smoothstep(sp, sp + 0.6, p[1]));
    } else if (!cell.floor.shaft) {
      const h = top(cell), b = cell.floor.style === 'stars' ? buckets.stars : earth ? buckets.earth : buckets.ceiling;
      const sub = earth ? 14 : 2;
      b.patch((s, t) => [x0 + s * CELL, h, z0 + t * CELL], sub, sub, () => [0, -1, 0], (p) => [p[0], p[2]],
        (p) => 0.55 + 0.45 * smoothstep(0, 1.2, edgeDist(p[0], p[2])), disp);
    }

    // Boundaries.
    for (const d of ['n', 's', 'w', 'e']) {
      const [dc, dr] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[d];
      const nb = cellAt(grid, c + dc, r + dr);
      const horizontal = d === 'n' || d === 's';
      const plane = { n: z0, s: z1, w: x0, e: x1 }[d];
      const s0 = horizontal ? x0 : z0;
      const inward = { n: [0, 0, 1], s: [0, 0, -1], w: [1, 0, 0], e: [-1, 0, 0] }[d];
      const at = (s, y) => (horizontal ? [s, y, plane] : [plane, y, s]);
      const opp = { n: 's', s: 'n', w: 'e', e: 'w' }[d];
      const curved = cell.arch || nb?.arch;
      const N = Math.max(curved ? 16 : 1, earth ? 14 : 1);
      const bucket = wallBucket(cell);
      const low = (s) => (nb?.floor ? Math.min(profile(nb, opp, s), top(cell)) : fy);
      const high = (s) => profile(cell, d, s);
      const uv = (p) => [horizontal ? p[0] : p[2], p[1]];
      if (!nb?.floor) {
        const h = high(s0 + 1);
        bucket.patch((s, t) => { const ss = s0 + s * CELL; return at(ss, fy + (high(ss) - fy) * t); }, N, Math.max(2, Math.ceil((h - fy) / (earth ? 0.17 : 0.7))), () => inward, uv, aoWall(0, h), disp);
        if (!earth && !cell.floor.pit) {
          // Moulded base course, frieze band and (in halls) stepped corbels under the ceiling.
          const strip = (b, y0, y1, o, ao = 0.9) => { const [ix, , iz] = inward; const a = [horizontal ? s0 : plane, y0, horizontal ? plane : s0], q = [horizontal ? s0 + CELL : plane + ix * o, y1, horizontal ? plane + iz * o : s0 + CELL]; block(b, Math.min(a[0], q[0]), y0, Math.min(a[2], q[2]), Math.max(a[0], q[0]), y1, Math.max(a[2], q[2]), ao); };
          strip(buckets.trim, 0, 0.22, 0.13, 0.6); strip(buckets.trim, 0.22, 0.36, 0.075, 0.75);
          if (cell.arch) strip(buckets.frieze, spring(cell) - 0.2, spring(cell) - 0.0, 0.075, 0.95);
          else if (cell.floor.style === 'brick') strip(buckets.frieze, h - 0.42, h - 0.2, 0.06, 0.85);
          else {
            const m = cell.floor.style === 'sand' ? h - 1.6 : 3.3; strip(buckets.trim, m - 0.07, m, 0.12, 0.9); strip(buckets.frieze, m, m + 0.4, 0.06, 0.95); strip(buckets.trim, m + 0.4, m + 0.5, 0.15, 0.9);
            if (cell.floor.style === 'stars') for (let k = 0; k < 4; k++) strip(k % 2 ? buckets.frieze : buckets.trim, h - 0.3 * (k + 1), h - 0.3 * k, 1.0 - k * 0.24, 0.8 - k * 0.04);
            else strip(buckets.trim, h - 0.34, h, 0.24, 0.7);
          }
        }
        continue;
      }
      // Step face above a lower neighbour (e.g. hall wall above a passage mouth).
      let needsTop = false;
      for (let i = 0; i <= N; i++) { const ss = s0 + (i / N) * CELL; if (high(ss) - low(ss) > 1e-3) needsTop = true; }
      if (needsTop) {
        const hMax = high(s0 + 1);
        bucket.patch((s, t) => { const ss = s0 + s * CELL, lo = low(ss), hi = Math.max(lo, high(ss)); return at(ss, lo + (hi - lo) * t); },
          N, Math.max(1, Math.ceil((hMax - low(s0 + 1)) / (earth ? 0.17 : 0.7))), () => inward, uv, (p) => 0.6 + 0.4 * smoothstep(0, 0.8, hMax - p[1]), disp);
      }
      // Pit side walls face into the pit.
      const nbBottom = bottom(nb);
      if (fy < nbBottom) {
        bucket.patch((s, t) => at(s0 + s * CELL, fy + (nbBottom - fy) * t), Math.max(1, N), 4, () => inward, uv, (p) => 0.35 + 0.4 * smoothstep(fy, 0, p[1]));
      }
    }
  }

  // Transverse brick ribs between vaulted cells, on shallow pilasters.
  for (const cell of grid.cells) {
    if (!cell.arch) continue; const along = cell.arch === 'z', nb = cellAt(grid, cell.c + (along ? 0 : 1), cell.r + (along ? 1 : 0));
    if (!nb?.floor || (cell.c + cell.r) % 2) continue; const sp = spring(cell), R = CELL / 2, w = 0.17, d = 0.085, x0 = cell.c * CELL, z0 = cell.r * CELL, P = along ? z0 + CELL : x0 + CELL, C = along ? x0 + R : z0 + R;
    const at = (a, r, y) => (along ? [C + a, y, P + r] : [P + r, y, C + a]); if (nb.arch !== cell.arch) continue;
    for (const [r0, r1, f, dir] of [[-w, w, 0, 0], [-w, -w, 1, -1], [w, w, 1, 1]]) buckets.frieze.patch((s, t) => { const th = s * Math.PI, rr = f ? R - d * t : R - d, z = f ? r0 : r0 + (r1 - r0) * t; return at(-Math.cos(th) * rr, z, sp + Math.sin(th) * rr); }, 22, 1, (p) => (f ? (along ? [0, 0, dir] : [dir, 0, 0]) : along ? [C - p[0], sp - p[1] - 0.01, 0] : [0, sp - p[1] - 0.01, C - p[2]]), (p) => { const a = along ? p[0] - C : p[2] - C; return [Math.atan2(p[1] - sp, a) * R, f ? Math.hypot(p[1] - sp, a) : along ? p[2] : p[0]]; }, () => 0.95);
    for (const g of [-1, 1]) { const a = g * (R - 0.055); const p = at(a - 0.055, -w, 0), q = at(a + 0.055, w, sp); block(buckets.wall, Math.min(p[0], q[0]), 0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), sp, Math.max(p[2], q[2]), 0.85); }
  }
  // Rock-cut pilasters along grand walls.
  for (const cell of grid.cells) {
    if (!grand(cell) || cell.floor.pit) continue; const h = cell.floor.h;
    for (const [d, [dc, dr]] of Object.entries({ n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] })) {
      if (floorAt(grid, cell.c + dc, cell.r + dr)) continue; const hz = d === 'n' || d === 's'; if ((hz ? cell.c : cell.r) % 2) continue;
      const other = hz ? cellAt(grid, cell.c - 1, cell.r) : cellAt(grid, cell.c, cell.r - 1); if (!other?.floor || floorAt(grid, cell.c - (hz ? 1 : 0) + dc, cell.r - (hz ? 0 : 1) + dr)) continue;
      const s0 = hz ? cell.c * CELL : cell.r * CELL, pl = { n: cell.r * CELL, s: (cell.r + 1) * CELL, w: cell.c * CELL, e: (cell.c + 1) * CELL }[d], g = d === 'n' || d === 'w' ? 1 : -1, o = 0.2 * g;
      const top_ = h - (cell.floor.style === 'stars' ? 1.2 : 0.34); const bx = hz ? [s0 - 0.3, Math.min(pl, pl + o), s0 + 0.3, Math.max(pl, pl + o)] : [Math.min(pl, pl + o), s0 - 0.3, Math.max(pl, pl + o), s0 + 0.3];
      block(buckets.trim, bx[0], 0, bx[1], bx[2], top_, bx[3], 0.88);
    }
  }

  const group = new T.Group();
  group.name = 'shell';
  for (const b of Object.values(buckets)) { const m = b.mesh(); if (m) group.add(m); }
  group.add(buildBeams(grid, M));
  return group;
}

// Hall roofs: heavy cross-beams with bracket sets, and purlins between them. Tunnels: pit props.
function buildBeams(grid, M) {
  const beams = [], purlins = [], brackets = [], props = [], rnd = (a, b) => noise3(a * 3.1, b * 2.7, 1.5, 4) - 0.5;
  const runs = (axis, every, fn) => {
    const A = axis === 'x' ? grid.h : grid.w, B = axis === 'x' ? grid.w : grid.h;
    for (let r = 0; r < A; r++) { if (r % every) continue; let run = null; const flush = () => { if (run) fn(run, r); run = null; };
      for (let c = 0; c < B; c++) { const cell = axis === 'x' ? cellAt(grid, c, r) : cellAt(grid, r, c), f = cell.floor, ok = f && f.style === 'hall' && !f.shaft; if (ok && run && run.h === f.h) run.c1 = c; else { flush(); if (ok) run = { c0: c, c1: c, h: f.h }; } } flush(); }
  };
  runs('x', 2, (run, r) => {
    const len = (run.c1 - run.c0 + 1) * CELL, cx = (run.c0 + run.c1 + 1) * CELL / 2, z = (r + 0.5) * CELL; beams.push([cx, run.h - 0.5, z, len, 0.46, 0.4, 0]);
    for (const [ex, d] of [[run.c0 * CELL, 1], [(run.c1 + 1) * CELL, -1]]) brackets.push([ex + d * 0.62, run.h - 1.2, z, d]);
  });
  runs('z', 1, (run, c) => { const len = (run.c1 - run.c0 + 1) * CELL, cz = (run.c0 + run.c1 + 1) * CELL / 2; for (const o of [0.5, 1.5]) purlins.push([c * CELL + o, run.h - 0.15, cz, 0.2, 0.22, len, rnd(c, o) * 0.03]); });
  for (const cell of grid.cells) {
    if (cell.floor?.style !== 'earth' || cell.floor.h < 2 || cell.floor.shaft || (cell.c * 5 + cell.r * 3) % 4) continue;
    const ns = floorAt(grid, cell.c, cell.r - 1) || floorAt(grid, cell.c, cell.r + 1), x = (cell.c + 0.5) * CELL, z = (cell.r + 0.5) * CELL, k = rnd(cell.c, cell.r), h = cell.floor.h;
    for (const g of [-1, 1]) props.push(ns ? [x + g * 0.84, h / 2 - 0.1, z + g * k * 0.3, 0.075, h - 0.1, 0.075, k * 0.12 * g] : [x + g * k * 0.3, h / 2 - 0.1, z + g * 0.84, 0.075, h - 0.1, 0.075, k * 0.1 * g]);
    props.push(ns ? [x, h - 0.2, z, 0.08, 1.95, 0.08, Math.PI / 2 + k * 0.1] : [x, h - 0.2, z, 0.08, 1.95, 0.08, k * 0.1, Math.PI / 2]);
  }
  const g = new T.Group(), box = new T.BoxGeometry(1, 1, 1, 6, 2, 2), cyl = new T.CylinderGeometry(1, 1.12, 1, 9, 5), o = new T.Object3D(); g.userData.brackets = brackets;
  { const p = cyl.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (noise3(p.getX(i) * 2, p.getY(i) * 5, p.getZ(i) * 2, 3) - 0.5) * 0.5; p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); } cyl.computeVertexNormals(); }
  for (const [list, mat, geo] of [[beams, M.woodDark, box], [purlins, M.woodDark, box], [props, M.wood, cyl]]) {
    if (!list.length) continue; const inst = new T.InstancedMesh(geo, mat, list.length);
    list.forEach((b, i) => { o.position.set(b[0], b[1], b[2]); o.scale.set(b[3], b[4], b[5]); o.rotation.set(b[7] || 0, 0, b[6]); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
    inst.castShadow = inst.receiveShadow = true; g.add(inst);
  }
  if (has('beam')) for (const [x, y, z, d] of brackets) g.add(model('beam', { x: x - d * 0.36, y: y - 0.42, z, ry: d * Math.PI / 2 }));
  return g;
}

export { SHAFT_TOP, PIT_DEPTH };
