// Brassworks Engineering: three simple machines that work while their chunk is loaded.
//
//   Cobblestone Generator - makes one cobblestone every 3 seconds.
//   Drill Rig             - burns coal or charcoal (16 blocks each; a coal block 144) to mine the
//                           shaft below it, down to the bottom of the world (it stops at water,
//                           unbreakable blocks and other Brassworks machines).
//   Crop Harvester        - harvests ripe crops within 4 blocks (the game's and any mod's api.crops
//                           crops) and replants them; unripe crops are left alone.
//
// Right-click a machine to collect what it made; sneak + right-click for its status;
// right-click a drill rig while holding fuel to fuel it. Breaking a machine drops its contents.
//
// A mod cannot ask the game whether a block is a ripe crop or what it is replanted as (API gap), so
// crops are read from block names: the game's stages are "<CROP>_<n>" (GAME_CROPS gives each crop's
// last stage and seed), a mod crop's "mod:key", "mod:key~1", ... (ripe: no further stage). Runic
// Arcana reads crops the same way, with its own copy of this logic.

/**
 * The game's field crops (game 2.5, src/content.js CROPS): the name prefix of their stage blocks,
 * their last (ripe) stage and the seed a replant uses. The pumpkin has no ripe stage (its vine grows
 * a Pumpkin block), so it is not here.
 */
export const GAME_CROPS = {
  WHEAT_CROP: { last: 3, seed: 'WHEAT_SEEDS' }, CARROT_CROP: { last: 3, seed: 'CARROT' }, POTATO_CROP: { last: 3, seed: 'POTATO' },
  TOMATO_CROP: { last: 3, seed: 'TOMATO_SEEDS' }, FLAX_CROP: { last: 3, seed: 'FLAX_SEEDS' },
};
/** Fuel the drill rig burns, by game name: blocks mined for one. */
export const DRILL_FUEL = { COAL: 16, CHARCOAL: 16, COAL_BLOCK: 144 };
/** The drill rig digs as a stone pickaxe (the one in its recipe): it keeps what that harvests. */
export const DRILL_TIER = 2;

/** "Is this block a ripe crop": returns block id -> { replant: first stage's id, seed: id or null }, or null. */
export function ripeCrops(api) {
  const known = new Map();
  const idOf = (name) => { try { return api.id(name); } catch { return null; } };
  const isPlant = (id) => id !== null && api.blocks.info(id)?.shape === 'cross';
  const look = (id) => {
    const name = api.world.nameOf(id);
    if (!name) return null;
    if (name.includes(':')) {
      // A mod crop's ripe stage is "mod:key~n" with no "mod:key~(n + 1)"; it replants as "mod:key".
      const m = /^(.+)~(\d+)$/.exec(name);
      if (!m || !isPlant(id) || isPlant(idOf(`${m[1]}~${+m[2] + 1}`))) return null;
      const first = idOf(m[1]);
      return isPlant(first) ? { replant: first, seed: null } : null;
    }
    const m = /^(.+)_(\d+)$/.exec(name);
    const crop = m && GAME_CROPS[m[1]];
    if (!crop || +m[2] !== crop.last) return null;
    return { replant: idOf(`${m[1]}_0`), seed: idOf(crop.seed) };
  };
  return (id) => {
    if (!known.has(id)) known.set(id, look(id));
    return known.get(id);
  };
}

export default function init(api) {
  const M = (k) => api.id(`brassworks:${k}`);
  const TYPES = new Map([[M('cobble_generator'), 'generator'], [M('drill_rig'), 'drill'], [M('crop_harvester'), 'harvester']]);
  const COBBLE = api.id('COBBLE'), WATER = api.id('WATER');
  const FARMLAND = new Set([api.id('FARMLAND'), api.id('FARMLAND_WET')]);
  const FUEL = new Map(Object.entries(DRILL_FUEL).map(([k, n]) => [api.id(k), n]));
  const COAL = api.id('COAL'), COAL_PER = DRILL_FUEL.COAL;
  const CAP = 256;
  const PERIOD = { generator: 3, drill: 1.5, harvester: 4 };
  const ripe = ripeCrops(api);
  let machines = null;
  let dirty = false;

  // Buffers are kept by block/item name (ids are only stable within one installation).
  const name = (id) => api.world.nameOf(id);
  const idOf = (n) => { try { return api.id(n); } catch { return null; } };
  const key = (x, y, z) => `${x},${y},${z}`;
  const held = (m) => Object.values(m.buf).reduce((a, n) => a + n, 0);
  const add = (m, id, n) => {
    const room = CAP - held(m), k = name(id);
    if (room <= 0 || !k) return false;
    m.buf[k] = (m.buf[k] || 0) + Math.min(room, n);
    dirty = true;
    return true;
  };
  const fresh = (type) => ({ type, buf: {}, fuel: 0, depth: 0, t: 0, done: false });

  api.events.on('ready', () => { machines = api.storage.get('machines', {}); });
  const save = () => { if (dirty) { api.storage.set('machines', machines); dirty = false; } };

  api.events.on('blockPlaced', ({ x, y, z, id }) => {
    const type = TYPES.get(id);
    if (!type || !machines) return;
    machines[key(x, y, z)] = fresh(type);
    dirty = true; save();
  });

  api.events.on('blockBroken', ({ x, y, z }) => {
    const m = machines && machines[key(x, y, z)];
    if (!m) return;
    for (const [k, n] of Object.entries(m.buf)) { const id = idOf(k); if (id !== null) api.world.dropItem(x + 0.5, y + 0.5, z + 0.5, id, n); }
    if (m.fuel >= COAL_PER) api.world.dropItem(x + 0.5, y + 0.5, z + 0.5, COAL, Math.floor(m.fuel / COAL_PER));
    delete machines[key(x, y, z)];
    dirty = true; save();
  });

  // ---------- machine steps ----------
  // What the drill keeps from a block: what a stone pickaxe harvests (nothing from a harder ore).
  const keeps = (b) => {
    const info = api.blocks.info(b);
    if (!info.tool || !info.tier) return true;
    return info.tool === 'pickaxe' && info.tier <= DRILL_TIER;
  };

  // The 1.0 rules: the drill mines the column below it; it goes through air and plants (cross
  // blocks) for free, and stops for good at the bottom of the world (below y 1), at water, and at a
  // block nothing can break (hardness below 0: bedrock, lava and other fluids). New in 2.0: it also
  // stops at any block of a mod that is not an ore (key not ending in _ore): another Brassworks
  // machine, a waystone, an altar. api.world.breakBlock sends no blockBroken, so breaking such a
  // block would lose what its mod keeps for it (a machine's contents, a waystone's entry).
  const modBlockStops = (info) => !!info && typeof info.key === 'string' && info.key.includes(':') && !info.key.endsWith('_ore');
  function stepDrill(m, x, y, z) {
    if (m.done || m.fuel <= 0) return;
    // Skip through air without using fuel, up to a few blocks per step.
    for (let tries = 0; tries < 8; tries++) {
      const ty = y - 1 - m.depth;
      const b = ty >= 1 ? api.world.getBlock(x, ty, z) : -1;
      const info = b > 0 ? api.blocks.info(b) : null;
      if (b === -1 || b === WATER || (info && info.hardness < 0) || TYPES.has(b) || modBlockStops(info)) { m.done = true; dirty = true; return; }
      m.depth++; dirty = true;
      if (b === 0 || (info && info.shape === 'cross')) { if (b) api.world.breakBlock(x, ty, z, { drops: false }); continue; }
      const drops = keeps(b) ? api.blocks.drops(b) : [];
      if (held(m) + drops.reduce((a, [, n]) => a + n, 0) > CAP) { m.depth--; return; } // full: wait to be emptied
      api.world.breakBlock(x, ty, z, { drops: false });
      for (const [id, n] of drops) add(m, id, n);
      m.fuel--;
      return;
    }
  }

  // Ripe crops within 4 blocks are harvested into the buffer. On farmland the crop is replanted at
  // its first stage (a game crop's replant uses one of its seeds from the harvest); off farmland,
  // where a crop cannot stand, it is only picked. Unripe crops are never touched.
  function stepHarvester(m, x, y, z) {
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) for (let dy = -1; dy <= 1; dy++) {
      const px = x + dx, py = y + dy, pz = z + dz, b = api.world.getBlock(px, py, pz);
      const crop = b ? ripe(b) : null;
      if (!crop) continue;
      const replant = FARMLAND.has(api.world.getBlock(px, py - 1, pz));
      const out = api.blocks.drops(b);
      if (replant && crop.seed !== null) {
        const s = out.find(([id, n]) => id === crop.seed && n > 0);
        if (s) s[1]--;
      }
      if (held(m) + out.reduce((a, [, n]) => a + n, 0) > CAP) return;
      if (!api.world.setBlock(px, py, pz, replant ? crop.replant : 0)) continue;
      for (const [id, n] of out) if (n > 0) add(m, id, n);
      m.crops = true;
    }
  }

  api.events.on('tick', ({ dt }) => {
    if (!machines) return;
    for (const [k, m] of Object.entries(machines)) {
      if ((m.t += dt) < PERIOD[m.type]) continue;
      m.t = 0;
      const [x, y, z] = k.split(',').map(Number);
      if (!api.world.isLoaded(x, z)) continue;
      if (!TYPES.has(api.world.getBlock(x, y, z))) { delete machines[k]; dirty = true; continue; } // removed some other way
      if (m.type === 'generator') add(m, COBBLE, 1);
      else if (m.type === 'drill') stepDrill(m, x, y, z);
      else stepHarvester(m, x, y, z);
    }
    save();
  });

  // ---------- interaction ----------
  const label = (k) => { const id = idOf(k); return (id !== null && api.items.info(id)) || { name: k }; };
  api.events.on('useItem', (e) => {
    if (!e.hit || !machines) return;
    const k = key(e.hit.x, e.hit.y, e.hit.z), m = machines[k];
    if (!m) {
      if (!TYPES.has(e.hit.id)) return;
      // A machine from before this world tracked it: adopt it.
      machines[k] = fresh(TYPES.get(e.hit.id));
      dirty = true; save();
      e.preventDefault();
      api.ui.toast('Machine connected');
      return;
    }
    e.preventDefault();
    if (m.type === 'drill' && FUEL.has(e.item)) {
      const n = Math.min(e.count, 8);
      if (api.player.take(e.item, n)) { m.fuel += n * FUEL.get(e.item); dirty = true; save(); api.ui.toast(`Drill fuel: ${m.fuel} blocks`); }
      return;
    }
    if (api.player.stats().sneaking) {
      const parts = Object.entries(m.buf).map(([id, n]) => `${n} ${label(id).name}`);
      let status = parts.length ? `Holding ${parts.join(', ')}` : 'Empty';
      if (m.type === 'drill') status += ` · fuel ${m.fuel} · depth ${m.depth}${m.done ? ' · finished' : ''}`;
      api.ui.toast(status);
      return;
    }
    const entries = Object.entries(m.buf);
    if (!entries.length) { api.ui.toast(m.type === 'drill' && m.fuel <= 0 && !m.done ? 'The drill needs coal or charcoal' : 'Nothing to collect yet'); return; }
    for (const [id, n] of entries) { const i = idOf(id); if (i !== null) api.player.give(i, n); }
    m.buf = {}; dirty = true; save();
    api.ui.sound('place', [e.hit.x + 0.5, e.hit.y + 0.5, e.hit.z + 0.5]);
    if (m.type === 'harvester' && m.crops) {
      m.crops = false;
      if (!api.achievements.has('clockwork_harvest')) api.achievements.grant('clockwork_harvest');
    }
  });
}
