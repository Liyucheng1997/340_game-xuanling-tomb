import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL, cellAt, floorAt } from '../game/grid.js';
import { noise3, smoothstep } from '../core/rng.js';
import { materials } from '../gfx/materials.js';

// Converts the tile grid into a continuous tomb shell: floors, walls, brick vaults,
// step faces between rooms of different height, pits and a looters' shaft.
const SHAFT_TOP = 16;
const PIT_DEPTH = -4;

class Bucket {
  constructor(material, uvScale) { this.material = material; this.uvScale = uvScale; this.pos = []; this.uv = []; this.col = []; }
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
      return { q, u: u / this.uvScale, w: w / this.uvScale, a };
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
    wall: new Bucket(M.wall, 2), earth: new Bucket(M.earth, 3), floor: new Bucket(M.floor, 4), ceiling: new Bucket(M.ceiling, 2),
    stars: new Bucket(M.stars, 16), sand: new Bucket(M.sandFloor, 2), pit: new Bucket(M.pitFloor, 3), plinth: new Bucket(M.wallDark, 2),
  };
  const isEarth = (cell) => cell?.floor?.style === 'earth';
  const wallBucket = (cell) => (isEarth(cell) ? buckets.earth : buckets.wall);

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
    const k = 1.1, amp = 0.16 * w, yk = smoothstep(0.02, 0.5, p[1]);
    return [
      (noise3(p[0] * k, p[1] * k, p[2] * k, 1) - 0.5) * 2 * amp,
      (noise3(p[0] * k, p[1] * k, p[2] * k, 2) - 0.5) * 2 * amp * yk,
      (noise3(p[0] * k, p[1] * k, p[2] * k, 3) - 0.5) * 2 * amp,
    ];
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
    const floorBucket = cell.floor.pit ? buckets.pit : earth ? buckets.earth : cell.floor.style === 'sand' ? buckets.sand : buckets.floor;
    const fsub = earth ? 5 : 4;
    floorBucket.patch((s, t) => [x0 + s * CELL, fy, z0 + t * CELL], fsub, fsub, () => [0, 1, 0], (p) => [p[0], p[2]],
      (p) => (0.4 + 0.6 * smoothstep(0, 0.95, edgeDist(p[0], p[2]))) * (cell.floor.pit ? 0.6 : 1), disp);

    // Ceiling.
    if (cell.arch) {
      const sp = spring(cell), R = CELL / 2;
      const along = cell.arch === 'z';
      buckets.wall.patch((s, t) => {
        const th = s * Math.PI, a = t * CELL;
        return along ? [x0 + R - Math.cos(th) * R, sp + Math.sin(th) * R, z0 + a] : [x0 + a, sp + Math.sin(th) * R, z0 + R - Math.cos(th) * R];
      }, 12, 2, (p) => (along ? [x0 + R - p[0], sp - p[1], 0] : [0, sp - p[1], z0 + R - p[2]]),
      (p) => (along ? [p[2], Math.acos(Math.max(-1, Math.min(1, (x0 + R - p[0]) / R))) * R] : [p[0], Math.acos(Math.max(-1, Math.min(1, (z0 + R - p[2]) / R))) * R]),
      (p) => 0.55 + 0.45 * smoothstep(sp, sp + 0.6, p[1]));
    } else if (!cell.floor.shaft) {
      const h = top(cell), b = cell.floor.style === 'stars' ? buckets.stars : earth ? buckets.earth : buckets.ceiling;
      const sub = earth ? 5 : 2;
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
      const N = Math.max(curved ? 12 : 1, earth ? 5 : 1);
      const bucket = wallBucket(cell);
      const low = (s) => (nb?.floor ? Math.min(profile(nb, opp, s), top(cell)) : fy);
      const high = (s) => profile(cell, d, s);
      const uv = (p) => [horizontal ? p[0] : p[2], p[1]];
      if (!nb?.floor) {
        const h = high(s0 + 1);
        bucket.patch((s, t) => { const ss = s0 + s * CELL; return at(ss, fy + (high(ss) - fy) * t); }, N, Math.max(2, Math.ceil((h - fy) / 0.7)), () => inward, uv, aoWall(0, h), disp);
        if (!earth && !cell.floor.pit) {
          const o = 0.09, ph = 0.34, pin = (s, y, off) => (horizontal ? [s, y, plane + inward[2] * off] : [plane + inward[0] * off, y, s]);
          buckets.plinth.patch((s, t) => pin(s0 + s * CELL, t * ph, o), 1, 1, () => inward, uv, (p) => 0.55 + p[1]);
          buckets.plinth.patch((s, t) => pin(s0 + s * CELL, ph, o * t), 1, 1, () => [0, 1, 0], (p) => [horizontal ? p[0] : p[2], (horizontal ? p[2] : p[0])], () => 0.9);
        }
        continue;
      }
      // Step face above a lower neighbour (e.g. hall wall above a passage mouth).
      let needsTop = false;
      for (let i = 0; i <= N; i++) { const ss = s0 + (i / N) * CELL; if (high(ss) - low(ss) > 1e-3) needsTop = true; }
      if (needsTop) {
        const hMax = high(s0 + 1);
        bucket.patch((s, t) => { const ss = s0 + s * CELL, lo = low(ss), hi = Math.max(lo, high(ss)); return at(ss, lo + (hi - lo) * t); },
          N, Math.max(1, Math.ceil((hMax - low(s0 + 1)) / 0.7)), () => inward, uv, (p) => 0.6 + 0.4 * smoothstep(0, 0.8, hMax - p[1]), disp);
      }
      // Pit side walls face into the pit.
      const nbBottom = bottom(nb);
      if (fy < nbBottom) {
        bucket.patch((s, t) => at(s0 + s * CELL, fy + (nbBottom - fy) * t), Math.max(1, N), 4, () => inward, uv, (p) => 0.35 + 0.4 * smoothstep(fy, 0, p[1]));
      }
    }
  }

  const group = new T.Group();
  group.name = 'shell';
  for (const b of Object.values(buckets)) { const m = b.mesh(); if (m) group.add(m); }
  group.add(buildBeams(grid, M));
  return group;
}

// Timber beams with bracket sets (斗拱) under every other row of a hall.
function buildBeams(grid, M) {
  const beams = [], brackets = [];
  for (let r = 0; r < grid.h; r++) {
    if (r % 2) continue;
    let run = null;
    const flush = () => {
      if (!run) return;
      const len = (run.c1 - run.c0 + 1) * CELL, cx = (run.c0 * CELL + (run.c1 + 1) * CELL) / 2;
      beams.push({ x: cx, y: run.h - 0.32, z: (r + 0.5) * CELL, sx: len, sy: 0.42, sz: 0.46 });
      for (const [ex, dirx] of [[run.c0 * CELL, 1], [(run.c1 + 1) * CELL, -1]]) {
        brackets.push({ x: ex + dirx * 0.35, y: run.h - 0.72, z: (r + 0.5) * CELL, sx: 0.7, sy: 0.3, sz: 0.5 });
        brackets.push({ x: ex + dirx * 0.2, y: run.h - 1.02, z: (r + 0.5) * CELL, sx: 0.4, sy: 0.3, sz: 0.4 });
      }
      run = null;
    };
    for (let c = 0; c < grid.w; c++) {
      const cell = cellAt(grid, c, r), f = cell.floor;
      const ok = f && f.style === 'hall' && !f.shaft;
      if (ok && run && run.h === f.h) run.c1 = c;
      else { flush(); if (ok) run = { c0: c, c1: c, h: f.h }; }
    }
    flush();
  }
  const g = new T.Group();
  const box = new T.BoxGeometry(1, 1, 1);
  for (const [list, mat] of [[beams, M.woodDark], [brackets, M.wood]]) {
    if (!list.length) continue;
    const inst = new T.InstancedMesh(box, mat, list.length), o = new T.Object3D();
    list.forEach((b, i) => { o.position.set(b.x, b.y, b.z); o.scale.set(b.sx, b.sy, b.sz); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
    inst.castShadow = true; inst.receiveShadow = true;
    g.add(inst);
  }
  return g;
}

export { SHAFT_TOP, PIT_DEPTH };
