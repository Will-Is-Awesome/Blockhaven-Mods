#!/usr/bin/env node
// Paints every PNG texture used by the mods in this repository.
//   node tools/textures.mjs            write all textures
//   node tools/textures.mjs lift_blocks  only one mod
// Textures are committed, so you only need this after changing a painter.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Tex, N } from './paint.mjs';
import {
  PAL, stone, soil, grainy, metalOre, crystalOre, metalBlock, bricks, polished, planks, cobble, compressed,
  blades, stem, leaf, blossom, berryDots, bush, tool, armorPiece, wand, ingot, lump, gear, dustPile, shard, sphere, bowl, toolUV,
  hex, tones, ramp, mix3, mul3, fbm, clamp,
} from './styles.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'mods');
const defs = [];
const def = (mod, name, fn) => defs.push({ mod, name, fn });

// ===== Deepvein Ores =====
// Zinc only (the game has copper, tin, silver and bronze); the deep form sits in Deepstone.
const DEEPSTONE = [[44, 46, 54], [58, 60, 70], [72, 74, 84], [88, 90, 100], [104, 106, 116]];
def('deepvein_ores', 'zinc_ore', (t) => metalOre(t, PAL.zinc, { n: 5 }));
def('deepvein_ores', 'deep_zinc_ore', (t) => metalOre(t, PAL.zinc, { n: 5, base: DEEPSTONE }));
def('deepvein_ores', 'raw_zinc', (t) => lump(t, PAL.stone, { flecks: PAL.zinc, r: 8.5 }));
for (const [m, pal] of Object.entries({ zinc: PAL.zinc, brass: PAL.brass })) {
  def('deepvein_ores', `${m}_ingot`, (t) => ingot(t, pal));
  def('deepvein_ores', `${m}_block`, (t) => metalBlock(t, pal));
}

// ===== Forgewright Arsenal =====
// Brass and silver (the game has copper, bronze, iron, skyglass and emberforged gear).
for (const [m, pal] of Object.entries({ brass: PAL.brass, silver: PAL.silver })) {
  for (const type of ['pickaxe', 'axe', 'shovel', 'sword', 'hoe']) def('forgewright', `${m}_${type}`, (t) => tool(t, type, pal));
  ['helmet', 'chestplate', 'leggings', 'boots'].forEach((piece, slot) => def('forgewright', `${m}_${piece}`, (t) => armorPiece(t, slot, pal)));
}

// ===== Hearthside Kitchen =====
// The berry bush (an api.crops crop), berries, flour and dishes; the game has the wheat, tomato,
// carrot, potato and pumpkin crops, bread and tomato soup.
const WHEAT = [[120, 98, 44], [158, 132, 62], [190, 164, 84], [214, 192, 112], [232, 216, 150]]; // also the Brassworks harvester
const TOMATO = [[96, 20, 18], [146, 36, 28], [184, 58, 40], [210, 92, 66], [228, 140, 112]];
const BERRY = [[46, 22, 70], [74, 36, 104], [104, 56, 140], [140, 92, 176], [184, 150, 210]];
const CARROT = [[120, 50, 10], [168, 78, 18], [206, 110, 30], [232, 146, 56], [244, 184, 104]];
const PASTRY = [[130, 82, 36], [176, 122, 62], [208, 160, 96], [228, 196, 140]];
// Berry bush stages, first to ripe: a sprig, a low bush, a bush in flower, a bush heavy with berries.
def('hearthside_kitchen', 'berry_bush_0', (t) => { stem(t, 16, 18, PAL.leaf); leaf(t, 16, 27, -1, 5, PAL.leaf); leaf(t, 17, 23, 1, 5, PAL.leaf); leaf(t, 15, 20, -1, 4, PAL.leaf); });
def('hearthside_kitchen', 'berry_bush_1', (t) => bush(t, PAL.leaf, { top: 18 }));
def('hearthside_kitchen', 'berry_bush_2', (t) => { bush(t, PAL.leaf, { top: 10 }); berryDots(t, 9, PAL.cloth, [5, 11, 27, 27], 1.1); });
def('hearthside_kitchen', 'berry_bush_3', (t) => { bush(t, PAL.leaf, { top: 9 }); berryDots(t, 16, BERRY, [5, 10, 27, 28], 1.5); });
// The wild bush (crop field `wild`, mod API 1.4): a low, darker bramble with woody canes poking out
// and fewer, smaller berries than a tended bush.
const BRAMBLE = [[34, 50, 26], [46, 66, 32], [60, 84, 38], [78, 102, 48], [96, 120, 60]];
const CANE = [[64, 40, 30], [90, 58, 40], [116, 78, 52], [140, 100, 70], [160, 124, 92]];
def('hearthside_kitchen', 'berry_bush_wild', (t) => { blades(t, 9, { pal: CANE, minH: 14, maxH: 26, olive: 0 }); bush(t, BRAMBLE, { top: 14 }); berryDots(t, 10, BERRY, [5, 15, 27, 28], 1.2); });
def('hearthside_kitchen', 'berries', (t) => {
  const pts = [[12, 14], [18, 12], [15, 19], [21, 18], [10, 21], [17, 24], [23, 23]];
  t.shape((px, py) => {
    if (Math.abs(px - 17 - (py - 6) * 0.3) < 0.8 && py > 4 && py < 12) return ramp(PAL.wood, 0.4);
    let best = null;
    for (const [cx, cy] of pts) { const l = sphere(px, py, cx, cy, 3.3); if (l !== null) best = Math.max(best ?? 0, l); }
    return best === null ? null : ramp(BERRY, 0.1 + best * 0.85);
  });
});
def('hearthside_kitchen', 'flour', (t) => t.shape((px, py) => {
  const dx = px - 16, dy = py - 18;
  if (py > 6 && py < 10 && Math.abs(dx) < 3 + (10 - py) * 0.7) return ramp(PAL.cloth, 0.45);
  if (py >= 9 && py < 12 && Math.abs(dx) < 2.5) return ramp([[120, 80, 40], [160, 112, 60]], 0.5);
  if ((dx / 11) ** 2 + (dy / 11) ** 2 < 1 && py > 11) return ramp(PAL.cloth, 0.55 - dx * 0.02 - dy * 0.015);
  return null;
}));
def('hearthside_kitchen', 'hearty_stew', (t) => bowl(t, [[70, 40, 20], [104, 62, 32], [134, 88, 48], [160, 116, 70]], { chunks: [[150, 110, 40], [200, 150, 60], [220, 120, 70]] }));
def('hearthside_kitchen', 'garden_salad', (t) => bowl(t, PAL.leaf, { chunks: TOMATO }));
def('hearthside_kitchen', 'berry_tart', (t) => t.shape((px, py) => {
  const dx = px - 16, dy = py - 17;
  const pastry = [[130, 82, 36], [176, 122, 62], [208, 160, 96], [228, 196, 140]];
  if (Math.abs(dx) < 13 && py > 17 && py < 24 && Math.abs(dx) < 13 - (py - 17) * 0.2) return ramp(pastry, 0.5 - (py - 17) * 0.05);
  if ((dx / 13) ** 2 + (dy / 5) ** 2 < 1) return (dx / 11) ** 2 + (dy / 3.6) ** 2 < 1 ? ramp(BERRY, 0.3 + t.rnd() * 0.4) : ramp(pastry, 0.75);
  return null;
}));
// A carrot cake: a round sponge with an orange top and a slice of carrot.
def('hearthside_kitchen', 'carrot_cake', (t) => t.shape((px, py) => {
  const dx = px - 16;
  if (py > 15 && py < 25 && Math.abs(dx) < 12) return ramp(PASTRY, 0.55 - (py - 15) * 0.03 + (py === 19.5 ? -0.2 : 0));
  if ((dx / 12) ** 2 + ((py - 15) / 4.5) ** 2 < 1) return ramp(CARROT, 0.35 + t.rnd() * 0.3 - (py - 15) * 0.04);
  if (Math.abs(dx - 2) < 1.5 && py > 7 && py < 12) return ramp(PAL.leaf, 0.5);
  return null;
}));
// Potato dumplings: three pale round dumplings.
def('hearthside_kitchen', 'potato_dumplings', (t) => t.shape((px, py) => {
  const DOUGH = [[150, 128, 86], [190, 168, 120], [218, 200, 156], [238, 226, 192]];
  let best = null;
  for (const [cx, cy, r] of [[11, 19, 6], [21, 19, 6], [16, 12, 5.5]]) { const l = sphere(px, py, cx, cy, r); if (l !== null) best = Math.max(best ?? 0, l); }
  return best === null ? null : ramp(DOUGH, 0.15 + best * 0.8);
}));
// A pumpkin loaf: an orange-brown loaf with a split top.
def('hearthside_kitchen', 'pumpkin_loaf', (t) => t.shape((px, py) => {
  const dx = px - 16, dy = py - 18;
  const LOAF = [[120, 58, 18], [166, 88, 30], [204, 124, 48], [226, 160, 80]];
  if (Math.abs(dx) > 13 || dy > 7 || dy < -7 + (dx / 13) ** 2 * 4) return null;
  if (Math.abs(dx) < 9 && Math.abs(dy + 4 - (dx / 13) ** 2 * 4) < 0.8) return ramp(LOAF, 0.9);
  return ramp(LOAF, 0.4 - dy * 0.035 - dx * 0.01);
}));

// ===== Mason's Palette =====
// Chiseled, tile and pillar forms of five of the game's stones (the game has the raw, polished and
// brick forms and their slabs and stairs). Colours follow each game stone; the patterns are our own.
const FAMS = {
  stone: { pal: PAL.stone, vein: null },
  slate: { pal: [[40, 46, 58], [52, 59, 72], [64, 72, 86], [78, 87, 100], [96, 104, 116]], vein: null },
  granite: { pal: [[132, 96, 90], [152, 112, 104], [170, 128, 118], [186, 144, 132], [200, 162, 150]], speck: true },
  marble: { pal: [[200, 199, 196], [214, 213, 210], [226, 225, 222], [236, 236, 233], [246, 246, 244]], vein: [150, 148, 150] },
  basalt: { pal: [[28, 28, 32], [40, 40, 44], [52, 52, 57], [66, 66, 71], [82, 82, 87]], vein: null },
};
// A dressed surface in the family's colours (flecks for granite, veins for marble).
const dressed = (t, s) => {
  polished(t, s.pal, { border: false });
  if (s.vein) {
    t.each((x, y, px, py) => {
      const w = fbm(px, py, 2, 4, t.seed + 9), v = Math.abs(Math.sin((px * 0.22 + py * 0.17 + w * 7) * 1.3));
      if (v < 0.07) t.tint(x, y, s.vein, 0.45 * (1 - v / 0.07));
    });
  }
  if (s.speck) for (let k = 0; k < 40; k++) t.set(t.ri(N), t.ri(N), ramp(s.pal, t.rnd() < 0.5 ? 0.05 : 0.95));
};
for (const [k, s] of Object.entries(FAMS)) {
  // Chiseled: a sunk frame round a raised diamond with a sunk centre.
  def('masons_palette', `chiseled_${k}`, (t) => {
    dressed(t, s);
    t.each((x, y) => {
      const dx = Math.abs(x + 0.5 - 16), dy = Math.abs(y + 0.5 - 16), ring = Math.max(dx, dy), d = dx + dy;
      if (ring > 14.5) t.scale(x, y, 0.7);
      else if (ring > 10.5 && ring < 12) t.scale(x, y, 0.72);
      else if (ring > 12 && ring < 13) t.scale(x, y, 1.1);
      if (d < 8.5 && d > 7) t.scale(x, y, 0.74);
      else if (d < 7 && d > 6) t.scale(x, y, 1.1);
      if (d < 2.5) t.scale(x, y, 0.78);
    });
  });
  // Tiles: four square tiles a side, each a slightly different tone, with thin grout.
  def('masons_palette', `${k}_tiles`, (t) => {
    dressed(t, s);
    const tone = Array.from({ length: 16 }, () => 0.9 + t.rnd() * 0.2);
    t.each((x, y) => {
      const tx = x % 8, ty = y % 8;
      if (tx === 7 || ty === 7) { t.scale(x, y, 0.62); return; }
      t.scale(x, y, tone[Math.floor(y / 8) * 4 + Math.floor(x / 8)] * (tx === 0 || ty === 0 ? 1.08 : tx === 6 || ty === 6 ? 0.9 : 1));
    });
  });
  // Pillar side: a shaft with vertical flutes between a capital and a base band.
  def('masons_palette', `${k}_pillar`, (t) => {
    dressed(t, s);
    t.each((x, y) => {
      if (y < 4 || y > 27) { t.scale(x, y, y === 3 || y === 28 ? 0.7 : y === 0 || y === 31 ? 0.8 : 1.08); return; }
      const fl = x % 6;
      t.scale(x, y, x === 0 || x === 31 ? 0.75 : fl === 0 ? 0.68 : fl === 1 ? 0.85 : fl === 4 ? 1.1 : 1);
    });
  });
  // Pillar top: the shaft's round end in a square frame.
  def('masons_palette', `${k}_pillar_top`, (t) => {
    dressed(t, s);
    t.each((x, y) => {
      const r = Math.hypot(x + 0.5 - 16, y + 0.5 - 16), e = Math.min(x, y, N - 1 - x, N - 1 - y);
      if (e === 0) t.scale(x, y, 0.72);
      if (r > 12 && r < 13.2) t.scale(x, y, 0.7);
      else if (r < 12 && r > 11) t.scale(x, y, 1.1);
      else if (r < 6.5 && r > 5.5) t.scale(x, y, 0.82);
    });
  });
}

// ===== Timberwright =====
const PINE_P = [[78, 52, 34], [98, 68, 44], [118, 84, 56], [136, 100, 68], [152, 116, 82]];
def('timberwright', 'parquet', (t) => {
  const s = t.seed;
  t.each((x, y, px, py) => {
    const cx = Math.floor(x / 8), cy = Math.floor(y / 8), vert = (cx + cy) % 2 === 0;
    const l = vert ? x % 8 : y % 8;
    const g = fbm(vert ? py : px, vert ? px : py, 2, 3, s + cx * 3 + cy, 16);
    let f = 0.45 + (g - 0.5) * 0.5 + (Math.floor(l / 4) % 2 ? 0.08 : -0.04) + t.rnd() * 0.06;
    if (l % 4 === 3) f -= 0.18;
    t.set(x, y, t.grain(ramp(PAL.planks, f), 4));
  });
});
def('timberwright', 'shingles', (t) => {
  const s = t.seed;
  t.each((x, y, px, py) => {
    const row = Math.floor(y / 6), off = row % 2 ? 4 : 0, sx = (x + off) % 8, sy = y % 6;
    let f = 0.3 + (fbm(px, py, 4, 2, s + row) - 0.5) * 0.4 + t.rnd() * 0.08 + sy * 0.05;
    if (sx === 7 || sy === 5) f = 0.05;
    t.set(x, y, t.grain(ramp([[56, 40, 34], [80, 56, 44], [104, 74, 56], [128, 94, 70]], f), 4));
  });
});
def('timberwright', 'crate', (t) => {
  planks(t, PAL.planks, { boards: 4 });
  t.each((x, y) => {
    const e = Math.min(x, y, N - 1 - x, N - 1 - y);
    if (e < 3) t.set(x, y, t.grain(ramp(PINE_P, e === 0 ? 0.1 : 0.45), 4));
    if (Math.abs(x - y) < 2 && e >= 3) t.set(x, y, t.grain(ramp(PINE_P, 0.5 - (x - y) * 0.15), 4));
  });
});
def('timberwright', 'bookshelf', (t) => {
  planks(t, PAL.planks, { boards: 2 });
  const BOOKS = [[110, 40, 34], [44, 70, 104], [60, 92, 52], [140, 108, 52], [92, 54, 92], [120, 82, 50]];
  for (const shelfTop of [3, 19]) {
    let x = 2;
    while (x < 30) {
      const w = 2 + t.ri(2), h = 9 + t.ri(4), col = BOOKS[t.ri(BOOKS.length)];
      for (let i = 0; i < w && x + i < 30; i++) for (let j = 0; j < h; j++) {
        t.set(x + i, shelfTop + 12 - j, t.grain(mul3(col, i === 0 ? 1.15 : 0.95 - j * 0.004), 5));
      }
      t.set(x, shelfTop + 12 - h + 2, mul3(col, 1.5));
      x += w + (t.rnd() < 0.15 ? 1 : 0);
    }
  }
});
def('timberwright', 'bookshelf_top', (t) => planks(t, PAL.planks, { boards: 4 }));
def('timberwright', 'lattice', (t) => {
  t.clear();
  t.each((x, y, px, py) => {
    const a = ((x + y) % 8 + 8) % 8, b = ((x - y) % 8 + 8) % 8;
    const e = Math.min(x, y, N - 1 - x, N - 1 - y);
    if (a < 2 || b < 2 || e < 2) t.set(x, y, t.grain(ramp(PAL.planks, 0.35 + (a < 2 ? 0.15 : 0) + fbm(px, py, 4, 2, t.seed) * 0.3), 4));
  });
});

// ===== Lumen & Lantern =====
// Gold and iron lanterns (the game has copper and silver ones), paper lanterns dyed with the game's
// flowers, and the sea lamp; the game has the glowshroom.
const GLOW = [[176, 108, 44], [214, 150, 66], [238, 192, 104], [250, 222, 156], [255, 242, 204]];
const GOLD = [[110, 76, 14], [164, 120, 24], [206, 162, 40], [234, 200, 76], [250, 232, 150]];
const IRON = [[58, 60, 64], [86, 88, 92], [116, 118, 122], [146, 148, 150], [178, 180, 182]];
const lantern = (t, frame, glow = GLOW) => {
  t.each((x, y, px, py) => {
    const e = Math.min(x, y, N - 1 - x, N - 1 - y);
    const bar = x === 15 || x === 16;
    if (e < 3 || (bar && y > 4 && y < 27)) { t.set(x, y, t.grain(ramp(frame, e === 0 ? 0.15 : 0.5 + (x < y ? -0.1 : 0.1)), 4)); return; }
    const g = 1 - Math.hypot(px - 16, py - 17) / 15;
    t.set(x, y, t.grain(ramp(glow, 0.2 + g * 0.75 + (fbm(px, py, 4, 2, t.seed) - 0.5) * 0.2), 3));
  });
};
def('lumen_lanterns', 'gold_lantern', (t) => lantern(t, GOLD));
def('lumen_lanterns', 'iron_lantern', (t) => lantern(t, IRON, [[190, 120, 60], [226, 162, 84], [244, 204, 126], [252, 230, 176], [255, 246, 218]]));
const paperLantern = (t, paper) => {
  t.each((x, y, px, py) => {
    const e = Math.min(y, N - 1 - y);
    if (e < 3) { t.set(x, y, t.grain(ramp(PAL.wood, 0.25), 4)); return; }
    const g = 1 - Math.abs(px - 16) / 18;
    let f = 0.35 + g * 0.5 + (fbm(px, py, 8, 2, t.seed, 2) - 0.5) * 0.15;
    if (y % 6 === 0) f -= 0.2;
    t.set(x, y, t.grain(ramp(paper, f), 3));
  });
};
def('lumen_lanterns', 'paper_lantern', (t) => paperLantern(t, [[120, 30, 26], [168, 52, 38], [206, 86, 56], [232, 132, 90], [246, 186, 140]]));
def('lumen_lanterns', 'yellow_paper_lantern', (t) => paperLantern(t, [[132, 96, 18], [188, 144, 30], [226, 190, 52], [244, 218, 104], [252, 238, 170]]));
def('lumen_lanterns', 'blue_paper_lantern', (t) => paperLantern(t, [[24, 38, 104], [40, 64, 156], [70, 100, 196], [116, 146, 224], [176, 196, 242]]));
def('lumen_lanterns', 'violet_paper_lantern', (t) => paperLantern(t, [[62, 24, 96], [96, 44, 142], [132, 76, 182], [170, 120, 214], [210, 176, 238]]));
def('lumen_lanterns', 'sea_lamp', (t) => {
  t.each((x, y, px, py) => {
    const dx = Math.abs(px - 16), dy = Math.abs(py - 16);
    const cell = (Math.floor(px / 8) + Math.floor(py / 8)) % 2;
    let f = 0.45 + (1 - Math.max(dx, dy) / 16) * 0.4 + (cell ? 0.06 : -0.04) + (fbm(px, py, 4, 2, t.seed) - 0.5) * 0.2;
    if (x % 8 === 0 || y % 8 === 0) f -= 0.25;
    t.set(x, y, t.grain(ramp(PAL.sky, f), 3));
  });
});

// ===== Verdant Wilds =====
// Flowers the game lacks; the game has ferns, cattails, moss, boulders and fallen logs.
const LAV = [[70, 52, 110], [98, 76, 146], [128, 104, 178], [164, 140, 206], [200, 184, 230]];
def('verdant_wilds', 'lavender', (t) => {
  blades(t, 7, { minH: 8, maxH: 16, olive: 0.6 });
  for (let k = 0; k < 7; k++) {
    const x = 4 + t.ri(24), top = 3 + t.ri(10);
    for (let y = top; y < 28; y++) t.put(x, y, t.grain(ramp([[70, 92, 60], [100, 120, 80]], 0.5), 4));
    for (let y = top; y < top + 8; y++) { t.put(x + (y % 2 ? 1 : -1), y, t.grain(ramp(LAV, 0.4 + t.rnd() * 0.4), 5)); t.put(x, y, t.grain(ramp(LAV, 0.6), 5)); }
  }
});
def('verdant_wilds', 'bluebell', (t) => {
  const BLUE = [[40, 52, 120], [58, 76, 160], [84, 106, 196], [124, 146, 224], [176, 192, 244]];
  for (const x0 of [9, 16, 23]) {
    let x = x0;
    for (let y = 31; y > 8; y--) { t.put(Math.round(x), y, t.grain(ramp(PAL.grass, 0.45), 4)); if (y < 14) x += 0.5; }
    for (let k = 0; k < 4; k++) {
      const bx = Math.round(x0 + 1 + k * 1.3), by = 10 + k * 4;
      for (let y = 0; y < 3; y++) for (let dx = -1; dx <= 1; dx++) if (!(y === 0 && dx !== 0)) t.put(bx + dx, by + y, t.grain(ramp(BLUE, 0.45 + y * 0.12 - dx * 0.1), 5));
    }
  }
  leaf(t, 12, 28, -1, 7); leaf(t, 20, 27, 1, 7);
});
def('verdant_wilds', 'marigold', (t) => {
  stem(t, 16, 14); leaf(t, 16, 26, -1); leaf(t, 17, 22, 1);
  blossom(t, 16, 12, [[150, 72, 18], [196, 108, 26], [226, 146, 40], [240, 184, 80]], [[90, 46, 20], [120, 64, 28]], 9, 3.2);
});
def('verdant_wilds', 'snowdrop', (t) => {
  for (const x0 of [11, 20]) {
    let x = x0;
    for (let y = 31; y > 11; y--) { t.put(Math.round(x), y, t.grain(ramp(PAL.grass, 0.5), 4)); if (y < 16) x += 0.6; }
    const bx = Math.round(x) + 1, by = 13;
    for (let y = 0; y < 6; y++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) <= 1 + (y > 2 ? 1 : 0) && !(y === 0 && dx)) t.put(bx + dx, by + y, t.grain(ramp(PAL.cloth, 0.75 + y * 0.03 - dx * 0.05), 3));
    t.put(bx, by + 5, [120, 160, 90]);
  }
});
// Heather (highland steppe, shrubland): low woody sprigs with tight pink-mauve bells.
def('verdant_wilds', 'heather', (t) => {
  const HEATH = [[110, 44, 92], [148, 64, 124], [186, 96, 158], [214, 138, 186], [236, 184, 214]];
  for (const x0 of [6, 11, 16, 21, 26]) {
    let x = x0 + t.rnd() * 2 - 1;
    const top = 10 + t.ri(8);
    for (let y = 31; y > top; y--) { t.put(Math.round(x), y, t.grain(ramp([[70, 52, 40], [96, 74, 52], [70, 96, 56]], y > 24 ? 0.4 : 0.9), 4)); x += (t.rnd() - 0.5) * 0.5; }
    for (let y = top - 2; y < top + 9; y++) for (const dx of [-1, 1]) if (t.rnd() < 0.8) t.put(Math.round(x) + dx, y, t.grain(ramp(HEATH, 0.3 + t.rnd() * 0.5), 5));
  }
});
// Marsh iris (swamp, mangrove coast): sword leaves and a violet flower with a gold flash.
def('verdant_wilds', 'marsh_iris', (t) => {
  for (const [x0, h, lean] of [[11, 18, -0.15], [14, 22, -0.05], [19, 21, 0.06], [22, 16, 0.18]]) {
    let x = x0;
    for (let k = 0; k < h; k++) { for (const dx of [0, 1]) t.put(Math.round(x) + dx, 31 - k, t.grain(ramp(PAL.leaf, 0.35 + k / h * 0.4 - dx * 0.1), 4)); x += lean; }
  }
  stem(t, 16, 9);
  blossom(t, 16, 8, [[64, 40, 120], [96, 64, 168], [132, 100, 206], [176, 150, 232]], [[200, 150, 30], [240, 200, 70]], 3, 4);
});
// Fire lily (savanna): a tall stem with a red-orange trumpet flower.
def('verdant_wilds', 'fire_lily', (t) => {
  stem(t, 16, 11); leaf(t, 16, 27, -1, 7); leaf(t, 17, 23, 1, 7); leaf(t, 16, 18, -1, 5);
  blossom(t, 16, 9, [[150, 26, 14], [204, 52, 20], [236, 96, 30], [250, 160, 70]], [[240, 210, 90], [255, 236, 150]], 6, 3.4);
});

// ===== Runic Arcana =====
// Lumina ore lies deep (y 8 to 36, below the game's iron), mostly in Deepstone: painted on it.
def('runic_arcana', 'lumina_ore', (t) => crystalOre(t, PAL.lumina, { n: 4, base: DEEPSTONE, glow: true }));
def('runic_arcana', 'lumina_shard', (t) => shard(t, PAL.lumina));
def('runic_arcana', 'wand_blink', (t) => wand(t, PAL.lumina, { band: PAL.silver }));
def('runic_arcana', 'wand_growth', (t) => wand(t, [[40, 90, 40], [60, 130, 56], [96, 170, 80], [150, 210, 120], [210, 240, 180]]));
def('runic_arcana', 'wand_light', (t) => wand(t, GLOW, { band: PAL.copper }));
def('runic_arcana', 'wisp_light', (t) => {
  t.clear();
  t.each((x, y, px, py) => {
    const d = Math.hypot(px - 16, py - 16);
    if (d < 4.2) t.set(x, y, ramp(GLOW, 1 - d / 5));
    else if (d < 5.4 && (x + y) % 2 === 0) t.set(x, y, ramp(GLOW, 0.4));
  });
});
// The slate grey the runes and waystones are cut from.
const RUNE_SLATE = [[46, 52, 60], [60, 66, 74], [74, 80, 88], [88, 94, 102], [104, 110, 118]];
const rune = (t, glyph, ink) => {
  const SLATE = RUNE_SLATE;
  t.shape((px, py) => {
    const dx = px - 16, dy = py - 16;
    if (Math.abs(dx) > 11 || Math.abs(dy) > 13 || Math.abs(dx) + Math.abs(dy) > 21) return null;
    if (glyph(dx, dy)) return ramp(ink, 0.55 + t.rnd() * 0.25);
    return ramp(SLATE, 0.45 + (-dx - dy) * 0.012 + (fbm(px, py, 4, 2, t.seed) - 0.5) * 0.3);
  });
};
def('runic_arcana', 'rune_healing', (t) => rune(t, (dx, dy) => (Math.abs(dx) < 1.3 && Math.abs(dy) < 7) || (Math.abs(dy) < 1.3 && Math.abs(dx) < 6), [[120, 30, 40], [190, 70, 70], [240, 140, 130]]));
def('runic_arcana', 'rune_daybreak', (t) => rune(t, (dx, dy) => { const r = Math.hypot(dx, dy + 2); return (r < 4) || (dy < 7 && dy > 5.5 && Math.abs(dx) < 8) || (r > 6 && r < 7.4 && dy < 0 && Math.abs(dx) < 7 && Math.abs(Math.atan2(dy + 2, dx) * 6 % 1) < 0.35); }, GLOW));
def('runic_arcana', 'altar_top', (t) => {
  polished(t, RUNE_SLATE);
  t.each((x, y, px, py) => {
    const r = Math.hypot(px - 16, py - 16);
    if (r > 10 && r < 11.5) t.set(x, y, ramp(PAL.lumina, 0.6 + t.rnd() * 0.2));
    const a = Math.atan2(py - 16, px - 16);
    if (r < 9 && Math.abs(Math.sin(a * 3)) < 0.12 && r > 3) t.set(x, y, ramp(PAL.lumina, 0.5));
    if (r < 2.2) t.set(x, y, ramp(PAL.lumina, 0.9));
  });
});
def('runic_arcana', 'altar_side', (t) => {
  bricks(t, RUNE_SLATE, RUNE_SLATE.map((c) => mul3(c, 0.6)), { w: 16, h: 8 });
  for (let x = 2; x < 30; x++) if (x % 4 !== 3) t.set(x, 3, ramp(PAL.lumina, 0.55 + (x % 4) * 0.1));
});

// ===== Wayfarer Stones =====
def('wayfarer_stones', 'waystone_side', (t) => {
  bricks(t, PAL.stone, [[56, 55, 54], [70, 68, 65]], { w: 32, h: 16, offset: 0 });
  t.each((x, y, px, py) => {
    const dx = Math.abs(px - 16), dy = py - 16;
    if (dx < 3 && Math.abs(dy) < 9 && (dx < 1 || Math.abs(dy) % 6 < 1.2)) t.set(x, y, ramp(PAL.sky, 0.55 + t.rnd() * 0.25));
  });
});
def('wayfarer_stones', 'waystone_top', (t) => {
  polished(t, PAL.stone);
  t.each((x, y, px, py) => { const r = Math.hypot(px - 16, py - 16); if (r > 6 && r < 7.6) t.set(x, y, ramp(PAL.sky, 0.6)); if (r < 2.5) t.set(x, y, ramp(PAL.sky, 0.85)); });
});
def('wayfarer_stones', 'return_scroll', (t) => t.shape((px, py) => {
  const [u, v] = toolUV(px, py);
  if (u > 3 && u < 29 && Math.abs(v) < 6) {
    if (u < 6 || u > 26) return ramp(PAL.wood, 0.4 - v * 0.03);
    return ramp(PAL.cloth, 0.6 - Math.abs(v) * 0.02 + (Math.abs(v - 2) < 0.6 && u > 9 && u < 22 ? -0.35 : 0) + (Math.abs(v + 1) < 0.6 && u > 9 && u < 19 ? -0.35 : 0));
  }
  return null;
}));

// ===== Brassworks Engineering =====
const machineSide = (t, accent, icon) => {
  metalBlock(t, PAL.brass);
  t.each((x, y, px, py) => {
    const e = Math.min(x, y, N - 1 - x, N - 1 - y);
    if (e >= 6) t.set(x, y, t.grain(ramp([[34, 30, 26], [52, 46, 40], [70, 62, 54]], 0.4 + fbm(px, py, 8, 2, t.seed) * 0.3), 3));
    if (e === 6) t.set(x, y, ramp(PAL.brass, 0.2));
    if (e >= 7 && icon(px - 16, py - 16)) t.set(x, y, t.grain(ramp(accent, 0.55), 4));
  });
};
def('brassworks', 'cobble_gen_side', (t) => machineSide(t, PAL.stone, (dx, dy) => (Math.abs(dx) + Math.abs(dy) < 7 && (Math.floor((dx + 8) / 3) + Math.floor((dy + 8) / 3)) % 2 === 0)));
def('brassworks', 'drill_side', (t) => machineSide(t, PAL.silver, (dx, dy) => dy > -8 && dy < 8 && Math.abs(dx) < (8 - dy) * 0.45 && (Math.floor(dy + 20) % 4 < 3)));
def('brassworks', 'harvester_side', (t) => machineSide(t, WHEAT, (dx, dy) => (Math.abs(dx) < 1 && dy > -6) || (Math.abs(Math.abs(dx) - 3) < 1 && dy > -4 - Math.abs(dx) && dy < 0) || (Math.abs(dx) < 4 && Math.abs(dy - 3) < 0.8)));
def('brassworks', 'machine_top', (t) => {
  metalBlock(t, PAL.brass);
  t.each((x, y, px, py) => { const r = Math.hypot(px - 16, py - 16), a = Math.atan2(py - 16, px - 16); if (r < (Math.cos(a * 8) > 0.2 ? 10 : 8) && r > 3) t.set(x, y, t.grain(ramp(PAL.bronze, 0.45 + (-px - py + 32) * 0.01), 4)); });
});
def('brassworks', 'brass_gear', (t) => gear(t, PAL.brass));

// ===== Compact Blocks =====
const cobbleBase = (t) => cobble(t);
def('compact_blocks', 'compressed_cobble', (t) => compressed(t, cobbleBase, 1));
def('compact_blocks', 'double_compressed_cobble', (t) => compressed(t, cobbleBase, 2));
def('compact_blocks', 'compressed_dirt', (t) => compressed(t, (u) => soil(u), 1));
def('compact_blocks', 'compressed_sand', (t) => compressed(t, (u) => grainy(u, PAL.sand), 1));
def('compact_blocks', 'compressed_gravel', (t) => compressed(t, (u) => cobble(u, [[78, 74, 70], [98, 93, 88], [118, 112, 105], [138, 131, 122], [156, 149, 140]], { stones: 28 }), 1));
// The 2.5 materials with no storage form of their own.
const SLATE_COBBLE = [[60, 64, 70], [76, 80, 88], [92, 96, 104], [108, 112, 120], [124, 128, 136]];
const DEEP_COBBLE = [[40, 42, 50], [54, 56, 66], [68, 70, 80], [84, 86, 96], [100, 102, 112]];
const RED_SAND = [[150, 78, 38], [170, 94, 48], [188, 110, 60], [204, 128, 76], [218, 148, 96]];
const BLACK_SAND = [[26, 26, 30], [38, 38, 43], [52, 52, 58], [68, 68, 74], [86, 86, 92]];
const DARK_MORTAR = [[30, 31, 36], [40, 41, 46], [50, 51, 56]];
def('compact_blocks', 'compressed_cobbled_slate', (t) => compressed(t, (u) => cobble(u, SLATE_COBBLE, { mortar: DARK_MORTAR, stones: 14 }), 1));
def('compact_blocks', 'compressed_cobbled_deepstone', (t) => compressed(t, (u) => cobble(u, DEEP_COBBLE, { mortar: DARK_MORTAR, stones: 9 }), 1));
def('compact_blocks', 'compressed_red_sand', (t) => compressed(t, (u) => grainy(u, RED_SAND), 1));
def('compact_blocks', 'compressed_black_sand', (t) => compressed(t, (u) => grainy(u, BLACK_SAND), 1));

// ===== Survivalist's Kit =====
def('survivalist_kit', 'bandage', (t) => t.shape((px, py) => {
  const l = sphere(px, py, 16, 16, 10, 8);
  if (l === null) return null;
  if (Math.hypot(px - 16, py - 16) < 3) return ramp(PAL.cloth, 0.2);
  return ramp(PAL.cloth, 0.35 + l * 0.6 + (Math.floor(Math.hypot(px - 16, py - 16)) % 3 === 0 ? -0.1 : 0));
}));
def('survivalist_kit', 'medkit', (t) => t.shape((px, py) => {
  const dx = px - 16, dy = py - 17;
  if (py > 5 && py < 9 && Math.abs(dx) < 5 && Math.abs(dx) > 2.5) return ramp(PAL.handle, 0.4);
  if (Math.abs(dx) > 12 || Math.abs(dy) > 9) return null;
  if ((Math.abs(dx) < 1.8 && Math.abs(dy) < 5.5) || (Math.abs(dy) < 1.8 && Math.abs(dx) < 5.5)) return ramp(PAL.cloth, 0.85);
  return ramp([[110, 30, 30], [150, 44, 40], [184, 70, 60], [206, 110, 96]], 0.45 - dy * 0.02 - dx * 0.01);
}));
def('survivalist_kit', 'bedroll', (t) => t.shape((px, py) => {
  const [u, v] = toolUV(px, py);
  if (u < 5 || u > 28 || Math.abs(v) > 6.5) return null;
  if (Math.abs(u - 10) < 1 || Math.abs(u - 23) < 1) return ramp(PAL.handle, 0.3);
  const GREEN = [[44, 62, 40], [62, 84, 54], [82, 106, 70], [108, 130, 92]];
  return ramp(u > 26 ? PAL.cloth : GREEN, 0.5 - v * 0.06 + (u > 26 ? Math.sin(Math.hypot(u - 28, v) * 1.5) * 0.15 : 0));
}));
def('survivalist_kit', 'campfire_side', (t) => {
  t.clear();
  for (const [y0, k] of [[24, 0], [18, 1]]) for (let y = y0; y < y0 + 5; y++) for (let x = 2; x < 30; x++) t.set(x, y, t.grain(ramp(PAL.wood, 0.3 + (y - y0) * 0.08 + (k ? 0.1 : 0) - (x % 7 === 0 ? 0.15 : 0)), 5));
  for (let y = 3; y < 18; y++) for (let x = 6; x < 26; x++) {
    const dx = x + 0.5 - 16, h = 17 - y;
    if (Math.abs(dx) > (15 - h) * 0.6 + Math.sin(x * 1.7) * 1.5) continue;
    t.set(x, y, ramp([[196, 92, 34], [236, 146, 54], [252, 204, 112], [255, 240, 196]], clamp(1 - Math.abs(dx) / 9 - h / 22)));
  }
});
def('survivalist_kit', 'campfire_top', (t) => {
  soil(t, PAL.coal.map((c) => mul3(c, 1.6)));
  t.each((x, y, px, py) => {
    const r = Math.hypot(px - 16, py - 16);
    if (r < 8) t.set(x, y, ramp([[160, 60, 20], [220, 120, 40], [252, 196, 100], [255, 236, 190]], clamp(1 - r / 8 + (t.rnd() - 0.5) * 0.3)));
    if (Math.abs(Math.abs(px - 16) - Math.abs(py - 16)) < 1.5 && r < 14 && r > 6) t.set(x, y, t.grain(ramp(PAL.wood, 0.4), 4));
  });
});
def('survivalist_kit', 'trail_rations', (t) => t.shape((px, py) => {
  const dx = px - 16, dy = py - 16;
  if (Math.abs(dx) > 12 || Math.abs(dy) > 7) return null;
  if (Math.abs(dx) > 9) return ramp(PAL.cloth, 0.4 + (Math.floor(py) % 2 ? 0.1 : 0));
  return ramp([[100, 80, 50], [140, 112, 70], [176, 144, 96], [200, 172, 124]], 0.45 - dy * 0.03 + (Math.abs(dx) < 4 && Math.abs(dy) < 3 ? 0.25 : 0));
}));

// ===== Builder's Wand =====
def('builders_wand', 'builders_wand', (t) => wand(t, PAL.sky, { shaft: PAL.bronze, band: PAL.brass }));
def('builders_wand', 'architects_wand', (t) => wand(t, PAL.lumina.map((c) => mix3(c, [255, 210, 120], 0.3)), { shaft: PAL.silver, band: PAL.brass }));

// ===== Lift Blocks =====
def('lift_blocks', 'lift', (t) => {
  metalBlock(t, PAL.silver);
  t.each((x, y, px, py) => {
    const dx = px - 16, dy = py - 16;
    if (Math.abs(dx) < 7 - Math.abs(dy + 4) * 1.2 && dy < -1 && dy > -9) t.set(x, y, ramp(PAL.sky, 0.6));
    if (Math.abs(dx) < 7 - Math.abs(dy - 4) * 1.2 && dy > 1 && dy < 9) t.set(x, y, ramp(PAL.sky, 0.45));
  });
});

// ---------- write ----------
const only = process.argv[2];
let written = 0;
const perMod = {};
for (const d of defs) {
  if (only && d.mod !== only) continue;
  const t = new Tex(`${d.mod}/${d.name}`);
  d.fn(t);
  const dir = path.join(ROOT, d.mod, 'textures');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${d.name}.png`), t.png());
  perMod[d.mod] = (perMod[d.mod] || 0) + 1;
  written++;
}
for (const [m, n] of Object.entries(perMod)) console.log(`${m.padEnd(20)} ${n} textures`);
console.log(`${written} textures (N=${N})`);
