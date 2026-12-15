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
  if (api.side !== 'server') return; // healing, cooking and sleeping happen on the server side
  const K = (k) => api.id(`survivalist_kit:${k}`);
  const BANDAGE = K('bandage'), MEDKIT = K('medkit'), BEDROLL = K('bedroll'), CAMPFIRE = K('campfire');
  const known = new Map();
  const cookOf = (item) => { if (!known.has(item)) known.set(item, campfireResult(api, item)); return known.get(item); };
  // Each player's own state, by name: health still to restore from bandages, and whether they are
  // by a fire. Dropped when they leave.
  const state = new Map();
  const of = (player) => {
    let s = state.get(player.name);
    if (!s) state.set(player.name, s = { regen: 0, warm: false });
    return s;
  };
  api.events.on('playerLeft', ({ player }) => { state.delete(player.name); });

  api.events.on('useItem', (e) => {
    const player = e.player;
    if (!player) return;
    const health = () => player.stats().health;
    if (e.hit && e.hit.id === CAMPFIRE && cookOf(e.item)) {
      e.preventDefault();
      const raw = e.item, n = Math.min(e.count, 8);
      if (!player.take(raw, n)) return;
      const [done, per] = cookOf(raw);
      player.give(done, n * per);
      player.sound('place', [e.hit.x + 0.5, e.hit.y + 0.5, e.hit.z + 0.5]);
      player.toast(`Cooked over the fire: ${api.items.info(done).name} ×${n * per}`);
      if (!player.achievements.has('camp_cook')) player.achievements.grant('camp_cook');
      return;
    }
    if (e.item === BANDAGE) {
      e.preventDefault();
      if (health() >= 20) { player.toast('You are not hurt'); return; }
      if (!player.take(BANDAGE, 1)) return;
      player.heal(2);
      const s = of(player);
      s.regen = Math.min(10, s.regen + 4);
      player.sound('eat');
    } else if (e.item === MEDKIT) {
      e.preventDefault();
      if (health() >= 20) { player.toast('You are not hurt'); return; }
      if (!player.take(MEDKIT, 1)) return;
      player.heal(20);
      player.sound('burp');
    } else if (e.item === BEDROLL) {
      e.preventDefault();
      if (!api.world.isNight()) { player.toast('You can only sleep at night'); return; }
      const [x, y, z] = player.position();
      if (api.world.light(x, y + 1, z) < 8 && !nearFire(x, y, z, 6)) { player.toast('Too dark and cold to sleep here: rest by a fire or a light'); return; }
      api.world.setTime(0.02); // morning for everyone: the world has one sky
      player.toast('You sleep until dawn');
    }
  });

  function nearFire(x, y, z, r) {
    x = Math.floor(x); y = Math.floor(y); z = Math.floor(z);
    for (let dx = -r; dx <= r; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -r; dz <= r; dz++) {
      if (api.world.getBlock(x + dx, y + dy, z + dz) === CAMPFIRE) return true;
    }
    return false;
  }

  let t = 0, fireCheck = 0;
  api.events.on('tick', ({ dt }) => {
    t += dt; fireCheck += dt;
    const players = api.players.list();
    if (fireCheck >= 1) {
      fireCheck = 0;
      for (const player of players) {
        const [x, y, z] = player.position();
        of(player).warm = nearFire(x, y, z, 3);
      }
    }
    if (t < 2) return;
    t = 0;
    for (const player of players) {
      const st = player.stats(), s = of(player);
      if (st.mode !== 'survival' || st.health >= 20) { if (st.health >= 20) s.regen = 0; continue; }
      if (s.regen > 0) { player.heal(1); s.regen--; }
      else if (s.warm) player.heal(1);
    }
  });
}
