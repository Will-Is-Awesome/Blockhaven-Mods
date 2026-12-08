// Reusable material painters built on paint.mjs. Each takes a Tex and paints
// the whole 32x32 tile.
import { N, clamp, mix3, mul3, add3, fbm, vnoise, ramp, voronoi, tones, hex } from './paint.mjs';

export const PAL = {
  stone: [[82, 82, 84], [102, 101, 100], [120, 118, 115], [138, 136, 132], [156, 153, 148]],
  dirt: [[62, 46, 35], [86, 64, 47], [108, 82, 60], [128, 100, 74], [146, 118, 88]],
  grass: [[48, 70, 34], [64, 88, 41], [80, 106, 48], [98, 124, 58], [122, 144, 74]],
  sand: [[170, 152, 112], [188, 170, 128], [202, 186, 144], [214, 200, 160], [226, 214, 178]],
  planks: [[104, 74, 46], [128, 94, 59], [150, 114, 74], [170, 134, 90], [186, 152, 106]],
  handle: [[70, 48, 30], [98, 70, 44], [126, 94, 60], [152, 118, 80]],
  wood: [[96, 68, 40], [124, 90, 56], [152, 116, 76], [178, 142, 98]],
  leaf: [[36, 62, 28], [50, 82, 35], [66, 102, 42], [86, 124, 54], [108, 144, 68]],
  bone: [[156, 142, 116], [182, 168, 142], [204, 192, 168], [222, 212, 192]],
  cloth: [[150, 138, 116], [178, 166, 142], [204, 194, 172], [226, 218, 200]],
  // metals
  copper: [[92, 46, 28], [138, 72, 44], [176, 104, 66], [204, 140, 96], [228, 184, 146]],
  tin: [[84, 90, 96], [118, 124, 128], [152, 156, 158], [184, 188, 188], [214, 216, 214]],
  zinc: [[78, 88, 92], [108, 120, 122], [138, 150, 150], [168, 178, 176], [200, 208, 204]],
  silver: [[96, 100, 110], [140, 144, 154], [182, 186, 194], [214, 218, 224], [240, 242, 246]],
  bronze: [[86, 56, 26], [128, 88, 42], [166, 122, 62], [196, 156, 90], [224, 194, 136]],
  brass: [[96, 74, 24], [144, 114, 38], [186, 154, 62], [214, 188, 96], [238, 222, 152]],
  sky: [[34, 86, 98], [56, 128, 140], [92, 172, 180], [150, 214, 216], [212, 244, 242]],
  lumina: [[52, 40, 96], [86, 64, 150], [130, 104, 204], [180, 160, 236], [228, 218, 252]],
  coal: [[16, 16, 18], [28, 28, 30], [44, 44, 47], [70, 70, 75]],
};

// ---------- surfaces ----------
export function stone(t, pal = PAL.stone, { cracks = 4, strata = 0.035, tint = [14, 4, -10] } = {}) {
  const s = t.seed;
  t.each((x, y, px, py) => {
    let f = fbm(px, py, 3, 4, s) * 0.55 + fbm(px, py, 8, 2, s + 5) * 0.25 + t.rnd() * 0.2;
    f += Math.sin((py + fbm(px, py, 4, 2, s + 9) * 12) * 0.55) * strata;
    let c = ramp(pal, f * 1.15 - 0.08);
    const k = fbm(px, py, 2, 2, s + 3) - 0.5;
    c = add3(c, [k * tint[0], k * tint[1], k * tint[2]]);
    t.set(x, y, t.grain(c, 5));
  });
  for (let k = 0; k < cracks; k++) {
    const dx = t.rnd() < 0.5 ? 1 : -1;
    t.walk(t.ri(N), t.ri(N), 5 + t.ri(9), dx * 0.8, 0.45, (x, y) => { t.scale(x, y, 0.74); t.scale(x, y + 1, 1.07); });
  }
}

export function soil(t, pal = PAL.dirt) {
  const s = t.seed;
  t.each((x, y, px, py) => {
    const f = fbm(px, py, 4, 3, s) * 0.6 + fbm(px, py, 16, 1, s + 7) * 0.15 + t.rnd() * 0.25;
    t.set(x, y, t.grain(ramp(pal, f * 1.05 - 0.05), 6));
  });
  for (let k = 0; k < 40; k++) t.scale(t.ri(N), t.ri(N), 0.8);
}

export function grainy(t, pal, { ripple = 0.05, grain = 0.55 } = {}) {
  const s = t.seed;
  t.each((x, y, px, py) => {
    const r = Math.sin(py * 0.9 + fbm(px, py, 2, 2, s) * 9) * ripple;
    t.set(x, y, t.grain(ramp(pal, fbm(px, py, 4, 2, s + 1) * (0.9 - grain) + t.rnd() * grain + r), 5));
  });
}

// Metal nuggets embedded in stone.
export function metalOre(t, metal, { n = 5, base = PAL.stone } = {}) {
  stone(t, base);
  for (let k = 0; k < n; k++) {
    const cx = 4 + t.ri(24), cy = 4 + t.ri(24);
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y < 14) t.scale(cx + x, cy + y, 0.9);
    for (let j = 0; j < 3; j++) {
      const nx = cx + t.ri(5) - 2, ny = cy + t.ri(5) - 2, r = 0.9 + t.rnd() * 1.2;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
        if (Math.abs(x) + Math.abs(y) * 0.8 > r + t.rnd() * 0.8) continue;
        t.set(nx + x, ny + y, t.grain(ramp(metal, 0.4 + (-x - y) * 0.13 + t.rnd() * 0.15), 5));
      }
      t.scale(nx + 1, ny + 2, 0.75);
    }
  }
}

// Angular crystals embedded in stone.
export function crystalOre(t, gem, { n = 4, base = PAL.stone, glow = false } = {}) {
  stone(t, base);
  for (let k = 0; k < n; k++) {
    const cx = 4 + t.ri(24), cy = 4 + t.ri(24);
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y < 14) t.scale(cx + x, cy + y, glow ? 0.82 : 0.9);
    for (let j = 0; j < 3; j++) {
      const sx = cx + t.ri(5) - 2, sy = cy + t.ri(5) - 2, sz = 1.5 + t.rnd() * 1.6;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
        if (Math.abs(x) + Math.abs(y) * 0.65 > sz) continue;
        t.set(sx + x, sy + y, t.grain(ramp(gem, 0.45 + (-x - y) * 0.12 + t.rnd() * 0.15), 5));
      }
    }
  }
}

// Brushed metal storage block with a soft panel edge and corner rivets.
export function metalBlock(t, metal) {
  const s = t.seed;
  t.each((x, y, px, py) => {
    const e = Math.min(x, y, N - 1 - x, N - 1 - y);
    let f = 0.45 + (fbm(px, py, 2, 3, s, 16) - 0.5) * 0.35 + t.rnd() * 0.06;
    if (e === 0) f -= 0.25;
    else if (e === 1) f += (x === 1 || y === 1) ? 0.12 : -0.12;
    t.set(x, y, t.grain(ramp(metal, f), 3));
  });
  for (const [x, y] of [[4, 4], [27, 4], [4, 27], [27, 27]]) {
    t.set(x, y, ramp(metal, 0.85)); t.set(x + 1, y + 1, ramp(metal, 0.15)); t.set(x + 1, y, ramp(metal, 0.6)); t.set(x, y + 1, ramp(metal, 0.5));
  }
}

export function bricks(t, pal, mortar, { w = 16, h = 8, offset = 8 } = {}) {
  const s = t.seed, tone = {};
  t.each((x, y, px, py) => {
    const row = Math.floor(y / h), off = row % 2 ? offset : 0;
    const bx = (x + off) % w, by = y % h;
    if (by === h - 1 || bx === w - 1) { t.set(x, y, t.grain(ramp(mortar, fbm(px, py, 8, 2, s) * 0.6 + t.rnd() * 0.4), 5)); return; }
    const key = row * 64 + Math.floor((x + off) / w);
    if (tone[key] === undefined) tone[key] = 0.3 + t.rnd() * 0.4;
    let f = tone[key] + (fbm(px, py, 8, 2, s + 1) - 0.5) * 0.3 + t.rnd() * 0.1;
    if (by === h - 2 || bx === w - 2) f -= 0.1; else if (by === 0 || bx === 0) f += 0.06;
    t.set(x, y, t.grain(ramp(pal, f), 4));
  });
}

export function polished(t, pal, { border = true } = {}) {
  const s = t.seed;
  t.each((x, y, px, py) => {
    const e = Math.min(x, y, N - 1 - x, N - 1 - y);
    let f = 0.5 + (fbm(px, py, 2, 3, s) - 0.5) * 0.4 + t.rnd() * 0.05;
    if (border && e === 0) f -= 0.2; else if (border && e === 1) f += 0.06;
    t.set(x, y, t.grain(ramp(pal, f), 3));
  });
}

// Natural stone with veins (marble-like) or layered bands.
export function veined(t, pal, vein, { bands = false } = {}) {
  const s = t.seed;
  t.each((x, y, px, py) => {
    const w = fbm(px, py, 2, 4, s);
    let f = 0.4 + fbm(px, py, 4, 3, s + 3) * 0.35 + t.rnd() * 0.12;
    if (bands) f += Math.sin(py * 0.7 + w * 6) * 0.12;
    let c = ramp(pal, f);
    const v = Math.abs(Math.sin((px * 0.25 + py * 0.15 + w * 7) * 1.4));
    if (!bands && v < 0.09) c = mix3(c, vein, 0.6 * (1 - v / 0.09));
    t.set(x, y, t.grain(c, 4));
  });
}

export function planks(t, pal, { boards = 4, vertical = false } = {}) {
  const s = t.seed, bh = N / boards;
  const tone = Array.from({ length: boards }, () => 0.35 + t.rnd() * 0.3);
  const joint = Array.from({ length: boards }, (_, b) => (b * 13 + 5 + t.ri(4)) % N);
  t.each((x, y, px, py) => {
    const [u, v] = vertical ? [y, x] : [x, y];
    const b = Math.floor(v / bh), r = v % bh;
    const g = fbm((vertical ? py : px) + b * 7, vertical ? px : py, vertical ? 16 : 2, 3, s + b, vertical ? 2 : 16);
    let f = tone[b] + (g - 0.5) * 0.55 + t.rnd() * 0.08;
    if (r === bh - 1) f = 0.02 + t.rnd() * 0.06;
    else if (r === 0) f += 0.08;
    if (u === joint[b] && r !== bh - 1) f = 0.08;
    t.set(x, y, t.grain(ramp(pal, f), 4));
  });
}

export function cobble(t, pal = PAL.stone, { mortar = [[48, 47, 46], [62, 60, 58], [76, 74, 70]], stones = 11 } = {}) {
  const s = t.seed;
  const pts = Array.from({ length: stones }, () => ({ x: t.rnd() * N, y: t.rnd() * N, t: 0.25 + t.rnd() * 0.6 }));
  t.each((x, y, px, py) => {
    const qx = px + (fbm(px, py, 4, 2, s) - 0.5) * 5, qy = py + (fbm(px, py, 4, 2, s + 1) - 0.5) * 5;
    const [b, d1, d2] = voronoi(pts, qx, qy);
    const e = d2 - d1;
    if (e < 0.95) { t.set(x, y, t.grain(ramp(mortar, t.rnd()), 4)); return; }
    let c = ramp(pal, pts[b].t + (fbm(px, py, 8, 2, s + 2) - 0.5) * 0.35 + (t.rnd() - 0.5) * 0.12);
    c = mul3(c, 0.72 + 0.28 * Math.sqrt(clamp(e / 4.5)));
    t.set(x, y, t.grain(c, 5));
  });
}

export function moss(t, amount = 0.45) {
  const s = t.seed + 50;
  t.each((x, y, px, py) => {
    const m = fbm(px, py, 4, 3, s);
    if (m > 1 - amount) t.tint(x, y, ramp(PAL.leaf, 0.3 + (m - (1 - amount)) * 1.5 + t.rnd() * 0.15), 0.85);
  });
}

// Compressed blocks: the base texture shrunk into a tighter, darker pattern with a frame.
export function compressed(t, paintBase, level = 1) {
  paintBase(t);
  const src = new Uint8ClampedArray(t.d);
  const k = level + 1;
  t.each((x, y) => {
    const sx = (x * k) % N, sy = (y * k) % N, i = (sy * N + sx) * 4;
    const e = Math.min(x, y, N - 1 - x, N - 1 - y);
    const dark = 0.82 - level * 0.07 - (e < 2 ? 0.15 : 0) + (e === 2 ? 0.08 : 0);
    t.set(x, y, mul3([src[i], src[i + 1], src[i + 2]], dark));
  });
  for (let g = 1; g < k; g++) {
    const p = Math.round((N / k) * g);
    for (let i = 2; i < N - 2; i++) { t.scale(p, i, 0.7); t.scale(i, p, 0.7); }
  }
}

// ---------- plants (cross sprites: transparent background) ----------
const groundPal = PAL.grass;
export function blades(t, n, { pal = groundPal, minH = 8, maxH = 26, olive = 0.3, xs = [3, 29] } = {}) {
  for (let b = 0; b < n; b++) {
    let x = xs[0] + t.rnd() * (xs[1] - xs[0]);
    const h = minH + t.ri(maxH - minH), lean = (t.rnd() - 0.5) * 0.9, ol = t.rnd() < olive;
    for (let k = 0; k < h; k++) {
      const tt = k / h;
      let c = ramp(pal, 0.1 + tt * 0.75 + t.rnd() * 0.1);
      if (ol) c = mix3(c, [126, 124, 64], 0.35);
      t.put(Math.round(x), N - 1 - k, t.grain(c, 5));
      x += lean * tt;
    }
  }
}
export function stem(t, x0, top, pal = groundPal) {
  let x = x0;
  for (let y = N - 1; y > top; y--) { t.put(Math.round(x), y, t.grain(ramp(pal, 0.3 + (N - y) / 60), 5)); x += Math.sin(y * 0.3) * 0.15; }
}
export function leaf(t, cx, cy, dir, len = 6, pal = groundPal) {
  for (let i = 0; i < len; i++) {
    const w = Math.sin(((i + 0.5) / len) * Math.PI) * 1.6;
    for (let j = -w; j <= w; j += 1) t.put(Math.round(cx + i * dir), Math.round(cy - i * 0.6 + j), t.grain(ramp(pal, 0.45 - j * 0.12), 5));
  }
}
export function blossom(t, cx, cy, petals, center, n = 6, r = 2.6) {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.3, ca = Math.cos(a), sa = Math.sin(a);
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      const lu = x * ca + y * sa, lv = -x * sa + y * ca;
      if (lu < 0 || ((lu - r * 0.9) / r) ** 2 + (lv / (r * 0.65)) ** 2 > 1) continue;
      t.put(cx + x, cy + y, t.grain(ramp(petals, 0.15 + lu / (r * 2.2) - y * 0.04 + t.rnd() * 0.1), 6));
    }
  }
  if (center) for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) t.put(cx + x, cy + y, t.grain(ramp(center, 0.6 - (x + y) * 0.15), 6));
}
export function berryDots(t, n, pal, area = [4, 4, 28, 24], size = 1.3) {
  for (let k = 0; k < n; k++) {
    const cx = area[0] + t.rnd() * (area[2] - area[0]), cy = area[1] + t.rnd() * (area[3] - area[1]);
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
      if (x * x + y * y > size * size + 0.5) continue;
      t.put(Math.round(cx + x), Math.round(cy + y), t.grain(ramp(pal, 0.55 - (x + y) * 0.15), 4));
    }
  }
}
export function bush(t, pal = PAL.leaf, { top = 6 } = {}) {
  for (let k = 0; k < 70; k++) {
    const cx = 3 + t.rnd() * 26, cy = top + t.rnd() * (N - top - 3), tone = t.rnd() * 0.5;
    const ang = t.rnd() * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang);
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      const lu = x * ca + y * sa, lv = -x * sa + y * ca;
      if ((lu / 2.6) ** 2 + (lv / 1.4) ** 2 > 1) continue;
      t.put(Math.round(cx + x), Math.round(cy + y), t.grain(ramp(pal, tone + 0.3 - (y / 3) * 0.15), 5));
    }
  }
}

// ---------- item sprites ----------
const SQ = Math.SQRT1_2;
// Local coordinates along the diagonal tool handle (bottom-left to top-right).
export const toolUV = (px, py) => [((px - 4) - (py - 28)) * SQ, ((px - 4) + (py - 28)) * SQ];
export const handleAt = (u, v, len, pal = PAL.handle) => (u >= 0 && u <= len && Math.abs(v) < 1.6 ? ramp(pal, 0.55 - v * 0.2 + Math.sin(u * 2.3) * 0.05) : null);

export function tool(t, type, pal) {
  t.shape((px, py) => {
    const [u, v] = toolUV(px, py);
    if (type === 'pickaxe') {
      const uc = u - 25 + 0.045 * v * v, half = Math.max(0.8, 2.1 - Math.abs(v) * 0.1);
      if (Math.abs(v) < 12 && Math.abs(uc) < half) return ramp(pal, 0.5 + (uc / half) * 0.2 - Math.abs(v) * 0.012 + t.rnd() * 0.06);
      return handleAt(u, v, 24);
    }
    if (type === 'axe') {
      const k = (-v - 1.5) / 8.5;
      if (k >= 0 && k <= 1 && u > 21 - k * 2.5 && u < 26.5 + k * 1.5) return ramp(pal, 0.35 + k * 0.4 + (k > 0.85 ? 0.15 : 0) + t.rnd() * 0.06);
      if (v > 1.4 && v < 3.6 && u > 22 && u < 25.5) return ramp(pal, 0.3);
      return handleAt(u, v, 26);
    }
    if (type === 'shovel') {
      if (((u - 25.5) / 6.2) ** 2 + (v / 4.6) ** 2 < 1) return ramp(pal, 0.5 - v * 0.05 + (u - 25) * 0.02 + (Math.abs(v) < 0.6 ? 0.1 : 0) + t.rnd() * 0.06);
      if (u > 18.5 && u < 20.5 && Math.abs(v) < 1.3) return ramp(pal, 0.25);
      return handleAt(u, v, 20);
    }
    if (type === 'hoe') {
      // A narrow blade set across the top of the handle on one side, its edge turned down at the tip.
      if (u > 23.2 && u < 26.4 && v > -10 && v < 1.6) return ramp(pal, 0.42 + (u - 23.2) * 0.07 - (v < -8 ? 0.1 : 0) + t.rnd() * 0.06);
      if (v > -10 && v < -7.6 && u > 20.5 && u <= 23.2) return ramp(pal, 0.3 + (u - 20.5) * 0.05);
      return handleAt(u, v, 25);
    }
    // sword
    const half = 2.0 * Math.min(1, (33 - u) / 5);
    if (u > 11 && u < 33 && Math.abs(v) < half) return ramp(pal, (Math.abs(v) < 0.5 ? 0.7 : v < 0 ? 0.6 : 0.38) + t.rnd() * 0.05);
    if (u >= 9 && u <= 11 && Math.abs(v) < 5.5) return ramp(pal, 0.25 + (v < 0 ? 0.15 : 0));
    if (u >= 2.5 && u < 9 && Math.abs(v) < 1.3) return ramp(PAL.handle, Math.floor(u) % 2 ? 0.3 : 0.55);
    if (Math.hypot(u - 1.5, v) < 1.8) return ramp(pal, 0.35);
    return null;
  });
}

// A piece of armor, seen from the front: slot 0 helmet, 1 chestplate, 2 leggings, 3 boots.
// Riveted bands across the plates; a lighter rim along the top edge.
const ARMOR_OUTLINES = [
  [[7, 9], [12, 6], [20, 6], [25, 9], [26, 20], [21, 20], [21, 14], [11, 14], [11, 20], [6, 20]],
  [[4, 6], [11, 5], [13, 8], [19, 8], [21, 5], [28, 6], [27, 14], [24, 13], [24, 27], [8, 27], [8, 13], [5, 14]],
  [[8, 5], [24, 5], [25, 27], [18, 27], [16.5, 12], [15.5, 12], [14, 27], [7, 27]],
  [[6, 11], [13, 11], [13, 21], [15, 26], [4, 26], [5, 21], [19, 11], [26, 11], [27, 21], [28, 26], [17, 26], [19, 21]],
];
export function armorPiece(t, slot, pal) {
  const boots = slot === 3;
  const parts = boots ? [ARMOR_OUTLINES[3].slice(0, 6), ARMOR_OUTLINES[3].slice(6)] : [ARMOR_OUTLINES[slot]];
  const top = Math.min(...ARMOR_OUTLINES[slot].map(([, y]) => y));
  t.shape((px, py) => {
    if (!parts.some((pts) => inPoly(px, py, pts))) return null;
    const depth = py - top;
    if (depth < 1.5) return ramp(pal, 0.85);                                   // rim
    const band = slot === 1 ? (py > 16.5 && py < 18) || (py > 22.5 && py < 24) : slot === 2 ? py > 8 && py < 9.5 : slot === 0 ? py > 10 && py < 11.5 : py > 19 && py < 20.5;
    if (band) return ramp(pal, (Math.floor(px) % 4 === 1 ? 0.8 : 0.3));       // band with rivets
    return ramp(pal, 0.62 - depth * 0.012 - Math.abs(px - 16) * 0.012 + t.rnd() * 0.05);
  });
}

// A wand: slim handle with a gem or ornament at the tip.
export function wand(t, gem, { shaft = PAL.wood, band = PAL.brass } = {}) {
  t.shape((px, py) => {
    const [u, v] = toolUV(px, py);
    const d = Math.hypot(u - 27, v);
    if (d < 3.6) return ramp(gem, 0.35 + (-(px - 24) - (py - 8)) * 0.06 + (d < 1.2 ? 0.3 : 0));
    if (u > 21.5 && u < 23.5 && Math.abs(v) < 1.8) return ramp(band, 0.55 - v * 0.15);
    if (u >= 1 && u <= 22 && Math.abs(v) < 1.15) return ramp(shaft, 0.55 - v * 0.25);
    return null;
  });
}

const inPoly = (px, py, pts) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
export function ingot(t, pal) {
  const top = [[9, 11], [25, 11], [29, 17], [4, 17]];
  const front = [[4, 17], [29, 17], [28, 23], [5, 23]];
  t.shape((px, py) => {
    if (inPoly(px, py, top)) return ramp(pal, 0.68 + (py < 12.5 ? 0.15 : 0) - (px - 16) * 0.004);
    if (inPoly(px, py, front)) return ramp(pal, 0.42 - (py - 17) * 0.03 + (px < 7 ? -0.1 : 0));
    return null;
  });
}
export function lump(t, pal, { flecks = null, cx = 16, cy = 17, r = 9 } = {}) {
  t.shape((px, py) => {
    const dx = px - cx, dy = py - cy, a = Math.atan2(dy, dx);
    const r0 = r + 1.5 * Math.sin(a * 3 + 1) + Math.sin(a * 5 + 2);
    if (Math.hypot(dx, dy) > r0) return null;
    const facet = Math.floor(vnoise(px, py, 4, 4, t.seed) * 4) / 4;
    if (flecks && vnoise(px, py, 16, 16, t.seed + 3) > 0.72) return ramp(flecks, 0.5 + (1 - (px + py) / 32) * 0.3);
    return ramp(pal, 0.15 + facet * 0.3 + (1 - (px + py) / 32) * 0.3 + t.rnd() * 0.08);
  });
}
export function gear(t, pal) {
  t.shape((px, py) => {
    const dx = px - 16, dy = py - 16, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const teeth = Math.cos(a * 8) > 0.2 ? 13 : 10.5;
    if (r > teeth || r < 3.5) return null;
    return ramp(pal, 0.4 + (-dx - dy) * 0.012 + (r > 9.5 && r < 10.5 ? -0.15 : 0) + (r < 5 ? -0.1 : 0));
  });
}
export function dustPile(t, pal) {
  t.shape((px, py) => {
    const dy = py - 24, dx = px - 16;
    if (dy > 4 || (dx / 12) ** 2 + ((dy + 2) / 10) ** 2 > 1 || dy < -10 + Math.abs(dx) * 0.5) return null;
    return ramp(pal, 0.3 + t.rnd() * 0.5 + (-dy) * 0.02);
  }, { grain: 8 });
}
export function shard(t, pal, { angle = 0.35 } = {}) {
  t.shape((px, py) => {
    const lx = (px - 16) * Math.cos(angle) - (py - 16) * Math.sin(angle), ly = (px - 16) * Math.sin(angle) + (py - 16) * Math.cos(angle);
    if (Math.abs(ly) > 13) return null;
    const w = 6 * Math.pow(1 - Math.abs(ly) / 13, 0.6);
    if (Math.abs(lx) > w) return null;
    return ramp(pal, (lx < 0 ? 0.65 : 0.35) + (Math.abs(lx) < 0.7 ? 0.25 : 0) - ly * 0.01);
  });
}
// Sphere shading helper: returns brightness 0..1 or null outside.
export const sphere = (px, py, cx, cy, rx, ry = rx) => {
  const dx = (px - cx) / rx, dy = (py - cy) / ry, q = dx * dx + dy * dy;
  if (q > 1) return null;
  return clamp(-dx * 0.5 - dy * 0.6 + Math.sqrt(1 - q) * 0.62);
};
export function bowl(t, liquid, { bowlPal = PAL.wood, chunks = null } = {}) {
  t.shape((px, py) => {
    const dx = px - 16;
    if (py > 14 && py < 15.8 + 0 && Math.abs(dx) < 12) return chunks && t.rnd() < 0.3 ? ramp(chunks, 0.5 + t.rnd() * 0.3) : ramp(liquid, 0.55 + (Math.abs(dx) < 6 ? 0.1 : 0) + t.rnd() * 0.1);
    if (py >= 12.5 && py <= 14 && Math.abs(dx) < 11) return chunks && t.rnd() < 0.4 ? ramp(chunks, 0.6) : ramp(liquid, 0.7 + t.rnd() * 0.1);
    const yy = py - 15.5;
    if (yy >= 0 && yy < 10 && Math.abs(dx) < 12.5 * Math.sqrt(1 - (yy / 10) ** 2)) return ramp(bowlPal, 0.55 - yy * 0.035 - dx * 0.01);
    if (py >= 25 && py < 27 && Math.abs(dx) < 5) return ramp(bowlPal, 0.25);
    return null;
  });
}
export { hex, tones, ramp, mix3, mul3, fbm, vnoise, clamp };
