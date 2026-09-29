// Deterministic random helpers so every level looks identical on every run.
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function rand() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

export function noise2(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash3(xi, yi, seed), b = hash3(xi + 1, yi, seed), c = hash3(xi, yi + 1, seed), d = hash3(xi + 1, yi + 1, seed);
  return lerp(lerp(a, b, xf), lerp(c, d, xf), yf);
}

export function noise3(x, y, z, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = smooth(x - xi), yf = smooth(y - yi), zf = smooth(z - zi);
  const s = seed * 31;
  const n = (i, j, k) => hash3(xi + i + s, yi + j, zi + k);
  return lerp(
    lerp(lerp(n(0, 0, 0), n(1, 0, 0), xf), lerp(n(0, 1, 0), n(1, 1, 0), xf), yf),
    lerp(lerp(n(0, 0, 1), n(1, 0, 1), xf), lerp(n(0, 1, 1), n(1, 1, 1), xf), yf),
    zf,
  );
}

export function fbm2(x, y, octaves = 4, seed = 0) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x * freq, y * freq, seed + i * 17) * amp;
    norm += amp; amp *= 0.5; freq *= 2;
  }
  return sum / norm;
}

// Tileable fbm on a torus-free lattice: wraps at `period` lattice units.
export function tileFbm(x, y, period, octaves = 4, seed = 0, periodY = period) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    const px = period * freq, py = periodY * freq, fx = x * freq, fy = y * freq;
    const xi = Math.floor(fx), yi = Math.floor(fy), xf = smooth(fx - xi), yf = smooth(fy - yi);
    const wx = (v) => ((v % px) + px) % px, wy = (v) => ((v % py) + py) % py;
    const h = (i, j) => hash3(wx(xi + i), wy(yi + j), seed + o * 17);
    sum += lerp(lerp(h(0, 0), h(1, 0), xf), lerp(h(0, 1), h(1, 1), xf), yf) * amp;
    norm += amp; amp *= 0.5; freq *= 2;
  }
  return sum / norm;
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
