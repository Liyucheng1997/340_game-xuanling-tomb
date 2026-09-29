// Pure gameplay rules shared by the runtime and the tests.
export const ITEMS = {
  shovel: { name: '工兵铲', slot: 1, desc: '折叠工兵铲。挥砍尸蟞、击退粽子，也能敲砖听声。' },
  hoof: { name: '黑驴蹄子', slot: 2, desc: '祖传的老物件。贴近粽子塞进它嘴里，一击制服。' },
  flare: { name: '冷烟火', slot: 3, desc: '点燃后投掷，燃烧三十秒。尸蟞畏光畏火，不敢靠近。' },
  rice: { name: '糯米', slot: 4, desc: '拔尸毒。中了尸毒后敷在伤口上。' },
  bandage: { name: '药包', slot: 5, desc: '纱布与止血药，恢复 40 点气血。' },
  battery: { name: '电池', desc: '矿灯电池。按 R 更换。' },
  candle: { name: '白蜡烛', desc: '摸金的规矩：入棺前，在墓室东南角点上一支。' },
  nailkey: { name: '拐钉钥匙', quest: true, desc: '一根弯成直角的铁钉，专门对付墓门后的自来石。' },
  tiger: { name: '青铜虎符', quest: true, desc: '错金铭文的半枚虎符，与中室石门上的凹槽吻合。' },
  birdkey: { name: '玄鸟钥匙', quest: true, desc: '青铜铸成的玄鸟，羽翼可以插入锁孔。' },
  wick: { name: '长明灯芯', quest: true, desc: '一截冰冷的灯芯，却像在呼吸。' },
  letter: { name: '爷爷的信', quest: true, desc: '三十年前留在棺椁里的信。' },
};

export const SLOT_ITEMS = ['shovel', 'hoof', 'flare', 'rice', 'bandage'];

export function createInventory(loadout = {}) {
  const inv = { counts: {}, treasures: [], notes: [] };
  for (const [id, n] of Object.entries(loadout)) inv.counts[id] = n;
  return inv;
}

export const count = (inv, id) => inv.counts[id] || 0;
export function addItem(inv, id, n = 1) { inv.counts[id] = count(inv, id) + n; return inv.counts[id]; }
export function takeItem(inv, id, n = 1) {
  if (count(inv, id) < n) return false;
  inv.counts[id] -= n;
  return true;
}

export function createVitals() {
  return { health: 100, stamina: 100, breath: 100, poison: 0, battery: 100, alive: true };
}

export function damage(v, amount, poison = 0) {
  if (!v.alive) return false;
  v.health = Math.max(0, v.health - amount);
  v.poison = Math.min(100, v.poison + poison);
  if (v.health <= 0) v.alive = false;
  return true;
}

export function heal(v, amount) {
  if (!v.alive || v.health >= 100) return false;
  v.health = Math.min(100, v.health + amount);
  return true;
}

export function curePoison(v) {
  if (v.poison <= 0) return false;
  v.poison = 0;
  return true;
}

// Corpse poison slowly eats health; it fades on its own, but only very slowly.
export function tickPoison(v, dt) {
  if (!v.alive || v.poison <= 0) return;
  damage(v, v.poison * 0.035 * dt);
  v.poison = Math.max(0, v.poison - 0.6 * dt);
}

// Headlamp battery drains over ~6 minutes. Returns true when it just ran flat.
export function drainBattery(v, dt, on) {
  if (!on || v.battery <= 0) return false;
  v.battery = Math.max(0, v.battery - dt * 100 / 360);
  return v.battery === 0;
}

export function swapBattery(v, inv) {
  if (v.battery > 95 || !takeItem(inv, 'battery')) return false;
  v.battery = 100;
  return true;
}

// Chapter grade: treasure, deaths, time and (in chapter 3) the candle rule.
export function grade({ treasures, treasureTotal, deaths, seconds, par, ruleBroken }) {
  let score = 60;
  score += treasureTotal ? (treasures / treasureTotal) * 25 : 25;
  score -= deaths * 8;
  score += seconds <= par ? 15 : Math.max(0, 15 - ((seconds - par) / par) * 15);
  if (ruleBroken) score -= 15;
  score = Math.max(0, Math.min(100, Math.round(score)));
  const label = score >= 92 ? '甲上' : score >= 80 ? '甲' : score >= 65 ? '乙' : '丙';
  return { score, label };
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Five-elements lever puzzle: the generating cycle 木→火→土→金→水.
export const WUXING_ORDER = ['木', '火', '土', '金', '水'];
export function leverStep(progress, element) {
  return WUXING_ORDER[progress] === element ? progress + 1 : 0;
}
