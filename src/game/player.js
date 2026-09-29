import * as T from 'three';
import { resolveCircle, solidCell, toCell, CELL } from './grid.js';
import { createVitals, createInventory, count, SLOT_ITEMS } from './rules.js';

// First-person explorer: movement, stance, breath, stamina, footsteps and camera feel.
const STAND = 1.62, CROUCH = 1.0, RADIUS = 0.3;

export class Player {
  constructor() {
    this.pos = new T.Vector3();
    this.vel = new T.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.crouch = 0; this.onGround = true;
    this.vitals = createVitals();
    this.inv = createInventory();
    this.lampOn = true;
    this.selected = 'shovel';
    this.shake = 0; this.kick = 0; this.bob = 0; this.stepDist = 0;
    this.holdingBreath = false; this.breathLock = false; this.exhausted = false;
    this.action = null;
    this.fallStart = 0;
  }
  get alive() { return this.vitals.alive; }
  get eyeHeight() { return STAND + (CROUCH - STAND) * this.crouch; }
  get crouching() { return this.crouch > 0.5; }
  has(id) { return count(this.inv, id) > 0; }

  reset(spawn, loadout) {
    this.pos.set(spawn.x, 0, spawn.z);
    this.vel.set(0, 0, 0);
    this.yaw = spawn.yaw; this.pitch = 0; this.crouch = 0; this.onGround = true;
    if (loadout) {
      this.vitals = createVitals();
      this.inv = createInventory(loadout);
      this.selected = SLOT_ITEMS.find((id) => this.has(id)) || null;
    }
    this.action = null; this.shake = 0; this.holdingBreath = false; this.breathLock = false; this.safe = false;
  }

  respawnAt(cp) {
    const v = this.vitals;
    v.alive = true; v.health = Math.max(v.health, 70); v.poison = 0; v.stamina = 100; v.breath = 100;
    if (v.battery < 30) v.battery = 30;
    this.pos.set(cp.x, 0, cp.z); this.vel.set(0, 0, 0); this.yaw = cp.yaw; this.pitch = 0; this.crouch = 0; this.onGround = true; this.action = null;
  }

  selectNext(dir) {
    const owned = SLOT_ITEMS.filter((id) => this.has(id));
    if (!owned.length) { this.selected = null; return; }
    const i = owned.indexOf(this.selected);
    this.selected = owned[(i + dir + owned.length) % owned.length];
  }

  update(dt, input, L, settings, audio) {
    const v = this.vitals, grid = L.grid;
    // Look.
    const [mx, my] = input.consumeMouse();
    const sens = 0.0022 * settings.sensitivity;
    this.yaw -= mx * sens;
    this.pitch -= my * sens * (settings.invertY ? -1 : 1);
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));

    // Stance: crouch toggles down while held; cannot stand under low ceilings.
    const wantCrouch = input.down('KeyC', 'ControlLeft');
    const standBlocked = this.blockedAbove(grid);
    const targetCrouch = wantCrouch || standBlocked ? 1 : 0;
    this.crouch += (targetCrouch - this.crouch) * Math.min(1, dt * 9);

    // Breath (V) — hides you from the undead and from corpse gas.
    const wantHold = input.down('KeyV');
    if (this.breathLock && v.breath > 35) this.breathLock = false;
    const holding = wantHold && !this.breathLock && v.breath > 0 && this.alive;
    if (this.holdingBreath && !holding) audio.play(v.breath <= 0 ? 'gasp' : 'exhale', { volume: 0.8 });
    this.holdingBreath = holding;
    if (holding) { v.breath = Math.max(0, v.breath - dt * 10); if (v.breath === 0) { this.breathLock = true; } }
    else v.breath = Math.min(100, v.breath + dt * 22);

    // Movement.
    const fwdKey = input.down('KeyW', 'ArrowUp'), back = input.down('KeyS', 'ArrowDown'), left = input.down('KeyA', 'ArrowLeft'), right = input.down('KeyD', 'ArrowRight');
    const f = (fwdKey ? 1 : 0) - (back ? 1 : 0), s = (right ? 1 : 0) - (left ? 1 : 0);
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let wx = -sin * f + cos * s, wz = -cos * f - sin * s;
    const wl = Math.hypot(wx, wz);
    if (wl > 0) { wx /= wl; wz /= wl; }
    if (this.exhausted && v.stamina > 30) this.exhausted = false;
    const sprint = input.down('ShiftLeft', 'ShiftRight') && f > 0 && !this.crouching && !this.exhausted && wl > 0;
    let speed = this.crouching ? 1.6 : sprint ? 5.7 : 3.0;
    const sandDepth = L.sand.depthAt(this.pos.x, this.pos.z);
    speed *= 1 - Math.min(0.65, sandDepth / 1.6);
    if (v.health < 25) speed *= 0.85;
    if (sprint) { v.stamina = Math.max(0, v.stamina - dt * 20); if (v.stamina === 0) this.exhausted = true; }
    else v.stamina = Math.min(100, v.stamina + dt * (wl > 0 ? 12 : 20));
    this.sprinting = sprint;
    const accel = this.onGround ? 11 : 2.5;
    this.vel.x += (wx * speed - this.vel.x) * Math.min(1, dt * accel);
    this.vel.z += (wz * speed - this.vel.z) * Math.min(1, dt * accel);

    const clearance = this.crouching ? 1.2 : 1.8;
    const inPit = this.pos.y < -0.25;
    const p = inPit ? { x: this.pos.x, z: this.pos.z } : { x: this.pos.x + this.vel.x * dt, z: this.pos.z + this.vel.z * dt };
    if (!inPit) resolveCircle(grid, p, RADIUS, clearance, L.enemyBoxes);
    const moved = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    this.pos.x = p.x; this.pos.z = p.z;

    // Jump, gravity and pits.
    if (input.hit('Space') && this.onGround && !this.crouching && v.stamina > 10 && this.alive) {
      this.vel.y = 5.3; this.onGround = false; v.stamina -= 8;
      audio.play('exhale', { volume: 0.25 });
    }
    const floorY = L.isPit(this.pos.x, this.pos.z) ? -4 : 0;
    if (!this.onGround || this.pos.y > floorY + 0.001) {
      if (this.onGround) { this.onGround = false; this.fallStart = this.pos.y; }
      this.vel.y -= 17 * dt;
      this.pos.y += this.vel.y * dt;
      if (this.pos.y <= floorY) {
        const drop = this.fallStart - floorY;
        this.pos.y = floorY; this.vel.y = 0; this.onGround = true;
        audio.play('land', { volume: 0.8 });
        this.kick = Math.min(0.12, 0.05 + drop * 0.03);
        L.noise(this.pos, 7);
        if (floorY < -1) L.hurtPlayer(999, 0, L.def.pitCause || '坠入深坑');
      }
      if (this.vel.y > 0) this.fallStart = this.pos.y;
    }

    // Footsteps and noise.
    if (this.onGround && moved > 0.001) {
      this.stepDist += moved;
      this.bob += moved * (sprint ? 2.1 : 2.6);
      const stride = sprint ? 2.1 : this.crouching ? 1.1 : 1.55;
      if (this.stepDist > stride) {
        this.stepDist = 0;
        const fl = L.floorAt(this.pos.x, this.pos.z), surf = sandDepth > 0.05 || fl?.style === 'sand' ? 'step-sand' : fl?.style === 'earth' ? 'step-earth' : 'step-stone';
        audio.play(surf, { volume: sprint ? 1 : this.crouching ? 0.3 : 0.65, pos: { x: this.pos.x, y: 0.1, z: this.pos.z }, reverb: 0.25 });
        L.noise(this.pos, sprint ? 13 : this.crouching ? 2 : 6.5);
      }
    }
    this.shake = Math.max(0, this.shake - dt * 1.5);
    this.kick = Math.max(0, this.kick - dt * 0.6);
  }

  blockedAbove(grid) {
    const r = RADIUS - 0.04; // slightly inside the collision circle so standing at a crawl entrance is fine
    for (const [dx, dz] of [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]]) if (solidCell(grid, toCell(this.pos.x + dx), toCell(this.pos.z + dz), 1.8)) return true;
    return false;
  }

  applyCamera(cam, t, settings) {
    const speed = Math.hypot(this.vel.x, this.vel.z);
    const bobAmt = settings.headBob ? Math.min(1, speed / 3) * (this.onGround ? 1 : 0) : 0;
    const by = Math.sin(this.bob * 2) * 0.035 * bobAmt, bx = Math.cos(this.bob) * 0.025 * bobAmt;
    const sh = this.shake * this.shake;
    cam.position.set(
      this.pos.x + Math.cos(this.yaw) * bx + (Math.random() - 0.5) * sh * 0.12,
      this.pos.y + this.eyeHeight + by - this.kick + (Math.random() - 0.5) * sh * 0.1,
      this.pos.z - Math.sin(this.yaw) * bx + (Math.random() - 0.5) * sh * 0.12,
    );
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + (Math.random() - 0.5) * sh * 0.02;
    cam.rotation.x = this.pitch + (Math.random() - 0.5) * sh * 0.02 - this.kick * 0.4;
    cam.rotation.z = Math.sin(this.bob) * 0.004 * bobAmt + (this.hurtRoll || 0);
  }
}

export { CELL };
