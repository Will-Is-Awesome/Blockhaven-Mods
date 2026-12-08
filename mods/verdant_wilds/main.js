// Verdant Wilds: flower drifts by biome, and the Field Botanist achievement.
//
// FLORA says where each flower grows: the biomes (keys of api.biomes) and the ground it stands on.
// A flower is only ever set in a column whose biome its row names. The game places its own ferns,
// cattails, moss, boulders and fallen logs; this mod places only its flowers.
export const FLORA = {
  lavender: { biomes: ['plains', 'meadow'], ground: ['GRASS'] },
  marigold: { biomes: ['plains', 'birch_forest', 'meadow'], ground: ['GRASS'] },
  bluebell: { biomes: ['forest', 'birch_forest', 'redwood_rainforest'], ground: ['GRASS'] },
  snowdrop: { biomes: ['tundra', 'taiga', 'mountains'], ground: ['GRASS', 'SNOW'] },
  // For biomes game 2.5 added.
  heather: { biomes: ['highland_steppe', 'shrubland'], ground: ['GRASS'] },
  marsh_iris: { biomes: ['swamp', 'mangrove_coast'], ground: ['GRASS', 'MUD'] },
  fire_lily: { biomes: ['savanna'], ground: ['GRASS'] },
};
const WOODS = ['', 'BIRCH_', 'PINE_', 'REDWOOD_', 'ACACIA_', 'PALM_', 'MANGROVE_', 'MAPLE_'];

export default function init(api) {
  const AIR = api.id('AIR');
  const known = new Set(api.biomes.keys);
  const kinds = Object.entries(FLORA).map(([k, f]) => ({
    key: k, id: api.id(`verdant_wilds:${k}`), biomes: new Set(f.biomes.filter((b) => known.has(b))), ground: new Set(f.ground.map((g) => api.id(g))),
  }));
  const byBiome = new Map();
  for (const k of kinds) for (const b of k.biomes) { if (!byBiome.has(b)) byBiome.set(b, []); byBiome.get(b).push(k); }
  const canopy = new Set(WOODS.flatMap((w) => [api.id(`${w}LOG`), api.id(`${w}LEAVES`)]));

  // The top of the ground in column x, z under any canopy, if `kind` grows on it with air above; else -1.
  const spot = (c, kind, x, z) => {
    for (let y = c.topY(x, z); y > 0; y--) {
      const b = c.getBlock(x, y, z);
      if (b === AIR || canopy.has(b)) continue;
      return kind.ground.has(b) && c.getBlock(x, y + 1, z) === AIR ? y : -1;
    }
    return -1;
  };

  // Two drifts per chunk, each 70% likely (every roll is seeded by the chunk's coordinates): a kind picked from the biome at the drift's centre,
  // then 14 tries around it, each landing only where that kind's biome and ground are.
  api.events.on('chunkGenerated', (c) => {
    for (let p = 0; p < 2; p++) {
      if (c.random(c.cx, p, c.cz, 41) > 0.7) continue;
      const cx = c.x0 + 2 + Math.floor(c.random(c.cx, p, c.cz, 42) * 12), cz = c.z0 + 2 + Math.floor(c.random(c.cx, p, c.cz, 43) * 12);
      const here = byBiome.get(c.biome(cx, cz));
      if (!here) continue;
      const kind = here[Math.floor(c.random(c.cx, p, c.cz, 44) * here.length)];
      for (let i = 0; i < 14; i++) {
        const x = cx + Math.round((c.random(c.cx * 16 + i, p, c.cz, 45) - 0.5) * 7), z = cz + Math.round((c.random(c.cx * 16 + i, p, c.cz, 46) - 0.5) * 7);
        if (!kind.biomes.has(c.biome(x, z))) continue;
        const y = spot(c, kind, x, z);
        if (y > 0) c.setBlock(x, y + 1, z, kind.id);
      }
    }
  });

  // Field Botanist: each of the seven flowers picked at least once in Survival in this world.
  const keyOf = new Map(kinds.map((k) => [k.id, k.key]));
  api.events.on('blockBroken', ({ id }) => {
    const k = keyOf.get(id);
    if (!k || api.player.stats().mode !== 'survival' || api.achievements.has('field_botanist')) return;
    const picked = new Set(api.storage.get('picked', []));
    if (!picked.has(k)) { picked.add(k); api.storage.set('picked', [...picked]); }
    if (picked.size === kinds.length) api.achievements.grant('field_botanist');
  });
}
