// Lumen & Lantern: glowcaps sprout on cave floors as chunks generate.
export default function init(api) {
  const GLOWCAP = api.id('lumen_lanterns:glowcap');
  const FLOOR = new Set(['STONE', 'DIRT', 'GRAVEL', 'COBBLE'].map(api.id));
  api.events.on('chunkGenerated', (c) => {
    // A few tries per chunk: pick a column, walk down, plant on the first cave floor.
    for (let t = 0; t < 10; t++) {
      const x = c.x0 + Math.floor(c.random(t, 1, 0, 31) * 16);
      const z = c.z0 + Math.floor(c.random(t, 2, 0, 32) * 16);
      const top = c.topY(x, z);
      let y = 6 + Math.floor(c.random(t, 3, 0, 33) * Math.max(1, top - 14));
      for (; y > 3; y--) {
        if (c.getBlock(x, y, z) === 0 && FLOOR.has(c.getBlock(x, y - 1, z))) {
          // A small cluster around the spot.
          for (let k = 0; k < 4; k++) {
            const px = x + Math.floor(c.random(t, k, 4, 34) * 3) - 1, pz = z + Math.floor(c.random(t, k, 5, 35) * 3) - 1;
            if (c.getBlock(px, y, pz) === 0 && FLOOR.has(c.getBlock(px, y - 1, pz))) c.setBlock(px, y, pz, GLOWCAP);
          }
          break;
        }
      }
    }
  });
}
