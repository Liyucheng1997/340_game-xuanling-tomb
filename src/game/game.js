import * as T from 'three';
import { Engine } from '../core/engine.js';
import { Input } from '../core/input.js';
import { audio } from '../audio/audio.js';
import { LightPool, Particles, createDust, fxTime } from '../gfx/fx.js';
import { materials } from '../gfx/materials.js';
import { viewItem } from '../world/characters.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { initTexgen } from '../gfx/texgen.js';
import { linkReflection } from '../gfx/surfaces.js';
import { lampCookie } from '../gfx/textures.js';
import { Level } from './level.js';
import { Player } from './player.js';
import { UI } from '../ui/ui.js';
import { hasLOS, CELL, toCell, floorAt } from './grid.js';
import { ITEMS, SLOT_ITEMS, count, takeItem, addItem, heal, curePoison, tickPoison, drainBattery, swapBattery, damage, grade } from './rules.js';
import { CHAPTERS, MENU } from '../levels/index.js';

const SAVE_KEY = 'xuanling.save.v2';
const SETTINGS_KEY = 'xuanling.settings.v2';
const DEFAULT_SETTINGS = { sensitivity: 1, fov: 74, brightness: 1.25, master: 0.85, music: 0.6, sfx: 0.9, quality: 'high', headBob: true, invertY: false };

function load(key, fallback) {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return { ...fallback }; }
}
function store(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ } }

const LAMP = 135, SPILL = 7;
function tombEnvironment() {
  const s = new T.Scene(), room = new T.Mesh(new T.BoxGeometry(10, 6, 10), new T.MeshBasicMaterial({ color: 0x0c0b09, side: T.BackSide })); s.add(room);
  for (const [x, y, z, w, h, c, k] of [[0, 1.5, -4.8, 3.5, 2.2, 0xffd9a0, 1.6], [-4.8, 0.5, 1, 2, 1.4, 0xff9a4a, 1.0], [4.8, 1, -1, 1.2, 2.6, 0x7fb0a0, 0.6], [0, -2.9, 0, 5, 5, 0x5a4a36, 0.35]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  return s;
}

export class Game {
  constructor(canvas) {
    this.engine = new Engine(canvas);
    this.input = new Input(canvas);
    this.audio = audio;
    this.settings = load(SETTINGS_KEY, DEFAULT_SETTINGS);
    initTexgen(this.engine.renderer, this.settings.quality); linkReflection(this.engine.reflect);
    this.save = load(SAVE_KEY, { started: false, current: 0, unlocked: 0, best: {}, treasures: [] });
    this.save.best ||= {}; this.save.treasures ||= [];
    this.player = new Player();
    this.state = 'boot';
    this.notes = []; this.clues = []; this.explored = new Set(); this.objective = '';
    this.setupScene();
    this.ui = new UI(this);
    this.applySettings();
    this.ui.syncSettings(this.settings);
    this.input.onUnlock = () => { if (this.state === 'playing') this.pause(); };
    this.clock = new T.Clock();
    this.time = 0;
    this.hold = { target: null, t: 0 };
    this.heartT = 0; this.coughT = 0; this.exploreT = 0; this.fear = 0; this.dmgFx = 0;
    this.loop = this.loop.bind(this);
    canvas.addEventListener('mousedown', () => { if (this.state === 'playing' && !this.input.locked) this.relock(); });
    // Browsers only allow audio after a user gesture: start it on the first click or key.
    const wake = () => { this.audio.init(); if (this.state === 'menu') this.audio.setMusic('menu'); };
    addEventListener('pointerdown', wake, { once: true });
    addEventListener('keydown', wake, { once: true });
  }

  setupScene() {
    const e = this.engine, scene = e.scene;
    this.hemi = new T.HemisphereLight(0x2e3838, 0x0e0b08, 0.4);
    scene.add(this.hemi);
    // Helmet lamp: a shadowed hot-spot plus a wide soft spill and a tiny bounce light.
    this.lamp = new T.SpotLight(0xfff0d6, LAMP, 44, 0.5, 0.75, 1.12);
    this.lamp.castShadow = true; this.lamp.map = lampCookie();
    this.lamp.shadow.mapSize.set(2048, 2048);
    this.lamp.shadow.camera.near = 0.12; this.lamp.shadow.camera.far = 32;
    this.lamp.shadow.bias = -0.00025; this.lamp.shadow.normalBias = 0.012; this.lamp.shadow.radius = 2.2;
    this.spill = new T.SpotLight(0xffe6c0, SPILL, 18, 1.12, 1, 1.35);
    this.bounce = new T.PointLight(0xffe0b0, 1.1, 5, 2);
    scene.add(this.lamp, this.lamp.target, this.spill, this.spill.target, this.bounce);
    this.lightPool = new LightPool(scene, 8);
    e.lamp = this.lamp; e.pool = this.lightPool;
    // A dim, warm tomb environment so bronze and wet stone have something to reflect.
    const pm = new T.PMREMGenerator(e.renderer); scene.environment = pm.fromScene(tombEnvironment(), 0.03).texture; scene.environmentIntensity = 0.1;
    this.sparks = new Particles(500, { additive: true });
    this.smoke = new Particles(600, { texture: 'smoke' });
    scene.add(this.sparks.object, this.smoke.object);
    this.dust = createDust(1400);
    scene.add(this.dust.object);
    // First-person hand items rendered in their own pass.
    const vs = e.viewScene;
    vs.add(new T.AmbientLight(0x4a4540, 0.6));
    // A soft studio environment so metal on the hand items reads even in the dark.
    const pmrem = new T.PMREMGenerator(e.renderer);
    vs.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    vs.environmentIntensity = 0.08;
    this.viewLight = new T.DirectionalLight(0xfff0d8, 1.8);
    this.viewLight.position.set(0.3, 1, 1);
    vs.add(this.viewLight);
    this.viewItems = {};
    for (const id of SLOT_ITEMS) {
      const m = viewItem(id);
      m.visible = false;
      m.scale.setScalar(0.8);
      e.viewCamera.add(m);
      this.viewItems[id] = m;
    }
    materials();
  }

  start() {
    this.ui.loading(false);
    this.enterMenu();
    requestAnimationFrame(this.loop);
  }

  // ---------------------------------------------------------------- settings & save
  applySettings() {
    const s = this.settings, e = this.engine;
    e.camera.fov = s.fov; e.camera.updateProjectionMatrix();
    e.setBrightness(s.brightness);
    if (e.quality !== s.quality) e.setQuality(s.quality);
    this.lamp.castShadow = s.quality !== 'low';
    this.audio.volume = { master: s.master, music: s.music, sfx: s.sfx };
    this.audio.applyVolume();
  }
  changeSetting(key, value) { this.settings[key] = value; if (key === 'quality') this.settings.qualitySet = true; this.applySettings(); store(SETTINGS_KEY, this.settings); }
  writeSave() { store(SAVE_KEY, this.save); }

  // ---------------------------------------------------------------- flow
  loadLevel(def) {
    this.level?.dispose();
    this.audio.stopAll();
    this.level = new Level(this, def);
    this.def = def;
  }

  enterMenu() {
    this.input.unlock();
    this.input.enabled = false;
    this.loadLevel(MENU);
    this.state = 'menu';
    this.player.lampOn = false;
    this.ui.hud(false);
    this.ui.menu(this.save);
    this.ui.timer(null);
    this.audio.ambience(null);
    this.audio.setMusic(this.audio.ctx ? 'menu' : 'none');
    this.ui.fade(0, 1200);
  }

  startChapter(index) {
    this.audio.init();
    this.chapterIndex = index;
    const def = CHAPTERS[index];
    this.ui.fade(1, 10);
    this.loadLevel(def);
    this.player.reset(this.level.start, def.loadout);
    this.player.lampOn = true;
    this.stats = { deaths: 0, time: 0, treasuresAtStart: this.treasureLog?.length || 0 };
    this.treasureLog = this.save.treasures.slice();
    this.chapterFound = new Set();
    this.explored = new Set(); this.notes = []; this.clues = [];
    this.objective = '';
    this.hold = { target: null, t: 0 };
    def.setup(this.level);
    this.save.started = true; this.save.current = index; this.writeSave();
    this.state = 'card';
    this.ui.hud(false);
    this.ui.card(def);
    this.audio.ambience(null);
    this.audio.setMusic('none');
    this.audio.play('gong', { bus: 'music', volume: 0.6, reverb: 0.9 });
    this.ui.fade(0, 1500);
  }

  beginPlay() {
    this.state = 'playing';
    this.ui.hideScreens();
    this.ui.hud(true);
    this.input.enabled = true;
    this.relock();
    this.audio.ambience(this.def.ambience);
    this.audio.setMusic('explore');
    this.ui.peekObjective();
    this.clock.getDelta();
  }

  relock() {
    this.input.lock().then(() => { if (this.input.dragLook) this.ui.hint('浏览器不支持鼠标锁定：按住鼠标拖动来环视', 6); });
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.unlock();
    this.ui.pause(this.objective);
    this.audio.setMuffle(0.7);
  }
  resume() {
    this.state = 'playing';
    this.ui.hideScreens();
    this.audio.setMuffle(0);
    this.relock();
    this.clock.getDelta();
  }

  openJournal() {
    if (this.state !== 'playing') return;
    this.state = 'journal';
    this.input.unlock();
    this.ui.journal();
  }

  readNote(note) {
    if (!this.notes.find((n) => n.id === note.id)) this.notes.push(note);
    this.audio.play('note');
    this.prevState = this.state;
    this.state = 'reading';
    this.input.unlock();
    this.ui.reader(note);
  }

  addClue(text) { if (!this.clues.includes(text)) { this.clues.push(text); this.ui.toast('线索已记入手札 <kbd>J</kbd>'); } }

  setObjective(text) {
    if (text === this.objective) return;
    this.objective = text;
    this.ui.setObjective(text);
    if (this.state === 'playing') this.audio.play('note', { volume: 0.5 });
  }

  onUI(act, el) {
    const s = this.state;
    switch (act) {
      case 'new': this.save.treasures = []; this.save.started = false; this.startChapter(0); break;
      case 'continue': this.startChapter(Math.min(this.save.current || 0, CHAPTERS.length - 1)); break;
      case 'chapters': this.backTo = this.ui.current; this.ui.chapters(this.save, CHAPTERS); break;
      case 'chapter': this.startChapter(Number(el.dataset.index)); break;
      case 'settings': this.backTo = this.ui.current; this.ui.syncSettings(this.settings); this.ui.show('settings'); break;
      case 'help': this.backTo = this.ui.current; this.ui.show('help'); break;
      case 'back': this.ui.show(this.backTo || 'menu'); if (this.backTo === 'menu') this.ui.menu(this.save); break;
      case 'go': if (s === 'card') this.beginPlay(); break;
      case 'resume': this.resume(); break;
      case 'journal': this.state = 'journal'; this.ui.journal(); break;
      case 'readnote': this.ui.reader(this.notes[Number(el.dataset.index)]); this.prevState = 'journal'; this.state = 'reading'; break;
      case 'close':
        if (s === 'reading' && this.prevState === 'journal') { this.state = 'journal'; this.ui.journal('notes'); break; }
        this.resume(); break;
      case 'restart': this.startChapter(this.chapterIndex); break;
      case 'quit': this.enterMenu(); break;
      case 'retry': this.respawn(); break;
      case 'next': this.chapterIndex + 1 < CHAPTERS.length ? this.startChapter(this.chapterIndex + 1) : this.finishGame(); break;
      case 'menu': this.enterMenu(); break;
      default: break;
    }
  }

  // ---------------------------------------------------------------- inventory
  give(item, n, spec) {
    if (item === 'treasure') {
      const t = spec.treasure;
      if (!this.chapterFound.has(t.id)) { this.chapterFound.add(t.id); if (!this.treasureLog.find((x) => x.id === t.id)) this.treasureLog.push(t); }
      this.audio.play('treasure', { volume: 0.8 });
      this.ui.toast(`<b>寻得明器 · ${t.name}</b><small>${t.desc}</small>`, 'treasure');
      this.level.emit('treasure', t);
      return;
    }
    addItem(this.player.inv, item, n);
    this.audio.play('pickup');
    const it = ITEMS[item];
    this.ui.toast(`<b>${it.name}${n > 1 ? ' ×' + n : ''}</b><small>${it.desc}</small>`, it.quest ? 'quest' : '');
    if (SLOT_ITEMS.includes(item) && (!this.player.selected || item === 'shovel')) this.player.selected = item;
  }
  chapterTreasures() { return this.chapterFound?.size || 0; }
  treasureTotal() { return this.level ? this.level.grid.entities.filter((e) => e.item === 'treasure').length + this.level.grid.entities.filter((e) => e.type === 'coffin').reduce((n, e) => n + [e.loot, e.extra].filter((l) => l?.item === 'treasure').length, 0) : 0; }

  // ---------------------------------------------------------------- damage & death
  hurt(amount, poison, cause, from, small) {
    if (this.state !== 'playing' || !this.player.alive || this.player.safe) return;
    const v = this.player.vitals;
    damage(v, amount, poison);
    this.dmgFx = Math.min(1, this.dmgFx + (small ? 0.25 : 0.5 + amount / 60));
    this.player.shake = Math.max(this.player.shake, small ? 0.15 : 0.45);
    this.player.hurtRoll = (Math.random() - 0.5) * (small ? 0.02 : 0.08);
    if (!small || Math.random() < 0.3) this.audio.play('hurt', { volume: small ? 0.4 : 0.9 });
    if (!v.alive) this.die(cause);
  }

  die(cause) {
    this.state = 'dead';
    this.stats.deaths++;
    this.input.unlock();
    this.hold = { target: null, t: 0 };
    this.audio.setMusic('none');
    this.audio.play('stinger', { bus: 'music', volume: 0.9 });
    this.ui.fade(0.85, 900);
    setTimeout(() => { if (this.state === 'dead') this.ui.death(cause); }, 900);
  }

  respawn() {
    this.level.respawn();
    this.player.respawnAt(this.level.checkpoint);
    this.dmgFx = 0;
    this.ui.fade(0, 900);
    this.state = 'playing';
    this.ui.hideScreens();
    this.relock();
    this.audio.setMusic('explore');
    this.clock.getDelta();
  }

  completeChapter() {
    if (this.state !== 'playing') return;
    this.state = 'complete';
    this.input.unlock();
    const def = this.def, total = this.treasureTotal(), found = this.chapterTreasures();
    const g = grade({ treasures: found, treasureTotal: total, deaths: this.stats.deaths, seconds: this.stats.time, par: def.par, ruleBroken: !!this.level.flags.ruleBroken });
    const st = { time: this.stats.time, treasures: found, total, deaths: this.stats.deaths, grade: g, last: this.chapterIndex === CHAPTERS.length - 1 };
    if (def.id === 'ch3') st.ruleBroken = !!this.level.flags.ruleBroken;
    const prev = this.save.best[def.id];
    if (!prev || g.score > prev.score) this.save.best[def.id] = { score: g.score, grade: g.label, time: Math.round(this.stats.time), treasures: found, total };
    this.save.unlocked = Math.max(this.save.unlocked, Math.min(CHAPTERS.length - 1, this.chapterIndex + 1));
    this.save.current = Math.min(CHAPTERS.length - 1, this.chapterIndex + 1);
    this.save.treasures = this.treasureLog.slice();
    this.save.totalTime = (this.save.totalTime || 0) + this.stats.time;
    this.save.totalDeaths = (this.save.totalDeaths || 0) + this.stats.deaths;
    this.writeSave();
    this.audio.play('chime', { bus: 'music' });
    this.audio.setMusic('ending');
    this.ui.hud(false);
    this.ui.complete(def, st);
  }

  finishGame() {
    if (this.state === 'playing') { this.completeChapterSilently(); }
    this.state = 'ending';
    this.input.unlock();
    this.ui.hud(false);
    this.ui.timer(null);
    this.level.collapse.stop();
    this.audio.stopAll();
    this.audio.setMusic('ending');
    this.audio.play('gong', { bus: 'music', volume: 0.8 });
    const total = CHAPTERS.reduce((n, c) => n + (this.save.best[c.id]?.total || 0), 0);
    this.ui.fade(1, 1500);
    setTimeout(() => { this.ui.fade(0, 2000); this.ui.ending({ time: this.save.totalTime || 0, treasures: this.save.treasures.length, total, deaths: this.save.totalDeaths || 0 }); }, 1600);
  }
  completeChapterSilently() {
    const def = this.def, total = this.treasureTotal(), found = this.chapterTreasures();
    const g = grade({ treasures: found, treasureTotal: total, deaths: this.stats.deaths, seconds: this.stats.time, par: def.par });
    const prev = this.save.best[def.id];
    if (!prev || g.score > prev.score) this.save.best[def.id] = { score: g.score, grade: g.label, time: Math.round(this.stats.time), treasures: found, total };
    this.save.treasures = this.treasureLog.slice();
    this.save.totalTime = (this.save.totalTime || 0) + this.stats.time;
    this.save.totalDeaths = (this.save.totalDeaths || 0) + this.stats.deaths;
    this.save.current = 0;
    this.writeSave();
  }

  alarm(k = 0.6) { this.fear = Math.min(1, this.fear + k); }
  // Headlamp stutter used by scares; the light always comes back.
  lampFlicker(sec) { this.flickT = Math.max(this.flickT || 0, sec); if (this.player.lampOn) this.audio.play('buzz', { volume: 0.5 }); }

  // ---------------------------------------------------------------- per-frame gameplay
  handleInput(dt) {
    const inp = this.input, p = this.player;
    if (inp.hit('Escape') && !inp.locked) { this.pause(); return; }
    if (inp.hit('KeyJ', 'Tab')) { this.openJournal(); return; }
    if (inp.hit('KeyF')) {
      if (p.vitals.battery > 0) { p.lampOn = !p.lampOn; this.audio.play('lamp'); }
      else this.ui.hint('矿灯没电了——按 R 换电池', 4);
    }
    if (inp.hit('KeyR')) {
      if (swapBattery(p.vitals, p.inv)) { this.audio.play('battery'); p.lampOn = true; this.ui.toast('换上了新电池'); }
      else if (!p.has('battery')) this.ui.toast('没有备用电池了');
    }
    if (inp.hit('KeyQ')) this.ui.peekObjective();
    SLOT_ITEMS.forEach((id, i) => { if (inp.hit('Digit' + (i + 1)) && p.has(id)) { p.selected = id; this.audio.play('click', { volume: 0.4 }); } });
    if (inp.wheel) { p.selectNext(inp.wheel > 0 ? 1 : -1); this.audio.play('click', { volume: 0.3 }); }
    if (!p.has(p.selected)) p.selectNext(1);
    const click = inp.clicked.has(0) && (inp.locked || !inp.downAt || true);
    if (click) this.useItem();
  }

  useItem() {
    const p = this.player, L = this.level, id = p.selected;
    if (!id || p.action || !p.alive) return;
    const cam = this.engine.camera, fwd = cam.getWorldDirection(new T.Vector3());
    switch (id) {
      case 'shovel':
        p.action = { kind: 'swing', t: 0, dur: 0.5, fired: false };
        this.audio.play('swing', { volume: 0.7 });
        break;
      case 'hoof': {
        const target = this.enemyInFront(2.3, 0.45);
        if (!target) { this.ui.hint('得贴近粽子，对准它再用', 3); return; }
        if (target.hoof()) {
          takeItem(p.inv, 'hoof');
          p.action = { kind: 'stab', t: 0, dur: 0.5 };
          this.audio.play('hit-flesh', { volume: 1.2 });
          this.ui.toast('黑驴蹄子塞进了它的嘴里');
          L.shake(0.4);
        } else this.ui.hint('它身上的铜甲挡住了……先熄灭长明灯！', 4);
        break;
      }
      case 'flare':
        p.action = { kind: 'throw', t: 0, dur: 0.7, fired: false };
        this.audio.play('ignite', { volume: 0.6 });
        break;
      case 'rice':
        if (p.vitals.poison <= 0) { this.ui.hint('没有中尸毒，留着糯米吧', 3); return; }
        p.action = { kind: 'use', t: 0, dur: 1.0, item: 'rice' };
        this.audio.play('eat');
        break;
      case 'bandage':
        if (p.vitals.health >= 100) { this.ui.hint('气血充足', 2); return; }
        p.action = { kind: 'use', t: 0, dur: 1.5, item: 'bandage' };
        this.audio.play('eat');
        break;
    }
  }

  enemyInFront(range, cosMin) {
    const p = this.player, cam = this.engine.camera, fwd = cam.getWorldDirection(new T.Vector3());
    const fl = Math.hypot(fwd.x, fwd.z) || 1;
    let best = null, bestD = Infinity;
    for (const e of this.level.enemies) {
      if (e.dead || !e.group.visible || e.state === 'dormant') continue;
      const ep = e.group.position, dx = ep.x - p.pos.x, dz = ep.z - p.pos.z, d = Math.hypot(dx, dz) - (e.radius - 0.35);
      if (d > range) continue;
      const cos = (dx * fwd.x + dz * fwd.z) / (Math.hypot(dx, dz) * fl || 1);
      if (cos < cosMin && d > 0.8) continue;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  updateAction(dt) {
    const p = this.player, a = p.action, L = this.level;
    if (!a) return;
    a.t += dt;
    const cam = this.engine.camera, fwd = cam.getWorldDirection(new T.Vector3());
    if (a.kind === 'swing' && !a.fired && a.t > 0.17) {
      a.fired = true;
      const flat = new T.Vector3(fwd.x, 0, fwd.z).normalize();
      const enemy = this.enemyInFront(2.1, 0.55);
      const bugs = L.beetles.hitArc(p.pos, flat, 2.0, 0.3);
      if (enemy) { enemy.hit(flat); L.noise(p.pos, 8); p.shake = Math.max(p.shake, 0.2); }
      else if (!bugs) {
        // Tap the floor or strike a wall.
        const eye = cam.position;
        if (fwd.y < -0.3) {
          const t = -eye.y / fwd.y;
          if (t < 2.6) { const hit = eye.clone().addScaledVector(fwd, t); L.tapFloor(hit); L.noise(p.pos, 4); }
        } else {
          for (let d = 0.3; d < 1.6; d += 0.1) {
            const q = eye.clone().addScaledVector(fwd, d);
            if (!floorAt(L.grid, toCell(q.x), toCell(q.z)) || q.y > (L.floorAt(q.x, q.z)?.h ?? 9)) {
              this.audio.play('clang', { pos: q, volume: 0.6 });
              for (let i = 0; i < 6; i++) this.sparks.emit({ x: q.x, y: q.y, z: q.z, vx: -fwd.x * 2 + (Math.random() - 0.5) * 2, vy: Math.random() * 2, vz: -fwd.z * 2 + (Math.random() - 0.5) * 2, life: 0.35, size: 0.02, r: 3, g: 2.2, b: 1.2, gravity: 9 });
              L.noise(p.pos, 7);
              break;
            }
          }
        }
      }
    }
    if (a.kind === 'throw' && !a.fired && a.t > 0.35) {
      a.fired = true;
      takeItem(p.inv, 'flare');
      const origin = cam.position.clone().addScaledVector(fwd, 0.4).add(new T.Vector3(0, -0.15, 0));
      L.throwFlare(origin, fwd.clone().multiplyScalar(9).add(new T.Vector3(0, 2.2, 0)));
    }
    if (a.t >= a.dur) {
      if (a.kind === 'use') {
        if (a.item === 'rice' && takeItem(p.inv, 'rice')) { curePoison(p.vitals); this.ui.toast('糯米敷在伤口上，黑气渐渐褪了'); }
        if (a.item === 'bandage' && takeItem(p.inv, 'bandage')) { heal(p.vitals, 40); this.ui.toast('包扎好了伤口 · 气血 +40'); }
      }
      p.action = null;
    }
  }

  updateInteraction(dt) {
    const L = this.level, p = this.player, cam = this.engine.camera;
    const eye = cam.position, fwd = cam.getWorldDirection(new T.Vector3());
    let best = null, bestScore = Infinity, bestInfo = null;
    for (const e of L.entities) {
      if (!e.focus) continue;
      const to = e.focus.clone().sub(eye), d = to.length();
      if (d > 2.4 + e.focusRadius * 0.5) continue;
      const ang = Math.acos(Math.min(1, to.dot(fwd) / d)), allow = Math.atan(e.focusRadius / d) + 0.1;
      if (ang > allow) continue;
      const info = e.interaction();
      if (!info) continue;
      if (!hasLOS(L.grid, eye.x, eye.z, e.focus.x - (to.x / d) * 0.3, e.focus.z - (to.z / d) * 0.3)) continue;
      const score = ang / allow + d * 0.15;
      if (score < bestScore) { bestScore = score; best = e; bestInfo = info; }
    }
    if (bestInfo?.requires && !p.has(bestInfo.requires)) bestInfo = { label: `${bestInfo.label}（需要${ITEMS[bestInfo.requires].name}）`, action: () => this.ui.hint(`需要${ITEMS[bestInfo.requires].name}`, 3), locked: true };
    const inp = this.input;
    if (this.hold.target !== best) this.hold = { target: best, t: 0 };
    if (bestInfo) {
      if (bestInfo.hold && !bestInfo.locked) {
        if (inp.down('KeyE') && !p.action) {
          if (this.hold.t === 0) this.audio.play('click', { volume: 0.3 });
          this.hold.t += dt;
          if (Math.random() < dt * 6) this.audio.play('tap-solid', { pos: best.focus, volume: 0.25 });
          if (this.hold.t >= bestInfo.hold) { this.hold.t = 0; bestInfo.action(); }
        } else this.hold.t = Math.max(0, this.hold.t - dt * 2);
        this.ui.prompt(bestInfo, this.hold.t / bestInfo.hold);
      } else {
        if (inp.hit('KeyE')) bestInfo.action();
        this.ui.prompt(bestInfo, 0);
      }
    } else this.ui.prompt(null);
  }

  updateVitals(dt) {
    const p = this.player, v = p.vitals, L = this.level;
    tickPoison(v, dt);
    if (drainBattery(v, dt, p.lampOn)) { p.lampOn = false; this.ui.hint('矿灯没电了——按 R 换电池', 5); this.audio.play('click'); }
    const gas = L.inGas(p.pos.x, p.pos.z);
    this.gasFx = (this.gasFx || 0) + ((gas ? 1 : 0) - (this.gasFx || 0)) * Math.min(1, dt * 2);
    if (gas && !p.holdingBreath) {
      v.poison = Math.min(100, v.poison + dt * 12);
      damage(v, dt * 3);
      this.coughT -= dt;
      if (this.coughT <= 0) { this.coughT = 1.6; this.audio.play('cough'); p.shake = Math.max(p.shake, 0.2); }
      if (!v.alive) this.die('吸入尸气，窒息而亡');
    }
    if (v.alive && v.health <= 0) this.die('尸毒攻心');
    if (!v.alive && this.state === 'playing') this.die('尸毒攻心');
  }

  updateAtmosphere(dt) {
    const L = this.level, p = this.player, e = this.engine;
    // Fear from chasing undead.
    let threat = 0;
    for (const z of L.enemies) {
      if (z.dead || !z.group.visible || z.state === 'dormant') continue;
      const d = z.group.position.distanceTo(p.pos);
      if (z.state === 'chase' || z.state === 'attack' || z.state === 'charge') threat = Math.max(threat, 1 - d / 14);
    }
    this.fear += (Math.max(threat, 0) - this.fear) * Math.min(1, dt * 1.5);
    this.dmgFx = Math.max(0, this.dmgFx - dt * 1.4);
    const v = p.vitals, low = v.health < 35 ? (35 - v.health) / 35 : 0;
    this.heartT -= dt;
    if ((low > 0 || this.fear > 0.55) && this.heartT <= 0) { this.heartT = 0.75 + (1 - Math.max(low, this.fear)) * 0.5; this.audio.play('heartbeat', { volume: 0.4 + Math.max(low, this.fear) * 0.6, reverb: 0.1 }); }
    const fx = e.fx.uniforms;
    fx.uTime.value = this.time;
    fx.uDamage.value = this.dmgFx;
    fx.uPoison.value = Math.min(1, v.poison / 60);
    fx.uLow.value = low;
    fx.uFear.value = this.fear;
    fx.uGas.value = this.gasFx || 0;
    const fog = e.scene.fog, gas = this.gasFx || 0;
    fog.color.setRGB(0.012 + gas * 0.03, 0.016 + gas * 0.07, 0.016 + gas * 0.025);
    fog.density = 0.028 + gas * 0.09; e.pVol.uniforms.uGas.value = gas;
    this.audio.setMuffle(low * 0.5 + (this.state === 'playing' ? 0 : 0.6));
    // Gas wisps near the player.
    if (gas > 0.1 && Math.random() < 0.8) {
      const a = Math.random() * 6.28, r = 1 + Math.random() * 4, x = p.pos.x + Math.cos(a) * r, z = p.pos.z + Math.sin(a) * r;
      if (L.floorAt(x, z)?.gas) this.smoke.emit({ x, y: 0.2 + Math.random() * 1.2, z, vx: (Math.random() - 0.5) * 0.3, vy: 0.05, vz: (Math.random() - 0.5) * 0.3, life: 4, size: 0.6, grow: 0.5, r: 0.35, g: 0.6, b: 0.3, a: 0.18 });
    }
  }

  updateLamp() {
    const p = this.player, cam = this.engine.camera, v = p.vitals;
    const fwd = cam.getWorldDirection(new T.Vector3());
    const right = new T.Vector3().crossVectors(fwd, cam.up).normalize();
    const lampPos = cam.position.clone().addScaledVector(right, 0.16).add(new T.Vector3(0, 0.12, 0));
    this.lamp.position.copy(lampPos);
    this.lamp.target.position.copy(cam.position).addScaledVector(fwd, 10);
    this.spill.position.copy(lampPos); this.spill.target.position.copy(this.lamp.target.position);
    this.bounce.position.copy(cam.position).addScaledVector(fwd, 0.8);
    let k = p.lampOn ? 1 : 0;
    if (p.lampOn && v.battery < 18) k *= Math.random() < 0.06 ? 0.15 : 0.55 + (v.battery / 18) * 0.45;
    if (this.flickT > 0) { this.flickT -= 1 / 60; k *= Math.random() < 0.55 ? 0.02 + Math.random() * 0.12 : 0.6; }
    this.lampLevel = (this.lampLevel ?? 1) + (k - (this.lampLevel ?? 1)) * 0.5;
    this.lamp.intensity = LAMP * this.lampLevel;
    this.spill.intensity = SPILL * this.lampLevel;
    this.engine.scene.environmentIntensity = 0.02 + 0.09 * this.lampLevel;
    this.bounce.intensity = 1.1 * this.lampLevel;
    this.viewLight.intensity = 0.1 + 0.9 * this.lampLevel;
    this.engine.viewScene.environmentIntensity = 0.02 + 0.1 * this.lampLevel;
    const du = this.dust.uniforms;
    du.uCam.value.copy(cam.position); du.uLampPos.value.copy(lampPos); du.uLampDir.value.copy(fwd); du.uLamp.value = this.lampLevel;
  }

  updateViewModel(dt) {
    const p = this.player, a = p.action;
    for (const [id, m] of Object.entries(this.viewItems)) m.visible = id === p.selected && this.state === 'playing' && p.alive;
    const m = this.viewItems[p.selected];
    if (!m) return;
    const speed = Math.hypot(p.vel.x, p.vel.z);
    const sway = Math.min(1, speed / 3);
    this.vmT = (this.vmT || 0) + dt;
    const pose = m.userData.pose;
    let x = pose.x + Math.cos(p.bob) * 0.012 * sway, y = pose.y + Math.abs(Math.sin(p.bob)) * 0.015 * sway + Math.sin(this.vmT * 1.3) * 0.004, z = pose.z;
    let rx = pose.rx, ry = pose.ry, rz = pose.rz;
    if (p.sprinting) { y -= 0.05; rx += 0.25; ry -= 0.2; }
    if (a) {
      const k = Math.min(1, a.t / a.dur);
      if (a.kind === 'swing') { const up = k < 0.25 ? k / 0.25 : Math.max(0, 1 - (k - 0.25) / 0.2); const down = k < 0.25 ? 0 : Math.sin(Math.min(1, (k - 0.25) / 0.5) * Math.PI); rx += up * 0.7 - down * 0.9; rz += up * 0.3 + down * 0.6; x -= down * 0.14; y += up * 0.06 - down * 0.04; }
      if (a.kind === 'throw') { y += Math.sin(k * Math.PI) * 0.12; z -= k * 0.2; rx -= Math.sin(k * Math.PI) * 1.2; m.userData.item.visible = k < 0.5; }
      if (a.kind === 'use') { x -= 0.14 * Math.sin(k * Math.PI); y += 0.06 * Math.sin(k * Math.PI); rx += 0.4 * Math.sin(k * Math.PI); }
      if (a.kind === 'stab') { z -= Math.sin(k * Math.PI) * 0.25; }
    } else m.userData.item.visible = true;
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
  }

  updateExplored(dt) {
    this.exploreT -= dt;
    if (this.exploreT > 0) return;
    this.exploreT = 0.3;
    const L = this.level, p = this.player.pos, c0 = toCell(p.x), r0 = toCell(p.z);
    for (let r = r0 - 5; r <= r0 + 5; r++) for (let c = c0 - 5; c <= c0 + 5; c++) {
      const key = c + ',' + r;
      if (this.explored.has(key) || !floorAt(L.grid, c, r)) continue;
      const x = (c + 0.5) * CELL, z = (r + 0.5) * CELL;
      if (Math.hypot(x - p.x, z - p.z) < 9 && hasLOS(L.grid, p.x, p.z, x, z)) this.explored.add(key);
    }
  }

  // Keyboard shortcuts while a screen is open (key presses count as user gestures for pointer lock).
  handleScreenKeys() {
    const inp = this.input, s = this.state;
    if (s === 'journal' && inp.hit('KeyJ', 'Tab')) this.onUI('close');
    else if (s === 'reading' && inp.hit('KeyE', 'Enter', 'Space')) this.onUI('close');
    else if (s === 'card' && inp.hit('Enter', 'Space') && this.ui.cardReady) this.onUI('go');
    else if (s === 'dead' && this.ui.current === 'death' && inp.hit('Enter', 'Space')) this.onUI('retry');
  }

  // ---------------------------------------------------------------- main loop
  loop() {
    requestAnimationFrame(this.loop);
    const dt = this.clock.getDelta(); this.autoQuality(dt); this.tick(Math.min(dt, 0.05));
  }
  // Step the preset down once if this machine clearly cannot hold a playable rate; never overrides a manual choice.
  autoQuality(dt) {
    if (this.settings.qualitySet || document.hidden || dt > 0.4 || this.state !== 'playing') return; const a = this.aq ||= { t: 0, n: 0 }; a.t += dt; a.n++;
    if (a.t < 5) return; const ms = a.t / a.n * 1000; this.aq = null; const next = { high: 'medium', medium: 'low' }[this.settings.quality];
    if (ms > 30 && next) { this.settings.quality = next; this.applySettings(); this.ui.syncSettings(this.settings); this.ui.toast(`画质已自动调整为「${next === 'medium' ? '均衡' : '流畅'}」`); }
  }

  tick(dt, render = true) {
    this.time += dt;
    fxTime.value = this.time;
    const e = this.engine, L = this.level;
    if (this.state === 'playing') {
      this.stats.time += dt;
      this.handleInput(dt);
      if (this.state === 'playing') {
        this.player.update(dt, this.input, L, this.settings, this.audio);
        this.player.applyCamera(e.camera, this.time, this.settings);
        L.update(dt);
        this.updateAction(dt);
        if (this.state === 'playing') this.updateInteraction(dt);
        this.updateVitals(dt);
        this.updateExplored(dt);
      }
      this.ui.update(dt, this.player);
    } else this.handleScreenKeys();
    this.lockWait = this.state === 'playing' && !this.input.locked && !this.input.dragLook ? (this.lockWait || 0) + dt : 0;
    this.ui.lockTip(this.lockWait > 0.4);
    if (this.state === 'menu') {
      // Slow drifting dolly: candles and coffin in front, the bronze tree towering behind.
      const t = this.time * 0.07; e.camera.position.set(11 + Math.sin(t) * 1.9, 1.35 + Math.sin(t * 0.7) * 0.22, 20.1 + Math.cos(t * 0.6) * 0.5);
      e.camera.lookAt(9.2 + Math.sin(t) * 0.5, 2.35, 7);
      L.update(dt);
    } else if (this.state === 'card' || this.state === 'dead') {
      this.player.applyCamera(e.camera, this.time, this.settings);
    }
    if (this.state !== 'playing') this.input.consumeMouse();
    if (this.state === 'playing' || this.state === 'menu' || this.state === 'card') {
      this.sparks.update(dt); this.smoke.update(dt);
    }
    if (L) {
      this.updateLamp();
      this.updateAtmosphere(dt);
      this.lightPool.update(e.camera.position, this.time, dt, this.state === 'menu' ? null : (p) => L.litFrom(p));
      const fwd = e.camera.getWorldDirection(new T.Vector3());
      this.audio.setListener(e.camera.position, fwd);
    }
    this.updateViewModel(dt);
    this.input.endFrame();
    if (render) e.render();
  }
}
