// Builder's Wand: extend the face of a block by placing copies around it.
//
// Right-click a block face with a wand: every matching block on that face's plane (connected to the
// one you clicked, within the wand's reach) gets a copy placed in front of it, using blocks from
// your inventory in Survival. Works at any height in the world, up to its top layer.
//
// Runs on the server side (mod API 2.0): the wand spends the blocks of the player who used it, and
// tells only them.
//
// Copies are placed as the player would place them (api.world.placeBlock): the game
// decides which cells are free (air, and plants it lets a block replace) and keeps them out of the
// player's way. The item a block is placed with comes from api.blocks.info's `item`, so a pillar
// lying on its side is copied lying the same way. The wand copies full blocks only, and never a
// block with a use of its own (`interactive`: the game's chests, furnaces and tables, any mod's
// machines, waystones and altars): clicking one of those is that block's own click.

/**
 * Which side a copy of `id` rests against, so it takes the same form: a pillar lying east-west
 * (`~x`) or north-south (`~z`) is placed against that side; everything else on the block below.
 */
export function restingFace(name) {
  if (typeof name === 'string' && name.endsWith('~x')) return 'east';
  if (typeof name === 'string' && name.endsWith('~z')) return 'north';
  return 'down';
}

export default function init(api) {
  if (api.side !== 'server') return;
  const WANDS = new Map([[api.id('builders_wand:builders_wand'), 1], [api.id('builders_wand:architects_wand'), 2]]);

  // The item that places block `id` in this very form, or null: the block itself, or the upright
  // pillar a lying pillar comes from. Grass (which gives dirt) and the like have none.
  const placerOf = (id, info) => {
    const item = info.item;
    if (item === null || item === undefined) return null;
    if (item === id) return item;
    const name = api.world.nameOf(id), base = api.world.nameOf(item);
    return name && base && (name === `${base}~x` || name === `${base}~z`) ? item : null;
  };

  api.events.on('useItem', (e) => {
    const radius = WANDS.get(e.item);
    const player = e.player;
    if (radius === undefined || !player) return;
    const h = e.hit;
    // A block with a use of its own: the click is that block's (a chest opens, a waystone takes you
    // on), so the wand does nothing and leaves the game's action alone.
    const info = h ? api.blocks.info(h.id) : null;
    if (info && info.interactive) return;
    e.preventDefault();
    if (!h) return;
    const item = info && info.shape === 'cube' && info.hardness >= 0 ? placerOf(h.id, info) : null;
    if (item === null) { player.toast(info && info.shape === 'cube' ? `The wand cannot copy ${info.name}: it is not placed by an item of its own` : 'The wand can only copy full blocks'); return; }
    const face = restingFace(api.world.nameOf(h.id));
    const [nx, ny, nz] = h.normal;
    // Two axes spanning the clicked face.
    const u = nx ? [0, 1, 0] : [1, 0, 0];
    const v = nz ? [0, 1, 0] : [0, 0, 1];
    const survival = player.stats().mode === 'survival';
    let budget = survival ? player.count(item) : Infinity;
    const spots = [];
    for (let a = -radius; a <= radius; a++) for (let b = -radius; b <= radius; b++) {
      const sx = h.x + u[0] * a + v[0] * b, sy = h.y + u[1] * a + v[1] * b, sz = h.z + u[2] * a + v[2] * b;
      if (api.world.getBlock(sx, sy, sz) !== h.id) continue;
      const tx = sx + nx, ty = sy + ny, tz = sz + nz;
      if (ty < 0 || ty >= api.world.height) continue;
      spots.push([tx, ty, tz, Math.abs(a) + Math.abs(b)]);
    }
    spots.sort((p, q) => p[3] - q[3]); // nearest first, in case blocks run out
    let placed = 0;
    for (const [x, y, z] of spots) {
      if (budget <= 0) break;
      if (api.world.placeBlock(x, y, z, item, { face })) { placed++; budget--; }
    }
    if (!placed) { player.toast(survival && !player.count(item) ? `You have no ${info.name} to place` : 'No room to build here'); return; }
    if (survival) {
      player.take(item, placed);
      if (placed >= 9 && !player.achievements.has('wide_strokes')) player.achievements.grant('wide_strokes');
    }
    player.sound('place', [h.x + 0.5, h.y + 0.5, h.z + 0.5]);
  });
}
