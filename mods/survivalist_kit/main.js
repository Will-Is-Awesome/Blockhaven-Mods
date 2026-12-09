// Survivalist's Kit: bandages, medkits, the bedroll and campfires.
//
// Right-clicking a campfire with a raw food cooks up to 8 at once, with no fuel and no wait. What
// counts as raw food, and what it cooks into, comes from the game's smelting list
// (api.recipes.smeltResult, mod API 1.4): anything the furnace turns into a food, from the game or
// any mod, including foods a later game adds.

/**
 * What the campfire makes of an item: [cooked id, count] when the furnace turns it into a food,
 * else null. Only foods come off a campfire (an ore smelts in a furnace, never over a fire).
 */
export function campfireResult(api, item) {
  if (item === null || item === undefined) return null;
  const out = api.recipes.smeltResult(item);
  if (!out) return null;
  const info = api.items.info(out[0]);
  return info && info.food > 0 ? out : null;
}

export default function init(api) {
  const K = (k) => api.id(`survivalist_kit:${k}`);
  const BANDAGE = K('bandage'), MEDKIT = K('medkit'), BEDROLL = K('bedroll'), CAMPFIRE = K('campfire');
  const known = new Map();
  const cookOf = (item) => { if (!known.has(item)) known.set(item, campfireResult(api, item)); return known.get(item); };
  let regen = 0; // health still to restore from a bandage

  api.events.on('useItem', (e) => {
    const s = () => api.player.stats();
    if (e.hit && e.hit.id === CAMPFIRE && cookOf(e.item)) {
      e.preventDefault();
      const raw = e.item, n = Math.min(e.count, 8);
      if (!api.player.take(raw, n)) return;
      const [done, per] = cookOf(raw);
      api.player.give(done, n * per);
      api.ui.sound('place', [e.hit.x + 0.5, e.hit.y + 0.5, e.hit.z + 0.5]);
      api.ui.toast(`Cooked over the fire: ${api.items.info(done).name} ×${n * per}`);
      if (!api.achievements.has('camp_cook')) api.achievements.grant('camp_cook');
      return;
    }
    if (e.item === BANDAGE) {
      e.preventDefault();
      if (s().health >= 20) { api.ui.toast('You are not hurt'); return; }
      if (!api.player.take(BANDAGE, 1)) return;
      api.player.heal(2);
      regen = Math.min(10, regen + 4);
      api.ui.sound('eat');
    } else if (e.item === MEDKIT) {
      e.preventDefault();
      if (s().health >= 20) { api.ui.toast('You are not hurt'); return; }
      if (!api.player.take(MEDKIT, 1)) return;
      api.player.heal(20);
      api.ui.sound('burp');
    } else if (e.item === BEDROLL) {
      e.preventDefault();
      if (!api.world.isNight()) { api.ui.toast('You can only sleep at night'); return; }
      const [x, y, z] = api.player.position();
      if (api.world.light(x, y + 1, z) < 8 && !nearFire(x, y, z, 6)) { api.ui.toast('Too dark and cold to sleep here: rest by a fire or a light'); return; }
      api.world.setTime(0.02);
      api.ui.toast('You sleep until dawn');
    }
  });

  function nearFire(x, y, z, r) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    for (let dx = -r; dx <= r; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -r; dz <= r; dz++) {
      if (api.world.getBlock(x + dx, y + dy, z + dz) === CAMPFIRE) return true;
    }
    return false;
  }

  let t = 0, fireCheck = 0, warm = false;
  api.events.on('tick', ({ dt }) => {
    t += dt; fireCheck += dt;
    if (fireCheck >= 1) {
      fireCheck = 0;
      const [x, y, z] = api.player.position();
      warm = nearFire(x, y, z, 3);
    }
    if (t < 2) return;
    t = 0;
    const st = api.player.stats();
    if (st.mode !== 'survival' || st.health >= 20) { if (st.health >= 20) regen = 0; return; }
    if (regen > 0) { api.player.heal(1); regen--; }
    else if (warm) api.player.heal(1);
  });
}
