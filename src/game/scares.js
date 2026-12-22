import * as T from 'three';
import { Entity } from './base.js';
import { CELL, hasLOS } from './grid.js';
import { zombieModel, poseZombie } from '../world/characters.js';
import * as P from '../world/props.js';
import { model } from '../world/models.js';

// Things that only move when nobody is looking.
const tmp = new T.Vector3(), frus = new T.Frustum(), mat4 = new T.Matrix4(), sph = new T.Sphere();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function inView(L, pos, r = 0.6) {
  const cam = L.game.engine.camera; mat4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frus.setFromProjectionMatrix(mat4); sph.center.copy(pos); sph.radius = r;
  return frus.intersectsSphere(sph) && hasLOS(L.grid, cam.position.x, cam.position.z, pos.x, pos.z);
}

// 陪葬俑: attendants and soldiers whose heads turn toward the player while unobserved.
export class Figure extends Entity {
  constructor(L, spec) {
    super(L, spec); const g = P.tombFigure(spec.c * 13 + spec.r * 7, spec.kind); this.group.add(g); this.head = g.userData.head; this.kind = g.userData.kind;
    this.group.rotation.y = { n: 0, e: -Math.PI / 2, s: Math.PI, w: Math.PI / 2 }[spec.dir || 'n'] + (((spec.c * 37 + spec.r * 11) % 10) / 10 - 0.5) * 0.12;
    if (spec.solid !== false) L.addCollider({ x: spec.x, z: spec.z, hw: 0.3, hd: 0.26 });
    this.yaw = 0; this.t = Math.random() * 0.5; this.eye = new T.Vector3(spec.x, 1.4, spec.z); this.still = spec.still; this.moves = 0; this.creep = spec.creep;
  }
  update(dt) {
    if (this.still) return; this.t -= dt; if (this.t > 0) return; this.t = 0.25;
    const p = this.L.game.player.pos, pos = this.group.position; this.eye.set(pos.x, 1.4, pos.z); const d = this.eye.distanceTo(p); if (d > 16 || inView(this.L, this.eye)) return;
    const want = Math.max(-1.75, Math.min(1.75, wrap(Math.atan2(-(p.x - pos.x), -(p.z - pos.z)) - this.group.rotation.y))), k = this.kind === 'attendant' ? 1 : 0.7;
    if (Math.abs(want * k - this.yaw) > 0.25) { this.yaw = want * k; this.head.rotation.y = this.yaw; this.head.rotation.z = (this.moves % 3 === 2 ? 0.22 : 0.05) * Math.sign(want); this.moves++; if (d < 7 && this.moves > 1) this.L.sfx('stone-turn', { pos: this.eye, volume: 0.35 }); }
    // A few of them also take a step closer.
    if (this.creep && d > 2.4 && d < 12 && hasLOS(this.L.grid, pos.x, pos.z, p.x, p.z)) { const s = Math.min(0.22, d - 2.2); pos.x += (p.x - pos.x) / d * s; pos.z += (p.z - pos.z) / d * s; this.group.rotation.y += wrap(Math.atan2(-(p.x - pos.x), -(p.z - pos.z)) - this.group.rotation.y) * 0.4; this.L.sfx('stone-turn', { pos: this.eye, volume: 0.5 }); }
  }
}

// 人面鸟: perched on the bronze tree, each one facing whoever is below.
export class FaceBird extends Entity {
  constructor(L, spec) { super(L, spec); this.group.add(model('facebird', { scale: spec.scale || 1 })); this.group.position.y = spec.y || 0; this.group.rotation.y = spec.yaw || 0; this.t = Math.random(); }
  update(dt) { this.t -= dt; if (this.t > 0) return; this.t = 0.6 + Math.random() * 0.8; const p = this.L.game.player.pos, g = this.group.position; if (inView(this.L, tmp.copy(g), 0.3)) return; this.group.rotation.y = Math.atan2(-(p.x - g.x), -(p.z - g.z)); this.group.rotation.x = -0.25; }
}

// 影: an apparition that stands at the edge of the light and is gone the moment it is noticed.
export class Apparition {
  constructor(L, { x, z, yaw = null, variant = 'robe', life = 1.1, near = 5.5, walkTo = null, onGone = null, pose = 'stand', silent = false }) {
    this.L = L; this.m = zombieModel(variant); this.g = new T.Group(); this.g.add(this.m.root); this.g.position.set(x, 0, z); L.root.add(this.g); this.t = 0; this.seen = 0; this.life = life; this.near = near; this.to = walkTo; this.onGone = onGone; this.yaw = yaw; this.pose = pose; this.silent = silent; this.done = false;
  }
  update(dt) {
    this.t += dt; const p = this.L.game.player.pos, g = this.g.position, d = Math.hypot(p.x - g.x, p.z - g.z); this.g.rotation.y = this.yaw ?? Math.atan2(-(p.x - g.x), -(p.z - g.z));
    let walk = 0; if (this.to) { const dx = this.to.x - g.x, dz = this.to.z - g.z, l = Math.hypot(dx, dz); if (l > 0.1) { const s = (this.to.speed || 1.4) * dt; g.x += dx / l * s; g.z += dz / l * s; this.g.rotation.y = Math.atan2(-dx, -dz); walk = 1; } else return this.gone(); }
    poseZombie(this.m, this.t, { walk, reach: this.pose === 'reach' ? 1 : 0.02, alert: 0 }); if (this.pose === 'back') this.m.head.rotation.x = -0.25;
    if (inView(this.L, tmp.set(g.x, 1.3, g.z), 0.4)) { if (!this.seen && !this.silent) { this.L.sfx('dread', { volume: 0.8 }); this.L.game.alarm(0.35); } this.seen += dt; }
    if (!this.to && (this.seen > this.life || (this.seen > 0.15 && d < this.near))) this.gone(true);
  }
  gone(blink) { if (this.done) return; this.done = true; if (blink) this.L.game.lampFlicker(0.35); const g = this.g, L = this.L; L.after(blink ? 0.12 : 0, () => { L.root.remove(g); for (let i = 0; i < 6; i++) L.smoke.emit({ x: g.position.x + (Math.random() - 0.5) * 0.5, y: 0.4 + Math.random() * 1.2, z: g.position.z + (Math.random() - 0.5) * 0.5, vy: 0.1, life: 2.5, size: 0.4, grow: 0.3, r: 0.12, g: 0.12, b: 0.12, a: 0.3 }); }); this.onGone?.(); }
}

// Level-wide director: footsteps behind you, breath, whispers, falling grit — spaced so they never become routine.
export class Dread {
  constructor(L) { this.L = L; this.t = 22 + Math.random() * 14; this.last = ''; this.apps = []; this.on = L.def.id !== 'menu'; }
  apparition(o) { const a = new Apparition(this.L, o); this.apps.push(a); return a; }
  update(dt) {
    for (const a of this.apps) if (!a.done) a.update(dt); this.apps = this.apps.filter((a) => !a.done);
    if (!this.on) return; const G = this.L.game, p = G.player; if (G.fear > 0.3 || !p.alive) { this.t = Math.max(this.t, 12); return; }
    this.t -= dt; if (this.t > 0) return; this.t = 26 + Math.random() * 34;
    const L = this.L, behind = (d, y = 1.4) => ({ x: p.pos.x + Math.sin(p.yaw) * d + (Math.random() - 0.5) * 0.8, y, z: p.pos.z + Math.cos(p.yaw) * d + (Math.random() - 0.5) * 0.8 });
    const opts = ['steps', 'breath', 'whisper', 'knock', 'drag', 'flicker'].filter((k) => k !== this.last), k = this.last = opts[Math.floor(Math.random() * opts.length)];
    if (k === 'steps') for (let i = 0; i < 4; i++) L.after(i * 0.62, () => L.sfx('step-stone', { pos: behind(5.5 - i * 1.1, 0.1), volume: 0.55 + i * 0.1, reverb: 0.6 }));
    else if (k === 'breath') L.sfx('breath-near', { pos: behind(0.9, 1.6), volume: 0.8, reverb: 0.05 }); else if (k === 'whisper') L.sfx('whisper', { pos: behind(2.5, 1.6), volume: 0.6 });
    else if (k === 'knock') for (let i = 0; i < 3; i++) L.after(i * 0.7, () => L.sfx('knock', { pos: behind(8, 1), volume: 0.8 })); else if (k === 'drag') L.sfx('drag', { pos: behind(9, 0.2), volume: 0.7 }); else G.lampFlicker(1.1);
  }
}
export { CELL };
