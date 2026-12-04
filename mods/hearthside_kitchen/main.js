// Hearthside Kitchen: wild crops, planting and growth.
//
// Crops grow one stage at a time while their chunk is loaded. Planted crops are
// remembered per world, so they keep growing after a reload. Other mods can
// read globalThis.havenCrops to grow or harvest any crop (see README).
export default function init(api) {
  const id = (k) => api.id(`hearthside_kitchen:${k}`);
  const CROPS = [
    { seed: id('wheat_seeds'), young: id('wheat_young'), ripe: id('wheat_ripe'), biomes: ['plains', 'forest'] },
    { seed: id('tomato_seeds'), young: id('tomato_young'), ripe: id('tomato_ripe'), biomes: ['plains', 'badlands'] },
    { seed: id('berry_sprig'), young: id('berry_bush'), ripe: id('berry_bush_ripe'), biomes: ['forest', 'taiga', 'birch_forest'], bush: true },
  ];
  let planted = null; // Set of "x,y,z", filled once the world is loaded
  const save = () => api.storage.set('planted', [...planted]);
  const next = new Map();
  const ripe = new Map();
  for (const c of CROPS) {
    next.set(c.seed, c.young);
    next.set(c.young, c.ripe);
    // A bush keeps its roots when picked; the other crops are replanted from seed.
    ripe.set(c.ripe, { resetTo: c.bush ? c.young : c.seed });
  }
  // Shared convention used by Runic Arcana and Brassworks.
  globalThis.havenCrops = {
    next,
    ripe,
    /** Items a harvest yields, minus the one seed that is replanted. */
    harvest(ripeId) {
      const info = ripe.get(ripeId);
      if (!info) return [];
      const out = api.blocks.drops(ripeId);
      const seed = CROPS.find((c) => c.ripe === ripeId).seed;
      for (const s of out) if (s[0] === seed) { s[1] -= 1; break; }
      return out.filter(([, n]) => n > 0);
    },
    /** Tell the growth timer about a crop another mod placed with setBlock. */
    track(x, y, z) { if (planted) { planted.add(`${x},${y},${z}`); save(); } },
  };

  // ---------- wild patches ----------
  const SOIL = new Set([api.id('GRASS'), api.id('DIRT')]);
  const AIR = 0;
  api.events.on('chunkGenerated', (c) => {
    if (c.random(c.cx, 0, c.cz, 11) > 0.22) return;
    const lx = 3 + Math.floor(c.random(c.cx, 1, c.cz, 12) * 10), lz = 3 + Math.floor(c.random(c.cx, 2, c.cz, 13) * 10);
    const biome = c.biome(c.x0 + lx, c.z0 + lz);
    const options = CROPS.filter((k) => k.biomes.includes(biome));
    if (!options.length) return;
    const crop = options[Math.floor(c.random(c.cx, 3, c.cz, 14) * options.length)];
    for (let i = 0; i < 9; i++) {
      const x = c.x0 + lx + Math.floor(c.random(i, 4, c.cz, 15) * 5) - 2;
      const z = c.z0 + lz + Math.floor(c.random(i, 5, c.cx, 16) * 5) - 2;
      const y = c.topY(x, z);
      if (y < 1 || !SOIL.has(c.getBlock(x, y, z)) || c.getBlock(x, y + 1, z) !== AIR) continue;
      c.setBlock(x, y + 1, z, crop.ripe);
    }
  });

  // ---------- planting and growth ----------
  const TALL_GRASS = api.id('TALL_GRASS');
  const growing = new Set(next.keys());
  api.events.on('ready', () => { planted = new Set(api.storage.get('planted', [])); });

  api.events.on('blockPlaced', ({ x, y, z, id: b }) => {
    if (growing.has(b) && planted) { planted.add(`${x},${y},${z}`); save(); }
  });
  api.events.on('blockBroken', ({ x, y, z, id: b }) => {
    if (planted && planted.delete(`${x},${y},${z}`)) save();
    // Tall grass sometimes hides seeds.
    if (b === TALL_GRASS && api.player.stats().mode === 'survival' && Math.random() < 0.08) {
      const crop = CROPS[Math.random() < 0.6 ? 0 : 1];
      api.world.dropItem(x + 0.5, y + 0.3, z + 0.5, crop.seed, 1);
    }
  });

  let timer = 0;
  api.events.on('tick', ({ dt }) => {
    if (!planted || (timer += dt) < 5) return;
    timer = 0;
    let changed = false;
    for (const key of planted) {
      const [x, y, z] = key.split(',').map(Number);
      if (!api.world.isLoaded(x, z)) continue;
      const b = api.world.getBlock(x, y, z);
      if (!growing.has(b)) { planted.delete(key); changed = true; continue; }
      if (Math.random() > 0.12) continue;
      api.world.setBlock(x, y, z, next.get(b));
      if (!growing.has(next.get(b))) planted.delete(key);
      changed = true;
    }
    if (changed) save();
  });

  // Right-click a ripe berry bush to pick it without uprooting it.
  const BUSH_RIPE = id('berry_bush_ripe'), BUSH = id('berry_bush');
  api.events.on('useItem', (e) => {
    if (!e.hit || e.hit.id !== BUSH_RIPE) return;
    e.preventDefault();
    const { x, y, z } = e.hit;
    api.world.setBlock(x, y, z, BUSH);
    api.player.give(id('berries'), 2 + (Math.random() < 0.5 ? 1 : 0));
    api.ui.sound('place', [x + 0.5, y + 0.5, z + 0.5]);
    planted.add(`${x},${y},${z}`); save();
  });
}
