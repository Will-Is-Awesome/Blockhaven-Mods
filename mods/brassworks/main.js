// Brassworks Engineering: three simple machines that work while their chunk is loaded.
//
//   Cobblestone Generator - makes one cobblestone every 3 seconds.
//   Drill Rig             - burns fuel to mine the shaft below it, down to the bottom of the world.
//                           It burns what the game's furnace burns, one block per 4 seconds the fuel
//                           would burn there (coal and charcoal 16 blocks, a block of coal 144); see
//                           drillBlocks for the fuels it does not take by hand.
//                           It stops at water, at blocks nothing can break and at any block with a
//                           use of its own (chests, furnaces, doors, any mod's machines, waystones).
//   Crop Harvester        - harvests ripe crops within 4 blocks (every crop the game knows, its own
//                           and every mod's) and replants them with one of their seeds. A pumpkin
//                           grown on farmland counts as a ripe crop (2.1.1) and is replanted as a
//                           vine.
//
// Each machine is a storage block (mod API 1.4): what it makes goes into its own 27 slots, which
// right-click opens like a chest, and breaking it drops them. A full machine waits to be emptied.
// Sneak + right-click shows its status. Right-click a drill rig while holding fuel to fuel it: the
// drill never burns what is in its slots, so it cannot run on coal it mined itself.
//
// Machines are tracked by position in api.storage ('machines'), with a drill's fuel and depth. A
// 2.0.0 world kept each machine's products there too ('buf'); they move into the machine's slots
// the first time its chunk is loaded.
//
// Mod API 2.0, server side: the machines are the world's, and work for everyone. A machine a player
// places remembers who placed it (`owner`, their name): Clockwork Harvest goes to that player when
// they are online. A machine with no owner (from a world before multiplayer, or placed by a script)
// gives it to the nearest player within 16 blocks, or to the only player when one plays alone.

/** The drill digs as a stone pickaxe (the one in its recipe): it keeps what that harvests. */
export const DRILL_TIER = 2;
/** Seconds of furnace burning per block the drill mines. */
export const SECONDS_PER_BLOCK = 4;

/** Fewest blocks one item must be worth for a click to fuel the drill (half a coal). */
export const MIN_FUEL_BLOCKS = 8;

/**
 * Blocks the drill mines for one of `item`: from the game's fuel list (api.recipes.fuelTime), or 0
 * if the drill does not take it by hand. It takes only stackable fuels worth at least
 * MIN_FUEL_BLOCKS: a lava bucket (one to a stack) is poured as usual and keeps its bucket, and a
 * player holding logs or planks opens the drill instead of burning them.
 */
export const drillBlocks = (api, item) => {
  if (item === null || item === undefined) return 0;
  const blocks = Math.floor(api.recipes.fuelTime(item) / SECONDS_PER_BLOCK);
  if (blocks < MIN_FUEL_BLOCKS || (api.items.info(item)?.stack ?? 1) <= 1) return 0;
  return blocks;
};

/**
 * "Is this block a ripe crop": returns block id -> { replant: first stage's id, seed: id or null,
 * farmlandOnly }, or null. A crop whose last stage grows into another block (the game's pumpkin
 * vine grows into a Pumpkin) has that block as its ripe form, but only on farmland: a pumpkin the
 * player placed elsewhere is left alone.
 */
export function ripeCrops(api) {
  const known = new Map();
  const grown = new Map();
  try {
    const vine = api.blocks.info(api.id('PUMPKIN_VINE_2'))?.crop;
    if (vine && vine.next != null && !api.blocks.info(vine.next)?.crop) grown.set(vine.next, { replant: vine.first, seed: vine.seed ?? null, farmlandOnly: true });
  } catch { /* a game without the pumpkin vine */ }
  const look = (id) => {
    if (grown.has(id)) return grown.get(id);
    const crop = api.blocks.info(id)?.crop;
    if (!crop || crop.wild || !crop.ripe) return null;
    return { replant: crop.first, seed: crop.seed ?? null, farmlandOnly: false };
  };
  return (id) => {
    if (!known.has(id)) known.set(id, look(id));
    return known.get(id);
  };
}

/**
 * Would every stack in `drops` ([[id, n], ...]) fit into `slots` (a container's slots(): stacks or
 * null)? `stackOf(id)` is how many of an item make a full stack.
 */
export function fits(slots, drops, stackOf) {
  const s = slots.map((x) => (x ? { id: x.id, count: x.count } : null));
  for (const [id, n0] of drops) {
    let n = n0;
    const max = stackOf(id);
    for (const x of s) if (n > 0 && x && x.id === id && x.count < max) { const k = Math.min(n, max - x.count); x.count += k; n -= k; }
    for (let i = 0; i < s.length && n > 0; i++) if (!s[i]) { const k = Math.min(n, max); s[i] = { id, count: k }; n -= k; }
    if (n > 0) return false;
  }
  return true;
}

/** How near a player must be to earn from a harvester that has no owner. */
export const NEAR = 16;

export default function init(api) {
  if (api.side !== 'server') return;
  const M = (k) => api.id(`brassworks:${k}`);
  const TYPES = new Map([[M('cobble_generator'), 'generator'], [M('drill_rig'), 'drill'], [M('crop_harvester'), 'harvester']]);
  const COBBLE = api.id('COBBLE'), WATER = api.id('WATER');
  const FARMLAND = new Set([api.id('FARMLAND'), api.id('FARMLAND_WET')]);
  const COAL = api.id('COAL'), COAL_BLOCKS = drillBlocks(api, COAL) || 16;
  const PERIOD = { generator: 3, drill: 1.5, harvester: 4 };
  const ripe = ripeCrops(api);
  const timers = new Map(); // position -> seconds since the machine last worked (not saved)
  let machines = null;
  let dirty = false;

  const idOf = (n) => { try { return api.id(n); } catch { return null; } };
  const key = (x, y, z) => `${x},${y},${z}`;
  // Records keep the 2.0.0 fields (an empty buf, t), so a world taken back to game 2.5.0 and the
  // 2.0.0 mod still finds machines it can run.
  const fresh = (type) => ({ type, buf: {}, fuel: 0, depth: 0, t: 0, done: false });
  const hasBuf = (m) => !!m.buf && Object.keys(m.buf).length > 0;
  const stackOf = (id) => api.items.info(id)?.stack || 64;

  api.events.on('ready', () => { machines = api.storage.get('machines', {}); });
  const save = () => { if (dirty) { api.storage.set('machines', machines); dirty = false; } };

  // A machine placed by a player, or by another mod's script that sends events.
  api.events.on('blockPlaced', ({ x, y, z, id, player }) => {
    const type = TYPES.get(id);
    if (!type || !machines) return;
    const m = machines[key(x, y, z)] = fresh(type);
    if (player) m.owner = player.name;
    dirty = true; save();
  });

  // The game drops what the machine's slots hold; a drill also gives back its unburnt coal.
  api.events.on('blockBroken', ({ x, y, z }) => {
    const m = machines && machines[key(x, y, z)];
    if (!m) return;
    forget(m, x, y, z);
  });
  function forget(m, x, y, z) {
    if (m.buf) for (const [k, n] of Object.entries(m.buf)) { const id = idOf(k); if (id !== null) api.world.dropItem(x + 0.5, y + 0.5, z + 0.5, id, n); }
    if (m.fuel >= COAL_BLOCKS) api.world.dropItem(x + 0.5, y + 0.5, z + 0.5, COAL, Math.floor(m.fuel / COAL_BLOCKS));
    delete machines[key(x, y, z)];
    timers.delete(key(x, y, z));
    dirty = true; save();
  }

  // A 2.0.0 machine's products (kept by name in 'buf') move into its slots; what does not fit is
  // dropped beside it. The record keeps an empty buf (see fresh).
  function migrate(m, x, y, z) {
    const box = api.world.container(x, y, z);
    if (!box) return;
    for (const [k, n] of Object.entries(m.buf)) {
      const id = idOf(k);
      if (id === null) continue;
      const left = box.add(id, n);
      if (left > 0) api.world.dropItem(x + 0.5, y + 1.2, z + 0.5, id, left);
    }
    m.buf = {};
    dirty = true;
  }

  // ---------- machine steps ----------
  // What the drill keeps from a block: what a stone pickaxe harvests (nothing from a harder ore).
  const keeps = (b) => {
    const info = api.blocks.info(b);
    if (!info.tool || !info.tier) return true;
    return info.tool === 'pickaxe' && info.tier <= DRILL_TIER;
  };

  // The drill mines the column below it; it goes through air and plants (cross blocks) for free,
  // and stops for good at the bottom of the world (below y 1), at water, at a block nothing can
  // break (hardness below 0: bedrock, lava and other fluids) and at a block with a use of its own
  // (`interactive`): a chest or furnace, another machine, a waystone, an altar. Blocks it breaks
  // send blockBroken, so another mod that keeps something for one of its blocks hears of it.
  function stepDrill(m, x, y, z, box) {
    if (m.done || m.fuel <= 0) return;
    // Skip through air without using fuel, up to a few blocks per step.
    for (let tries = 0; tries < 8; tries++) {
      const ty = y - 1 - m.depth;
      const b = ty >= 1 ? api.world.getBlock(x, ty, z) : -1;
      const info = b > 0 ? api.blocks.info(b) : null;
      if (b === -1 || b === WATER || (info && (info.hardness < 0 || info.interactive))) { m.done = true; dirty = true; return; }
      if (b === 0 || (info && info.shape === 'cross')) { m.depth++; dirty = true; if (b) api.world.breakBlock(x, ty, z, { drops: false, events: true }); continue; }
      const drops = keeps(b) ? api.blocks.drops(b) : [];
      if (!fits(box.slots(), drops, stackOf)) return; // full: wait to be emptied
      api.world.breakBlock(x, ty, z, { drops: false, events: true });
      for (const [id, n] of drops) if (n > 0) box.add(id, n);
      m.depth++; m.fuel--; dirty = true;
      return;
    }
  }

  // Ripe crops within 4 blocks are harvested into the slots. On farmland the crop is replanted at
  // its first stage with one of its seeds from the harvest (if it dropped one); off farmland, where
  // a crop cannot stand, it is only picked. Unripe crops are never touched.
  function stepHarvester(m, x, y, z, box) {
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) for (let dy = -1; dy <= 1; dy++) {
      const px = x + dx, py = y + dy, pz = z + dz, b = api.world.getBlock(px, py, pz);
      const crop = b ? ripe(b) : null;
      if (!crop) continue;
      const replant = FARMLAND.has(api.world.getBlock(px, py - 1, pz));
      if (crop.farmlandOnly && !replant) continue;
      const out = api.blocks.drops(b);
      if (replant && crop.seed !== null) {
        const s = out.find(([id, n]) => id === crop.seed && n > 0);
        if (s) s[1]--;
      }
      const kept = out.filter(([, n]) => n > 0);
      if (!fits(box.slots(), kept, stackOf)) return;
      if (!api.world.setBlock(px, py, pz, replant ? crop.replant : 0, { events: true })) continue;
      for (const [id, n] of kept) box.add(id, n);
      const who = harvesterOf(m, x, y, z);
      if (who && !who.achievements.has('clockwork_harvest')) who.achievements.grant('clockwork_harvest');
    }
  }

  // Who a harvester's work counts for: its owner if they are online; with no owner, the nearest
  // player within NEAR blocks, or the only player there is (a world played alone, as before
  // multiplayer, however far its maker stands). Null when there is nobody.
  function harvesterOf(m, x, y, z) {
    if (m.owner) { const p = api.players.byName(m.owner); return p && p.online ? p : null; }
    const all = api.players.list();
    if (all.length === 1) return all[0];
    let best = null, bestD = NEAR * NEAR;
    for (const p of all) {
      const [px, py, pz] = p.position();
      const d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2;
      if (d <= bestD) { best = p; bestD = d; }
    }
    return best;
  }

  api.events.on('tick', ({ dt }) => {
    if (!machines) return;
    for (const [k, m] of Object.entries(machines)) {
      const t = (timers.get(k) || 0) + dt;
      if (t < PERIOD[m.type]) { timers.set(k, t); continue; }
      timers.set(k, 0);
      const [x, y, z] = k.split(',').map(Number);
      if (!api.world.isLoaded(x, z)) continue;
      if (TYPES.get(api.world.getBlock(x, y, z)) !== m.type) { forget(m, x, y, z); continue; } // removed some other way
      if (hasBuf(m)) migrate(m, x, y, z);
      const box = api.world.container(x, y, z);
      if (!box) continue;
      if (m.type === 'generator') box.add(COBBLE, 1);
      else if (m.type === 'drill') stepDrill(m, x, y, z, box);
      else stepHarvester(m, x, y, z, box);
    }
    save();
  });

  // ---------- interaction ----------
  api.events.on('useItem', (e) => {
    const player = e.player;
    if (!player || !e.hit || !machines || e.defaultPrevented) return;
    const type = TYPES.get(e.hit.id);
    if (!type) return;
    const { x, y, z } = e.hit, k = key(x, y, z);
    let m = machines[k];
    if (!m) { m = machines[k] = fresh(type); dirty = true; save(); } // a machine from before this world tracked it
    if (hasBuf(m)) { migrate(m, x, y, z); save(); }
    const blocks = type === 'drill' ? drillBlocks(api, e.item) : 0;
    if (blocks > 0) {
      e.preventDefault();
      const n = Math.min(e.count, 8);
      if (player.take(e.item, n)) { m.fuel += n * blocks; dirty = true; save(); player.toast(`Drill fuel: ${m.fuel} blocks`); }
      return;
    }
    if (!player.stats().sneaking) return; // the game opens the machine's slots
    e.preventDefault();
    const box = api.world.container(x, y, z);
    const totals = new Map();
    for (const s of box ? box.slots() : []) if (s) totals.set(s.id, (totals.get(s.id) || 0) + s.count);
    const parts = [...totals].map(([id, n]) => `${n} ${api.items.info(id)?.name ?? api.world.nameOf(id)}`);
    let status = parts.length ? `Holding ${parts.join(', ')}` : 'Empty';
    if (type === 'drill') status += ` · fuel ${m.fuel} · depth ${m.depth}${m.done ? ' · finished' : m.fuel <= 0 ? ' · needs fuel' : ''}`;
    player.toast(status);
  });
}
