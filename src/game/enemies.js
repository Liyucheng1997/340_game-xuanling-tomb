import * as T from 'three';
import { Entity } from './base.js';
import { CELL, hasLOS, findPath, resolveCircle, floorAt, toCell } from './grid.js';
import { zombieModel, poseZombie, beetleGeometry } from '../world/characters.js';
import { materials } from '../gfx/materials.js';
import * as P from '../world/props.js';

const tmp = new T.Vector3();
const angleTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// ================================================================ 尸蟞 swarm
export class BeetleSwarm {
  constructor(L) {
    this.L = L; this.max = 140; this.list = [];
    this.mesh = new T.InstancedMesh(beetleGeometry(), materials().beetle, this.max);
    this.mesh.count = 0; this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    L.root.add(this.mesh);
    this.obj = new T.Object3D();
    this.snd = null;
  }
  spawn(x, z, nest) {
    if (this.list.length >= this.max) return;
    this.list.push({ x, z, vx: 0, vz: 0, h: Math.random() * 6.28, nest, bite: 0, t: Math.random() * 10, speed: 2.9 + Math.random() * 0.9, wander: null, pos: { x, z } });
  }
  countFrom(nest) { let n = 0; for (const b of this.list) if (b.nest === nest) n++; return n; }
  clear() { this.list.length = 0; this.mesh.count = 0; }
  kill(i, burn = false) {
    const b = this.list[i];
    this.list.splice(i, 1);
    const L = this.L;
    for (let k = 0; k < (burn ? 6 : 4); k++) (burn ? L.sparks : L.smoke).emit({ x: b.x, y: 0.1, z: b.z, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 2, vz: (Math.random() - 0.5) * 2, life: burn ? 0.5 : 0.8, size: burn ? 0.04 : 0.08, r: burn ? 3 : 0.25, g: burn ? 1 : 0.2, b: burn ? 0.2 : 0.12, a: 0.8, gravity: 6 });
  }
  // Shovel sweep: kill beetles within range inside the swing cone.
  hitArc(origin, dir, range, cosLimit) {
    let n = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i], dx = b.x - origin.x, dz = b.z - origin.z, d = Math.hypot(dx, dz);
      if (d > range) continue;
      if (d > 0.9 && (dx * dir.x + dz * dir.z) / d < cosLimit) continue;
      this.kill(i); n++;
    }
    if (n) this.L.sfx('squish', { pos: origin });
    return n;
  }
  update(dt) {
    const L = this.L, player = L.game.player, p = player.pos, list = this.list;
    let near = 0, cx = 0, cz = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      b.t += dt; b.bite = Math.max(0, b.bite - dt);
      const dxp = p.x - b.x, dzp = p.z - b.z, dp = Math.hypot(dxp, dzp);
      let tx = 0, tz = 0, speed = b.speed;
      const aggro = (b.nest?.spec.radius || 8) + 4;
      if (dp < aggro && player.alive) { tx = dxp / (dp || 1); tz = dzp / (dp || 1); }
      else {
        if (!b.wander || Math.random() < dt * 0.5) b.wander = { x: (b.nest?.spec.x ?? b.x) + (Math.random() - 0.5) * 5, z: (b.nest?.spec.z ?? b.z) + (Math.random() - 0.5) * 5 };
        const wx = b.wander.x - b.x, wz = b.wander.z - b.z, wd = Math.hypot(wx, wz) || 1;
        tx = wx / wd; tz = wz / wd; speed *= 0.4;
      }
      // Fear of fire: flee burning flares, die if caught in the flames.
      let burned = false;
      for (const f of L.flares) {
        if (!f.burning) continue;
        const fx = b.x - f.pos.x, fz = b.z - f.pos.z, fd = Math.hypot(fx, fz);
        if (fd < 0.8) { burned = true; break; }
        if (fd < 5.5) { const w = (5.5 - fd) * 1.6; tx += (fx / fd) * w; tz += (fz / fd) * w; speed = b.speed * 1.2; }
      }
      if (burned) { this.kill(i, true); continue; }
      // Light-shy: the headlamp slows them a little when shone directly.
      if (player.lampOn && dp < 7) {
        const cam = L.game.engine.camera, fwd = cam.getWorldDirection(tmp);
        const lit = (-dxp * fwd.x - dzp * fwd.z) / (dp || 1);
        if (lit > 0.93) speed *= 0.75;
      }
      // Separation from neighbours.
      for (let j = 0; j < list.length; j++) {
        if (j === i) continue;
        const o = list[j], sx = b.x - o.x, sz = b.z - o.z, sd = sx * sx + sz * sz;
        if (sd < 0.09 && sd > 1e-6) { const k = (0.3 - Math.sqrt(sd)) * 6; tx += sx * k; tz += sz * k; }
      }
      const tl = Math.hypot(tx, tz) || 1;
      const jitter = Math.sin(b.t * 9 + i) * 0.6 * Math.min(1, dp / 2.5);
      const dirx = tx / tl + -tz / tl * jitter * 0.4, dirz = tz / tl + tx / tl * jitter * 0.4;
      b.vx += (dirx * speed - b.vx) * Math.min(1, dt * 6);
      b.vz += (dirz * speed - b.vz) * Math.min(1, dt * 6);
      const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
      if (!L.isPit(nx, nz)) { b.pos.x = nx; b.pos.z = nz; resolveCircle(L.grid, b.pos, 0.1); b.x = b.pos.x; b.z = b.pos.z; }
      if (Math.hypot(b.vx, b.vz) > 0.1) b.h += angleTo(b.h, Math.atan2(-b.vx, -b.vz)) * Math.min(1, dt * 12);
      if (dp < 0.62 && b.bite === 0 && p.y < 0.6 && player.alive) {
        b.bite = 1.1;
        L.hurtPlayer(2, 3, '被尸蟞啃噬', null, true);
        L.sfx('beetle', { pos: { x: b.x, y: 0.3, z: b.z }, volume: 0.8 });
      }
      if (dp < 12) { near++; cx += b.x; cz += b.z; }
    }
    // Instances.
    const o = this.obj;
    this.mesh.count = list.length;
    list.forEach((b, i) => {
      o.position.set(b.x, 0.02 + Math.abs(Math.sin(b.t * 20)) * 0.01, b.z);
      o.rotation.set(Math.sin(b.t * 25) * 0.08, b.h, 0);
      o.scale.setScalar(1.25);
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    // Swarm audio follows the nearby centroid.
    if (near > 0 && L.game.audio.ctx) {
      this.snd ||= L.game.audio.loop('swarm', { pos: { x: cx / near, y: 0.3, z: cz / near }, volume: 0 });
      this.snd.setPos({ x: cx / near, y: 0.3, z: cz / near });
      this.snd.setVolume(Math.min(1.4, near / 6));
    } else if (this.snd) this.snd.setVolume(0);
  }
  dispose() { this.snd?.stop(); }
}

// ================================================================ 粽子
export class Zombie extends Entity {
  constructor(L, spec) {
    super(L, spec);
    const variant = spec.variant || 'robe';
    this.model = zombieModel(variant, spec.scale || 1);
    this.group.add(this.model.root);
    this.radius = 0.35;
    this.reach = 1.4; this.attackDmg = 22; this.attackPoison = 18; this.attackCause = '被粽子掐住了喉咙';
    this.home = this.group.position.clone();
    this.patrol = (spec.patrol || []).map(([c, r]) => new T.Vector3((c + 0.5) * CELL, 0, (r + 0.5) * CELL));
    this.enraged = !!spec.enraged;
    this.initState = spec.state === 'coffin' ? 'idle' : spec.state || 'idle';
    this.hp = spec.hp || 6;
    this.resetState(spec.state || 'idle');
    this.yaw = spec.dir ? { n: 0, e: -Math.PI / 2, s: Math.PI, w: Math.PI / 2 }[spec.dir] : 0;
    L.enemies.push(this);
    this.t = Math.random() * 10;
    this.growlT = 2 + Math.random() * 5;
    this.sense = 0;
    this.focus = null;
  }
  resetState(state) {
    this.state = state;
    this.rise = state === 'coffin' ? 0 : 1;
    this.path = []; this.repath = 0; this.lastSeen = null; this.lose = 0; this.searchT = 0;
    this.attackT = 0; this.cool = 0; this.stagger = 0; this.pi = 0; this.speed = 0; this.lunge = 0;
    if (state === 'coffin') { this.group.position.y = 0.3; this.climb = 0; }
  }
  get alive() { return !this.dead; }
  eyePos() { return this.group.position.clone().setY(1.6); }

  canSense(player) {
    const L = this.L, p = player.pos, pos = this.group.position;
    const d = Math.hypot(p.x - pos.x, p.z - pos.z);
    const los = hasLOS(L.grid, pos.x, pos.z, p.x, p.z);
    if (!los) return false;
    const fwd = { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
    const cos = ((p.x - pos.x) * fwd.x + (p.z - pos.z) * fwd.z) / (d || 1);
    let sight = player.lampOn ? 15 : 4.5;
    if (player.crouching) sight *= 0.75;
    if (this.enraged) sight = 22;
    const seen = d < sight && (cos > 0.3 || d < 2);
    const smell = !player.holdingBreath && d < (this.enraged ? 6 : 3.4);
    return seen || smell;
  }

  update(dt) {
    if (this.dead) { this.deadT = Math.min(1, (this.deadT || 0) + dt * 1.6); poseZombie(this.model, this.t, { dead: this.deadT, reach: 0.2 }); return; }
    const L = this.L, player = L.game.player, p = player.pos, pos = this.group.position;
    this.t += dt;
    this.cool = Math.max(0, this.cool - dt);
    const d = Math.hypot(p.x - pos.x, p.z - pos.z);

    if (this.state === 'coffin') {
      this.rise = Math.min(1, this.rise + dt * 0.7);
      if (this.rise === 1) {
        this.climb += dt;
        const side = new T.Vector3(Math.cos(this.group.rotation.y), 0, -Math.sin(this.group.rotation.y));
        pos.addScaledVector(side, dt * 1.6);
        pos.y = Math.max(0, 0.3 - this.climb * 0.6);
        if (this.climb > 0.75) { pos.y = 0; this.yaw = this.group.rotation.y; this.state = 'chase'; this.lastSeen = p.clone(); L.sfx('shriek', { pos: this.eyePos() }); }
      }
      if (this.rise > 0.2 && !this.roared) { this.roared = true; L.sfx('growl', { pos: this.eyePos(), volume: 1.2 }); }
      poseZombie(this.model, this.t, { rise: this.rise, reach: this.rise });
      return;
    }

    // Perception, a few times per second.
    this.sense -= dt;
    if (this.sense <= 0 && player.alive) {
      this.sense = 0.15;
      if (this.canSense(player)) {
        if (this.state !== 'chase' && this.state !== 'attack') { L.sfx(this.state === 'patrol' || this.state === 'idle' ? 'shriek' : 'growl', { pos: this.eyePos() }); L.game.alarm(); }
        if (this.state !== 'attack' && this.state !== 'stagger') this.state = 'chase';
        this.lastSeen = p.clone(); this.lose = 0;
      } else {
        for (const n of L.noises) {
          if (n.pos.distanceTo(pos) < n.radius && (this.state === 'idle' || this.state === 'patrol' || this.state === 'search')) {
            this.state = 'search'; this.lastSeen = n.pos.clone(); this.searchT = 0; this.path = [];
          }
        }
      }
    }
    if (!player.alive && (this.state === 'chase' || this.state === 'attack')) this.state = 'search';

    let target = null, speed = 0;
    switch (this.state) {
      case 'idle': break;
      case 'patrol':
        if (this.patrol.length) { target = this.patrol[this.pi]; speed = 1.05; if (Math.hypot(target.x - pos.x, target.z - pos.z) < 0.6) this.pi = (this.pi + 1) % this.patrol.length; }
        break;
      case 'search':
        target = this.lastSeen; speed = 1.8;
        if (!target || Math.hypot(target.x - pos.x, target.z - pos.z) < 0.8) {
          this.searchT += dt; target = null;
          if (this.searchT > 3.5) { this.state = this.patrol.length ? 'patrol' : 'return'; this.path = []; }
        }
        break;
      case 'return':
        target = this.home; speed = 1.2;
        if (Math.hypot(this.home.x - pos.x, this.home.z - pos.z) < 0.6) this.state = 'idle';
        break;
      case 'chase':
        target = p; speed = this.enraged ? 3.25 : 2.6;
        this.lose += dt;
        if (this.lose > (this.enraged ? 9 : 5)) { this.state = 'search'; this.searchT = 0; }
        if (d < this.reach && this.cool === 0) { this.state = 'attack'; this.attackT = 0; L.sfx('shriek', { pos: this.eyePos(), volume: 0.8 }); }
        break;
      case 'attack':
        this.attackT += dt; this.lunge = Math.min(1, this.attackT / 0.5);
        this.yaw += angleTo(this.yaw, Math.atan2(-(p.x - pos.x), -(p.z - pos.z))) * Math.min(1, dt * 6);
        if (this.attackT > 0.55 && !this.struck) {
          this.struck = true;
          if (d < this.reach + 0.4 && player.alive) L.hurtPlayer(this.attackDmg, this.attackPoison, this.attackCause, pos);
        }
        if (this.attackT > 0.95) { this.state = 'chase'; this.cool = 1.1; this.struck = false; this.lunge = 0; }
        break;
      case 'stagger':
        this.stagger -= dt;
        if (this.stagger <= 0) this.state = 'chase';
        break;
    }

    // Steering along an A* path.
    let moving = 0;
    if (target && speed > 0) {
      this.repath -= dt;
      if (this.repath <= 0 || !this.path.length) { this.path = findPath(L.nav, pos, target); this.repath = this.state === 'chase' ? 0.45 : 1.2; }
      while (this.path.length && Math.hypot(this.path[0].x - pos.x, this.path[0].z - pos.z) < 0.35) this.path.shift();
      const wp = this.path[0] || (hasLOS(L.grid, pos.x, pos.z, target.x, target.z) ? target : null);
      if (wp) {
        const dx = wp.x - pos.x, dz = wp.z - pos.z, dl = Math.hypot(dx, dz);
        if (dl > 0.05) {
          const want = Math.atan2(-dx, -dz);
          this.yaw += angleTo(this.yaw, want) * Math.min(1, dt * 5);
          this.speed += (speed - this.speed) * Math.min(1, dt * 4);
          const step = Math.min(dl, this.speed * dt);
          pos.x += (dx / dl) * step; pos.z += (dz / dl) * step;
          moving = this.speed / 2.6;
        }
      }
    } else this.speed *= 0.9;
    if (this.state === 'stagger') { pos.x += this.kb.x * dt * 2; pos.z += this.kb.z * dt * 2; }
    // Keep apart from other undead and out of walls.
    for (const o of L.enemies) {
      if (o === this || o.dead) continue;
      const op = o.group.position, sx = pos.x - op.x, sz = pos.z - op.z, sd = Math.hypot(sx, sz), min = this.radius + (o.radius || 0.35);
      if (sd < min && sd > 1e-4) { pos.x += (sx / sd) * (min - sd) * 0.5; pos.z += (sz / sd) * (min - sd) * 0.5; }
    }
    const tp = { x: pos.x, z: pos.z };
    resolveCircle(L.grid, tp, this.radius, 1.8);
    pos.x = tp.x; pos.z = tp.z;
    this.group.rotation.y = this.yaw;

    poseZombie(this.model, this.t, { walk: Math.min(1.2, moving), speed: 0.8 + moving * 0.5, reach: this.state === 'chase' || this.state === 'attack' ? 1 : 0.35, lunge: this.lunge, stagger: this.state === 'stagger' ? 1 : 0 });

    this.growlT -= dt;
    if (this.growlT <= 0 && d < 20) { this.growlT = 3 + Math.random() * 6; L.sfx('growl', { pos: this.eyePos(), volume: this.state === 'chase' ? 1 : 0.6 }); }
  }

  // Shovel hit: stagger and knock back; six hits put it down for good.
  hit(dir) {
    if (this.dead || this.state === 'coffin') return false;
    this.hp--;
    this.kb = { x: dir.x * 0.9, z: dir.z * 0.9 };
    this.state = 'stagger'; this.stagger = 0.7; this.lunge = 0; this.struck = false;
    this.L.sfx('hit-flesh', { pos: this.eyePos() });
    if (this.hp <= 0) this.kill();
    else if (Math.random() < 0.5) this.L.sfx('growl', { pos: this.eyePos() });
    return true;
  }
  hoof() {
    if (this.dead || this.state === 'coffin') return false;
    const m = P.itemModel('hoof'); m.position.set(0, -0.05, -0.12); m.rotation.x = Math.PI / 2; this.model.jaw.add(m);
    this.kill();
    return true;
  }
  kill() {
    if (this.dead) return;
    this.dead = true; this.deadT = 0;
    this.L.sfx('shriek', { pos: this.eyePos(), volume: 0.7 });
    this.L.after(0.6, () => this.L.sfx('thunk', { pos: this.group.position }));
    this.L.emit('zombie:dead', this);
  }
  respawn() {
    if (this.dead) return;
    this.group.position.copy(this.home); this.group.position.y = 0;
    this.resetState(this.initState);
    if (this.spec.state === 'coffin' && !this.relocated) {
      this.relocated = true;
      const back = new T.Vector3(Math.cos(this.group.rotation.y), 0, -Math.sin(this.group.rotation.y));
      this.group.position.addScaledVector(back, 1.3);
      this.home.copy(this.group.position);
      this.initState = 'idle';
    }
  }
}

// ================================================================ 尸王 boss
export class Boss extends Zombie {
  constructor(L, spec) {
    super(L, { ...spec, variant: 'armor', scale: 1.65, state: 'dormant' });
    this.radius = 0.75;
    this.reach = 2.3; this.attackDmg = 30; this.attackPoison = 12; this.attackCause = '被尸王撕碎了';
    this.group.visible = false;
    this.state = 'dormant';
    this.lampsOut = 0;
    this.hp = 5;
    L.boss = this;
    this.ring = new T.Mesh(new T.TorusGeometry(1, 0.08, 6, 48), new T.MeshBasicMaterial({ color: 0xc0a070, transparent: true, opacity: 0, depthWrite: false }));
    this.ring.rotation.x = Math.PI / 2; this.ring.position.y = 0.1;
    L.root.add(this.ring);
    this.nextSpecial = 4;
    this.kneelT = 0; this.huntT = 0;
  }
  resetState(state) { super.resetState(state); this.phase = null; this.phaseT = 0; }
  awaken(fromRespawn = false) {
    const sar = this.L.get('tomb');
    this.group.visible = true; this.dead = false;
    if (!fromRespawn) {
      sar.blowLid();
      this.state = 'rising'; this.rise = 0;
      this.group.position.set(this.spec.x, 1.2, this.spec.z);
      this.L.sfx('roar', { pos: this.eyePos(), volume: 1.5 });
      this.L.shake(1);
    } else {
      this.group.position.set(this.spec.x, 0, this.spec.z + 3.2);
      this.state = 'chase'; this.rise = 1;
    }
  }
  weaken(n) {
    this.lampsOut = n;
    if (this.dead) return;
    this.L.sfx('roar', { pos: this.eyePos(), volume: 1.3 });
    this.L.shake(0.6);
    if (n >= 4) { this.state = 'kneel'; this.kneelT = 10; this.L.hint('尸王倒下了！贴近它，用黑驴蹄子(2)！', 6); }
    else { this.state = 'stagger'; this.stagger = 2.2; this.kb = { x: 0, z: 0 }; }
  }
  get vulnerable() { return this.state === 'kneel'; }
  hit(dir) {
    if (this.dead || this.state === 'dormant' || this.state === 'rising') return false;
    if (!this.vulnerable) {
      this.L.sfx('clang', { pos: this.eyePos() });
      for (let i = 0; i < 8; i++) this.L.sparks.emit({ x: this.group.position.x - dir.x * 0.6, y: 1.6, z: this.group.position.z - dir.z * 0.6, vx: (Math.random() - 0.5) * 4, vy: Math.random() * 3, vz: (Math.random() - 0.5) * 4, life: 0.4, size: 0.03, r: 3, g: 2, b: 1, gravity: 9 });
      if (this.lampsOut < 4 && !this.L.flags.clangHint) { this.L.flags.clangHint = true; this.L.say('（砍不动！铜甲……长明灯还亮着，它就伤不了。）', 4); }
      return true;
    }
    this.hp--;
    this.L.sfx('hit-flesh', { pos: this.eyePos(), volume: 1.3 });
    if (this.hp <= 0) this.kill();
    return true;
  }
  hoof() {
    if (!this.vulnerable || this.dead) return false;
    const m = P.itemModel('hoof'); m.position.set(0, -0.05, -0.12); m.rotation.x = Math.PI / 2; this.model.jaw.add(m);
    this.kill();
    return true;
  }
  kill() {
    if (this.dead) return;
    this.dead = true; this.deadT = 0;
    this.L.flags.bossDead = true;
    this.L.sfx('roar', { pos: this.eyePos(), volume: 1.6 });
    this.L.after(1, () => { this.L.sfx('slam', { pos: this.group.position }); this.L.shake(1); });
    this.L.after(2, () => this.L.emit('boss:dead', this));
  }
  update(dt) {
    const L = this.L, player = L.game.player, p = player.pos, pos = this.group.position;
    if (this.state === 'dormant') return;
    this.t += dt;
    if (this.dead) { this.deadT = Math.min(1, this.deadT + dt * 0.8); poseZombie(this.model, this.t, { dead: this.deadT, reach: 0.2 }); return; }
    const d = Math.hypot(p.x - pos.x, p.z - pos.z);
    const faceP = () => { this.yaw += angleTo(this.yaw, Math.atan2(-(p.x - pos.x), -(p.z - pos.z))) * Math.min(1, dt * 4); };
    this.ring.material.opacity = Math.max(0, this.ring.material.opacity - dt * 1.5);
    const base = 2.2 + this.lampsOut * 0.35;

    switch (this.state) {
      case 'rising': {
        this.rise = Math.min(1, this.rise + dt * 0.5);
        faceP();
        if (this.rise === 1) {
          this.phaseT = (this.phaseT || 0) + dt;
          pos.z += dt * 4; pos.y = Math.max(0, 1.2 - this.phaseT * 2.4);
          if (this.phaseT > 0.6) { pos.y = 0; this.state = 'chase'; L.shake(0.8); L.sfx('slam', { pos }); }
        }
        poseZombie(this.model, this.t, { rise: this.rise, reach: this.rise });
        this.group.rotation.y = this.yaw;
        return;
      }
      case 'kneel': {
        this.kneelT -= dt;
        poseZombie(this.model, this.t, { reach: 0.1, stagger: 0.4 });
        this.model.body.position.y = -0.5; this.model.spine.rotation.x = 0.8;
        if (this.kneelT <= 0) { this.state = 'chase'; this.model.body.position.y = 0; L.sfx('roar', { pos: this.eyePos() }); this.huntT = 14; }
        this.group.rotation.y = this.yaw;
        return;
      }
      case 'stunned': {
        this.phaseT -= dt;
        poseZombie(this.model, this.t, { stagger: 1, reach: 0.2 });
        if (this.phaseT <= 0) this.state = 'chase';
        this.group.rotation.y = this.yaw;
        return;
      }
      case 'windSlam': {
        this.phaseT += dt; faceP();
        const k = Math.min(1, this.phaseT / 1.2);
        poseZombie(this.model, this.t, { reach: 1 + k * 0.6, lunge: -k });
        this.model.arms.forEach((a) => { a.shoulder.rotation.x = -2.6 * k; });
        if (Math.random() < dt * 20) L.smoke.emit({ x: pos.x + (Math.random() - 0.5) * 3, y: 0.1, z: pos.z + (Math.random() - 0.5) * 3, vx: -(Math.random() - 0.5), vy: 0.2, vz: -(Math.random() - 0.5), life: 1, size: 0.3, grow: 0.3, r: 0.5, g: 0.45, b: 0.4, a: 0.3 });
        if (this.phaseT > 1.2) {
          L.sfx('slam', { pos, volume: 1.2 }); L.shake(0.9);
          this.ring.scale.setScalar(0.5); this.ring.material.opacity = 0.9; this.ring.position.set(pos.x, 0.1, pos.z); this.ringGrow = true;
          for (let i = 0; i < 30; i++) { const a = Math.random() * 6.28; L.smoke.emit({ x: pos.x + Math.cos(a), y: 0.2, z: pos.z + Math.sin(a), vx: Math.cos(a) * 6, vy: 0.5, vz: Math.sin(a) * 6, life: 1.2, size: 0.4, grow: 0.8, r: 0.5, g: 0.45, b: 0.38, a: 0.45, drag: 2 }); }
          if (d < 4.4 && p.y < 0.35) L.hurtPlayer(32, 0, '被尸王一掌震碎了五脏', pos);
          this.state = 'recover'; this.phaseT = 0.9;
        }
        this.group.rotation.y = this.yaw;
        return;
      }
      case 'recover': {
        this.phaseT -= dt;
        poseZombie(this.model, this.t, { reach: 0.4 });
        if (this.phaseT <= 0) this.state = 'chase';
        this.group.rotation.y = this.yaw;
        return;
      }
      case 'windCharge': {
        this.phaseT += dt; faceP();
        poseZombie(this.model, this.t, { reach: 1, lunge: 0.6, walk: 0.3, speed: 3 });
        if (this.phaseT > 0.9) { this.state = 'charge'; this.phaseT = 0; this.chargeDir = new T.Vector3(p.x - pos.x, 0, p.z - pos.z).normalize(); this.yaw = Math.atan2(-this.chargeDir.x, -this.chargeDir.z); L.sfx('roar', { pos: this.eyePos(), volume: 1 }); }
        this.group.rotation.y = this.yaw;
        return;
      }
      case 'charge': {
        this.phaseT += dt;
        const before = { x: pos.x + this.chargeDir.x * 9 * dt, z: pos.z + this.chargeDir.z * 9 * dt };
        const tp = { ...before };
        const hitSomething = resolveCircle(L.grid, tp, this.radius, 1.8);
        pos.x = tp.x; pos.z = tp.z;
        poseZombie(this.model, this.t, { walk: 1.5, speed: 2.2, reach: 1, lunge: 0.8 });
        L.shakeAtLeast(Math.max(0, 0.3 - d / 30));
        if (d < 1.5 && !this.chargeHit) { this.chargeHit = true; L.hurtPlayer(36, 10, '被尸王撞飞了', pos); }
        if (hitSomething && this.phaseT > 0.1) {
          const pillar = L.grid.colliders.some((o) => o.on && Math.abs(pos.x - o.x) < o.hw + this.radius + 0.1 && Math.abs(pos.z - o.z) < o.hd + this.radius + 0.1);
          this.state = 'stunned'; this.phaseT = pillar ? 3.2 : 1.6; this.chargeHit = false;
          L.sfx('slam', { pos, volume: 1 }); L.shake(0.8);
          for (let i = 0; i < 20; i++) L.smoke.emit({ x: pos.x + this.chargeDir.x, y: 1 + Math.random() * 2, z: pos.z + this.chargeDir.z, vx: (Math.random() - 0.5) * 3, vy: Math.random() * 2, vz: (Math.random() - 0.5) * 3, life: 1.5, size: 0.3, grow: 0.5, r: 0.5, g: 0.46, b: 0.4, a: 0.4, drag: 1.5 });
          if (pillar) L.say('（它撞在石柱上了！趁现在！）', 3);
        }
        if (this.phaseT > 2.2) { this.state = 'recover'; this.phaseT = 0.6; this.chargeHit = false; }
        this.group.rotation.y = this.yaw;
        return;
      }
      default: break;
    }
    if (this.ringGrow) {
      this.ring.scale.addScalar(dt * 9);
      if (this.ring.scale.x > 4.6) this.ringGrow = false;
    }
    // Hunting: after all lamps are out it periodically collapses again.
    if (this.lampsOut >= 4 && this.state === 'chase') {
      this.huntT -= dt;
      if (this.huntT <= 0) { this.state = 'kneel'; this.kneelT = 8; L.sfx('roar', { pos: this.eyePos() }); return; }
    }
    this.nextSpecial -= dt;
    if (this.state === 'chase' && this.nextSpecial <= 0 && player.alive) {
      const los = hasLOS(L.grid, pos.x, pos.z, p.x, p.z);
      if (d > 6 && los) { this.state = 'windCharge'; this.phaseT = 0; this.nextSpecial = 5 + Math.random() * 3; L.sfx('growl', { pos: this.eyePos(), volume: 1.3 }); return; }
      if (d < 5.5) { this.state = 'windSlam'; this.phaseT = 0; this.nextSpecial = 4 + Math.random() * 3; L.sfx('growl', { pos: this.eyePos(), volume: 1.3 }); return; }
      this.nextSpecial = 1;
    }
    this.enraged = true;
    super.update(dt);
    if (this.state === 'chase') this.speed = Math.min(this.speed, base);
  }
  canSense() { return true; }
  respawn() {
    if (this.dead || this.state === 'dormant') return;
    this.state = 'dormant'; this.group.visible = true;
    this.group.position.set(this.spec.x, 0, this.spec.z + 3.2);
    this.model.body.position.y = 0;
  }
}

export function cellFloor(L, x, z) { return floorAt(L.grid, toCell(x), toCell(z)); }
