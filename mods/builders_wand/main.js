// Builder's Wand: extend the face of a block by placing copies around it.
//
// Right-click a block face with a wand: every matching block on that face's plane
// (connected to the one you clicked, within the wand's reach) gets a copy placed
// in front of it, using blocks from your inventory in Survival. Works at any height
// in the world, up to its top layer. It places only into empty cells (never over a plant) and does
// not copy the blocks of other Haven Unbound mods that have a use of their own (NO_COPY below).
export default function init(api) {
  const WANDS = new Map([[api.id('builders_wand:builders_wand'), 1], [api.id('builders_wand:architects_wand'), 2]]);

  // Full blocks the game keeps in several forms (a furnace's or chest's facings, lit furnaces, wet
  // farmland): the form in the world is not the one the player holds, so the wand leaves them alone.
  let multiForm = null;
  const isMultiForm = (id) => {
    if (!multiForm) {
      const byName = new Map();
      for (const vid of new Set(Object.values(api.vanilla.blocks))) {
        const b = api.blocks.info(vid);
        if (!b || b.shape !== 'cube') continue;
        if (!byName.has(b.name)) byName.set(b.name, []);
        byName.get(b.name).push(vid);
      }
      multiForm = new Set();
      for (const list of byName.values()) if (list.length > 1) list.forEach((v) => multiForm.add(v));
    }
    return multiForm.has(id);
  };

  // Blocks of other Haven Unbound mods that act when right-clicked or keep their own records of
  // where they stand (from blockPlaced): the wand never copies them. API 1.3 cannot tell such a
  // block (it has no "interactive" fact) and blocks set by a script send no blockPlaced, so a copy
  // would be a dead waystone or a machine that holds nothing. The wand's click on one of them is
  // also that block's own click (every mod hears useItem), so the wand adds nothing to it.
  const NO_COPY = new Set([
    'wayfarer_stones:waystone', 'survivalist_kit:campfire', 'runic_arcana:arcane_altar',
    'brassworks:cobble_generator', 'brassworks:drill_rig', 'brassworks:crop_harvester',
  ]);

  api.events.on('useItem', (e) => {
    const radius = WANDS.get(e.item);
    if (radius === undefined) return;
    e.preventDefault();
    const h = e.hit;
    if (!h) return;
    const info = api.blocks.info(h.id);
    if (info && NO_COPY.has(info.key)) { api.ui.toast(`The wand does not copy a block with its own use (${info.name})`); return; }
    if (!info || info.shape !== 'cube' || info.hardness < 0 || isMultiForm(h.id)) { api.ui.toast('The wand can only copy full blocks'); return; }
    const [nx, ny, nz] = h.normal;
    // Two axes spanning the clicked face.
    const u = nx ? [0, 1, 0] : [1, 0, 0];
    const v = nz ? [0, 1, 0] : [0, 0, 1];
    const [px, py, pz] = api.player.position();
    // The cells the player's body overlaps (0.6 wide, 1.8 tall, as the game's player).
    const inPlayer = (x, y, z) => x >= Math.floor(px - 0.3) && x <= Math.floor(px + 0.3) && z >= Math.floor(pz - 0.3) && z <= Math.floor(pz + 0.3)
      && y >= Math.floor(py) && y <= Math.floor(py + 1.8);
    const survival = api.player.stats().mode === 'survival';
    let budget = survival ? api.player.count(h.id) : Infinity;
    const spots = [];
    for (let a = -radius; a <= radius; a++) for (let b = -radius; b <= radius; b++) {
      const sx = h.x + u[0] * a + v[0] * b, sy = h.y + u[1] * a + v[1] * b, sz = h.z + u[2] * a + v[2] * b;
      if (api.world.getBlock(sx, sy, sz) !== h.id) continue;
      const tx = sx + nx, ty = sy + ny, tz = sz + nz;
      if (ty < 0 || ty >= api.world.height || inPlayer(tx, ty, tz)) continue;
      // Only into air: a plant (flower, grass, crop, sapling) in the cell stays, as the wand cannot
      // tell which plants the game lets a block replace and would lose the plant's drops.
      if (api.world.getBlock(tx, ty, tz) !== 0) continue;
      spots.push([tx, ty, tz, Math.abs(a) + Math.abs(b)]);
    }
    spots.sort((p, q) => p[3] - q[3]); // nearest first, in case blocks run out
    let placed = 0;
    for (const [x, y, z] of spots) {
      if (budget <= 0) break;
      if (api.world.setBlock(x, y, z, h.id)) { placed++; budget--; }
    }
    if (!placed) { api.ui.toast(survival && !api.player.count(h.id) ? `You have no ${info.name} to place` : 'No room to build here'); return; }
    if (survival) {
      api.player.take(h.id, placed);
      if (placed >= 9 && !api.achievements.has('wide_strokes')) api.achievements.grant('wide_strokes');
    }
    api.ui.sound('place', [h.x + 0.5, h.y + 0.5, h.z + 0.5]);
  });
}
