// Verdant Wilds: biome flowers, cattails by the water, mossy boulders and fallen logs.
export default function init(api) {
  const P = (k) => api.id(`verdant_wilds:${k}`);
  const B = (k) => api.id(k);
  const GRASS = B('GRASS'), SNOW = B('SNOW'), WATER = B('WATER'), SAND = B('SAND'), DIRT = B('DIRT');
  const FLORA = {
    plains: [[P('lavender'), 0.5], [P('marigold'), 0.5]],
    forest: [[P('bluebell'), 0.6], [P('fern'), 0.4]],
    birch_forest: [[P('bluebell'), 0.7], [P('marigold'), 0.3]],
    taiga: [[P('fern'), 1]],
    tundra: [[P('snowdrop'), 1]],
    mountains: [[P('snowdrop'), 0.4], [P('fern'), 0.6]],
  };
  const LOGS = { forest: B('LOG'), plains: B('LOG'), birch_forest: B('BIRCH_LOG'), taiga: B('PINE_LOG') };
  const MOSS = P('moss_block'), MOSSY = (() => { try { return api.id('masons_palette:mossy_cobble'); } catch { return B('COBBLE'); } })();
  const CATTAIL = P('cattail');

  const pick = (list, r) => { for (const [id, w] of list) { if ((r -= w) <= 0) return id; } return list[list.length - 1][0]; };
  const free = (c, x, y, z) => c.getBlock(x, y, z) === 0;

  api.events.on('chunkGenerated', (c) => {
    const biome = c.biome(c.x0 + 8, c.z0 + 8);
    const flora = FLORA[biome];
    // Flower drifts: two patches per chunk, denser near their centers.
    if (flora) {
      for (let p = 0; p < 2; p++) {
        if (c.random(p, 0, 0, 41) > 0.7) continue;
        const cx = c.x0 + 2 + Math.floor(c.random(p, 1, 0, 42) * 12), cz = c.z0 + 2 + Math.floor(c.random(p, 2, 0, 43) * 12);
        const kind = pick(flora, c.random(p, 3, 0, 44));
        for (let i = 0; i < 14; i++) {
          const x = cx + Math.round((c.random(p, i, 1, 45) - 0.5) * 7), z = cz + Math.round((c.random(p, i, 2, 46) - 0.5) * 7);
          const y = c.topY(x, z);
          const ground = c.getBlock(x, y, z);
          if ((ground === GRASS || (ground === SNOW && kind === P('snowdrop'))) && free(c, x, y + 1, z)) c.setBlock(x, y + 1, z, kind);
        }
      }
    }
    // Cattails on sand or dirt beside water.
    for (let i = 0; i < 12; i++) {
      const x = c.x0 + Math.floor(c.random(i, 5, 0, 47) * 16), z = c.z0 + Math.floor(c.random(i, 6, 0, 48) * 16);
      const y = c.topY(x, z), g = c.getBlock(x, y, z);
      if (g !== SAND && g !== GRASS && g !== DIRT) continue;
      if (!free(c, x, y + 1, z)) continue;
      const wet = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => c.getBlock(x + dx, y, z + dz) === WATER || c.getBlock(x + dx, y + 1, z + dz) === WATER);
      if (wet) c.setBlock(x, y + 1, z, CATTAIL);
    }
    // A mossy boulder now and then.
    if (flora && c.random(0, 7, 0, 49) < 0.12) {
      const x = c.x0 + 4 + Math.floor(c.random(1, 7, 0, 50) * 8), z = c.z0 + 4 + Math.floor(c.random(2, 7, 0, 51) * 8);
      const y = c.topY(x, z);
      if (c.getBlock(x, y, z) === GRASS) {
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = 1; dy <= 2; dy++) {
          if (Math.abs(dx) + Math.abs(dz) + dy > 3 || c.random(x + dx, dy, z + dz, 52) < 0.2) continue;
          if (free(c, x + dx, y + dy, z + dz)) c.setBlock(x + dx, y + dy, z + dz, c.random(dx, dy, dz, 53) < 0.55 ? MOSS : MOSSY);
        }
      }
    }
    // A fallen log, lying along x or z, with moss on top.
    const log = LOGS[biome];
    if (log && c.random(0, 8, 0, 54) < 0.1) {
      const x = c.x0 + 3 + Math.floor(c.random(1, 8, 0, 55) * 6), z = c.z0 + 3 + Math.floor(c.random(2, 8, 0, 56) * 6);
      const alongX = c.random(3, 8, 0, 57) < 0.5, len = 3 + Math.floor(c.random(4, 8, 0, 58) * 3);
      const y = c.topY(x, z);
      for (let i = 0; i < len; i++) {
        const lx = alongX ? x + i : x, lz = alongX ? z : z + i;
        if (c.topY(lx, lz) !== y || c.getBlock(lx, y, lz) !== GRASS || !free(c, lx, y + 1, lz)) break;
        c.setBlock(lx, y + 1, lz, log);
        if (c.random(lx, y, lz, 59) < 0.3 && free(c, lx, y + 2, lz)) c.setBlock(lx, y + 2, lz, MOSS);
      }
    }
  });
}
