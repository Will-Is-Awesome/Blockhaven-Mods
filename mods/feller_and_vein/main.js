// Feller & Vein: fell whole trees with an axe, mine whole ore veins with a pickaxe.
//
// Axe: breaking a log of one of the game's eight woods also breaks every log of that wood
// connected to it, however tall the tree (at most 256 more logs per cut, twice the biggest tree),
// plus the leaves around them. Sneak to cut a single log.
// Pickaxe: sneak while breaking an ore (any of the game's ores, deep forms included, or a mod block
// whose key ends in `_ore`) to mine the connected vein of that ore (up to 48 blocks). The rest of
// the vein is only broken if the held pickaxe could harvest it, so a pickaxe too weak for the ore
// gets nothing more and leaves the vein.
// Runs on the server side (mod API 2.0), for whichever player broke the block.
// Extra logs and ore are broken with that player's held tool (api.world.breakBlock's `tool: 'held'`
// and `player`): the game decides what drops and wears the tool by one each; it stops once the tool breaks.
// Only a player's own breaking starts a felling or a vein (blockBroken's `by` is null and it names
// the player), never a block another mod's script breaks.

/** The game's eight woods (game 2.5 WOODS): each log and its leaves, by the game's names. */
export const WOODS = [
  ['LOG', 'LEAVES'], ['BIRCH_LOG', 'BIRCH_LEAVES'], ['PINE_LOG', 'PINE_LEAVES'], ['REDWOOD_LOG', 'REDWOOD_LEAVES'],
  ['ACACIA_LOG', 'ACACIA_LEAVES'], ['PALM_LOG', 'PALM_LEAVES'], ['MANGROVE_LOG', 'MANGROVE_LEAVES'], ['MAPLE_LOG', 'MAPLE_LEAVES'],
];

/**
 * Is a block, by its name (`api.world.nameOf`), an ore that vein mining follows? The game's ores are
 * `ORE` (skyglass), every `<X>_ORE` and every `DEEP_<X>_ORE`; another mod's are `mod:<key>_ore`.
 */
export const isOreName = (name) => typeof name === 'string' && (name === 'ORE' || /_ore$/i.test(name));

/**
 * Used only to decide whether a vein is mined at all (a pickaxe too weak for the ore leaves the vein
 * whole); what each broken block drops is decided by the game (`tool: 'held'`).
 * Could a tool (`api.items.info(...).tool`, or null) harvest a block (`api.blocks.info(...)`)? The
 * game's rule: a block with no tool or no tier drops for anything; otherwise the tool must be of its
 * kind and of at least its tier.
 */
export const canHarvest = (block, tool) => !block.tool || !block.tier || (!!tool && tool.type === block.tool && tool.tier >= block.tier);

const TREE_LIMIT = 256; // extra logs in one cut: twice the game's biggest tree (a 2 x 2 redwood 30 tall, 120)
const LEAF_LIMIT = 1024; // leaves falling with them
const VEIN_LIMIT = 47; // extra blocks of one vein

export default function init(api) {
  if (api.side !== 'server') return;
  const LEAVES_OF = new Map(), LEAVES = new Set();
  for (const [log, leaves] of WOODS) { LEAVES_OF.set(api.id(log), api.id(leaves)); LEAVES.add(api.id(leaves)); }

  const N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const N26 = [];
  for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) if (dx || dy || dz) N26.push([dx, dy, dz]);

  // Breadth-first search over blocks matching `match`, starting next to the given positions.
  function flood(starts, match, limit, nbrs, keep = () => true) {
    const seen = new Set(starts.map((p) => p.join(','))), out = [], queue = starts.map((p) => [...p]);
    for (let qi = 0; qi < queue.length && out.length < limit; qi++) {
      const [cx, cy, cz] = queue[qi];
      for (const [dx, dy, dz] of nbrs) {
        const px = cx + dx, py = cy + dy, pz = cz + dz, k = `${px},${py},${pz}`;
        if (py < 0 || py >= api.world.height || seen.has(k)) continue;
        seen.add(k);
        if (!keep(px, py, pz) || !match(api.world.getBlock(px, py, pz))) continue;
        out.push([px, py, pz]);
        queue.push([px, py, pz]);
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  // The player's held tool ({ type, tier, ... }) or null.
  function heldTool(player) {
    const h = player.heldItem();
    const info = h && api.items.info(h.id);
    return (info && info.tool) || null;
  }

  // Break blocks one by one. With a tool type, each is broken with the held tool (which wears it, in
  // Survival), stopping once that tool is gone; without, they just fall (leaves).
  function breakAll(player, list, toolType) {
    const survival = player.stats().mode === 'survival';
    let n = 0;
    for (const [x, y, z] of list) {
      if (toolType && heldTool(player)?.type !== toolType) break;
      if (api.world.breakBlock(x, y, z, toolType ? { drops: survival, tool: 'held', player } : { drops: survival })) n++;
    }
    return n;
  }

  api.events.on('blockBroken', ({ x, y, z, id, by, player }) => {
    if (by != null || !player) return;
    const tool = heldTool(player);
    if (!tool) return;
    const sneaking = player.stats().sneaking;
    if (tool.type === 'axe' && LEAVES_OF.has(id) && !sneaking) {
      // Only fell trees: there must be the wood's leaves next to the top of its logs.
      const leaves = LEAVES_OF.get(id);
      const logs = flood([[x, y, z]], (b) => b === id, TREE_LIMIT, N26);
      if (!logs.length) return;
      const top = logs.reduce((m, p) => (p[1] > m[1] ? p : m), [x, y, z]);
      if (!flood([top], (b) => b === leaves, 1, N26).length) return;
      logs.sort((a, b) => a[1] - b[1]);
      const cut = logs.slice(0, breakAll(player, logs, 'axe'));
      // Leaves around the cut logs fall too (no tool wear), but not a neighbouring tree's crown.
      const near = (px, py, pz) => py >= y && cut.some(([lx, , lz]) => Math.abs(px - lx) <= 3 && Math.abs(pz - lz) <= 3);
      breakAll(player, flood(cut, (b) => LEAVES.has(b), LEAF_LIMIT, N6, near), null);
      if (cut.length + 1 >= 20 && player.stats().mode === 'survival' && !player.achievements.has('timber')) player.achievements.grant('timber');
    } else if (tool.type === 'pickaxe' && sneaking && isOreName(api.world.nameOf(id))) {
      // The vein is more of the ore the player broke, so the pickaxe could harvest an extra block
      // exactly when it could harvest the broken one (a mod ore with no tier of its own included).
      if (!canHarvest(api.blocks.info(id), tool)) return;
      breakAll(player, flood([[x, y, z]], (b) => b === id, VEIN_LIMIT, N26), 'pickaxe');
    }
  });
}
