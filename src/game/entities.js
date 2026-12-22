import * as T from 'three';
import { CELL, cellAt, floorAt, toCell } from './grid.js';
import { ITEMS } from './rules.js';
import * as P from '../world/props.js';
import { materials, plaqueMaterial } from '../gfx/materials.js';
import { makeFlame } from '../gfx/fx.js';
import { softDot, sandStreaks } from '../gfx/textures.js';
import { Zombie, Boss } from './enemies.js';
import { Entity } from './base.js';
import { Figure, FaceBird } from './scares.js';
import { model, has, sculptData } from '../world/models.js';

export { Entity };

// ---------------------------------------------------------------- helpers
export const YAW = { n: 0, e: -Math.PI / 2, s: Math.PI, w: Math.PI / 2 };
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };
const DV = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

function wallSide(L, spec) {
  if (spec.wall) return spec.wall;
  for (const d of ['n', 'e', 's', 'w']) if (!floorAt(L.grid, spec.c + DV[d][0], spec.r + DV[d][1])) return d;
  return 'n';
}

// Position a wall-mounted object flush against the given wall of its cell, facing into the room.
function mountOnWall(obj, spec, side, inset = 0.02) {
  const cx = (spec.c + 0.5) * CELL, cz = (spec.r + 0.5) * CELL;
  obj.position.set(cx + DV[side][0] * (CELL / 2 - inset), obj.position.y, cz + DV[side][1] * (CELL / 2 - inset));
  obj.rotation.y = YAW[side]; // wall-mounted props are modelled facing +z
}

class Static extends Entity {
  constructor(L, spec, object, collider) {
    super(L, spec);
    this.mergeable = true;
    if (object) this.group.add(object);
    if (spec.dir) this.group.rotation.y = YAW[spec.dir];
    if (collider) L.addCollider({ x: spec.x, z: spec.z, hw: collider[0], hd: collider[1], sight: collider[2] });
  }
}

// ---------------------------------------------------------------- pickups and lore
export class Pickup extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.item = spec.item;
    const model = P.itemModel(spec.model || spec.item);
    model.rotation.y = (spec.c * 7 + spec.r * 3) % 6;
    this.group.add(model);
    const base = spec.on === 'altar' ? 0.98 : spec.y ?? 0;
    this.group.position.y = base;
    this.focus = new T.Vector3(spec.x, base + 0.1, spec.z);
    this.focusRadius = 0.35;
    this.glint = new T.Sprite(new T.SpriteMaterial({ map: softDot(), color: this.item === 'treasure' ? 0xffe0a0 : 0xfff4dd, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
    this.glint.scale.setScalar(0.35); this.glint.position.y = 0.12;
    this.group.add(this.glint);
    this.phase = Math.random() * 10;
  }
  get label() { return this.spec.treasure ? this.spec.treasure.name : ITEMS[this.item]?.name || '物品'; }
  interaction() {
    if (this.taken) return null;
    return { label: `拾取 ${this.label}${this.spec.n > 1 ? ' ×' + this.spec.n : ''}`, action: () => this.take() };
  }
  take() {
    this.taken = true;
    this.group.visible = false;
    this.L.game.give(this.item, this.spec.n || 1, this.spec);
    this.L.emit('pickup:' + this.item, this);
  }
  update(dt, t) {
    if (this.taken) return;
    // Glint only when the headlamp beam sweeps across the object.
    const cam = this.L.game.engine.camera, lamp = this.L.game.player.lampOn;
    const to = this.focus.clone().sub(cam.position), d = to.length();
    const fwd = cam.getWorldDirection(new T.Vector3());
    const inBeam = lamp ? Math.max(0, (to.normalize().dot(fwd) - 0.93) / 0.07) : 0;
    const tw = 0.5 + 0.5 * Math.sin(t * 5 + this.phase);
    this.glint.material.opacity = inBeam * (d < 12 ? 1 : 0) * (0.35 + tw * 0.45) * (d < 1.2 ? d / 1.2 : 1);
  }
}

export class Note extends Entity {
  constructor(L, spec) {
    super(L, spec);
    const m = P.itemModel('note'); m.rotation.y = 0.4;
    this.group.add(m);
    this.group.position.y = spec.on === 'altar' ? 0.98 : 0;
    this.focus = new T.Vector3(spec.x, this.group.position.y + 0.05, spec.z);
  }
  interaction() { return { label: this.read ? `重读 ${this.spec.note.title}` : `阅读 ${this.spec.note.title}`, action: () => this.open() }; }
  open() {
    const first = !this.read;
    this.read = true;
    this.L.read(this.spec.note);
    if (first) this.L.emit('note:' + this.spec.note.id, this);
  }
}

class Mural extends Entity {
  constructor(L, spec) {
    super(L, spec);
    const m = P.mural(spec.kind, 1.9, 1.05);
    m.position.y = 1.55 + (spec.oy || 0);
    this.group.add(m);
    this.group.position.y = 0;
    mountOnWall(this.group, spec, wallSide(L, spec), 0.04);
    this.focus = new T.Vector3().copy(this.group.position).setY(1.55);
    this.focusRadius = 0.9;
  }
  interaction() {
    return { label: '端详壁画', action: () => { this.L.say(this.spec.text, 9); this.L.emit('mural:' + this.spec.kind); if (!this.seen) { this.seen = true; this.L.game.addClue(this.spec.text); } } };
  }
}

// ---------------------------------------------------------------- doors and mechanisms
export class Door extends Entity {
  constructor(L, spec) {
    super(L, spec);
    const g = L.grid, wallsEW = !floorAt(g, spec.c - 1, spec.r) && !floorAt(g, spec.c + 1, spec.r);
    this.alongX = wallsEW;
    const { group, leaves } = P.stoneDoor(spec.kind);
    this.leaves = leaves;
    this.group.add(group);
    if (!wallsEW) this.group.rotation.y = Math.PI / 2;
    this.collider = L.addCollider({ x: spec.x, z: spec.z, hw: wallsEW ? 1 : 0.2, hd: wallsEW ? 0.2 : 1, sight: true, on: !spec.open });
    this.t = spec.open ? 1 : 0; this.target = this.t;
    this.swing = -1;
    if (spec.zilaishi) {
      this.stone = P.box(this.group, 0.3, 2.6, 0.3, materials().stoneDark, 0, 1.2, -0.45);
      this.stone.rotation.x = -0.25;
    }
    this.focus = new T.Vector3(spec.x, 1.5, spec.z);
    this.focusRadius = 1.0;
    this.applyPose();
  }
  get isOpen() { return this.target === 1; }
  interaction() {
    if (this.target === 1) return null;
    const s = this.spec, p = this.L.game.player;
    if (s.key && p.has(s.key)) {
      if (s.requires && !this.L.flags[s.requires]) return { label: `嵌入${ITEMS[s.key].name}`, action: () => { this.L.say(s.requiresMsg, 5); this.L.emit('door:locked:' + this.id, this); } };
      return { label: `使用 ${ITEMS[s.key].name}`, hold: s.hold ?? 1.6, action: () => { p.inv.counts[s.key] = 0; this.open(); } };
    }
    if (!s.key && !s.script) return { label: '推开石门', hold: 1, action: () => this.open() };
    return { label: '检查石门', action: () => { if (s.lockedMsg) this.L.say(s.lockedMsg, 5); this.L.sfx('tap-solid', { pos: this.pos }); this.L.emit('door:locked:' + this.id, this); } };
  }
  open(instant = false) {
    if (this.target === 1) return;
    const p = this.L.game.player.pos;
    this.swing = this.alongX ? (p.z > this.spec.z ? -1 : 1) : (p.x > this.spec.x ? 1 : -1);
    if (this.spec.zilaishi) this.swing = -1;
    this.target = 1;
    if (instant) { this.t = 1; this.collider.on = false; this.L.navDirty = true; this.applyPose(); return; }
    this.L.sfx('grind', { pos: this.pos, dur: 2.6, volume: 1 });
    this.L.shake(0.15);
    this.L.emit('door:open:' + this.id, this);
  }
  close() {
    if (this.target === 0) return;
    this.target = 0;
    this.collider.on = true; this.L.navDirty = true;
    this.L.sfx('grind', { pos: this.pos, dur: 1.2 });
    this.L.after(1.1, () => { this.L.shake(0.5); this.L.sfx('slam', { pos: this.pos, volume: 0.6 }); });
    this.L.emit('door:close:' + this.id, this);
  }
  applyPose() {
    const e = this.t * this.t * (3 - 2 * this.t);
    this.leaves[0].rotation.y = -this.swing * e * 1.45;
    this.leaves[1].rotation.y = this.swing * e * 1.45;
    if (this.stone) { this.stone.rotation.x = -0.25 - Math.min(1, this.t * 3) * 1.2; this.stone.position.y = 1.2 - Math.min(1, this.t * 3) * 1.0; }
  }
  update(dt) {
    if (this.t === this.target) return;
    const speed = this.target > this.t ? 0.4 : 0.9;
    this.t = this.target > this.t ? Math.min(this.target, this.t + dt * speed) : Math.max(this.target, this.t - dt * speed);
    if (this.target === 1 && this.t > 0.45 && this.collider.on) { this.collider.on = false; this.L.navDirty = true; }
    this.applyPose();
  }
}

const REST = 0.42; // lever arm leans out of the wall, and swings down when pulled
class Lever extends Entity {
  constructor(L, spec) {
    super(L, spec);
    const { group, arm } = P.lever(spec.label);
    this.arm = arm;
    this.group.add(group);
    mountOnWall(this.group, spec, wallSide(L, spec), 0.02);
    this.focus = new T.Vector3().copy(this.group.position).setY(1.4);
    this.focusRadius = 0.5;
    this.a = REST; this.target = REST; this.pulled = false;
  }
  interaction() {
    if (this.pulled) return null;
    return { label: `拉下「${this.spec.label}」字机关`, action: () => this.pull() };
  }
  pull() {
    this.pulled = true; this.target = 2.25;
    this.L.sfx('lever', { pos: this.focus });
    this.L.after(0.35, () => this.L.emit('lever', this));
  }
  reset(delay = 0) {
    this.L.after(delay, () => { if (!this.pulled) return; this.pulled = false; this.target = REST; this.L.sfx('click', { pos: this.focus }); });
  }
  update(dt) { this.a += (this.target - this.a) * Math.min(1, dt * 10); this.arm.rotation.x = this.a; }
}

class Statue extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.base = new T.Group(); this.group.add(this.base);
    P.cyl(this.group, 0.76, 0.82, 0.1, materials().stoneDark, 0, 0.05, 0, 36);
    this.base.add(P.guardianBeast());
    this.base.position.y = 0.1;
    this.facing = spec.facing ?? 0;
    this.angle = this.facingYaw();
    this.base.rotation.y = this.angle;
    L.addCollider({ x: spec.x, z: spec.z, hw: 0.6, hd: 0.6 });
    this.focus = new T.Vector3(spec.x, 1.1, spec.z);
    this.focusRadius = 0.8;
    this.busy = 0;
  }
  facingYaw() { return -this.facing * Math.PI / 2; }
  correct() { return this.facing === this.spec.target; }
  interaction() {
    if (this.busy > 0) return null;
    return { label: '转动镇墓兽', action: () => this.turn() };
  }
  turn() {
    this.facing = (this.facing + 1) % 4;
    this.busy = 1.1;
    this.L.sfx('grind', { pos: this.focus, dur: 1.1, volume: 0.7 });
    this.L.after(1.1, () => this.L.emit('statue', this));
  }
  update(dt) {
    this.busy = Math.max(0, this.busy - dt);
    let target = this.facingYaw();
    while (target > this.angle + Math.PI) target -= Math.PI * 2;
    while (target < this.angle - Math.PI) target += Math.PI * 2;
    this.angle += (target - this.angle) * Math.min(1, dt * 3);
    this.base.rotation.y = this.angle;
  }
}

// ---------------------------------------------------------------- coffins and candles
export class Coffin extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.mergeable = true;
    const { group, lid, lidY } = P.coffin(spec.style || 'lacquer');
    this.lid = lid; this.lidY = lidY; this.model = group;
    this.group.add(group);
    this.group.rotation.y = YAW[spec.dir || 'n'];
    const ns = !spec.dir || spec.dir === 'n' || spec.dir === 's';
    L.addCollider({ x: spec.x, z: spec.z, hw: ns ? 0.55 : 1.3, hd: ns ? 1.3 : 0.55 });
    if (spec.star) {
      const stele = new T.Group(); stele.position.set(0, 0, -1.65); this.group.add(stele);
      P.box(stele, 0.62, 0.9, 0.14, materials().carved, 0, 0.45, 0); P.box(stele, 0.8, 0.12, 0.3, materials().stoneDark, 0, 0.06, 0);
      const pl = new T.Mesh(new T.PlaneGeometry(0.5, 0.25), plaqueMaterial(spec.star, '#2a2620', '#c8b07a'));
      pl.position.set(0, 0.72, -0.075); pl.rotation.y = Math.PI; stele.add(pl);
      for (let i = 0; i < 2; i++) { const t = P.talismanStrip(); t.position.set(-0.2 + i * 0.4, 0.28, -0.6 + i * 1.1); t.rotation.set(-Math.PI / 2, 0, 0.2 - i * 0.4); this.lid.add(t); }
    }
    this.state = 'closed'; this.anim = 0;
    this.focus = new T.Vector3(spec.x, 0.9, spec.z);
    this.focusRadius = 1.1;
  }
  interaction() {
    if (this.state !== 'closed') return null;
    return { label: `撬开棺盖${this.spec.star ? '「' + this.spec.star + '」' : ''}`, hold: 2.2, action: () => this.open(), requires: 'shovel' };
  }
  open(violent = false) {
    if (this.state !== 'closed') return;
    this.state = 'opening'; this.violent = violent; this.anim = 0;
    this.L.sfx(violent ? 'slam' : 'grind', { pos: this.focus, dur: 1.4, volume: 0.9 });
    const s = this.spec;
    this.L.after(violent ? 0.1 : 0.9, () => {
      if (s.content === 'zombie') {
        const z = this.L.spawn(Zombie, { type: 'zombie', id: this.id + '-z', x: s.x, z: s.z, c: s.c, r: s.r, state: 'coffin', variant: 'blood', enraged: !this.L.flags.candle || violent });
        z.group.rotation.y = this.group.rotation.y + Math.PI;
      } else if (s.content === 'item') {
        for (const loot of [s.loot, s.extra].filter(Boolean)) {
          this.L.spawn(Pickup, { ...loot, type: 'pickup', x: s.x + (loot === s.extra ? 0.15 : -0.1), z: s.z + (loot === s.extra ? 0.5 : -0.3), c: s.c, r: s.r, y: 0.28 });
        }
      } else {
        const bones = P.remains('skeleton-lying'); bones.position.y = 0.19; bones.scale.setScalar(0.98); this.group.add(bones);
      }
      this.L.emit('coffin:open', this);
    });
  }
  burst() {
    if (this.state !== 'closed') return;
    this.L.shake(0.5);
    for (let i = 0; i < 24; i++) this.L.smoke.emit({ x: this.spec.x + (Math.random() - 0.5), y: 0.9, z: this.spec.z + (Math.random() - 0.5) * 2, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random(), vz: (Math.random() - 0.5) * 2, life: 2, size: 0.5, grow: 0.5, r: 0.4, g: 0.38, b: 0.33, a: 0.5, drag: 1.5 });
    this.open(true);
  }
  update(dt) {
    if (this.state === 'closed' || this.anim >= 1) return;
    this.anim = Math.min(1, this.anim + dt * (this.violent ? 2.2 : 0.8));
    const e = this.anim;
    this.lid.position.x = e * 0.9 * (this.violent ? 1.5 : 1);
    this.lid.position.y = this.lidY + Math.sin(e * Math.PI) * (this.violent ? 0.6 : 0.1) - (e > 0.8 ? (e - 0.8) * 3.5 : 0);
    this.lid.rotation.z = -e * (this.violent ? 1.4 : 0.55);
    if (this.anim >= 1) { this.state = 'open'; this.L.sfx('thunk', { pos: this.focus }); }
  }
}

class CandleSpot extends Entity {
  constructor(L, spec) {
    super(L, spec);
    const M = materials();
    P.box(this.group, 0.5, 0.18, 0.5, M.stoneDark, 0.5, 0.09, 0.5);
    P.cyl(this.group, 0.06, 0.08, 0.03, M.wax, 0.45, 0.19, 0.45, 10);
    this.focus = new T.Vector3(spec.x + 0.5, 0.3, spec.z + 0.5);
    this.focusRadius = 0.5;
    this.lit = false;
  }
  interaction() {
    if (this.lit || this.out) return null;
    if (!this.L.game.player.has('candle')) return { label: '东南角 · 需要一支蜡烛', action: () => this.L.say('（得有支蜡烛……）', 3) };
    return { label: '在东南角点燃蜡烛', hold: 1.2, action: () => this.light() };
  }
  light() {
    this.lit = true;
    this.L.game.player.inv.counts.candle--;
    const c = P.candle(0.24, true);
    c.group.position.set(0.5, 0.18, 0.5);
    this.group.add(c.group);
    this.candle = c;
    this.light_ = this.L.lights.add({ position: new T.Vector3(this.spec.x + 0.5, 0.8, this.spec.z + 0.5), color: 0xffb060, intensity: 5, distance: 7, flicker: 0.15, priority: 3 });
    this.L.sfx('ignite', { pos: this.focus, volume: 0.4 });
    this.L.emit('candle:lit', this);
  }
  blowOut() {
    if (!this.lit) return;
    this.lit = false; this.out = true;
    const f = this.candle.flame.userData.flame;
    f.material.uniforms.uA.value.set(1.2, 3, 2.4); f.material.uniforms.uB.value.set(0.2, 1.4, 0.9);
    this.light_.color.set(0x40ffa0);
    this.L.after(1.3, () => { this.candle.flame.visible = false; this.light_.enabled = false; this.L.sfx('poof', { pos: this.focus }); this.L.smoke.emit({ x: this.focus.x, y: 0.5, z: this.focus.z, vy: 0.4, life: 3, size: 0.1, grow: 0.3, r: 0.8, g: 0.8, b: 0.8, a: 0.4 }); });
  }
}

// Everlasting lamp — decorative, or extinguishable in the boss fight.
export class Lamp extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.mergeable = true;
    const kind = spec.kind || 'ghost';
    const model = P.lampTree(spec.branches ?? 6, kind);
    this.flames = model.flames;
    this.group.add(model.group);
    this.light = L.lights.add({ position: new T.Vector3(spec.x, model.lightHeight, spec.z), color: kind === 'ghost' ? 0x5dffc4 : 0xffa860, intensity: spec.type === 'lamp' ? 16 : 10, distance: 13, flicker: 0.12, priority: 2 });
    L.addCollider({ x: spec.x, z: spec.z, hw: 0.45, hd: 0.45 });
    this.lit = true;
    this.focus = new T.Vector3(spec.x, 1.6, spec.z);
    this.focusRadius = 0.8;
    if (spec.type === 'lamp') {
      const mat = new T.LineBasicMaterial({ color: 0x55ffcc, transparent: true, opacity: 0.25, blending: T.AdditiveBlending, depthWrite: false });
      this.thread = new T.Line(new T.BufferGeometry().setFromPoints(Array.from({ length: 24 }, () => new T.Vector3())), mat);
      this.thread.frustumCulled = false;
      L.root.add(this.thread);
    }
  }
  interaction() {
    if (this.spec.type !== 'lamp' || !this.lit || !this.L.flags.fight) return null;
    return { label: '扑灭长明灯', hold: 2.4, action: () => this.extinguish() };
  }
  extinguish() {
    this.lit = false;
    for (const f of this.flames) f.visible = false;
    this.light.enabled = false;
    if (this.thread) this.thread.visible = false;
    this.L.sfx('poof', { pos: this.focus, volume: 1.2 });
    this.L.sfx('whisper', { pos: this.focus, volume: 0.7 });
    for (let i = 0; i < 16; i++) this.L.smoke.emit({ x: this.spec.x, y: 2.4, z: this.spec.z, vx: (Math.random() - 0.5), vy: 0.6 + Math.random(), vz: (Math.random() - 0.5), life: 3, size: 0.2, grow: 0.6, r: 0.5, g: 0.7, b: 0.65, a: 0.4, drag: 1 });
    this.L.emit('lamp:out', this);
  }
  update(dt, t) {
    if (!this.thread) return;
    const boss = this.L.boss;
    this.thread.visible = !!(this.lit && boss && boss.state !== 'dormant' && !boss.dead);
    if (!this.thread.visible) return;
    const a = new T.Vector3(this.spec.x, 2.5, this.spec.z), b = boss.group.position.clone().setY(1.8);
    const pos = this.thread.geometry.attributes.position;
    for (let i = 0; i < 24; i++) {
      const k = i / 23, p = a.clone().lerp(b, k);
      p.y += Math.sin(k * Math.PI) * 1.5 + Math.sin(t * 3 + k * 12) * 0.08;
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    this.thread.material.opacity = 0.15 + Math.sin(t * 4) * 0.08;
  }
}

class Sarcophagus extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.mergeable = true;
    const M = materials();
    P.box(this.group, 4, 0.2, 5.4, M.stoneDark, 0, 0.1, 0); P.box(this.group, 3.7, 0.2, 5.1, M.stone, 0, 0.3, 0);
    P.box(this.group, 3.4, 0.2, 4.8, M.carved, 0, 0.5, 0);
    const { group, lid } = P.sarcophagus();
    group.position.y = 0.6;
    this.lid = lid;
    this.group.add(group);
    for (const [x, z] of [[-1.9, -2.6], [1.9, -2.6], [-1.9, 2.6], [1.9, 2.6]]) { const t = P.talismanStrip(); t.position.set(x * 0.58, 2.1, z * 0.62); t.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2; this.group.add(t); }
    L.addCollider({ x: spec.x, z: spec.z, hw: 1.2, hd: 1.9 });
    this.focus = new T.Vector3(spec.x, 1.6, spec.z);
    this.focusRadius = 1.6;
    this.searchable = false;
  }
  enableSearch() { this.searchable = true; }
  interaction() {
    if (!this.searchable || this.searched) return null;
    return { label: '查看石椁', action: () => { this.searched = true; this.L.emit('search:' + this.id, this); } };
  }
  blowLid() {
    this.lidAnim = 0;
  }
  update(dt) {
    if (this.lidAnim === undefined || this.lidAnim >= 1) return;
    this.lidAnim = Math.min(1, this.lidAnim + dt * 1.8);
    const e = this.lidAnim;
    this.lid.position.set(e * 2.3, 1.4 + Math.sin(e * Math.PI) * 1.4 - (e > 0.85 ? (e - 0.85) * 10 : 0), 0);
    this.lid.rotation.z = -e * 1.5;
    if (this.lidAnim >= 1) { this.L.shake(0.7); this.L.sfx('slam', { pos: this.focus }); }
  }
}

// ---------------------------------------------------------------- traps
class Spikes extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.mergeable = true;
    this.group.add(P.pressurePlate());
    this.spikes = P.spikeBed(1.28, 5);
    this.spikes.position.y = -0.95;
    this.spikes.userData.dynamic = true;
    this.group.add(this.spikes);
    this.phase = 'rest'; this.hitThisCycle = false;
  }
  update(dt) {
    const s = this.spec, P_ = s.period, c = (this.L.time + s.offset) % P_;
    const phase = c > P_ - 0.25 ? 'down' : c > P_ - 0.9 ? 'up' : c > P_ - 1.5 ? 'warn' : 'rest';
    if (phase !== this.phase) {
      this.phase = phase;
      const near = this.L.game.player.pos.distanceTo(this.pos) < 14;
      if (phase === 'warn') { this.hitThisCycle = false; if (near) this.L.sfx('rattle', { pos: this.pos.clone().setY(0.2) }); }
      if (phase === 'up' && near) this.L.sfx('spike', { pos: this.pos.clone().setY(0.4), volume: 0.8 });
    }
    const target = phase === 'up' ? 0 : phase === 'warn' ? -0.72 : -0.95;
    this.spikes.position.y += (target - this.spikes.position.y) * Math.min(1, dt * (phase === 'up' ? 30 : 8));
    if (phase === 'up' && !this.hitThisCycle) {
      const p = this.L.game.player.pos;
      if (Math.abs(p.x - s.x) < 1.15 && Math.abs(p.z - s.z) < 1.15 && p.y < 0.6) {
        this.hitThisCycle = true;
        this.L.hurtPlayer(34, 0, '被铜刺贯穿');
      }
    }
  }
}

class Plate extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.plate = P.pressurePlate();
    this.group.add(this.plate);
    this.armed = true;
    const side = spec.emit || 'e';
    this.dir = [-DV[side][0], -DV[side][1]];
    this.emitters = [];
    const along = side === 'e' || side === 'w' ? [0, 1] : [1, 0];
    const M = materials();
    for (let k = -(spec.spread || 0); k <= (spec.spread || 0); k++) {
      for (const off of [-0.45, 0.45]) {
        const cx = spec.x + along[0] * (k * CELL + off) + DV[side][0] * (CELL / 2 - 0.01);
        const cz = spec.z + along[1] * (k * CELL + off) + DV[side][1] * (CELL / 2 - 0.01);
        if (!floorAt(L.grid, toCell(cx - DV[side][0] * 0.5), toCell(cz - DV[side][1] * 0.5))) continue;
        this.emitters.push(new T.Vector3(cx, 1.45, cz));
        const hole = new T.Mesh(new T.CircleGeometry(0.05, 10), M.black);
        hole.position.set(cx - DV[side][0] * 0.005, 1.45, cz - DV[side][1] * 0.005);
        hole.rotation.y = YAW[OPP[side]] + Math.PI;
        L.root.add(hole);
      }
    }
  }
  update(dt) {
    const p = this.L.game.player.pos, s = this.spec;
    const on = Math.abs(p.x - s.x) < 0.85 && Math.abs(p.z - s.z) < 0.85 && p.y < 0.3;
    this.plate.position.y += ((on ? -0.035 : 0) - this.plate.position.y) * Math.min(1, dt * 15);
    if (on && this.armed) {
      this.armed = false;
      this.L.sfx('click', { pos: this.pos });
      this.L.after(0.22, () => this.fire());
      this.L.after(2.6, () => { this.armed = true; });
    }
  }
  fire() {
    this.emitters.forEach((e, i) => this.L.after(i * 0.05, () => this.L.fireArrow(e.clone(), new T.Vector3(this.dir[0], 0, this.dir[1]))));
  }
}

class FlipTile extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.hinge = new T.Group(); this.hinge.position.set(-CELL / 2, 0, 0); this.group.add(this.hinge);
    const tile = P.flipTile(); tile.position.x = CELL / 2; this.hinge.add(tile);
    this.key = `${spec.c},${spec.r}`;
    L.pitCovers.add(this.key);
    this.stand = 0; this.openT = 0; this.a = 0;
    this.mark = null;
  }
  get covered() { return this.L.pitCovers.has(this.key); }
  update(dt) {
    const p = this.L.game.player.pos, s = this.spec;
    const on = Math.abs(p.x - s.x) < 1 && Math.abs(p.z - s.z) < 1 && p.y > -0.1 && p.y < 0.2;
    if (this.covered && on) {
      this.stand += dt;
      if (this.stand > 0.05 && !this.creaked) { this.creaked = true; this.L.sfx('creak', { pos: this.pos, volume: 0.8 }); }
      if (this.stand > 0.45) this.flip();
    } else if (this.covered) { this.stand = Math.max(0, this.stand - dt); if (this.stand === 0) this.creaked = false; }
    if (!this.covered) {
      this.openT -= dt;
      if (this.openT <= 0 && !on) { this.L.pitCovers.add(this.key); this.stand = 0; this.creaked = false; }
    }
    const target = this.covered ? 0 : -1.45;
    this.a += (target - this.a) * Math.min(1, dt * (this.covered ? 3 : 14));
    this.hinge.rotation.z = this.a;
  }
  flip() {
    this.L.pitCovers.delete(this.key);
    this.openT = 3.5;
    this.L.sfx('crack', { pos: this.pos });
  }
  tap() {
    this.L.sfx('tap-hollow', { pos: this.pos });
    if (!this.mark) {
      const M = materials();
      this.mark = new T.Group();
      for (const r of [0.8, -0.8]) { const b = P.box(this.mark, 1.1, 0.01, 0.07, M.paper, 0, 0.005, 0); b.rotation.y = r; }
      this.mark.position.x = CELL / 2;
      this.hinge.add(this.mark);
    }
  }
  respawn() { this.L.pitCovers.add(this.key); this.stand = 0; this.openT = 0; }
}

class Boulder extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.ball = P.boulder(0.95);
    this.ball.position.y = 0.95;
    this.group.add(this.ball);
    this.path = spec.path.map(([c, r]) => new T.Vector3((c + 0.5) * CELL, 0, (r + 0.5) * CELL));
    this.reset();
  }
  reset() {
    this.moving = false; this.done = false; this.seg = 0; this.speed = 0;
    this.group.position.copy(this.path[0]);
    this.loopSnd?.stop(); this.loopSnd = null;
    if (this.collider) this.collider.on = false;
  }
  start() {
    if (this.moving || this.done) return;
    this.moving = true;
    this.L.shake(0.6);
    this.L.sfx('crack', { pos: this.group.position });
    this.loopSnd = this.L.game.audio.loop('rumble', { pos: this.group.position, volume: 1.4, ref: 3 });
  }
  update(dt) {
    if (!this.moving) return;
    this.speed = Math.min(6.0, this.speed + dt * 4);
    let move = this.speed * dt;
    const pos = this.group.position;
    while (move > 0 && this.seg < this.path.length - 1) {
      const to = this.path[this.seg + 1], d = pos.distanceTo(to);
      if (d <= move) { pos.copy(to); move -= d; this.seg++; }
      else {
        const dir = to.clone().sub(pos).normalize();
        pos.addScaledVector(dir, move);
        this.ball.rotateOnWorldAxis(new T.Vector3(dir.z, 0, -dir.x).normalize(), -move / 0.95);
        move = 0;
      }
    }
    this.loopSnd?.setPos(pos.clone().setY(1));
    const p = this.L.game.player.pos, d = Math.hypot(p.x - pos.x, p.z - pos.z);
    this.L.shakeAtLeast(Math.max(0, 0.5 - d / 30));
    if (d < 1.2) this.L.hurtPlayer(999, 0, '被滚石碾过');
    for (const z of this.L.enemies) if (!z.dead && z.group.position.distanceTo(pos) < 1.3) z.kill?.();
    if (this.seg >= this.path.length - 1) {
      this.moving = false; this.done = true;
      this.loopSnd?.stop(1); this.loopSnd = null;
      this.L.sfx('slam', { pos }); this.L.shake(1);
      this.collider ||= this.L.addCollider({ x: pos.x, z: pos.z, hw: 0.8, hd: 0.8 });
      this.collider.on = true;
      this.L.emit('boulder:done', this);
    }
  }
  respawn() { this.reset(); }
}

class Nest extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.mergeable = true;
    const M = materials();
    const hole = new T.Mesh(new T.CircleGeometry(0.55, 16), M.black);
    hole.rotation.x = -Math.PI / 2; hole.position.y = 0.012;
    this.group.add(hole);
    this.group.add(P.rubble(spec.c + spec.r, 9, 0.75));
    const b = P.bonePile(spec.c * 3 + spec.r); b.position.set(0.5, 0, 0.3); this.group.add(b);
    this.active = !spec.dormant; this.alive = true;
    this.cool = 0; this.queue = 0; this.burn = 0; this.woke = false;
    this.reserve = spec.reserve ?? spec.max * 2;
  }
  wake() { this.active = true; }
  burst(n) { this.active = true; this.queue += n; }
  update(dt) {
    if (!this.alive) return;
    const L = this.L, p = L.game.player.pos, d = Math.hypot(p.x - this.spec.x, p.z - this.spec.z);
    for (const f of L.flares) if (f.burning && f.pos.distanceTo(this.pos) < 1.8) { this.burn += dt; break; }
    if (this.burn > 2.2) {
      this.alive = false;
      L.sfx('ignite', { pos: this.pos }); L.sfx('beetle', { pos: this.pos });
      for (let i = 0; i < 20; i++) L.sparks.emit({ x: this.spec.x, y: 0.2, z: this.spec.z, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5) * 3, life: 0.8, size: 0.05, r: 3, g: 1.2, b: 0.3, gravity: 6 });
      L.toast('尸蟞巢穴被烧毁了');
      return;
    }
    this.cool -= dt;
    const want = this.queue > 0 || (this.active && this.reserve > 0 && d < this.spec.radius && L.beetles.countFrom(this) < this.spec.max);
    if (want && this.cool <= 0) {
      if (!this.woke) { this.woke = true; L.emit('nest:wake:' + this.id, this); }
      this.cool = this.queue > 0 ? 0.12 : 0.7;
      if (this.queue > 0) this.queue--; else this.reserve--;
      L.beetles.spawn(this.spec.x + (Math.random() - 0.5) * 0.6, this.spec.z + (Math.random() - 0.5) * 0.6, this);
      if (Math.random() < 0.3) L.sfx('beetle', { pos: this.pos, volume: 0.6 });
    }
  }
  respawn() { this.queue = 0; this.reserve = Math.max(this.reserve, 3); }
}

class Trigger extends Entity {
  constructor(L, spec) { super(L, spec); this.fired = false; }
  update() {
    if (this.fired) return;
    const p = this.L.game.player.pos, s = this.spec;
    const x0 = s.c * CELL, z0 = s.r * CELL, x1 = x0 + (s.w || 1) * CELL, z1 = z0 + (s.h || 1) * CELL;
    if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) { this.fired = true; this.L.emit('trigger:' + this.id, this); }
  }
  respawn() { if (this.spec.rearm) this.fired = false; }
}

class Checkpoint extends Entity {
  update() {
    if (this.used) return;
    const p = this.L.game.player.pos, s = this.spec;
    if (Math.abs(p.x - s.x) < 1 && Math.abs(p.z - s.z) < 1) { this.used = true; this.L.setCheckpoint({ x: s.x, z: s.z }, s.dir || 'n'); }
  }
}

class Vent extends Entity {
  constructor(L, spec) {
    super(L, spec);
    const side = wallSide(L, spec);
    const crack = P.box(this.group, 0.08, 1.4, 0.5, materials().black, 0, 1.1, 0);
    mountOnWall(this.group, spec, side, 0.03);
    crack.rotation.z = 0.15;
    this.center = new T.Vector3(spec.x, 1, spec.z);
    L.vents.push(this.center);
    this.snd = null; this.t = 0;
  }
  update(dt) {
    this.t += dt;
    if (!this.snd && this.L.game.audio.ctx) this.snd = this.L.game.audio.loop('wind', { pos: this.center, volume: 0.6, ref: 1 });
    if (this.t > 0.15) {
      this.t = 0;
      this.L.smoke.emit({ x: this.group.position.x, y: 0.6 + Math.random() * 1.2, z: this.group.position.z, vx: (this.spec.x - this.group.position.x) * 0.6, vy: 0.05, vz: (this.spec.z - this.group.position.z) * 0.6, life: 2.5, size: 0.08, grow: 0.25, r: 0.75, g: 0.8, b: 0.85, a: 0.12, drag: 0.5 });
    }
  }
}

class SandPipe extends Entity {
  constructor(L, spec) {
    super(L, spec);
    const M = materials(), h = floorAt(L.grid, spec.c, spec.r).h;
    const hole = new T.Mesh(new T.CircleGeometry(0.35, 12), M.black); hole.rotation.x = Math.PI / 2; hole.position.y = h - 0.01; this.group.add(hole);
    const streaks = sandStreaks().clone();
    streaks.wrapS = streaks.wrapT = T.RepeatWrapping; streaks.repeat.set(2, 2); streaks.needsUpdate = true;
    const mat = new T.MeshLambertMaterial({ color: 0x9a8054, alphaMap: streaks, transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide });
    this.streaks = streaks;
    this.stream = new T.Mesh(new T.CylinderGeometry(0.11, 0.2, h, 20, 1, true), mat);
    this.stream.position.y = h / 2; this.stream.visible = false;
    this.group.add(this.stream);
    this.h = h;
  }
  update(dt) {
    const sand = this.L.sand, on = sand.active && !sand.draining;
    this.stream.visible = on;
    this.streaks.offset.y += dt * 2.6;
    if (on) {
      this.stream.scale.x = this.stream.scale.z = 0.9 + Math.random() * 0.2;
      if (Math.random() < 0.5) this.L.smoke.emit({ x: this.spec.x + (Math.random() - 0.5) * 0.4, y: sand.y + 0.05, z: this.spec.z + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5), vy: 0.6, vz: (Math.random() - 0.5), life: 1.2, size: 0.15, grow: 0.5, r: 0.32, g: 0.27, b: 0.2, a: 0.3, drag: 1 });
    }
  }
}

class RopeExit extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.group.add(P.rope(15));
    this.focus = new T.Vector3(spec.x, 1.4, spec.z);
    this.focusRadius = 0.5;
  }
  interaction() { return this.L.flags.collapse ? { label: '攀绳而上', hold: 0.8, action: () => this.L.emit('rope') } : null; }
}

class Corpse extends Entity {
  constructor(L, spec) {
    super(L, spec);
    this.mergeable = true;
    const body = P.explorerCorpse(spec.c * 5 + spec.r);
    this.group.add(body);
    const side = wallSide(L, spec);
    this.group.position.x += DV[side][0] * 0.55; this.group.position.z += DV[side][1] * 0.55;
    this.group.rotation.y = YAW[OPP[side]];
  }
}

// ---------------------------------------------------------------- factory
const WALL_LAMP_LIGHT = { fire: 0xff9a50, ghost: 0x50ffc0 };

export function createEntity(L, spec) {
  const M = materials();
  switch (spec.type) {
    case 'start': return new Entity(L, spec);
    case 'pickup': return new Pickup(L, spec);
    case 'note': return new Note(L, spec);
    case 'mural': return new Mural(L, spec);
    case 'door': return new Door(L, spec);
    case 'lever': return new Lever(L, spec);
    case 'statue': return new Statue(L, spec);
    case 'coffin': return new Coffin(L, spec);
    case 'candleSpot': return new CandleSpot(L, spec);
    case 'lamp': case 'lampTree': return new Lamp(L, spec);
    case 'sarcophagus': return new Sarcophagus(L, spec);
    case 'spikes': return new Spikes(L, spec);
    case 'plate': return new Plate(L, spec);
    case 'flip': return new FlipTile(L, spec);
    case 'boulder': return new Boulder(L, spec);
    case 'nest': return new Nest(L, spec);
    case 'trigger': return new Trigger(L, spec);
    case 'checkpoint': return new Checkpoint(L, spec);
    case 'vent': return new Vent(L, spec);
    case 'sandPipe': return new SandPipe(L, spec);
    case 'ropeExit': return new RopeExit(L, spec);
    case 'corpse': return new Corpse(L, spec);
    case 'zombie': return new Zombie(L, spec);
    case 'boss': return new Boss(L, spec);
    case 'pillar': {
      const h = spec.height || floorAt(L.grid, spec.c, spec.r).h;
      return new Static(L, spec, P.pillar(h, spec.kind), [0.45, 0.45, true]);
    }
    case 'ding': { const d = P.ding(spec.scale || 1); return new Static(L, spec, d, [0.6 * (spec.scale || 1), 0.6 * (spec.scale || 1)]); }
    case 'altar': return new Static(L, spec, P.altar(), [0.8, 0.5]);
    case 'jars': {
      const g = new T.Group();
      for (let i = 0; i < 3; i++) { const j = P.jar(spec.c * 7 + spec.r + i); j.position.set((i - 1) * 0.5 + 0.3, 0, (i % 2) * 0.4 + 0.3); g.add(j); }
      return new Static(L, spec, g);
    }
    case 'bones': return new Static(L, spec, P.bonePile(spec.c * 11 + spec.r));
    case 'skeleton': { const e = new Static(L, spec, P.skeleton(spec.c + spec.r * 3, spec.pose)); const side = wallSide(L, spec); e.group.position.x += DV[side][0] * 0.6; e.group.position.z += DV[side][1] * 0.6; e.group.rotation.y = YAW[OPP[side]]; return e; }
    case 'rubble': return new Static(L, spec, P.rubble(spec.c * 3 + spec.r, spec.big ? 22 : 8, spec.big ? 0.95 : 0.6));
    case 'coffinDecor': { const c = P.coffin('stone'); return new Static(L, spec, c.group, [0.75, 1.2]); }
    case 'slab': { const s = P.flipTile(); return new Static(L, spec, s); }
    case 'pitCorpse': { const s = P.remains('skeleton-armor'); s.position.y = -3.5; s.rotation.z = 0.2; const e = new Static(L, spec, s); const spk = P.spikeBed(1.7, 5); spk.position.y = -4; e.group.add(spk); return e; }
    case 'wallLamp': {
      const w = P.wallLamp(spec.kind || 'fire');
      const e = new Static(L, spec, w.group);
      mountOnWall(e.group, spec, wallSide(L, spec), 0.02);
      const lp = w.lightOffset.clone().applyAxisAngle(new T.Vector3(0, 1, 0), e.group.rotation.y).add(e.group.position);
      L.lights.add({ position: lp, color: WALL_LAMP_LIGHT[spec.kind || 'fire'], intensity: 13, distance: 14, flicker: 0.2 });
      return e;
    }
    case 'brazier': {
      const b = P.brazier(); const e = new Static(L, spec, b.group, [0.35, 0.35]);
      L.lights.add({ position: new T.Vector3(spec.x, b.lightHeight, spec.z), color: 0xff8a40, intensity: 14, distance: 12, flicker: 0.25 });
      return e;
    }
    case 'figure': return new Figure(L, spec);
    case 'facebird': return new FaceBird(L, spec);
    case 'model': { // any sculpt by name
      const g = new T.Group(); if (has(spec.name)) g.add(model(spec.name, { scale: spec.scale || 1, glow: spec.glow ?? 0, tint: spec.tint ?? (spec.name === 'skullwall' ? 0xa8a090 : 0xffffff) })); if (spec.name === 'skullwall') { const k = (spec.c * 7 + spec.r) % 4; g.children[0]?.scale.set(k % 2 ? -1 : 1, 0.94 + k * 0.05, 1); g.children[0]?.rotation.set((k - 1.5) * 0.02, 0, (k - 1.5) * 0.012); const b = P.bonePile(spec.c + spec.r * 3); b.position.set((k - 1.5) * 0.3, 0, -0.55); b.scale.setScalar(0.9); g.add(b); } g.position.y = spec.y || 0; g.rotation.set(spec.rx || 0, spec.yaw || 0, spec.rz || 0); const e = new Static(L, { ...spec }, g, spec.solid && [spec.solid[0], spec.solid[1], spec.solid[2]]); return e;
    }
    case 'light': L.lights.add({ position: new T.Vector3(spec.x, spec.y ?? 2, spec.z), color: spec.color ?? 0xff9a50, intensity: spec.intensity ?? 8, distance: spec.distance ?? 10, flicker: spec.flicker ?? 0.1, priority: spec.priority ?? 1, halo: 0 }); return new Entity(L, spec);
    case 'bronzetree': {
      const g = new T.Group(); g.add(model('bronzetree', { glow: 0x9fffd8 })); const e = new Static(L, spec, g, [0.8, 0.8, true]), k = spec.yaw || 0; g.rotation.y = k;
      for (const [x, y, z] of sculptData('bronzetree').meta.flowers) { const q = new T.Vector3(x, 0, z).applyAxisAngle(new T.Vector3(0, 1, 0), k); L.spawn(FaceBird, { type: 'facebird', x: spec.x + q.x, z: spec.z + q.z, y, yaw: Math.atan2(-q.x, -q.z), scale: 1.25 }); }
      return e;
    }
    case 'web': return new Static(L, spec, P.cobweb());
    case 'candles': {
      const c = P.candleCluster(spec.c * 5 + spec.r, spec.n || 7);
      L.lights.add({ position: new T.Vector3(spec.x, 0.7, spec.z), color: 0xffa050, intensity: 11, distance: 9, flicker: 0.25, priority: 2 });
      return new Static(L, spec, c.group);
    }
    default:
      console.warn('Unknown entity type', spec.type);
      return new Entity(L, spec);
  }
}

export { cellAt };
