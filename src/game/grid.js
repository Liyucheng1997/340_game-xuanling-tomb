// Pure tile-map logic (no three.js): parsing, collision, navigation and sight.
// One map character = one 2 m cell. Row 0 is north (-z), column 0 is west (-x).
export const CELL = 2;

export const FLOORS = {
  '.': { h: 3.2, arch: true, style: 'brick' },          // brick-vaulted tomb passage
  ':': { h: 3.2, style: 'brick' },                      // flat-ceiling passage (doors, junctions)
  ',': { h: 5.5, style: 'hall' },                       // chamber with timber beams
  '*': { h: 8, style: 'stars' },                        // grand hall with painted star ceiling
  '~': { h: 2.5, style: 'earth' },                      // looters' tunnel
  '-': { h: 1.4, style: 'earth' },                      // crawl space (crouch only)
  ';': { h: 1.4, style: 'brick' },                      // collapsed brick crawl
  '^': { h: 2.5, style: 'earth', shaft: true },         // vertical shaft to the surface
  '_': { h: 3.2, style: 'brick', pit: true },           // pit in a passage
  '=': { h: 5.5, style: 'hall', pit: true },            // pit in a chamber
  'o': { h: 6, style: 'sand' },                         // quicksand chamber
  'g': { h: 3.2, arch: true, style: 'brick', gas: true },// corpse-gas passage
  'G': { h: 5.5, style: 'hall', gas: true },            // gassed chamber
};

export const DIRS = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

export function parseLevel(def) {
  const floors = { ...FLOORS, ...(def.floors || {}) };
  const legend = def.legend || {};
  const rows = def.map;
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const cells = [], entities = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ch = rows[r][c] ?? '#';
      let floor = null, key = null;
      if (floors[ch]) { floor = floors[ch]; key = ch; }
      else if (legend[ch]) {
        const specs = [].concat(legend[ch]);
        key = specs.find((s) => s.floor)?.floor || def.defaultFloor || '.';
        floor = floors[key];
        if (!floor) throw new Error(`Unknown floor "${key}" for legend "${ch}"`);
        for (const spec of specs) entities.push({ ...spec, ch, c, r, x: (c + 0.5) * CELL + (spec.ox || 0), z: (r + 0.5) * CELL + (spec.oz || 0) });
      } else if (ch !== '#' && ch !== ' ') throw new Error(`Unknown map character "${ch}" at ${c},${r}`);
      cells.push({ c, r, ch, key, floor, arch: null, noArch: false });
    }
  }
  // Extra set dressing listed by cell instead of drawn on the map.
  for (const spec of def.extra || []) for (const [c, r, over] of spec.at || [[spec.c, spec.r]]) { const e = { ...spec, ...over, c, r, x: (c + 0.5) * CELL + (over?.ox ?? spec.ox ?? 0), z: (r + 0.5) * CELL + (over?.oz ?? spec.oz ?? 0) }; delete e.at; entities.push(e); }
  const grid = { w, h, cells, entities, colliders: [], floors };
  for (const e of entities) if (e.noArch || e.type === 'door') cellAt(grid, e.c, e.r).noArch = true;
  for (const cell of cells) {
    if (!cell.floor || !cell.floor.arch || cell.noArch) continue;
    const wall = (dc, dr) => !floorAt(grid, cell.c + dc, cell.r + dr);
    if (wall(-1, 0) && wall(1, 0)) cell.arch = 'z';
    else if (wall(0, -1) && wall(0, 1)) cell.arch = 'x';
  }
  return grid;
}

export const cellAt = (g, c, r) => (c < 0 || r < 0 || c >= g.w || r >= g.h ? null : g.cells[r * g.w + c]);
export const floorAt = (g, c, r) => cellAt(g, c, r)?.floor || null;
export const toCell = (v) => Math.floor(v / CELL);
export const cellCenter = (c, r) => ({ x: (c + 0.5) * CELL, z: (r + 0.5) * CELL });

// A cell blocks movement when it is rock, or its ceiling is lower than the body.
export function solidCell(g, c, r, clearance = 0) {
  const f = floorAt(g, c, r);
  return !f || f.h < clearance;
}

function pushOut(pos, radius, minX, minZ, maxX, maxZ) {
  const cx = Math.max(minX, Math.min(pos.x, maxX)), cz = Math.max(minZ, Math.min(pos.z, maxZ));
  let dx = pos.x - cx, dz = pos.z - cz;
  const d2 = dx * dx + dz * dz;
  if (d2 >= radius * radius) return false;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2), k = (radius - d) / d;
    pos.x += dx * k; pos.z += dz * k;
  } else {
    // Centre is inside the box: leave along the shortest axis.
    const opts = [[minX - radius - pos.x, 0], [maxX + radius - pos.x, 0], [0, minZ - radius - pos.z], [0, maxZ + radius - pos.z]];
    opts.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
    pos.x += opts[0][0]; pos.z += opts[0][1];
  }
  return true;
}

// Resolve a circle (x,z) against rock cells and axis-aligned colliders. Mutates pos.
export function resolveCircle(g, pos, radius, clearance = 0, extra = null) {
  let hit = false;
  for (let iter = 0; iter < 3; iter++) {
    let moved = false;
    const c0 = toCell(pos.x - radius) , c1 = toCell(pos.x + radius), r0 = toCell(pos.z - radius), r1 = toCell(pos.z + radius);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (solidCell(g, c, r, clearance) && pushOut(pos, radius, c * CELL, r * CELL, (c + 1) * CELL, (r + 1) * CELL)) moved = true;
    }
    for (const o of g.colliders) {
      if (!o.on) continue;
      if (Math.abs(pos.x - o.x) > o.hw + radius || Math.abs(pos.z - o.z) > o.hd + radius) continue;
      if (pushOut(pos, radius, o.x - o.hw, o.z - o.hd, o.x + o.hw, o.z + o.hd)) moved = true;
    }
    if (extra) for (const o of extra) if (pushOut(pos, radius, o.x - o.hw, o.z - o.hd, o.x + o.hw, o.z + o.hd)) moved = true;
    hit ||= moved;
    if (!moved) break;
  }
  return hit;
}

export function pointBlocked(g, x, z, radius = 0, clearance = 0) {
  const p = { x, z };
  return resolveCircle(g, p, Math.max(radius, 1e-3), clearance);
}

// Sight test: walls and colliders marked `sight` (closed doors) block.
export function hasLOS(g, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), steps = Math.ceil(len / 0.25);
  for (let i = 1; i < steps; i++) {
    const t = i / steps, x = ax + dx * t, z = az + dz * t;
    if (!floorAt(g, toCell(x), toCell(z))) return false;
    for (const o of g.colliders) if (o.on && o.sight && Math.abs(x - o.x) < o.hw && Math.abs(z - o.z) < o.hd) return false;
  }
  return true;
}

// ---------- Navigation: 1 m half-cell grid with A* ----------
export const NAV = 1;

export function buildNav(g, radius = 0.4) {
  const w = g.w * 2, h = g.h * 2, open = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i + 0.5) * NAV, z = (j + 0.5) * NAV, f = floorAt(g, toCell(x), toCell(z));
    if (!f || f.pit || f.h < 2) continue;
    open[j * w + i] = pointBlocked(g, x, z, radius, 2) ? 0 : 1;
  }
  return { w, h, open, radius };
}

export const navOpen = (nav, i, j) => i >= 0 && j >= 0 && i < nav.w && j < nav.h && nav.open[j * nav.w + i] === 1;

function nearestOpen(nav, i, j) {
  if (navOpen(nav, i, j)) return [i, j];
  for (let r = 1; r < 4; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) === r && navOpen(nav, i + di, j + dj)) return [i + di, j + dj];
  }
  return null;
}

export function navLine(nav, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), steps = Math.ceil(len / 0.3);
  for (let k = 0; k <= steps; k++) {
    const t = steps ? k / steps : 0;
    if (!navOpen(nav, Math.floor((ax + dx * t) / NAV), Math.floor((az + dz * t) / NAV))) return false;
  }
  return true;
}

export function findPath(nav, from, to, maxNodes = 4000) {
  const s = nearestOpen(nav, Math.floor(from.x / NAV), Math.floor(from.z / NAV));
  const t = nearestOpen(nav, Math.floor(to.x / NAV), Math.floor(to.z / NAV));
  if (!s || !t) return [];
  const W = nav.w, start = s[1] * W + s[0], goal = t[1] * W + t[0];
  const gScore = new Map([[start, 0]]), came = new Map(), closed = new Set();
  const heap = [[0, start]];
  const hfn = (n) => { const dx = Math.abs((n % W) - t[0]), dz = Math.abs(Math.floor(n / W) - t[1]); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
  const push = (item) => { heap.push(item); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  let found = false, expanded = 0;
  while (heap.length && expanded++ < maxNodes) {
    const [, n] = pop();
    if (n === goal) { found = true; break; }
    if (closed.has(n)) continue;
    closed.add(n);
    const i = n % W, j = Math.floor(n / W), gn = gScore.get(n);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (!navOpen(nav, ni, nj)) continue;
      if (di && dj && (!navOpen(nav, i + di, j) || !navOpen(nav, i, j + dj))) continue;
      const m = nj * W + ni, cost = gn + (di && dj ? 1.414 : 1);
      if (cost < (gScore.get(m) ?? Infinity)) { gScore.set(m, cost); came.set(m, n); push([cost + hfn(m), m]); }
    }
  }
  if (!found) return [];
  const nodes = [];
  for (let n = goal; n !== undefined; n = came.get(n)) nodes.push({ x: ((n % W) + 0.5) * NAV, z: (Math.floor(n / W) + 0.5) * NAV });
  nodes.reverse();
  // String-pull: skip nodes while a straight walk stays on open nav cells.
  const out = [];
  let anchor = { x: from.x, z: from.z }, k = 0;
  while (k < nodes.length) {
    let far = k;
    for (let q = nodes.length - 1; q > k; q--) if (navLine(nav, anchor.x, anchor.z, nodes[q].x, nodes[q].z)) { far = q; break; }
    out.push(nodes[far]); anchor = nodes[far]; k = far + 1;
  }
  return out;
}

// Flood fill used by tests and by level validation.
export function reachable(g, start, opts = {}) {
  const seen = new Set([`${start.c},${start.r}`]), queue = [[start.c, start.r]];
  const minH = opts.crouch ? 1.2 : 1.8;
  while (queue.length) {
    const [c, r] = queue.shift();
    for (const [dc, dr] of Object.values(DIRS)) {
      const nc = c + dc, nr = r + dr, f = floorAt(g, nc, nr), key = `${nc},${nr}`;
      if (!f || seen.has(key) || f.h < minH || (f.pit && !opts.pits)) continue;
      seen.add(key); queue.push([nc, nr]);
    }
  }
  return seen;
}
