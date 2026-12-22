import * as T from 'three';
import { parseLevel, buildNav, CELL, floorAt, toCell, cellAt, hasLOS } from './grid.js';
import { buildShell } from '../world/levelbuilder.js';
import { createEntity, YAW } from './entities.js';
import { BeetleSwarm } from './enemies.js';
import * as P from '../world/props.js';
import { materials } from '../gfx/materials.js';
import { shellMaterial } from '../gfx/surfaces.js';
import { mulberry32 } from '../core/rng.js';
import { makeFlame } from '../gfx/fx.js';
import { Dread } from './scares.js';
import { SculptCuller, model } from '../world/models.js';

// Runtime for one chapter: world objects, entities, scripted events and hazards.
export class Level {
  constructor(game, def) {
    this.game = game; this.def = def;
    this.grid = parseLevel(def);
    this.root = new T.Group();
    game.engine.scene.add(this.root);
    this.lights = game.lightPool;
    this.sparks = game.sparks; this.smoke = game.smoke;
    this.entities = []; this.byId = new Map(); this.enemies = [];
    this.handlers = new Map(); this.timers = []; this.respawnHooks = [];
    this.flags = {}; this.noises = []; this.flares = []; this.arrows = []; this.vents = [];
    this.pitCovers = new Set();
    this.time = 0; this.navDirty = false; this.enemyBoxes = [];
    this.root.add(buildShell(this.grid));
    this.decor = new T.Group();
    this.root.add(this.decor);
    this.figures = []; this.decorate();
    this.beetles = new BeetleSwarm(this); this.dread = new Dread(this);
    this.sand = new Sand(this);
    this.collapse = new Collapse(this);
    for (const spec of [...this.grid.entities, ...this.figures]) this.spawnSpec(spec);
    this.nav = buildNav(this.grid);
    // Collapse static props into a handful of draw calls.
    P.mergeStatic(this.decor);
    for (const e of this.entities) if (e.mergeable) P.mergeStatic(e.group);
    const start = this.grid.entities.find((e) => e.type === 'start') || { x: (def.start.c + 0.5) * CELL, z: (def.start.r + 0.5) * CELL };
    this.start = { x: start.x, z: start.z, yaw: YAW[start.dir || 'n'] };
    this.checkpoint = { ...this.start };
    this.shaftLight();
    this.culler = new SculptCuller(this.root, (cam, p, r) => this.canSee(cam, p, r)); this.culler.scan(); this.childCount = this.root.children.length;
  }

  // Cells the open air connects to the player within a few rooms; lights elsewhere stay dark.
  reachCells() {
    const p = this.game.engine.camera.position, g = this.grid, key = (c, r) => r * g.w + c, c0 = toCell(p.x), r0 = toCell(p.z), shut = new Set(); for (const o of g.colliders) if (o.on && o.sight) shut.add(key(toCell(o.x), toCell(o.z)));
    const seen = new Map([[key(c0, r0), 0]]), q = [[c0, r0, 0]]; for (let i = 0; i < q.length; i++) { const [c, r, d] = q[i]; if (d >= 15) continue; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(c + a, r + b); if (seen.has(k) || !floorAt(g, c + a, r + b) || (shut.has(k) && d > 0)) continue; seen.set(k, d + 1); q.push([c + a, r + b, d + 1]); } } return seen;
  }
  litFrom(p) { if (!this.reachT || this.time - this.reachT > 0.25 || this.time < this.reachT) { this.reachT = this.time || 0.001; this.reachMap = this.reachCells(); } return this.reachMap.has(toCell(p.z) * this.grid.w + toCell(p.x)); }

  // Cheap visibility through the tile grid: any of a few sight lines that avoids rock and shut doors.
  canSee(cam, p, r) {
    const dx = p.x - cam.x, dz = p.z - cam.z, d = Math.hypot(dx, dz) || 1, nx = -dz / d, nz = dx / d, k = Math.min(r, 1.6);
    for (const o of [0, k, -k, k * 0.5, -k * 0.5]) if (hasLOS(this.grid, cam.x, cam.z, p.x + nx * o - dx / d * Math.min(k, 0.9), p.z + nz * o - dz / d * Math.min(k, 0.9))) return true;
    return false;
  }

  spawnSpec(spec) {
    const e = createEntity(this, spec);
    this.entities.push(e);
    if (spec.id) this.byId.set(spec.id, e);
    return e;
  }
  spawn(Cls, spec) {
    const e = new Cls(this, spec);
    this.entities.push(e);
    if (spec.id) this.byId.set(spec.id, e);
    return e;
  }
  get(id) { const e = this.byId.get(id); if (!e) console.warn('No entity', id); return e; }

  // ---------------------------------------------------------------- script API
  on(evt, fn) { if (!this.handlers.has(evt)) this.handlers.set(evt, []); this.handlers.get(evt).push(fn); }
  emit(evt, ...args) {
    for (const fn of this.handlers.get(evt) || []) fn(...args);
    const base = evt.split(':')[0];
    if (base !== evt) for (const fn of this.handlers.get(base) || []) fn(...args);
  }
  after(sec, fn) { this.timers.push({ t: this.time + sec, fn }); }
  onRespawn(fn) { this.respawnHooks.push(fn); }
  say(text, dur) { this.game.ui.subtitle(text, dur); }
  hint(text, dur) { this.game.ui.hint(text, dur); }
  toast(text) { this.game.ui.toast(text); }
  objective(text) { this.game.setObjective(text); }
  read(note) { this.game.readNote(note); }
  sfx(name, opts) { this.game.audio.play(name, opts); }
  music(mode, revertAfter) {
    this.game.audio.setMusic(mode);
    if (revertAfter) { const token = (this.musicToken = (this.musicToken || 0) + 1); this.after(revertAfter, () => { if (this.musicToken === token) this.game.audio.setMusic('explore'); }); }
  }
  ambience(p) { this.game.audio.ambience(p); }
  shake(a) { this.game.player.shake = Math.max(this.game.player.shake, a); }
  shakeAtLeast(a) { this.game.player.shake = Math.max(this.game.player.shake, a); }
  noise(pos, radius) { this.noises.push({ pos: pos.clone(), radius, age: 0 }); }
  // Reaching an exit makes the player safe, so nothing can kill them during the outro.
  complete(delay = 2) {
    this.game.player.safe = true;
    const finish = () => (this.game.state === 'playing' ? this.game.completeChapter() : this.after(0.5, finish));
    this.after(delay, finish);
  }
  finishGame() { this.game.finishGame(); }
  hurtPlayer(amount, poison, cause, from, small) { this.game.hurt(amount, poison, cause, from, small); }
  setCheckpoint(pos, dir = 'n', cell) {
    const src = cell || pos;
    const p = src.c !== undefined ? { x: (src.c + 0.5) * CELL, z: (src.r + 0.5) * CELL } : src;
    this.checkpoint = { x: p.x, z: p.z, yaw: YAW[dir] };
  }
  addCollider(o) { const c = { on: true, ...o }; this.grid.colliders.push(c); this.navDirty = true; return c; }

  isPit(x, z) {
    const c = toCell(x), r = toCell(z), f = floorAt(this.grid, c, r);
    return !!(f && f.pit && !this.pitCovers.has(`${c},${r}`));
  }
  floorAt(x, z) { return floorAt(this.grid, toCell(x), toCell(z)); }
  inGas(x, z) {
    if (!this.floorAt(x, z)?.gas) return false;
    for (const v of this.vents) if (Math.hypot(v.x - x, v.z - z) < 1.7) return false;
    return true;
  }

  // Shovel tap on the floor: reveals hollow flip tiles.
  tapFloor(point) {
    const c = toCell(point.x), r = toCell(point.z);
    const tile = this.entities.find((e) => e.type === 'flip' && e.spec.c === c && e.spec.r === r);
    if (tile && tile.covered) { tile.tap(); return 'hollow'; }
    this.sfx('tap-solid', { pos: point });
    return 'solid';
  }

  fireArrow(origin, dir) {
    const m = P.arrow();
    m.position.copy(origin);
    m.lookAt(origin.clone().sub(dir));
    this.root.add(m);
    this.arrows.push({ mesh: m, pos: origin.clone(), dir, life: 0, stuck: false });
    this.sfx('arrow-fire', { pos: origin, volume: 0.8 });
    this.sfx('whoosh', { pos: origin, volume: 0.6, delay: 0.03 });
  }

  // ---------------------------------------------------------------- decoration pass
  decorate() {
    const g = this.grid, rand = mulberry32(this.def.id.length * 131 + g.w * 7), M = materials();
    for (const cell of g.cells) {
      const f = cell.floor;
      if (f?.pit) {
        // Spikes and the bones of those who fell before.
        const bed = P.spikeBed(1.7, 4); bed.position.set((cell.c + 0.5) * CELL, -4, (cell.r + 0.5) * CELL); this.decor.add(bed);
        if (rand() < 0.6) { const b = P.bonePile(cell.c * 7 + cell.r); b.position.set((cell.c + 0.5) * CELL + (rand() - 0.5), -3.98, (cell.r + 0.5) * CELL + (rand() - 0.5)); this.decor.add(b); }
        continue;
      }
      if (!f) continue;
      const hasEntity = g.entities.some((e) => e.c === cell.c && e.r === cell.r);
      const cx = (cell.c + 0.5) * CELL, cz = (cell.r + 0.5) * CELL;
      const walls = ['n', 'e', 's', 'w'].filter((d) => !floorAt(g, cell.c + { n: 0, e: 1, s: 0, w: -1 }[d], cell.r + { n: -1, e: 0, s: 1, w: 0 }[d]));
      // Cobwebs in upper corners.
      if (walls.length >= 2 && rand() < 0.35 && f.h < 7) {
        const pairs = [['n', 'e'], ['e', 's'], ['s', 'w'], ['w', 'n']].filter(([a, b]) => walls.includes(a) && walls.includes(b));
        if (pairs.length) {
          const [a, b] = pairs[Math.floor(rand() * pairs.length)];
          const web = P.cobweb(0.8 + rand() * 0.8);
          const sx = { e: 1, w: -1 }[a] || { e: 1, w: -1 }[b], sz = { n: -1, s: 1 }[a] || { n: -1, s: 1 }[b];
          const topY = cell.arch ? f.h - 1.05 : f.h;
          web.position.set(cx + sx * 0.99, topY - 0.01, cz + sz * 0.99);
          web.rotation.set(0, Math.atan2(-sx, -sz) + Math.PI / 4 + Math.PI, 0);
          web.rotation.order = 'YXZ'; web.rotation.x = -0.6;
          this.decor.add(web);
        }
      }
      if (hasEntity) continue;
      const r = rand();
      if (f.style === 'earth') {
        if (rand() < 0.45) { const ro = P.roots(cell.c * 31 + cell.r, f.h); ro.position.set(cx, 0, cz); this.decor.add(ro); }
        if (r < 0.3) { const rb = P.rubble(cell.c * 17 + cell.r, 7, 0.55); rb.position.set(cx + (rand() - 0.5), 0, cz + (rand() - 0.5)); this.decor.add(rb); }
      } else if (f.style === 'brick') {
        if (r < 0.18 && walls.length) {
          const d = walls[Math.floor(rand() * walls.length)], o = { n: [0, -0.7], s: [0, 0.7], e: [0.7, 0], w: [-0.7, 0] }[d];
          const obj = rand() < 0.5 ? P.rubble(cell.c * 5 + cell.r, 10, 0.4) : P.bonePile(cell.c * 9 + cell.r);
          obj.position.set(cx + o[0], 0, cz + o[1]); this.decor.add(obj);
        }
      } else if (f.style === 'hall' || f.style === 'stars') {
        if (r < 0.12 && walls.length) {
          const d = walls[Math.floor(rand() * walls.length)], o = { n: [0, -0.6], s: [0, 0.6], e: [0.6, 0], w: [-0.6, 0] }[d];
          const pick = rand();
          if (pick > 0.45 && pick < 0.72 && this.def.id !== 'menu') { this.figures.push({ type: 'figure', c: cell.c, r: cell.r, x: cx + o[0], z: cz + o[1], dir: { n: 's', s: 'n', e: 'w', w: 'e' }[d] }); continue; }
          const obj = pick < 0.45 ? P.jar(cell.c * 3 + cell.r) : P.rubble(cell.c + cell.r, 9, 0.45);
          obj.position.set(cx + o[0], 0, cz + o[1]); obj.rotation.y = rand() * 6; this.decor.add(obj);
        }
      }
    }
  }

  shaftLight() {
    for (const cell of this.grid.cells) {
      if (!cell.floor?.shaft) continue;
      const x = (cell.c + 0.5) * CELL, z = (cell.r + 0.5) * CELL;
      const sky = new T.Mesh(new T.PlaneGeometry(CELL, CELL), new T.MeshBasicMaterial({ color: 0x3a4a60 }));
      sky.rotation.x = Math.PI / 2; sky.position.set(x, 15.9, z);
      this.root.add(sky);
      const moon = new T.SpotLight(0x8fa8d0, 60, 22, 0.35, 0.8, 1.2);
      moon.position.set(x, 15.5, z); moon.target.position.set(x, 0, z);
      this.root.add(moon, moon.target);
      if (!this.grid.entities.some((e) => e.type === 'ropeExit' && e.c === cell.c && e.r === cell.r)) { const rp = P.rope(15); rp.position.set(x + 0.62, 0, z + 0.62); this.root.add(rp); }
    }
  }

  // ---------------------------------------------------------------- per-frame
  update(dt) {
    this.time += dt;
    if (this.root.children.length !== this.childCount) { this.childCount = this.root.children.length; this.culler.scan(); }
    this.culler.update(dt, this.game.engine.camera.position, this.game.settings.quality === 'low');
    for (let i = this.timers.length - 1; i >= 0; i--) {
      if (this.timers[i].t <= this.time) { const t = this.timers.splice(i, 1)[0]; t.fn(); }
    }
    for (const n of this.noises) n.age += dt;
    this.noises = this.noises.filter((n) => n.age < 0.3);
    this.enemyBoxes = this.enemies.filter((e) => !e.dead && e.group.visible && e.state !== 'coffin' && e.state !== 'dormant' && e.state !== 'rising')
      .map((e) => ({ x: e.group.position.x, z: e.group.position.z, hw: e.radius * 0.75, hd: e.radius * 0.75 }));
    for (const e of this.entities) e.update(dt, this.time);
    if (this.navDirty) { this.nav = buildNav(this.grid); this.navDirty = false; }
    this.beetles.update(dt); this.dread.update(dt);
    this.updateArrows(dt);
    this.updateFlares(dt);
    this.sand.update(dt);
    this.collapse.update(dt);
  }

  updateArrows(dt) {
    const player = this.game.player;
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.life += dt;
      if (a.stuck) { if (a.life > 8) { this.root.remove(a.mesh); this.arrows.splice(i, 1); } continue; }
      const step = 24 * dt, prev = a.pos.clone();
      a.pos.addScaledVector(a.dir, step);
      // Hit the player?
      const p = player.pos, top = player.pos.y + player.eyeHeight + 0.12, bottom = player.pos.y + 0.9;
      if (player.alive && a.pos.y < top && a.pos.y > bottom) {
        const seg = a.pos.clone().sub(prev), t = Math.max(0, Math.min(1, ((p.x - prev.x) * seg.x + (p.z - prev.z) * seg.z) / seg.lengthSq()));
        const cx = prev.x + seg.x * t, cz = prev.z + seg.z * t;
        if (Math.hypot(p.x - cx, p.z - cz) < 0.34) {
          this.hurtPlayer(24, 0, '被机弩射穿了喉咙', prev);
          this.root.remove(a.mesh); this.arrows.splice(i, 1);
          continue;
        }
      }
      if (!floorAt(this.grid, toCell(a.pos.x), toCell(a.pos.z)) || a.life > 3) {
        a.stuck = true; a.life = 0;
        a.pos.addScaledVector(a.dir, -0.3);
        this.sfx('thunk', { pos: a.pos, volume: 0.6 });
      }
      a.mesh.position.copy(a.pos);
    }
  }

  throwFlare(origin, vel) {
    const M = materials(), g = new T.Group();
    const stick = model('fp-flare'); stick.rotation.z = -Math.PI / 2; g.add(stick);
    const flame = makeFlame('flare', 0.35); flame.position.x = 0.16; g.add(flame);
    g.position.copy(origin);
    this.root.add(g);
    const light = this.lights.add({ position: g.position, color: 0xff4a30, intensity: 26, distance: 14, flicker: 0.35, priority: 4 });
    const snd = this.game.audio.loop('hiss', { pos: origin, volume: 0.7 });
    this.sfx('ignite', { pos: origin });
    this.flares.push({ mesh: g, pos: g.position, vel: vel.clone(), life: 0, burning: true, light, snd, flame, rest: false });
  }

  updateFlares(dt) {
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.life += dt;
      if (!f.rest) {
        f.vel.y -= 14 * dt;
        const next = f.pos.clone().addScaledVector(f.vel, dt);
        const fl = floorAt(this.grid, toCell(next.x), toCell(next.z));
        if (!fl) { f.vel.x *= -0.35; f.vel.z *= -0.35; next.copy(f.pos); }
        const floorY = this.isPit(next.x, next.z) ? -3.95 : 0.03;
        if (fl && next.y > fl.h - 0.1) { next.y = fl.h - 0.1; f.vel.y = -Math.abs(f.vel.y) * 0.3; }
        if (next.y < floorY) {
          next.y = floorY; f.vel.y *= -0.3; f.vel.x *= 0.5; f.vel.z *= 0.5;
          if (Math.abs(f.vel.y) < 0.6) { f.rest = true; f.vel.set(0, 0, 0); f.mesh.rotation.set(0, Math.random() * 6, 0); }
        }
        f.pos.copy(next);
        f.mesh.rotation.z += dt * 8;
      }
      f.snd.setPos(f.pos);
      if (f.burning && Math.random() < 0.6) {
        const tip = f.pos.clone();
        this.sparks.emit({ x: tip.x, y: tip.y + 0.05, z: tip.z, vx: (Math.random() - 0.5) * 1.5, vy: 1 + Math.random() * 2, vz: (Math.random() - 0.5) * 1.5, life: 0.5, size: 0.025, r: 3.5, g: 1.2, b: 0.5, gravity: 5 });
        if (Math.random() < 0.3) this.smoke.emit({ x: tip.x, y: tip.y + 0.1, z: tip.z, vx: (Math.random() - 0.5) * 0.2, vy: 0.5, vz: (Math.random() - 0.5) * 0.2, life: 3, size: 0.12, grow: 0.35, r: 0.55, g: 0.35, b: 0.32, a: 0.25, drag: 0.3 });
      }
      if (f.burning && f.life > 30) {
        f.burning = false; f.flame.visible = false; f.light.enabled = false; f.snd.stop(1);
      }
      if (!f.burning && f.life > 40) { this.root.remove(f.mesh); this.lights.remove(f.light); this.flares.splice(i, 1); }
    }
  }

  // Undo transient hazards after the player dies; persistent progress stays.
  respawn() {
    this.beetles.clear();
    for (const a of this.arrows) this.root.remove(a.mesh);
    this.arrows = [];
    this.noises = [];
    for (const e of this.entities) e.respawn();
    this.collapse.stop();
    for (const fn of this.respawnHooks) fn();
  }

  dispose() {
    for (const f of this.flares) f.snd.stop(0.1);
    this.beetles.dispose();
    this.sand.dispose(); this.collapse.stop();
    for (const e of this.entities) e.dispose?.();
    this.lights.clear();
    this.sparks.clear(); this.smoke.clear();
    this.game.engine.scene.remove(this.root);
    this.root.traverse((o) => { if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose?.(); });
  }
}

// ---------------------------------------------------------------- quicksand
class Sand {
  constructor(L) {
    this.L = L; this.y = 0; this.active = false; this.rate = 0; this.draining = false;
    const cells = L.grid.cells.filter((c) => c.floor?.style === 'sand');
    this.cells = cells;
    if (!cells.length) return;
    const x0 = Math.min(...cells.map((c) => c.c)) * CELL, x1 = (Math.max(...cells.map((c) => c.c)) + 1) * CELL;
    const z0 = Math.min(...cells.map((c) => c.r)) * CELL, z1 = (Math.max(...cells.map((c) => c.r)) + 1) * CELL;
    const mat = this.mat = shellMaterial('sand', { grime: 0.1, pom: 0 }), W = x1 - x0 - 0.02, D = z1 - z0 - 0.02, geo = new T.PlaneGeometry(W, D, 48, 48), P = geo.attributes.position, U = geo.attributes.uv, C = new Float32Array(P.count * 3).fill(1);
    const pipes = L.grid.entities.filter((e) => e.type === 'sandPipe').map((e) => [e.x - (x0 + x1) / 2, (z0 + z1) / 2 - e.z]);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); let h = 0.03 * Math.sin(x * 1.7) * Math.cos(y * 2.1); for (const [a, b] of pipes) h += 0.34 * Math.exp(-Math.hypot(x - a, y - b) * 2.1); P.setZ(i, h); U.setXY(i, x, y); }
    geo.setAttribute('color', new T.BufferAttribute(C, 3)); geo.computeVertexNormals();
    this.mesh = new T.Mesh(geo, mat);
    this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.set((x0 + x1) / 2, 0.01, (z0 + z1) / 2);
    this.mesh.receiveShadow = true; this.mesh.visible = false;
    L.root.add(this.mesh);
    this.bounds = { x0, x1, z0, z1 };
  }
  inside(x, z) { const b = this.bounds; return b && x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1; }
  start(rate) { this.active = true; this.draining = false; this.rate = rate; this.mesh.visible = true; this.snd ||= this.L.game.audio.loop('sand', { pos: { x: this.mesh.position.x, y: 3, z: this.mesh.position.z }, volume: 1.2, ref: 6 }); }
  surge(amount) { this.y += amount; this.L.shake(0.3); }
  drain() { this.draining = true; this.snd?.setVolume(0.5); }
  reset() { this.y = 0; this.active = false; this.draining = false; if (this.mesh) this.mesh.visible = false; this.snd?.stop(); this.snd = null; }
  depthAt(x, z) { return this.active && this.inside(x, z) ? this.y : 0; }
  update(dt) {
    if (!this.mesh || !this.active) return;
    if (this.draining) {
      this.y = Math.max(0, this.y - dt * 0.35);
      if (this.y === 0) { this.active = false; this.mesh.visible = false; this.snd?.stop(2); this.snd = null; }
    } else this.y += this.rate * dt * (1 + this.y * 0.3);
    this.mesh.position.y = this.y + 0.01;
    this.mat.userData.u.uOff.value.y += dt * 0.03;
    const p = this.L.game.player;
    if (this.inside(p.pos.x, p.pos.z) && !this.draining && this.y > p.eyeHeight - 0.08) this.L.hurtPlayer(999, 0, '被流沙吞没');
  }
  dispose() { this.snd?.stop(0.1); }
}

// ---------------------------------------------------------------- collapsing tomb (finale)
class Collapse {
  constructor(L) { this.L = L; this.active = false; this.rocks = []; }
  start(seconds) {
    this.active = true; this.left = seconds; this.next = 1.5;
    this.snd?.stop(); this.snd = this.L.game.audio.loop('rumble', { volume: 0.8 });
    this.L.game.ui.timer(this.left);
  }
  stop() {
    this.active = false; this.snd?.stop(1); this.snd = null;
    for (const r of this.rocks) if (r.marker) this.L.root.remove(r.marker);
    this.rocks = [];
    this.L.game.ui.timer(null);
  }
  update(dt) {
    if (!this.active) return;
    const L = this.L, p = L.game.player.pos;
    this.left -= dt;
    L.game.ui.timer(Math.max(0, this.left));
    L.shakeAtLeast(0.12 + Math.sin(L.time * 0.7) * 0.05);
    if (this.left <= 0) { this.stop(); L.hurtPlayer(999, 0, '被埋在了坍塌的墓室里'); return; }
    this.next -= dt;
    if (this.next <= 0) {
      this.next = 0.9 + Math.random() * 1.2;
      const fwd = L.game.engine.camera.getWorldDirection(new T.Vector3());
      const x = p.x + fwd.x * (1.5 + Math.random() * 3) + (Math.random() - 0.5) * 2.5, z = p.z + fwd.z * (1.5 + Math.random() * 3) + (Math.random() - 0.5) * 2.5;
      const f = L.floorAt(x, z);
      if (f && !f.pit) {
        const marker = new T.Mesh(new T.CircleGeometry(0.9, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
        marker.rotation.x = -Math.PI / 2; marker.position.set(x, 0.02, z);
        L.root.add(marker);
        this.rocks.push({ x, z, h: f.h, t: 0, marker, mesh: null });
        L.sfx('pebbles', { pos: { x, y: f.h, z }, volume: 1 });
      }
    }
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      r.t += dt;
      if (r.t < 1) {
        r.marker.material.opacity = r.t * 0.55;
        if (Math.random() < 0.5) L.smoke.emit({ x: r.x + (Math.random() - 0.5), y: r.h - 0.2, z: r.z + (Math.random() - 0.5), vy: -2, life: 1.2, size: 0.12, grow: 0.3, r: 0.5, g: 0.45, b: 0.4, a: 0.35 });
      } else if (!r.mesh) {
        r.mesh = P.rubble(Math.floor(r.x * 7 + r.z), 3, 0.3);
        r.mesh.position.set(r.x, r.h, r.z);
        L.root.add(r.mesh);
      } else if (r.mesh.position.y > 0) {
        r.mesh.position.y = Math.max(0, r.mesh.position.y - dt * 16);
        if (r.mesh.position.y === 0) {
          L.sfx('slam', { pos: { x: r.x, y: 0.5, z: r.z }, volume: 0.5 });
          L.shake(0.4);
          for (let k = 0; k < 10; k++) L.smoke.emit({ x: r.x, y: 0.3, z: r.z, vx: (Math.random() - 0.5) * 4, vy: Math.random() * 1.5, vz: (Math.random() - 0.5) * 4, life: 1.5, size: 0.3, grow: 0.6, r: 0.45, g: 0.42, b: 0.38, a: 0.4, drag: 2 });
          if (Math.hypot(p.x - r.x, p.z - r.z) < 1.2) L.hurtPlayer(30, 0, '被落石砸中', { x: r.x, z: r.z });
          L.root.remove(r.marker);
          this.rocks.splice(i, 1);
        }
      }
    }
  }
}

export { cellAt, hasLOS };
