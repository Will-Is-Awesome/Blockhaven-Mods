// Hearthside Kitchen: wild berry bushes in the forests, and two achievements.
//
// The berry bush is an api.crops crop (content.json): berries plant it on farmland, it grows like
// the game's crops, and breaking it harvests it. Its wild form (`berry_bush~wild`, mod API 1.4) is
// set on forest grass when a chunk generates: it never grows, stays put when the blocks around it
// change, and drops what a ripe bush drops. It is the only source of berries.
//
// Worlds from the 2.0.0 mod may still hold the old wild bushes (the ripe crop stage on grass),
// which pop when a block beside them changes. From 2.1.1 those near a player (within 8 blocks)
// are turned into the wild form every 2 seconds, so they stay put like new ones.
//
// Mod API 2.0: the bushes are set by the same seeded code on the server side and in every player's
// game (each makes its own terrain), so chunkGenerated is registered on both sides. Everything
// else is the server side's.

// Forest biomes that get wild bushes; only those this game has (api.biomes.keys) are used.
export const BUSH_BIOMES = ['forest', 'birch_forest', 'taiga', 'redwood_rainforest', 'amber_woods'];
const WOODS = ['', 'BIRCH_', 'PINE_', 'REDWOOD_', 'ACACIA_', 'PALM_', 'MANGROVE_', 'MAPLE_'];

export default function init(api) {
  const RIPE = api.id('hearthside_kitchen:berry_bush~3');
  const WILD = api.id('hearthside_kitchen:berry_bush~wild');
  const TART = api.id('hearthside_kitchen:berry_tart');
  const AIR = api.id('AIR'), GRASS = api.id('GRASS');
  const forests = new Set(api.biomes.keys.filter((k) => BUSH_BIOMES.includes(k)));
  // A tree's crown and trunk: looked through when finding the ground under a canopy.
  const canopy = new Set(WOODS.flatMap((w) => [api.id(`${w}LOG`), api.id(`${w}LEAVES`)]));

  // The grass block in column x, z with air above it, under any canopy; -1 if there is none.
  const ground = (c, x, z) => {
    for (let y = c.topY(x, z); y > 0; y--) {
      const b = c.getBlock(x, y, z);
      if (b === GRASS) return c.getBlock(x, y + 1, z) === AIR ? y : -1;
      if (b !== AIR && !canopy.has(b)) return -1;
    }
    return -1;
  };

  // About one chunk in four gets one to three tries at a bush; a try only lands in a forest
  // column, on grass, in an air cell.
  api.events.on('chunkGenerated', (c) => {
    if (c.random(c.cx, 1, c.cz, 71) > 0.25) return;
    const tries = 1 + Math.floor(c.random(c.cx, 2, c.cz, 72) * 3);
    for (let i = 0; i < tries; i++) {
      const x = c.x0 + Math.floor(c.random(c.cx, 3 + i, c.cz, 73) * 16), z = c.z0 + Math.floor(c.random(c.cx, 3 + i, c.cz, 74) * 16);
      if (!forests.has(c.biome(x, z))) continue;
      const y = ground(c, x, z);
      if (y > 0) c.setBlock(x, y + 1, z, WILD);
    }
  });

  if (api.side !== 'server') return;

  // Old wild bushes near a player become the wild form (see the top of this file). The ripe stage
  // stands on grass only as an old wild bush: a planted bush stands on farmland.
  let since = 0;
  api.events.on('tick', ({ dt }) => {
    since += dt;
    if (since < 2) return;
    since = 0;
    for (const player of api.players.list()) {
      const [px, py, pz] = player.position().map(Math.floor);
      for (let x = px - 8; x <= px + 8; x++) for (let z = pz - 8; z <= pz + 8; z++) for (let y = py - 8; y <= py + 6; y++) {
        if (api.world.getBlock(x, y, z) === RIPE && api.world.getBlock(x, y - 1, z) === GRASS) api.world.setBlock(x, y, z, WILD);
      }
    }
  });

  // Only a player's own picking counts (by is null), not a bush another mod's script breaks.
  api.events.on('blockBroken', ({ id, by, player }) => {
    if (by == null && player && (id === RIPE || id === WILD) && !player.achievements.has('bramble_picker')) player.achievements.grant('bramble_picker');
  });
  api.events.on('craft', ({ id, player }) => {
    if (id === TART && player && !player.achievements.has('sweet_tooth')) player.achievements.grant('sweet_tooth');
  });
}
