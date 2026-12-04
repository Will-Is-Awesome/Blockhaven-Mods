// Feller & Vein: fell whole trees with an axe, mine whole ore veins with a pickaxe.
//
// Axe: breaking a log also breaks every log connected to it (up to 96), plus the
// leaves around them. Sneak to cut a single log.
// Pickaxe: sneak while breaking an ore to mine the connected vein (up to 48).
// Each extra block wears the tool; it stops once the tool breaks.
export default function init(api) {
  const names = (list) => new Set(list.map((n) => api.id(n)));
  const LOGS = names(['LOG', 'BIRCH_LOG', 'PINE_LOG']);
  const LEAVES = names(['LEAVES', 'BIRCH_LEAVES', 'PINE_LEAVES']);
  const VANILLA_ORES = names(['ORE', 'COAL_ORE']);
  const isOre = (id) => {
    if (VANILLA_ORES.has(id)) return true;
    const key = api.world.nameOf(id);
    return !!key && key.includes(':') && key.endsWith('_ore');
  };

  const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const N26 = [];
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) if (dx || dy || dz) N26.push([dx, dy, dz]);

  // Breadth-first search over blocks matching `match`, starting next to the given positions.
  function flood(starts, match, limit, nbrs, keep = () => true) {
    const seen = new Set(starts.map((p) => p.join(','))), out = [], queue = starts.map((p) => [...p]);
    while (queue.length && out.length < limit) {
      const [cx, cy, cz] = queue.shift();
      for (const [dx, dy, dz] of nbrs) {
        const px = cx + dx, py = cy + dy, pz = cz + dz, k = `${px},${py},${pz}`;
        if (seen.has(k)) continue;
        seen.add(k);
        if (!keep(px, py, pz) || !match(api.world.getBlock(px, py, pz))) continue;
        out.push([px, py, pz]);
        queue.push([px, py, pz]);
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  function toolLeft() {
    const h = api.player.heldItem();
    if (!h) return 0;
    const info = api.items.info(h.id);
    return info && info.tool ? info.tool.type : 0;
  }

  // Break blocks one by one, wearing the tool, until it is gone or would break.
  function breakAll(list, toolType, wear) {
    const survival = api.player.stats().mode === 'survival';
    let n = 0;
    for (const [x, y, z] of list) {
      if (wear && survival) {
        if (toolLeft() !== toolType) break;
        api.player.wearTool(1);
      }
      if (api.world.breakBlock(x, y, z, { drops: survival })) n++;
    }
    return n;
  }

  api.events.on('blockBroken', ({ x, y, z, id }) => {
    const tool = toolLeft();
    const sneaking = api.player.stats().sneaking;
    if (tool === 'axe' && LOGS.has(id) && !sneaking) {
      // Only fell trees: there must be leaves near the logs.
      const logs = flood([[x, y, z]], (b) => LOGS.has(b), 96, N26);
      if (!logs.length) return;
      const top = logs.reduce((m, p) => (p[1] > m[1] ? p : m), [x, y, z]);
      if (!flood([top], (b) => LEAVES.has(b), 1, N26).length) return;
      logs.sort((a, b) => a[1] - b[1]);
      const cut = logs.slice(0, breakAll(logs, 'axe', true));
      // Leaves around the cut logs fall too (no tool wear), but not a neighboring tree's crown.
      const near = (px, py, pz) => py >= y && cut.some(([lx, , lz]) => Math.abs(px - lx) <= 3 && Math.abs(pz - lz) <= 3);
      breakAll(flood(cut, (b) => LEAVES.has(b), 400, N6, near), null, false);
    } else if (tool === 'pickaxe' && sneaking && isOre(id)) {
      breakAll(flood([[x, y, z]], (b) => b === id, 47, N26), 'pickaxe', true);
    }
  });
}
