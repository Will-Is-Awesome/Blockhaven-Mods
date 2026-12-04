// A tiny procedural painter for 32x32 mod textures, in the same style as the
// game's own atlas: tileable value noise mapped through muted color ramps,
// per-pixel grain, soft occlusion and color-matched outlines on sprites.
// No dependencies: PNGs are written with node:zlib.
import zlib from 'node:zlib';

export const N = 32;

// ---------- math ----------
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mul3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const add3 = (c, o) => [c[0] + o[0], c[1] + o[1], c[2] + o[2]];
const smooth = (t) => t * t * (3 - 2 * t);

export function hash3(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const wrapi = (a, m) => ((a % m) + m) % m;
export function vnoise(x, y, cx, cy, seed) {
  const u = (x / N) * cx, v = (y / N) * cy;
  const i = Math.floor(u), j = Math.floor(v);
  const fu = smooth(u - i), fv = smooth(v - j);
  const i0 = wrapi(i, cx), i1 = wrapi(i + 1, cx), j0 = wrapi(j, cy), j1 = wrapi(j + 1, cy);
  const a = hash3(i0, j0, seed), b = hash3(i1, j0, seed), c = hash3(i0, j1, seed), d = hash3(i1, j1, seed);
  return a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv;
}
export function fbm(x, y, cells, oct, seed, cellsY = cells) {
  let sum = 0, amp = 1, tot = 0, cx = cells, cy = cellsY;
  for (let o = 0; o < oct; o++) {
    sum += vnoise(x, y, Math.min(cx, N), Math.min(cy, N), seed + o * 131) * amp;
    tot += amp; amp *= 0.5; cx *= 2; cy *= 2;
  }
  return sum / tot;
}
export function ramp(stops, t) {
  t = clamp(t) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(t));
  return mix3(stops[i], stops[i + 1], t - i);
}
export function hex(h) {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
// A 5-stop ramp around a base color, darker to lighter.
export const tones = (base, spread = 0.35) => [-1, -0.5, 0, 0.5, 1].map((k) => {
  const c = typeof base === 'string' ? hex(base) : base;
  return k < 0 ? mul3(c, 1 + k * spread) : mix3(c, [255, 255, 255], k * spread * 0.7);
});

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const strHash = (s) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

// ---------- canvas ----------
export class Tex {
  constructor(name) {
    this.d = new Uint8ClampedArray(N * N * 4);
    this.seed = strHash(name) % 100000;
    this.rnd = mulberry32(strHash(name));
  }
  i(x, y) { return ((((Math.floor(y) % N) + N) % N) * N + (((Math.floor(x) % N) + N) % N)) * 4; }
  set(x, y, c, a = 255) { const i = this.i(x, y); const d = this.d; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a; }
  get(x, y) { const i = this.i(x, y); const d = this.d; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; }
  inb(x, y) { return x >= 0 && y >= 0 && x < N && y < N; }
  put(x, y, c, a = 255) { if (this.inb(x, y)) this.set(x, y, c, a); }
  scale(x, y, k) { const c = this.get(x, y); this.set(x, y, mul3(c, k), c[3]); }
  tint(x, y, c, t) { const o = this.get(x, y); this.set(x, y, mix3(o, c, t), o[3]); }
  ri(n) { return Math.floor(this.rnd() * n); }
  grain(c, v) {
    const r = this.rnd, o = (r() - 0.5) * v, k = v * 0.35;
    return [c[0] + o + (r() - 0.5) * k, c[1] + o + (r() - 0.5) * k, c[2] + o + (r() - 0.5) * k];
  }
  each(fn) { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) fn(x, y, x + 0.5, y + 0.5); }
  clear() { this.d.fill(0); }
  walk(x, y, len, dx, dy, fn) {
    for (let k = 0; k < len; k++) {
      fn(Math.round(x), Math.round(y), k);
      x += dx + (this.rnd() - 0.5) * 1.2; y += dy + (this.rnd() - 0.5) * 1.2;
    }
  }
  // Color-matched dark outline around opaque pixels (for sprites).
  outline(k = 0.38) {
    const solid = new Uint8Array(N * N);
    this.each((x, y) => { solid[y * N + x] = this.get(x, y)[3] > 0 ? 1 : 0; });
    this.each((x, y) => {
      if (solid[y * N + x]) return;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (this.inb(nx, ny) && solid[ny * N + nx]) { this.set(x, y, mul3(this.get(nx, ny), k)); return; }
      }
    });
  }
  // Shape painter: fn(px, py) -> color | null, then grain and outline.
  shape(fn, { grain = 4, outline = true } = {}) {
    this.each((x, y, px, py) => { const c = fn(px, py); if (c) this.set(x, y, this.grain(c, grain)); });
    if (outline) this.outline();
  }
  png() { return encodePng(N, N, this.d); }
}

export function voronoi(pts, x, y, sx = 1, sy = 1) {
  let d1 = 1e9, d2 = 1e9, best = 0;
  for (let i = 0; i < pts.length; i++) {
    let dx = Math.abs(x - pts[i].x), dy = Math.abs(y - pts[i].y);
    dx = Math.min(dx, N - dx) * sx; dy = Math.min(dy, N - dy) * sy;
    const dd = Math.hypot(dx, dy);
    if (dd < d1) { d2 = d1; d1 = dd; best = i; } else if (dd < d2) d2 = dd;
  }
  return [best, d1, d2];
}

// ---------- PNG ----------
const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
