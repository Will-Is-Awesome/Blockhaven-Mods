// Hearthside Kitchen: wild ripe berry bushes in the forests, and two achievements.
//
// The berry bush is an api.crops crop (content.json): berries plant it on farmland, it grows like
// the game's crops, and breaking it harvests it. Wild bushes are its ripe stage, set on forest
// grass when a chunk generates; they are the only source of berries. Like any crop off farmland, a
// wild bush pops off (dropping its berries) when a block next to it changes (API gap: no wild form).

// Forest biomes that get wild bushes; only those this game has (api.biomes.keys) are used.
export const BUSH_BIOMES = ['forest', 'birch_forest', 'taiga', 'redwood_rainforest', 'amber_woods'];
const WOODS = ['', 'BIRCH_', 'PINE_', 'REDWOOD_', 'ACACIA_', 'PALM_', 'MANGROVE_', 'MAPLE_'];

export default function init(api) {
  const RIPE = api.id('hearthside_kitchen:berry_bush~3');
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
      if (y > 0) c.setBlock(x, y + 1, z, RIPE);
    }
  });

  api.events.on('blockBroken', ({ id }) => {
    if (id === RIPE && !api.achievements.has('bramble_picker')) api.achievements.grant('bramble_picker');
  });
  api.events.on('craft', ({ id }) => {
    if (id === TART && !api.achievements.has('sweet_tooth')) api.achievements.grant('sweet_tooth');
  });
}
