// Builder's Wand: extend the face of a block by placing copies around it.
//
// Right-click a block face with a wand: every matching block on that face's plane
// (connected to the one you clicked, within the wand's reach) gets a copy placed
// in front of it, using blocks from your inventory.
export default function init(api) {
  const WANDS = new Map([[api.id('builders_wand:builders_wand'), 1], [api.id('builders_wand:architects_wand'), 2]]);

  api.events.on('useItem', (e) => {
    const radius = WANDS.get(e.item);
    if (radius === undefined) return;
    e.preventDefault();
    const h = e.hit;
    if (!h) return;
    const info = api.blocks.info(h.id);
    if (!info || info.shape === 'cross' || info.hardness < 0) { api.ui.toast('The wand can only copy full blocks'); return; }
    const [nx, ny, nz] = h.normal;
    // Two axes spanning the clicked face.
    const u = nx ? [0, 1, 0] : [1, 0, 0];
    const v = nz ? [0, 1, 0] : [0, 0, 1];
    const [px, py, pz] = api.player.position();
    const inPlayer = (x, y, z) => x === Math.floor(px) && z === Math.floor(pz) && (y === Math.floor(py) || y === Math.floor(py + 1));
    const survival = api.player.stats().mode === 'survival';
    let budget = survival ? api.player.count(h.id) : Infinity;
    const spots = [];
    for (let a = -radius; a <= radius; a++) for (let b = -radius; b <= radius; b++) {
      const sx = h.x + u[0] * a + v[0] * b, sy = h.y + u[1] * a + v[1] * b, sz = h.z + u[2] * a + v[2] * b;
      if (api.world.getBlock(sx, sy, sz) !== h.id) continue;
      const tx = sx + nx, ty = sy + ny, tz = sz + nz;
      const cur = api.world.getBlock(tx, ty, tz);
      if (cur !== 0 && api.blocks.info(cur)?.shape !== 'cross') continue;
      if (ty < 1 || ty > 126 || inPlayer(tx, ty, tz)) continue;
      spots.push([tx, ty, tz, Math.abs(a) + Math.abs(b)]);
    }
    spots.sort((p, q) => p[3] - q[3]); // nearest first, in case blocks run out
    let placed = 0;
    for (const [x, y, z] of spots) {
      if (budget <= 0) break;
      if (api.world.setBlock(x, y, z, h.id)) { placed++; budget--; }
    }
    if (!placed) { api.ui.toast(survival && !api.player.count(h.id) ? `You have no ${info.name} to place` : 'No room to build here'); return; }
    if (survival) api.player.take(h.id, placed);
    api.ui.sound('place', [h.x + 0.5, h.y + 0.5, h.z + 0.5]);
  });
}
