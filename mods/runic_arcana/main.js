// Runic Arcana: the arcane altar, three wands and two runes.
//
// The Wand of Growth moves crops one stage on: the game's crops and any mod's api.crops crop. A mod
// cannot ask the game whether a block is a crop or what its next stage is (API gap), so stages are
// read from block names: the game's are "<CROP>_<n>" (GAME_CROPS gives each crop's last stage), a
// mod crop's are "mod:key", "mod:key~1", ... With Verdant Wilds loaded it also plants its flowers on
// grass. Brassworks reads crops the same way, with its own copy of this logic.

/**
 * The game's crops (game 2.5, src/content.js CROPS): the name prefix of their stage blocks and their
 * last stage. The pumpkin's last vine stage grows into a Pumpkin block, as in the game.
 */
export const GAME_CROPS = { WHEAT_CROP: 3, CARROT_CROP: 3, POTATO_CROP: 3, TOMATO_CROP: 3, FLAX_CROP: 3, PUMPKIN_VINE: 2 };
export const GROWS_INTO = { PUMPKIN_VINE: 'PUMPKIN' };
/** Verdant Wilds 2.0 flowers the wand plants on grass when that mod is loaded. */
export const VERDANT_FLOWERS = ['lavender', 'bluebell', 'marigold', 'snowdrop', 'heather', 'marsh_iris', 'fire_lily'];

/** "Is this block a crop stage, and what does it grow into": returns block id -> next stage's id, or null. */
export function cropGrowth(api) {
  const known = new Map();
  const idOf = (name) => { try { return api.id(name); } catch { return null; } };
  const isPlant = (id) => id !== null && api.blocks.info(id)?.shape === 'cross';
  const look = (id) => {
    const name = api.world.nameOf(id);
    if (!name) return null;
    if (name.includes(':')) {
      // A mod crop: "mod:key" (stage 0), "mod:key~n"; the next stage is "mod:key~(n + 1)" if it exists.
      const m = /^(.+?)(?:~(\d+))?$/.exec(name);
      const stage = m[2] === undefined ? 0 : +m[2];
      if (!isPlant(id) || (stage === 0 && !isPlant(idOf(`${m[1]}~1`)))) return null;
      const next = idOf(`${m[1]}~${stage + 1}`);
      return isPlant(next) ? next : null;
    }
    const m = /^(.+)_(\d+)$/.exec(name);
    if (!m || !(m[1] in GAME_CROPS)) return null;
    const stage = +m[2];
    if (stage < GAME_CROPS[m[1]]) return idOf(`${m[1]}_${stage + 1}`);
    return GROWS_INTO[m[1]] ? idOf(GROWS_INTO[m[1]]) : null;
  };
  return (id) => {
    if (!known.has(id)) known.set(id, look(id));
    return known.get(id);
  };
}

export default function init(api) {
  const R = (k) => api.id(`runic_arcana:${k}`);
  const SHARD = R('lumina_shard'), ALTAR = R('arcane_altar'), WISP = R('wisp_light');
  const WAND_BLINK = R('wand_blink'), WAND_GROWTH = R('wand_growth'), WAND_LIGHT = R('wand_light');
  const RUNE_HEAL = R('rune_healing'), RUNE_DAY = R('rune_daybreak');
  const ESSENCE = api.id('ESSENCE');
  const DIRT = api.id('DIRT'), GRASS = api.id('GRASS');
  const nextStage = cropGrowth(api);
  // Verdant Wilds is an optional dependency: loaded before this mod when present, so its names resolve now.
  const flowers = [];
  for (const k of VERDANT_FLOWERS) { try { flowers.push(api.id(`verdant_wilds:${k}`)); } catch { /* Verdant Wilds is not loaded */ } }

  const sparkle = (x, y, z) => api.ui.sound('place', [x + 0.5, y + 0.5, z + 0.5]);
  const noShard = () => api.ui.toast('You need a lumina shard to use this');
  const pay = (n = 1) => {
    if (api.player.take(SHARD, n)) return true;
    noShard();
    return false;
  };
  const isAir = (x, y, z) => api.world.getBlock(x, y, z) === 0;
  const earn = (key) => { if (!api.achievements.has(key)) api.achievements.grant(key); };

  function blink() {
    const eye = api.player.eye(), d = api.player.look();
    const hit = api.player.raycast(16);
    let tx, ty, tz;
    if (hit) {
      // Stand on top of the block you pointed at if there is room, else in front of it.
      if (isAir(hit.x, hit.y + 1, hit.z) && isAir(hit.x, hit.y + 2, hit.z)) [tx, ty, tz] = [hit.x, hit.y + 1, hit.z];
      else [tx, ty, tz] = [hit.x + hit.normal[0], hit.y + hit.normal[1], hit.z + hit.normal[2]];
    } else [tx, ty, tz] = [Math.floor(eye[0] + d[0] * 16), Math.floor(eye[1] + d[1] * 16), Math.floor(eye[2] + d[2] * 16)];
    if (!isAir(tx, ty, tz) || !isAir(tx, ty + 1, tz)) { api.ui.toast('No room to land there'); return; }
    if (!pay()) return;
    api.player.teleport(tx + 0.5, ty, tz + 0.5);
    api.ui.sound('splash');
  }

  // Within 2 blocks of the block looked at: crops grow one stage, bare dirt grows grass, and (with
  // Verdant Wilds) open grass sometimes sprouts a flower. A shard is spent only if something changed,
  // and nothing changes without a shard to pay with.
  function grow(hit) {
    if (!hit) return;
    if (api.player.stats().mode !== 'creative' && api.player.count(SHARD) < 1) { noShard(); return; }
    let changed = 0, crops = 0;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = -1; dy <= 1; dy++) {
      const x = hit.x + dx, y = hit.y + dy, z = hit.z + dz, b = api.world.getBlock(x, y, z);
      const next = b ? nextStage(b) : null;
      if (next !== null) { if (api.world.setBlock(x, y, z, next)) { changed++; crops++; } }
      else if (b === DIRT && isAir(x, y + 1, z)) { if (api.world.setBlock(x, y, z, GRASS)) changed++; }
      else if (b === GRASS && flowers.length && isAir(x, y + 1, z) && Math.random() < 0.12) {
        if (api.world.setBlock(x, y + 1, z, flowers[Math.floor(Math.random() * flowers.length)])) changed++;
      }
    }
    if (!changed) { api.ui.toast('Nothing here to grow'); return; }
    if (!pay()) return;
    sparkle(hit.x, hit.y, hit.z);
    if (crops) earn('green_thumb');
  }

  function light(hit) {
    if (!hit) return;
    const x = hit.x + hit.normal[0], y = hit.y + hit.normal[1], z = hit.z + hit.normal[2];
    if (!isAir(x, y, z)) return;
    // One shard buys two wisps.
    let credit = api.storage.get('wispCredit', 0);
    if (credit <= 0) { if (!pay()) return; credit = 2; }
    api.storage.set('wispCredit', credit - 1);
    api.world.setBlock(x, y, z, WISP);
    sparkle(x, y, z);
  }

  api.events.on('useItem', (e) => {
    // The altar turns gloom essence into lumina.
    if (e.hit && e.hit.id === ALTAR) {
      e.preventDefault();
      if (e.item !== ESSENCE) { api.ui.toast('The altar hums. It wants gloom essence.'); return; }
      if (!api.player.take(ESSENCE, 1)) return;
      api.player.give(SHARD, 4);
      sparkle(e.hit.x, e.hit.y, e.hit.z);
      earn('gloom_to_glow');
      return;
    }
    switch (e.item) {
      case WAND_BLINK: e.preventDefault(); blink(); break;
      case WAND_GROWTH: e.preventDefault(); grow(api.player.raycast(6)); break;
      case WAND_LIGHT: e.preventDefault(); light(api.player.raycast(24)); break;
      case RUNE_HEAL: {
        e.preventDefault();
        if (api.player.stats().health >= 20) { api.ui.toast('You are already at full health'); return; }
        if (!api.player.take(RUNE_HEAL, 1)) return;
        api.player.heal(8);
        api.ui.sound('burp');
        break;
      }
      case RUNE_DAY: {
        e.preventDefault();
        if (!api.world.isNight()) { api.ui.toast('The rune only works at night'); return; }
        if (!api.player.take(RUNE_DAY, 1)) return;
        api.world.setTime(0);
        api.ui.toast('The sun rises early');
        break;
      }
    }
  });
}
