import * as T from 'three';
import { tileFbm, mulberry32, clamp } from '../core/rng.js';

// Every texture is painted procedurally at load time: albedo + height-derived normal map.
const cache = new Map();
const memo = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTexture(canvas, srgb = true, repeat = true) {
  const t = new T.CanvasTexture(canvas);
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function normalCanvas(height, w, h, strength) {
  const c = makeCanvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  const H = (x, y) => height[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = -(H(x + 1, y) - H(x - 1, y)) * strength, ny = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(nx, ny, 1), i = (y * w + x) * 4;
    d[i] = (nx / l * 0.5 + 0.5) * 255; d[i + 1] = (ny / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Generic painter: fn(x, y) returns [r, g, b, height, rough?]
function paint(w, h, fn, strength = 3, withRough = false) {
  const c = makeCanvas(w, h), ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  const height = new Float32Array(w * h);
  const rc = withRough ? makeCanvas(w, h) : null, rctx = rc?.getContext('2d'), rimg = rctx?.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b, ht, rough] = fn(x, y), i = (y * w + x) * 4;
    d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = 255;
    height[y * w + x] = ht;
    if (rimg) { const v = clamp(rough * 255, 0, 255); rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = v; rimg.data[i + 3] = 255; }
  }
  ctx.putImageData(img, 0, 0);
  if (rimg) rctx.putImageData(rimg, 0, 0);
  return { map: toTexture(c), normalMap: toTexture(normalCanvas(height, w, h, strength), false), roughnessMap: rc ? toTexture(rc, false) : null, canvas: c };
}

const hash = (a, b = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return ((h ^ (h >>> 12)) >>> 0) / 4294967296; };

// Han-dynasty grey tomb bricks in running bond. 512 px = 2 m.
export const brickTextures = () => memo('brick', () => paint(512, 512, (x, y) => {
  const course = 32, len = 128, row = Math.floor(y / course), off = (row % 2) * 64;
  const bx = (x + off) % 512, col = Math.floor(bx / len), lx = bx % len, ly = y % course;
  const id = row * 8 + col, tone = 0.78 + hash(id) * 0.34, warm = hash(id, 7) * 14 - 5;
  const n = tileFbm(x / 32, y / 32, 16, 4, 3), big = tileFbm(x / 128, y / 128, 4, 3, 9);
  const edge = Math.min(lx, len - 1 - lx, ly, course - 1 - ly) - n * 2.4;
  const grain = (hash(x * 3 + 1, y * 7 + 3) - 0.5) * 16;
  if (edge < 2.2) {
    const v = 52 + n * 30 + grain * 0.5;
    return [v + 6, v + 6, v, 0.18 + n * 0.12];
  }
  const chip = hash(id, 11) > 0.72 && lx < 22 && ly < 12 ? 0.25 : 0;
  const stain = clamp((big - 0.45) * 2.2, 0, 1) * 34, drip = Math.pow(tileFbm(x / 8, y / 128, 64, 2, 5, 4), 3) * 40;
  const v = (78 + n * 52 + grain) * tone - stain - drip;
  const h = 0.72 + n * 0.22 - chip * (1 - n) + Math.min(edge, 6) * 0.012;
  return [v + warm, v + warm * 0.6 + 2, v - warm * 0.2 + 4, h];
}, 2.6));

// Large square floor slabs with cracks and damp patches. 512 px = 4 m.
export const slabTextures = () => memo('slab', () => {
  const crack = new Float32Array(512 * 512), rand = mulberry32(51);
  for (let k = 0; k < 26; k++) {
    let x = rand() * 512, y = rand() * 512, a = rand() * Math.PI * 2;
    for (let s = 0; s < 60; s++) {
      a += (rand() - 0.5) * 0.9; x += Math.cos(a) * 2; y += Math.sin(a) * 2;
      const i = ((Math.floor(y) % 512 + 512) % 512) * 512 + ((Math.floor(x) % 512 + 512) % 512);
      crack[i] = 1; crack[(i + 1) % crack.length] = Math.max(crack[(i + 1) % crack.length], 0.5);
    }
  }
  return paint(512, 512, (x, y) => {
    const s = 128, cx = Math.floor(x / s), cy = Math.floor(y / s), lx = x % s, ly = y % s;
    const id = cy * 4 + cx, tone = 0.8 + hash(id, 3) * 0.3;
    const n = tileFbm(x / 32, y / 32, 16, 4, 21), n2 = tileFbm(x / 64, y / 64, 8, 3, 33);
    const edge = Math.min(lx, s - 1 - lx, ly, s - 1 - ly) - n * 3;
    const wet = clamp((tileFbm(x / 128, y / 128, 4, 3, 77) - 0.56) * 5, 0, 1);
    const grain = (hash(x * 5, y * 11) - 0.5) * 18;
    if (edge < 2.5) { const v = 40 + n * 20; return [v, v + 2, v, 0.1, 1]; }
    const c = crack[y * 512 + x];
    const v = (74 + n * 46 + n2 * 20 + grain) * tone * (1 - wet * 0.25) - c * 30;
    return [v + 4, v + 5, v, 0.7 + n * 0.25 - c * 0.35 + Math.min(edge, 8) * 0.01, 0.92 - wet * 0.62];
  }, 2.4, true);
});

// Packed earth with small stones and clay strata. 512 px = 3 m.
export const earthTextures = () => memo('earth', () => {
  const pebbles = new Float32Array(512 * 512), tint = new Float32Array(512 * 512), rand = mulberry32(12);
  for (let k = 0; k < 1100; k++) {
    const px = rand() * 512, py = rand() * 512, r = 1.5 + rand() * rand() * rand() * 9, sq = 0.55 + rand() * 0.45, t = rand(), rot = rand() * Math.PI;
    const ca = Math.cos(rot), sa = Math.sin(rot);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
      const d = (u * u) / (r * r) + (v * v) / (r * r * sq * sq);
      if (d > 1) continue;
      const i = ((Math.floor(py + dy) + 512) % 512) * 512 + ((Math.floor(px + dx) + 512) % 512);
      pebbles[i] = Math.max(pebbles[i], Math.sqrt(1 - d)); tint[i] = t;
    }
  }
  return paint(512, 512, (x, y) => {
    const n = tileFbm(x / 16, y / 16, 32, 5, 41), n2 = tileFbm(x / 128, y / 64, 4, 3, 43, 8), fine = tileFbm(x / 4, y / 4, 128, 2, 47);
    const strata = Math.sin((y / 512) * Math.PI * 2 * 7 + n2 * 6) * 0.5 + 0.5;
    const grain = (hash(x * 13, y * 3) - 0.5) * 14, p = pebbles[y * 512 + x];
    let r = 58 + n * 42 + strata * 16 + grain + fine * 10, g = 49 + n * 33 + strata * 9 + grain * 0.9 + fine * 8, b = 40 + n * 24 + grain * 0.8 + fine * 6;
    if (p > 0) { const k = 0.7 + tint[y * 512 + x] * 0.55; const sh = 0.8 + p * 0.3; r = r * (1 - p * 0.8) + r * k * sh * p * 0.8; g = g * (1 - p * 0.8) + g * k * sh * p * 0.8; b = b * (1 - p * 0.8) + (b * k + 6) * sh * p * 0.8; }
    return [r, g, b, n * 0.7 + fine * 0.2 + p * 0.35];
  }, 3);
});

export const stoneTextures = () => memo('stone', () => paint(256, 256, (x, y) => {
  const n = tileFbm(x / 16, y / 16, 16, 5, 61), speck = hash(x * 7, y * 5) > 0.97 ? 25 : 0;
  const v = 88 + n * 70 + speck;
  return [v - 2, v + 2, v - 4, n];
}, 3));

export const lacquerTextures = () => memo('lacquer', () => paint(256, 256, (x, y) => {
  const n = tileFbm(x / 32, y / 16, 8, 4, 71, 16), grain = Math.sin((y / 256) * Math.PI * 28 + n * 18) * 0.5 + 0.5;
  const wear = clamp((tileFbm(x / 32, y / 32, 8, 4, 73) - 0.58) * 6, 0, 1);
  const r = 88 * (1 - wear) + 28 * wear + grain * 12, g = 22 * (1 - wear) + 18 * wear + grain * 5, b = 16 + grain * 4;
  return [r, g, b, grain * 0.3 - wear * 0.4, 0.45 + wear * 0.4];
}, 2, true));

export const woodTextures = () => memo('wood', () => paint(256, 256, (x, y) => {
  const n = tileFbm(x / 64, y / 8, 4, 4, 81, 32), grain = Math.sin((x / 256) * Math.PI * 10 + n * 20) * 0.5 + 0.5, rot = tileFbm(x / 16, y / 16, 16, 3, 83);
  const v = 44 + grain * 30 + rot * 20;
  return [v * 1.12, v * 0.86, v * 0.62, grain * 0.5 + rot * 0.4];
}, 3));

export const bronzeTextures = () => memo('bronze', () => paint(256, 256, (x, y) => {
  const n = tileFbm(x / 16, y / 16, 16, 5, 91), p = clamp((tileFbm(x / 32, y / 32, 8, 4, 93) - 0.46) * 4, 0, 1);
  const pit = hash(x * 3, y * 9) > 0.985 ? 0.3 : 0;
  const r = (96 + n * 50) * (1 - p) + (58 + n * 30) * p, g = (74 + n * 38) * (1 - p) + (108 + n * 40) * p, b = (42 + n * 20) * (1 - p) + (86 + n * 30) * p;
  return [r, g, b, n * 0.5 + p * 0.4 - pit, 0.35 + p * 0.55];
}, 3, true));

export const sandTextures = () => memo('sand', () => paint(256, 256, (x, y) => {
  const n = tileFbm(x / 8, y / 8, 32, 4, 101), ripple = Math.sin((y / 256) * Math.PI * 16 + tileFbm(x / 64, y / 64, 4, 2, 103) * 9) * 0.5 + 0.5;
  const grain = (hash(x, y) - 0.5) * 36;
  return [150 + n * 40 + grain, 124 + n * 32 + grain, 84 + n * 20 + grain * 0.8, ripple * 0.5 + n * 0.3];
}, 3));

export const boneTextures = () => memo('bone', () => paint(128, 128, (x, y) => {
  const n = tileFbm(x / 8, y / 8, 16, 4, 111), v = 150 + n * 70;
  return [v, v * 0.93, v * 0.78, n];
}, 2));

export const clothTextures = () => memo('cloth', () => paint(128, 128, (x, y) => {
  const weave = ((x % 4 < 2) ^ (y % 4 < 2)) ? 1 : 0.8, n = tileFbm(x / 16, y / 16, 8, 4, 121), rot = clamp((n - 0.55) * 4, 0, 1);
  const v = (60 + n * 50) * weave;
  return [v, v * 0.94, v * 0.82, weave * 0.2 + n * 0.3 - rot * 0.3];
}, 2));

export const skinTextures = () => memo('skin', () => paint(256, 256, (x, y) => {
  const n = tileFbm(x / 16, y / 16, 16, 5, 131), vein = Math.pow(1 - Math.abs(tileFbm(x / 32, y / 32, 8, 3, 133) - 0.5) * 2, 18);
  const mottled = tileFbm(x / 64, y / 64, 4, 3, 135);
  return [70 + n * 40 + mottled * 30 - vein * 20, 72 + n * 36 - vein * 30, 58 + n * 26 - vein * 10, n * 0.6 - vein * 0.3];
}, 3));

// Painted night sky with star charts and inked constellation lines. 1024 px = 16 m.
export const starTexture = () => memo('stars', () => {
  const S = 1024, c = makeCanvas(S), ctx = c.getContext('2d'), rand = mulberry32(88);
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = tileFbm(x / 128, y / 128, 8, 4, 141), i = (y * S + x) * 4, crack = hash(x >> 2, y >> 2) > 0.995 ? 30 : 0;
    img.data[i] = 14 + n * 22 + crack; img.data[i + 1] = 20 + n * 26 + crack; img.data[i + 2] = 38 + n * 40 + crack; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const stars = [];
  for (let i = 0; i < 180; i++) stars.push([rand() * S, rand() * S, 1 + rand() * rand() * 5]);
  ctx.strokeStyle = 'rgba(200,170,110,.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const a = stars[Math.floor(rand() * stars.length)];
    const near = stars.filter((s) => s !== a && Math.hypot(s[0] - a[0], s[1] - a[1]) < 150).slice(0, 2);
    for (const b of near) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  }
  for (const [x, y, r] of stars) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    g.addColorStop(0, 'rgba(255,236,190,1)'); g.addColorStop(0.35, 'rgba(230,200,140,.6)'); g.addColorStop(1, 'rgba(230,200,140,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(190,150,90,.4)'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(S / 2, S / 2, 440, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(S / 2, S / 2, 420, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(210,175,110,.55)'; ctx.font = 'bold 34px KaiTi, STKaiti, serif'; ctx.textAlign = 'center';
  const lodges = '角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸';
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    ctx.save(); ctx.translate(S / 2 + Math.cos(a) * 470, S / 2 + Math.sin(a) * 470); ctx.rotate(a + Math.PI / 2); ctx.fillText(lodges[i], 0, 12); ctx.restore();
  }
  return toTexture(c);
});

// Plaster background shared by all murals: cracked, water-stained, flaking.
function plaster(ctx, w, h, seed) {
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = tileFbm(x / 40, y / 40, 64, 4, seed), stain = tileFbm(x / 150, y / 150, 16, 3, seed + 1), i = (y * w + x) * 4;
    img.data[i] = 150 + n * 50 - stain * 40; img.data[i + 1] = 128 + n * 42 - stain * 40; img.data[i + 2] = 92 + n * 30 - stain * 30; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function flake(ctx, w, h, rand, amount = 16) {
  for (let i = 0; i < amount; i++) {
    const x = rand() * w, y = rand() * h, r = 8 + rand() * 40;
    ctx.fillStyle = `rgba(60,50,38,${0.35 + rand() * 0.4})`;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 2; a += 0.5) ctx.lineTo(x + Math.cos(a) * r * (0.5 + rand() * 0.6), y + Math.sin(a) * r * (0.5 + rand() * 0.6));
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(40,30,22,.5)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 10; i++) {
    let x = rand() * w, y = rand() * h; ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 12; s++) { x += (rand() - 0.5) * 40; y += rand() * 30; ctx.lineTo(x, y); }
    ctx.stroke();
  }
}

function figure(ctx, x, y, s, color, pose = 0) {
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.arc(x, y - 58 * s, 9 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 6 * s, y - 48 * s); ctx.lineTo(x + 8 * s, y - 48 * s); ctx.lineTo(x + 18 * s, y); ctx.lineTo(x - 16 * s, y); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x, y - 40 * s); ctx.lineTo(x + (pose ? 26 : 18) * s, y - (pose ? 52 : 26) * s); ctx.stroke();
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  for (let i = 0; i < 3; i++) { ctx.arc(x + i * 14 * s, y, 9 * s, Math.PI, Math.PI * 2.6); }
  ctx.stroke();
}

function inkText(ctx, text, x, y, size, color = 'rgba(40,24,18,.85)', vertical = true) {
  ctx.fillStyle = color; ctx.font = `${size}px KaiTi, STKaiti, "Kaiti SC", serif`; ctx.textAlign = 'center';
  if (vertical) [...text].forEach((ch, i) => ctx.fillText(ch, x, y + i * size * 1.1));
  else ctx.fillText(text, x, y);
}

// Mural kinds double as puzzle clues. 1024x512 canvases (4 m x 2 m panels).
export function muralTexture(kind) {
  return memo('mural-' + kind, () => {
    const w = 1024, h = 512, c = makeCanvas(w, h), ctx = c.getContext('2d'), rand = mulberry32(kind.length * 97 + kind.charCodeAt(0));
    plaster(ctx, w, h, 150 + kind.length);
    const red = 'rgba(150,40,26,.85)', black = 'rgba(30,22,18,.85)', ochre = 'rgba(170,110,40,.8)', green = 'rgba(50,90,70,.8)';
    ctx.strokeStyle = red; ctx.lineWidth = 6; ctx.strokeRect(20, 20, w - 40, h - 40); ctx.lineWidth = 2; ctx.strokeRect(34, 34, w - 68, h - 68);
    ctx.strokeStyle = ochre; ctx.lineWidth = 3;
    for (let i = 0; i < 10; i++) cloud(ctx, 60 + rand() * (w - 160), 60 + rand() * 80, 1 + rand());
    if (kind === 'procession') {
      for (let i = 0; i < 9; i++) figure(ctx, 110 + i * 95, 420, 1.3, i % 3 ? black : red, i === 4 ? 1 : 0);
      ctx.fillStyle = ochre; ctx.fillRect(420, 250, 180, 40); inkText(ctx, '葬我玄陵', 930, 90, 44);
    } else if (kind === 'beasts') {
      ctx.fillStyle = 'rgba(170,120,40,.9)'; ctx.beginPath(); ctx.moveTo(512, 170); ctx.lineTo(590, 260); ctx.lineTo(512, 350); ctx.lineTo(434, 260); ctx.closePath(); ctx.fill();
      const beast = (x, y, dir) => {
        ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.fillStyle = black;
        ctx.beginPath(); ctx.ellipse(0, 0, 60, 34, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(62, -26, 26, 20, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = black; ctx.lineWidth = 5;
        for (const o of [0, 14]) { ctx.beginPath(); ctx.moveTo(58 + o, -44); ctx.lineTo(50 + o, -90); ctx.lineTo(30 + o, -110); ctx.moveTo(52 + o, -70); ctx.lineTo(74 + o, -96); ctx.stroke(); }
        ctx.fillStyle = red; ctx.beginPath(); ctx.moveTo(86, -18); ctx.lineTo(120, 20); ctx.lineTo(84, -8); ctx.fill();
        for (const lx of [-40, -15, 20, 40]) ctx.fillRect(lx, 20, 8, 36);
        ctx.restore();
      };
      beast(200, 190, 1); beast(200, 380, 1); beast(824, 190, -1); beast(824, 380, -1);
      inkText(ctx, '四兽朝宗', 90, 110, 46, red); inkText(ctx, '其门乃开', 950, 110, 46, red);
    } else if (kind === 'crouch') {
      ctx.strokeStyle = black; ctx.lineWidth = 4;
      for (let i = 0; i < 7; i++) { const y = 200 + (i % 2) * 24; ctx.beginPath(); ctx.moveTo(120 + i * 110, y); ctx.lineTo(200 + i * 110, y); ctx.stroke(); ctx.beginPath(); ctx.moveTo(200 + i * 110, y); ctx.lineTo(186 + i * 110, y - 8); ctx.lineTo(186 + i * 110, y + 8); ctx.fill(); }
      figure(ctx, 260, 430, 1.2, red); figure(ctx, 520, 440, 0.8, black, 1); figure(ctx, 760, 430, 1.2, red);
      ctx.fillStyle = black; ctx.save(); ctx.translate(520, 436); ctx.fillRect(-40, -6, 80, 10); ctx.restore();
      inkText(ctx, '昂首者死', 90, 110, 44, red); inkText(ctx, '俯身者生', 950, 110, 44, red);
    } else if (kind === 'dipper') {
      const pts = [[250, 360], [330, 230], [480, 250], [560, 330], [680, 300], [790, 280], [900, 220]];
      const names = ['天枢', '天璇', '天玑', '天权', '玉衡', '开阳', '摇光'];
      ctx.strokeStyle = 'rgba(40,30,22,.7)'; ctx.lineWidth = 4; ctx.beginPath();
      [0, 1, 2, 3, 0].forEach((k, i) => (i ? ctx.lineTo(...pts[k]) : ctx.moveTo(...pts[k])));
      ctx.moveTo(...pts[3]); for (let k = 4; k < 7; k++) ctx.lineTo(...pts[k]); ctx.stroke();
      pts.forEach(([x, y], k) => {
        ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2);
        if (k === 3) { ctx.lineWidth = 5; ctx.strokeStyle = red; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 36, 0, Math.PI * 2); ctx.stroke(); }
        else { ctx.fillStyle = ochre; ctx.fill(); }
        inkText(ctx, names[k], x, y + 64, 28, black, false);
      });
      inkText(ctx, '七星疑冢', 90, 110, 46, red); inkText(ctx, '天权晦暗', 950, 100, 40, red); inkText(ctx, '是为真身', 900, 100, 40, red);
    } else if (kind === 'wuxing') {
      const els = ['木', '火', '土', '金', '水'], col = ['#3c6b3e', '#a3321f', '#8a6a2a', '#bba86a', '#26303f'];
      ctx.lineWidth = 5;
      els.forEach((e, i) => {
        const a = -Math.PI / 2 + (i / 5) * Math.PI * 2, x = 512 + Math.cos(a) * 170, y = 270 + Math.sin(a) * 170;
        const b = -Math.PI / 2 + ((i + 1) / 5) * Math.PI * 2, x2 = 512 + Math.cos(b) * 170, y2 = 270 + Math.sin(b) * 170;
        ctx.strokeStyle = 'rgba(40,30,22,.6)'; ctx.beginPath(); ctx.moveTo(x + (x2 - x) * 0.25, y + (y2 - y) * 0.25); ctx.lineTo(x + (x2 - x) * 0.75, y + (y2 - y) * 0.75); ctx.stroke();
        const ang = Math.atan2(y2 - y, x2 - x), tx = x + (x2 - x) * 0.75, ty = y + (y2 - y) * 0.75;
        ctx.fillStyle = 'rgba(40,30,22,.7)'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - Math.cos(ang - 0.4) * 22, ty - Math.sin(ang - 0.4) * 22); ctx.lineTo(tx - Math.cos(ang + 0.4) * 22, ty - Math.sin(ang + 0.4) * 22); ctx.fill();
        ctx.fillStyle = col[i]; ctx.beginPath(); ctx.arc(x, y, 50, 0, Math.PI * 2); ctx.fill();
        inkText(ctx, e, x, y + 22, 64, 'rgba(240,225,190,.95)', false);
      });
      ctx.fillStyle = red; ctx.beginPath(); ctx.arc(512, 100, 10, 0, Math.PI * 2); ctx.fill();
      inkText(ctx, '五行相生', 90, 110, 46, red); inkText(ctx, '始于东木', 950, 110, 46, red);
    } else if (kind === 'candle') {
      ctx.fillStyle = 'rgba(230,210,160,.9)'; ctx.fillRect(820, 330, 16, 60);
      ctx.fillStyle = 'rgba(220,120,40,.9)'; ctx.beginPath(); ctx.ellipse(828, 318, 8, 16, 0, 0, Math.PI * 2); ctx.fill();
      figure(ctx, 700, 430, 1.4, black, 1);
      ctx.strokeStyle = black; ctx.lineWidth = 3; ctx.strokeRect(200, 320, 300, 110);
      ctx.fillStyle = 'rgba(80,120,110,.5)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(250 + i * 50, 250 - i * 12, 20, 40, 0.3, 0, Math.PI * 2); ctx.fill(); }
      inkText(ctx, '人点烛', 90, 110, 46, red); inkText(ctx, '鬼吹灯', 950, 110, 46, red);
      inkText(ctx, '东南一角', 950, 300, 36, black);
    } else if (kind === 'lamp') {
      for (const x of [200, 400, 624, 824]) {
        ctx.fillStyle = black; ctx.fillRect(x - 10, 240, 20, 180); ctx.fillRect(x - 40, 230, 80, 16);
        ctx.fillStyle = 'rgba(80,190,160,.8)'; ctx.beginPath(); ctx.ellipse(x, 205, 16, 28, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(80,190,160,.5)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, 200); ctx.quadraticCurveTo((x + 512) / 2, 120, 512, 300); ctx.stroke();
      }
      figure(ctx, 512, 440, 2, red);
      inkText(ctx, '四灯不灭', 90, 110, 46, red); inkText(ctx, '其王不死', 950, 110, 46, red);
    }
    flake(ctx, w, h, rand, 14);
    return toTexture(c);
  });
}

// Small labelled plaques for coffins, levers and statues.
export function plaqueTexture(text, bg = '#2a211a', fg = '#c8a45e') {
  return memo('plaque-' + text + bg, () => {
    const c = makeCanvas(256, 128), ctx = c.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = fg; ctx.lineWidth = 6; ctx.strokeRect(8, 8, 240, 112);
    ctx.fillStyle = fg; ctx.font = 'bold 72px KaiTi, STKaiti, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 68);
    return toTexture(c, true, false);
  });
}

export const coffinHeadTexture = () => memo('coffin-head', () => {
  const c = makeCanvas(256, 256), ctx = c.getContext('2d');
  ctx.fillStyle = '#3d1510'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#a9843f'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(128, 128, 96, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#b8914a'; ctx.font = 'bold 130px KaiTi, STKaiti, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('壽', 128, 136);
  return toTexture(c, true, false);
});

export const talismanTexture = () => memo('talisman', () => {
  const c = makeCanvas(64, 192), ctx = c.getContext('2d'), rand = mulberry32(5);
  ctx.fillStyle = '#c9a846'; ctx.fillRect(0, 0, 64, 192);
  ctx.strokeStyle = '#9c2418'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(32, 12);
  for (let i = 0; i < 18; i++) ctx.lineTo(12 + rand() * 40, 16 + i * 9);
  ctx.stroke(); ctx.strokeRect(6, 6, 52, 180);
  return toTexture(c, true, false);
});

export const webTexture = () => memo('web', () => {
  const c = makeCanvas(256), ctx = c.getContext('2d');
  ctx.strokeStyle = 'rgba(220,220,210,.55)'; ctx.lineWidth = 1.2;
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 256, Math.sin(a) * 256); ctx.stroke(); }
  for (let r = 20; r < 256; r += 22) { ctx.beginPath(); for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2, rr = r + Math.sin(i * 3 + r) * 6; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.stroke(); }
  return toTexture(c, true, false);
});

// Soft round sprite used for dust, smoke, gas and glints.
export const softDot = () => memo('dot', () => {
  const c = makeCanvas(64), ctx = c.getContext('2d'), g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return toTexture(c, true, false);
});

export const smokeTexture = () => memo('smoke', () => {
  const S = 128, c = makeCanvas(S), ctx = c.getContext('2d'), img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const d = Math.hypot(x - S / 2, y - S / 2) / (S / 2), n = tileFbm(x / 16, y / 16, 8, 4, 171), a = clamp((1 - d) * 1.6 * n, 0, 1), i = (y * S + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = a * 255;
  }
  ctx.putImageData(img, 0, 0);
  return toTexture(c, true, false);
});

// Alpha map of hanging hair strands (white = opaque).
export const hairTexture = () => memo('hair', () => {
  const c = makeCanvas(128, 256), ctx = c.getContext('2d'), rand = mulberry32(77);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 140; i++) {
    let x = rand() * 128; const w = 0.6 + rand() * 1.6, end = 150 + rand() * 106;
    ctx.strokeStyle = `rgba(255,255,255,${0.55 + rand() * 0.45})`; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x, 0);
    for (let y = 0; y < end; y += 16) { x += (rand() - 0.5) * 3; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(0, 0, 128, 70);
  const t = toTexture(c, false, true);
  return t;
});
