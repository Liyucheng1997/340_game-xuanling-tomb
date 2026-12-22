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

// ---------------------------------------------------------------- Han tomb murals
// Mineral pigments on lime plaster: flat colour, ink contour, then centuries of damage.
const PIG = { red: '#7c2a1a', cin: '#a03a22', blk: '#1c1614', och: '#9a6a2c', grn: '#3f5f4c', blu: '#34505c', wht: '#cbbd9c', brn: '#54341f' };
function inkText(ctx, text, x, y, size, color = PIG.blk, vertical = true) {
  ctx.fillStyle = color; ctx.font = `${size}px KaiTi, STKaiti, "Kaiti SC", serif`; ctx.textAlign = 'center';
  if (vertical) [...text].forEach((ch, i) => ctx.fillText(ch, x, y + i * size * 1.1)); else ctx.fillText(text, x, y);
}
const path = (ctx, d, fill, line = PIG.blk, w = 3) => { const p = new Path2D(d); if (fill) { ctx.fillStyle = fill; ctx.fill(p); } if (line) { ctx.strokeStyle = line; ctx.lineWidth = w; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(p); } };
function scroll(ctx, x, y, s, color, flip = 1) { // 云气纹
  ctx.save(); ctx.translate(x, y); ctx.scale(s * flip, s);
  path(ctx, 'M-80 20 C-50 -10 -30 -14 -6 0 C10 9 24 4 24 -10 C24 -24 4 -26 2 -12 C0 0 14 2 14 -8 M-6 0 C20 26 54 18 60 -8 C64 -30 36 -36 34 -18 C33 -6 48 -6 48 -16 M24 -10 C40 -40 80 -40 96 -20 C110 -2 86 10 80 -4', null, color, 7);
  path(ctx, 'M-80 20 C-50 -10 -30 -14 -6 0 C20 26 54 18 60 -8', null, PIG.blk, 1.6); ctx.restore();
}
// Standing figure in profile, robe sweeping back; s = 1 → 260 px tall.
function person(ctx, x, y, s, robe, { flip = 1, face = true, hat = 'cap', arm = 'fold', trim = PIG.blk, prone = false } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * flip, s); if (prone) { ctx.translate(-90, -12); ctx.rotate(Math.PI / 2 - 0.12); ctx.scale(0.9, 0.9); }
  path(ctx, 'M-14 -196 C-40 -186 -46 -150 -42 -110 C-40 -70 -70 -30 -84 0 C-50 8 -20 4 10 4 C30 4 52 2 60 -4 C46 -40 36 -80 34 -120 C32 -160 26 -188 10 -196 Z', robe, PIG.blk, 4);
  path(ctx, 'M-84 0 C-50 8 -20 4 10 4 C30 4 52 2 60 -4 L56 -20 C30 -12 -30 -10 -74 -18 Z', trim, null); path(ctx, 'M-4 -196 C8 -170 14 -140 4 -112 M-42 -112 C-20 -104 14 -104 34 -116 M-30 -96 C-36 -60 -48 -30 -58 -12 M-8 -98 C-8 -60 -14 -30 -18 -8 M16 -100 C22 -60 28 -30 34 -10', null, PIG.blk, 2.6); path(ctx, 'M-42 -116 C-20 -106 14 -106 35 -120 L35 -110 C14 -96 -20 -96 -42 -104 Z', PIG.cin, PIG.blk, 2);
  if (arm === 'fold') path(ctx, 'M-22 -180 C-30 -150 0 -132 44 -140 C62 -142 66 -120 58 -96 C46 -84 30 -100 18 -112 C-10 -116 -34 -140 -22 -180 Z', robe, PIG.blk, 3.4);
  else if (arm === 'up') path(ctx, 'M-14 -184 C10 -176 40 -190 72 -222 C84 -230 92 -216 86 -206 C70 -176 50 -150 20 -146 C0 -146 -16 -160 -14 -184 Z', robe, PIG.blk, 3.4);
  else if (arm === 'hold') { path(ctx, 'M-22 -180 C-20 -156 20 -150 58 -160 C70 -160 70 -136 56 -132 C20 -124 -20 -130 -22 -180 Z', robe, PIG.blk, 3.4); path(ctx, 'M60 -40 L60 -330', null, PIG.brn, 7); path(ctx, 'M60 -330 C100 -336 110 -300 104 -262 C92 -276 74 -270 60 -262 Z', PIG.cin, PIG.blk, 3); }
  path(ctx, 'M-10 -196 L-8 -210 L10 -210 L10 -196 Z', PIG.wht, null); path(ctx, 'M-18 -232 C-20 -256 18 -260 20 -238 C21 -230 27 -226 22 -222 C22 -210 10 -204 -2 -206 C-14 -208 -18 -220 -18 -232 Z', PIG.wht, PIG.blk, 2.8);
  if (face) path(ctx, 'M6 -236 C10 -239 15 -238 17 -235 M8 -231 L14 -230 M12 -215 L19 -216', null, PIG.blk, 2.2);
  if (hat === 'cap') path(ctx, 'M-22 -236 C-24 -262 20 -268 22 -244 L4 -246 C-4 -240 -10 -232 -14 -220 C-22 -222 -22 -230 -22 -236 Z', PIG.blk, null); else if (hat === 'tall') { path(ctx, 'M-22 -236 C-24 -258 20 -262 22 -244 L4 -246 C-4 -240 -10 -232 -14 -220 Z', PIG.blk, null); path(ctx, 'M-20 -250 L-26 -296 L16 -290 L20 -248 Z', PIG.brn, PIG.blk, 3); } else if (hat === 'bun') { path(ctx, 'M-22 -230 C-26 -262 20 -268 21 -244 C6 -250 -4 -240 -10 -214 C-30 -206 -36 -216 -22 -230 Z', PIG.blk, null); }
  ctx.restore();
}
function horse(ctx, x, y, s, c) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  path(ctx, 'M-90 -100 C-60 -124 20 -116 48 -124 C64 -150 78 -180 100 -194 L104 -208 L112 -194 C130 -184 146 -164 148 -154 C146 -144 130 -144 118 -152 C106 -140 98 -116 88 -92 C84 -76 84 -70 92 -58 C104 -44 112 -34 108 -26 L98 -30 C92 -42 74 -54 68 -70 C40 -60 -20 -60 -48 -68 C-56 -44 -58 -24 -52 0 L-68 0 C-74 -30 -80 -50 -86 -62 C-96 -40 -100 -20 -94 0 L-110 0 C-118 -40 -112 -80 -90 -100 Z', c, PIG.blk, 4);
  path(ctx, 'M66 -68 C60 -40 62 -20 66 0 L52 0 C46 -24 46 -46 50 -64 Z', c, PIG.blk, 4); path(ctx, 'M-92 -98 C-120 -100 -136 -70 -130 -34 C-118 -46 -112 -64 -100 -72 Z', PIG.blk, null); path(ctx, 'M52 -126 C64 -156 80 -184 100 -196 C84 -196 60 -176 46 -136 Z', PIG.blk, null); path(ctx, 'M88 -92 L70 -68 M52 -122 C40 -100 44 -80 60 -66 M118 -152 L98 -168', null, PIG.cin, 5); ctx.fillStyle = PIG.blk; ctx.beginPath(); ctx.arc(120, -172, 4, 0, 7); ctx.fill(); ctx.restore();
}
function antlerBeast(ctx, x, y, s, flip, c) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * flip, s);
  path(ctx, 'M-92 6 C-112 -40 -84 -92 -30 -96 C-6 -98 14 -108 26 -122 C38 -152 74 -164 100 -148 C124 -136 132 -112 118 -98 L88 -92 L112 -82 C104 -66 78 -64 62 -70 C58 -40 70 -20 74 8 L48 8 C44 -14 36 -28 28 -36 C10 -26 -20 -26 -40 -34 C-48 -18 -46 -4 -40 8 Z', c, PIG.blk, 4);
  path(ctx, 'M54 -150 C40 -196 6 -204 -6 -236 M34 -184 C50 -200 52 -220 46 -240 M8 -210 C-10 -206 -26 -214 -34 -226 M76 -156 C78 -196 108 -204 116 -240 M86 -186 C74 -204 78 -222 88 -236 M106 -214 C124 -212 134 -222 140 -234', null, PIG.grn, 9); path(ctx, 'M96 -90 C112 -74 116 -44 104 -22 C98 -40 92 -60 80 -84 Z', PIG.cin, PIG.blk, 3);
  ctx.fillStyle = PIG.wht; ctx.beginPath(); ctx.arc(84, -124, 11, 0, 7); ctx.fill(); ctx.fillStyle = PIG.blk; ctx.beginPath(); ctx.arc(87, -123, 5, 0, 7); ctx.fill(); path(ctx, 'M-92 6 C-130 0 -140 -40 -118 -66 M-70 -70 C-50 -50 -50 -30 -62 -14 M-34 -84 C-16 -70 -16 -50 -26 -36 M8 -92 C20 -78 18 -60 8 -46', null, PIG.blk, 3.4); ctx.restore();
}

// Mural kinds double as puzzle clues. 2048x1024 canvases (4 m x 2 m panels).
export function muralTexture(kind) {
  return memo('mural-' + kind, () => {
    const W = 2048, H = 1024, c = makeCanvas(W, H), ctx = c.getContext('2d', { willReadFrequently: true }), rand = mulberry32(kind.length * 97 + kind.charCodeAt(0)); ctx.fillStyle = '#a8946c'; ctx.fillRect(0, 0, W, H);
    // Border: saw-teeth, lozenges, red fillets.
    ctx.fillStyle = PIG.red; ctx.fillRect(0, 0, W, 76); ctx.fillRect(0, H - 76, W, 76); ctx.fillRect(0, 0, 44, H); ctx.fillRect(W - 44, 0, 44, H);
    for (let x = 0; x < W; x += 64) { ctx.fillStyle = PIG.blk; for (const [y, d] of [[70, -1], [H - 70, 1]]) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 32, y + d * 34); ctx.lineTo(x + 64, y); ctx.fill(); } ctx.fillStyle = PIG.och; for (const y of [20, H - 20]) { ctx.beginPath(); ctx.moveTo(x + 32, y - 12); ctx.lineTo(x + 50, y); ctx.lineTo(x + 32, y + 12); ctx.lineTo(x + 14, y); ctx.fill(); } }
    ctx.strokeStyle = PIG.blk; ctx.lineWidth = 5; ctx.strokeRect(46, 78, W - 92, H - 156);
    const clouds = (n, y0 = 130, y1 = 260) => { for (let i = 0; i < n; i++) scroll(ctx, 200 + (i + 0.5) / n * (W - 400) + (rand() - 0.5) * 90, y0 + rand() * (y1 - y0), 0.8 + rand() * 0.6, [PIG.grn, PIG.blu, PIG.cin, PIG.och][i % 4], rand() < 0.5 ? 1 : -1); };
    const T2 = (a, b) => { ctx.fillStyle = '#b8a47a'; ctx.fillRect(70, 110, 116, 60 + a.length * 98); ctx.fillRect(W - 186, 110, 116, 60 + b.length * 98); ctx.strokeStyle = PIG.red; ctx.lineWidth = 5; ctx.strokeRect(70, 110, 116, 60 + a.length * 98); ctx.strokeRect(W - 186, 110, 116, 60 + b.length * 98); inkText(ctx, a, 128, 218, 84, PIG.red); inkText(ctx, b, W - 128, 218, 84, PIG.red); };
    const ground = (y) => { ctx.fillStyle = PIG.brn; ctx.fillRect(48, y, W - 96, 7); for (let i = 0; i < 26; i++) scroll(ctx, 90 + i * 76, y + 42, 0.32, i % 2 ? PIG.grn : PIG.och, i % 2 ? 1 : -1); };
    if (kind === 'procession') {
      clouds(9); ground(880); horse(ctx, 640, 880, 1.25, PIG.brn); horse(ctx, 400, 880, 1.25, PIG.red); const robes = [PIG.red, PIG.blk, PIG.grn, PIG.och, PIG.blu];
      ctx.fillStyle = PIG.och; ctx.strokeStyle = PIG.blk; ctx.lineWidth = 5; path(ctx, 'M930 700 L1330 700 L1350 640 L910 640 Z', PIG.red, PIG.blk, 5); path(ctx, 'M900 640 C1000 560 1260 560 1360 640 Z', PIG.blk, PIG.och, 5); for (let i = 0; i < 9; i++) path(ctx, `M${930 + i * 46} 645 L${930 + i * 46} 698`, null, PIG.och, 3);
      for (let i = 0; i < 6; i++) person(ctx, 900 + i * 98, 880, 1.05, robes[i % 5], { arm: i % 2 ? 'up' : 'fold', hat: 'cap' }); for (let i = 0; i < 3; i++) person(ctx, 210 - i * 8 + i * 0, 880 - i * 0, 0.01, PIG.red);
      person(ctx, 1480, 880, 1.15, PIG.red, { arm: 'hold', hat: 'tall' }); person(ctx, 1630, 880, 1.15, PIG.blk, { arm: 'hold', hat: 'tall' });
      person(ctx, 1810, 880, 1.45, PIG.wht, { face: false, hat: 'none', trim: PIG.wht }); inkText(ctx, '葬我玄陵', 128, 210, 84, PIG.red); // the leader has no face
    } else if (kind === 'beasts') {
      clouds(5, 120, 180); path(ctx, 'M1024 330 L1190 520 L1024 710 L858 520 Z', PIG.och, PIG.blk, 8); path(ctx, 'M1024 400 L1128 520 L1024 640 L920 520 Z', PIG.red, PIG.blk, 6); path(ctx, 'M1024 400 L1024 640', null, PIG.blk, 7);
      antlerBeast(ctx, 480, 470, 1.25, 1, PIG.red); antlerBeast(ctx, 480, 850, 1.25, 1, PIG.blu); antlerBeast(ctx, 1568, 470, 1.25, -1, PIG.grn); antlerBeast(ctx, 1568, 850, 1.25, -1, PIG.brn); T2('四兽朝宗', '其门乃开');
    } else if (kind === 'crouch') {
      clouds(4, 120, 160); ground(880); for (let i = 0; i < 9; i++) { const y = 420 + (i % 3) * 64, x = 260 + i * 165; path(ctx, `M${x} ${y} L${x + 150} ${y}`, null, PIG.brn, 6); path(ctx, `M${x + 175} ${y} L${x + 140} ${y - 13} L${x + 140} ${y + 13} Z`, PIG.blk, null); path(ctx, `M${x} ${y} l-22 -13 M${x + 12} ${y} l-22 -13 M${x} ${y} l-22 13 M${x + 12} ${y} l-22 13`, null, PIG.cin, 4); }
      for (const x of [480, 1560]) { person(ctx, x, 880, 1.7, PIG.red, { arm: 'up' }); path(ctx, `M${x - 60} 600 L${x + 30} 616`, null, PIG.blk, 7); path(ctx, `M${x + 4} 612 C${x + 20} 680 ${x + 8} 760 ${x + 26} 820`, null, PIG.cin, 10); } person(ctx, 1080, 880, 1.35, PIG.grn, { prone: true }); T2('昂首者死', '俯身者生');
    } else if (kind === 'dipper') {
      ctx.fillStyle = 'rgba(24,30,40,.82)'; ctx.fillRect(210, 100, W - 420, H - 200); for (let i = 0; i < 120; i++) { ctx.fillStyle = `rgba(203,189,156,${0.2 + rand() * 0.6})`; ctx.beginPath(); ctx.arc(230 + rand() * (W - 460), 120 + rand() * (H - 240), 1.5 + rand() * 4, 0, 7); ctx.fill(); }
      for (let i = 0; i < 6; i++) scroll(ctx, 380 + i * 250, 180 + (i % 2) * 640, 0.9, i % 2 ? PIG.blu : PIG.grn, i % 2 ? 1 : -1);
      const pts = [[500, 700], [660, 450], [940, 490], [1090, 650], [1310, 590], [1520, 540], [1730, 420]], names = ['天枢', '天璇', '天玑', '天权', '玉衡', '开阳', '摇光'];
      ctx.strokeStyle = PIG.wht; ctx.lineWidth = 6; ctx.beginPath(); [0, 1, 2, 3, 0].forEach((k, i) => (i ? ctx.lineTo(...pts[k]) : ctx.moveTo(...pts[k]))); ctx.moveTo(...pts[3]); for (let k = 4; k < 7; k++) ctx.lineTo(...pts[k]); ctx.stroke();
      pts.forEach(([x, y], k) => { ctx.beginPath(); ctx.arc(x, y, 36, 0, 7); if (k === 3) { ctx.fillStyle = '#10141c'; ctx.fill(); ctx.lineWidth = 9; ctx.strokeStyle = PIG.cin; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 62, 0, 7); ctx.stroke(); } else { ctx.fillStyle = PIG.och; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = PIG.wht; ctx.stroke(); } inkText(ctx, names[k], x, y + 118, 52, PIG.wht, false); });
      T2('七星疑冢', '天权晦暗'); ctx.fillStyle = '#b8a47a'; ctx.fillRect(W - 186, 590, 116, 340); inkText(ctx, '是为真身', W - 128, 670, 70, PIG.red);
    } else if (kind === 'wuxing') {
      clouds(6, 130, 200); const els = ['木', '火', '土', '金', '水'], col = [PIG.grn, PIG.cin, PIG.och, '#a89c74', '#23303a'], P = (i, r) => { const a = -Math.PI / 2 + (i / 5) * Math.PI * 2; return [1024 + Math.cos(a) * r * 1.15, 540 + Math.sin(a) * r]; };
      els.forEach((e, i) => { const [x, y] = P(i, 310), [x2, y2] = P(i + 1, 310), ang = Math.atan2(y2 - y, x2 - x), a = [x + (x2 - x) * 0.3, y + (y2 - y) * 0.3], b = [x + (x2 - x) * 0.7, y + (y2 - y) * 0.7]; path(ctx, `M${a[0]} ${a[1]} L${b[0]} ${b[1]}`, null, PIG.blk, 12); path(ctx, `M${b[0] + Math.cos(ang) * 34} ${b[1] + Math.sin(ang) * 34} L${b[0] - Math.sin(ang) * 26} ${b[1] + Math.cos(ang) * 26} L${b[0] + Math.sin(ang) * 26} ${b[1] - Math.cos(ang) * 26} Z`, PIG.blk, null); });
      els.forEach((e, i) => { const [x, y] = P(i, 310); ctx.fillStyle = col[i]; ctx.beginPath(); ctx.arc(x, y, 92, 0, 7); ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = PIG.blk; ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 104, 0, 7); ctx.stroke(); inkText(ctx, e, x, y + 42, 120, PIG.wht, false); }); antlerBeast(ctx, 1024, 620, 0.9, 1, PIG.red); T2('五行相生', '始于东木');
    } else if (kind === 'candle') {
      clouds(4, 120, 170); ground(880); path(ctx, 'M380 880 L380 700 L920 700 L920 880 Z', PIG.red, PIG.blk, 7); path(ctx, 'M340 640 C480 520 820 560 960 690 L920 720 C780 620 520 600 370 690 Z', PIG.blk, PIG.och, 6);
      for (let i = 0; i < 5; i++) path(ctx, `M${460 + i * 95} 700 C${430 + i * 95} 600 ${520 + i * 95} 560 ${470 + i * 100} ${430 - i * 16} C${450 + i * 100} 520 ${430 + i * 95} 600 ${490 + i * 95} 700 Z`, 'rgba(63,95,76,.75)', PIG.blk, 3); person(ctx, 1420, 880, 1.75, PIG.blk, { arm: 'up', hat: 'cap' });
      path(ctx, 'M1696 880 L1696 760 L1724 760 L1724 880 Z', PIG.wht, PIG.blk, 5); path(ctx, 'M1710 752 C1680 720 1704 690 1710 660 C1718 690 1742 720 1710 752 Z', PIG.cin, PIG.och, 5); T2('人点烛', '鬼吹灯'); ctx.fillStyle = '#b8a47a'; ctx.fillRect(W - 176, 530, 96, 300); inkText(ctx, '东南一角', W - 128, 600, 60, PIG.blk);
    } else if (kind === 'lamp') {
      ground(880); for (const x of [380, 700, 1348, 1668]) { path(ctx, `M${x - 50} 880 L${x + 50} 880 L${x + 14} 820 L${x + 14} 480 L${x + 74} 450 L${x - 74} 450 L${x - 14} 480 L${x - 14} 820 Z`, PIG.brn, PIG.blk, 5); path(ctx, `M${x} 440 C${x - 46} 390 ${x - 8} 350 ${x} 300 C${x + 12} 350 ${x + 46} 390 ${x} 440 Z`, '#5f9c84', PIG.blk, 4); path(ctx, `M${x} 330 Q${(x + 1024) / 2} 130 1024 ${430}`, null, '#5f9c84', 6); }
      person(ctx, 1024, 880, 2.15, PIG.cin, { face: false, hat: 'tall', arm: 'fold' }); path(ctx, 'M1000 250 C960 190 930 190 920 140 M960 200 C940 210 920 200 910 190 M1050 250 C1090 190 1120 190 1130 140 M1090 200 C1110 210 1130 200 1140 190', null, PIG.blk, 11); T2('四灯不灭', '其王不死');
    }
    // Clue areas never flake away completely.
    const keep = { wuxing: [[1024, 230, 170], [1363, 444, 160], [1234, 790, 160], [814, 790, 160], [685, 444, 160]], dipper: [[500, 720, 120], [660, 480, 120], [940, 520, 130], [1090, 680, 150], [1310, 620, 120], [1520, 570, 120], [1730, 450, 120]], beasts: [[1024, 520, 230], [480, 420, 230], [480, 800, 230], [1568, 420, 230], [1568, 800, 230]], crouch: [[1080, 850, 260], [480, 640, 230], [1560, 640, 230]], candle: [[1710, 760, 160], [1420, 650, 240]], lamp: [[1024, 520, 330]], procession: [[1800, 640, 300], [1480, 640, 200]] }[kind] || []; keep.push([128, 360, 270], [W - 128, 360, 270], [W - 128, 760, 200]);
    // Damage: fading, soot, water runs, flaking down to stone. Alpha carries relief for the shader.
    const img = ctx.getImageData(0, 0, W, H), d = img.data, S = 4, gw = W / S, gh = H / S, f1 = new Float32Array(gw * gh), f2 = new Float32Array(gw * gh); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { f1[y * gw + x] = tileFbm(x / 40, y / 40, 64, 6, 211 + kind.length); f2[y * gw + x] = tileFbm(x / 14, y / 90, 64, 4, 223); }
    const guard = (x, y) => { let v = 0; for (const [a, b, r] of keep) { const q = 1 - Math.hypot(x - a, y - b) / r; if (q > v) v = q; } return Math.min(1, v * 2.5); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4, gx = Math.min(gw - 2, x / S), gy = Math.min(gh - 2, y / S), xi = gx | 0, yi = gy | 0, fx = gx - xi, fy = gy - yi, k = yi * gw + xi, L = (a) => (a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fy) + (a[k + gw] * (1 - fx) + a[k + gw + 1] * fx) * fy;
      const n = L(f1), run = L(f2), g = hash(x, y) * 0.14 + 0.93, m = n + (hash(x >> 1, y >> 1) - 0.5) * 0.05 - 0.02 - guard(x, y) * 0.13, flake = clamp((m - 0.615) * 34, 0, 1), rim = clamp(1 - Math.abs(m - 0.612) * 90, 0, 1), fade = clamp(0.24 + (n - 0.42) * 1.7, 0.08, 0.72), dirt = clamp((run - 0.5) * 2.2, 0, 1) * 0.55 + clamp((y / H - 0.72) * 1.6, 0, 1) * 0.4;
      const pl = [150, 132, 98], st = [66, 60, 50]; for (let q = 0; q < 3; q++) { let v = d[i + q]; v += (pl[q] - v) * fade; v *= g * (1 - dirt * 0.65); v += (st[q] * (0.7 + n * 0.6) - v) * flake; v += rim * 26; d[i + q] = clamp(v * 0.86, 0, 255); } d[i + 3] = 255 - flake * 46;
    }
    ctx.putImageData(img, 0, 0); ctx.globalCompositeOperation = 'source-atop'; ctx.strokeStyle = 'rgba(22,16,12,.75)';
    for (let i = 0; i < 16; i++) { let x = rand() * W, y = rand() * H, a = rand() * 6.28; ctx.lineWidth = 1 + rand() * 2.4; ctx.beginPath(); ctx.moveTo(x, y); for (let s = 0; s < 36; s++) { a += (rand() - 0.5) * 1.1; x += Math.cos(a) * 16; y += Math.sin(a) * 16; ctx.lineTo(x, y); } ctx.stroke(); }
    return toTexture(c, true, false);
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
  const W = 128, H = 384, c = makeCanvas(W, H), ctx = c.getContext('2d'); ctx.fillStyle = '#8d7434'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = ctx.fillStyle = '#7a1a10'; ctx.lineCap = ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeRect(9, 9, W - 18, H - 18);
  for (const x of [40, 64, 88]) { ctx.beginPath(); ctx.arc(x, 28, 5, 0, 7); ctx.fill(); } ctx.font = 'bold 46px KaiTi, STKaiti, serif'; ctx.fillText('敕', 64, 84); ctx.fillText('令', 64, 132);
  const P = (d, w) => { ctx.lineWidth = w; ctx.stroke(new Path2D(d)); };
  P('M26 152 H102 M30 152 C22 190 24 214 34 236 M98 152 C106 190 104 214 94 236', 5); P('M42 170 H86 V190 H42 Z M42 204 H86 M64 160 V222', 4); P('M64 222 C30 236 98 250 64 264 C28 278 100 292 64 306 C34 318 92 330 64 350', 6); P('M34 240 C20 268 26 300 44 322 M94 240 C108 268 102 300 84 322 M44 322 L30 346 M84 322 L98 346', 4);
  const img = ctx.getImageData(0, 0, W, H), d = img.data; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, n = tileFbm(x / 14, y / 14, 32, 5, 77), e = Math.min(x, y, W - x, H - y), k = (0.62 + n * 0.75) * (0.55 + 0.45 * Math.min(1, e / 16)) * (0.95 + hash(x, y) * 0.1), st = clamp((n - 0.56) * 6, 0, 1) * 0.6; for (let q = 0; q < 3; q++) d[i + q] = clamp(d[i + q] * k * (1 - st) + [46, 30, 18][q] * st, 0, 255); }
  ctx.putImageData(img, 0, 0); return toTexture(c, true, false);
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

// Flashlight cookie: hot centre, reflector rings, a smudge and a dark filament shadow.
export const lampCookie = () => memo('cookie', () => {
  const S = 512, c = makeCanvas(S), ctx = c.getContext('2d'), img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x - S / 2) / (S / 2), v = (y - S / 2) / (S / 2), r = Math.hypot(u, v), a = Math.atan2(v, u), i = (y * S + x) * 4;
    let k = Math.exp(-r * r * 7) * 0.40 + 0.52 * (1 - Math.pow(Math.min(1, r), 3));
    k += 0.10 * Math.exp(-((r - 0.62) ** 2) * 260) + 0.05 * Math.exp(-((r - 0.34) ** 2) * 700) - 0.05 * Math.exp(-((r - 0.48) ** 2) * 500);
    k *= 0.93 + 0.1 * tileFbm((a + Math.PI) * 4, r * 4, 25, 3, 7) + 0.10 * (tileFbm(x / 60, y / 60, 9, 3, 11) - 0.5);
    k *= clamp((0.985 - r) * 16, 0, 1);
    img.data[i] = clamp(k * 250, 0, 255); img.data[i + 1] = clamp(k * (244 - r * 14), 0, 255); img.data[i + 2] = clamp(k * (232 - r * 40), 0, 255); img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); const t = toTexture(c, true, false); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t;
});

// Falling-sand alpha: fine vertical streaks, soft at both edges.
export const sandStreaks = () => memo('sandstreak', () => {
  const W = 128, H = 256, c = makeCanvas(W, H), ctx = c.getContext('2d'), img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, n = tileFbm(x / 3, y / 64, 43, 3, 7, 4), g = hash(x, y), v = clamp((n - 0.36) * 2.6 + (g - 0.5) * 0.7, 0, 1); img.data[i] = img.data[i + 1] = img.data[i + 2] = v * 255; img.data[i + 3] = 255; }
  ctx.putImageData(img, 0, 0); return toTexture(c, false, true);
});
