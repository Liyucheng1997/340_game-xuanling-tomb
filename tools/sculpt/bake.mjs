// Usage: node tools/sculpt/bake.mjs <model|all> [--draft]
// Sculpts tools/sculpt/models/<model>.mjs into public/models/<model>.bin
import { Worker } from 'node:worker_threads';
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import os from 'node:os';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const here = dirname(fileURLToPath(import.meta.url)), outDir = join(here, '../../public/models');
mkdirSync(outDir, { recursive: true });
const args = process.argv.slice(2), draft = args.includes('--draft');
let names = args.filter((a) => !a.startsWith('--'));
if (names[0] === 'all') names = readdirSync(join(here, 'models')).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).map((f) => f.slice(0, -4));
const CPU = Math.max(2, Math.min(os.cpus().length - 4, 20));

async function pool(url, variant, voxel, count) {
  const ws = await Promise.all(Array.from({ length: count }, () => new Promise((ok, no) => { const w = new Worker(join(here, 'worker.mjs'), { workerData: { url, variant, voxel } }); w.once('message', () => ok(w)); w.once('error', no); })));
  return { run: (tasks) => new Promise((ok, no) => { const res = new Array(tasks.length); let next = 0, done = 0; if (!tasks.length) ok(res); for (const w of ws) { const go = () => { if (next >= tasks.length) return; const i = next++; w.once('message', (m) => { res[i] = m; if (++done === tasks.length) ok(res); go(); }); w.postMessage(tasks[i]); }; w.on('error', no); go(); } }), end: () => ws.forEach((w) => w.terminate()) };
}

async function bakeOne(outName, url, variant, model) {
  const t0 = Date.now(), voxel = model.voxel * (draft ? 2 : 1), size = model.max.map((v, i) => v - model.min[i]), B = 16 * voxel, nb = size.map((s) => Math.ceil(s / B));
  const P = await pool(url, variant, voxel, CPU);
  const blocks = []; for (let k = 0; k < nb[2]; k++) for (let j = 0; j < nb[1]; j++) for (let i = 0; i < nb[0]; i++) blocks.push([i, j, k]);
  const tasks = []; const chunk = Math.max(4, Math.ceil(blocks.length / (CPU * 24))); for (let s = 0; s < CPU * 24 + 1; s++) { const l = []; for (let q = s; q < blocks.length; q += CPU * 24) l.push(blocks[q]); if (l.length) tasks.push({ type: 'mesh', blocks: l }); if (s >= CPU * 24 - 1) break; }
  const parts = await P.run(tasks);
  let nv = 0, nq = 0; for (const p of parts) { nv += p.id.length; nq += p.quad.length / 4; }
  if (!nv) throw new Error(`${outName}: empty surface`);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), map = new Map(); let o = 0;
  for (const p of parts) { pos.set(p.pos, o * 3); nor.set(p.nor, o * 3); for (let i = 0; i < p.id.length; i++) map.set(p.id[i], o + i); o += p.id.length; }
  let idx = new Uint32Array(nq * 6), t = 0;
  for (const p of parts) for (let i = 0; i < p.quad.length; i += 4) {
    const a = map.get(p.quad[i]), b = map.get(p.quad[i + 1]), c = map.get(p.quad[i + 2]), d = map.get(p.quad[i + 3]);
    if (a === undefined || b === undefined || c === undefined || d === undefined) continue;
    const dist = (u, v) => (pos[u * 3] - pos[v * 3]) ** 2 + (pos[u * 3 + 1] - pos[v * 3 + 1]) ** 2 + (pos[u * 3 + 2] - pos[v * 3 + 2]) ** 2;
    if (dist(a, c) <= dist(b, d)) idx.set([a, b, c, a, c, d], t); else idx.set([a, b, d, b, c, d], t); t += 6;
  }
  idx = idx.slice(0, t);
  const rawTris = t / 3, target = Math.round((model.tris || 40000) * (draft ? 0.5 : 1));
  // Drop tiny floating islands, then collapse to the triangle budget (normals weighted).
  if (rawTris > target) {
    const w = model.normalWeight ?? 0.4;
    [idx] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, nor, 3, [w, w, w], null, target * 3, 1, ['Prune']);
  }
  // LOD1 shares the vertex buffer: coarse index list for distance and shadows.
  let low = idx; if (idx.length > 6000) [low] = MeshoptSimplifier.simplify(idx, pos, 3, Math.max(3000, Math.round(idx.length / 3 * 0.2)) * 3, 0.05, ['Prune']);
  let [remap, unique] = MeshoptEncoder.reorderMesh(idx, true, true);
  low = low === idx ? idx : low.map((i) => remap[i]);
  const V = new Float32Array(unique * 3); for (let i = 0; i < remap.length; i++) if (remap[i] !== 0xffffffff) V.set(pos.subarray(i * 3, i * 3 + 3), remap[i] * 3);
  const CH = 1500, st = []; for (let i = 0; i < unique; i += CH) st.push({ type: 'shade', pos: V.slice(i * 3, Math.min(unique, i + CH) * 3) });
  const sh = await P.run(st); P.end();
  // Quantise into 4-byte aligned streams and compress with meshopt.
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < V.length; i++) { const a = i % 3; lo[a] = Math.min(lo[a], V[i]); hi[a] = Math.max(hi[a], V[i]); }
  const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1, qp = new Uint16Array(unique * 4), qn = new Int8Array(unique * 4), qc = new Uint8Array(unique * 4), qa = new Uint8Array(unique * 4), rig = !!model.bones, qi = rig && new Uint8Array(unique * 4), qw = rig && new Uint8Array(unique * 4);
  for (let i = 0; i < unique; i++) for (let a = 0; a < 3; a++) qp[i * 4 + a] = Math.round((V[i * 3 + a] - lo[a]) / ext * 65535);
  let off = 0; for (const s of sh) { const n = s.col.length / 4; for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) qn[(off + i) * 4 + a] = Math.round(s.nor[i * 3 + a] * 127); qc.set(s.col, off * 4); qa.set(s.aux, off * 4); if (rig) { qi.set(s.si, off * 4); qw.set(s.sw, off * 4); } off += n; }
  const E = (arr, stride) => MeshoptEncoder.encodeVertexBufferLevel(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength), unique, stride, 2, 0);
  const streams = { pos: E(qp, 8), nor: E(qn, 4), col: E(qc, 4), aux: E(qa, 4) }; if (rig) { streams.si = E(qi, 4); streams.sw = E(qw, 4); }
  streams.idx = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer, idx.byteOffset, idx.byteLength), idx.length, 4);
  if (low !== idx) { low = new Uint32Array(low); streams.idx1 = MeshoptEncoder.encodeIndexBuffer(new Uint8Array(low.buffer, low.byteOffset, low.byteLength), low.length, 4); }
  const head = { v: 1, n: unique, i: idx.length, i1: low === idx ? 0 : low.length, lo, ext, bones: model.bones?.map((b) => ({ name: b.name, parent: b.parent ?? null, pos: b.pos })), meta: model.meta, s: {} }; let at = 0;
  for (const k in streams) { head.s[k] = [at, streams[k].length]; at += streams[k].length; }
  const hj = Buffer.from(JSON.stringify(head)); const buf = Buffer.concat([Buffer.from(new Uint32Array([0x4c55434d, hj.length]).buffer), hj, ...Object.values(streams).map((s) => Buffer.from(s))]);
  writeFileSync(join(outDir, outName + '.bin'), buf);
  console.log(`${outName}: raw ${(rawTris / 1000) | 0}k → ${(idx.length / 3000) | 0}k tris, ${(unique / 1000) | 0}k verts, ${(buf.length / 1024) | 0} KB, size ${hi.map((v, i) => (v - lo[i]).toFixed(2)).join('×')}, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
for (const n of names) {
  const [file, only] = n.split(':'), url = pathToFileURL(join(here, 'models', file + '.mjs')).href, mod = await import(url);
  for (const v of mod.variants || [null]) { if (only && v !== only) continue; await bakeOne(v ? `${file}-${v}` : file, url, v, mod.default(v)); }
}
process.exit(0);
