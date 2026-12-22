// Runic Arcana: the arcane altar, three wands and two runes.
//
// The Wand of Growth moves crops one stage on: every crop the game knows, its own and every mod's,
// read from api.blocks.info's `crop` (mod API 1.4). A pumpkin vine's last stage grows into a
// Pumpkin, as in the game; wild plants never grow. It plants the game's flowers on grass, and
// Verdant Wilds' too when that mod is loaded.

/** The game's own flowers, which the growth wand plants on grass (2.1.1). */
export const GAME_FLOWERS = ['FLOWER_RED', 'FLOWER_YELLOW', 'FLOWER_BLUE', 'FLOWER_WHITE', 'FLOWER_VIOLET', 'FLOWER_ORANGE', 'FLOWER_PINK', 'FLOWER_CYAN'];
/** Verdant Wilds 2.0 flowers the wand plants on grass as well when that mod is loaded. */
export const VERDANT_FLOWERS = ['lavender', 'bluebell', 'marigold', 'snowdrop', 'heather', 'marsh_iris', 'fire_lily'];

/** "Is this block a crop stage, and what does it grow into": returns block id -> next block's id, or null. */
export function cropGrowth(api) {
  const known = new Map();
  const look = (id) => {
    const crop = api.blocks.info(id)?.crop;
    return crop && !crop.wild && crop.next !== null && crop.next !== undefined ? crop.next : null;
  };
  return (id) => {
    if (!known.has(id)) known.set(id, look(id));
    return known.get(id);
  };
}

export default function init(api) {
  if (api.side !== 'server') return; // wands and runes are used on the server side, by one player each
  const R = (k) => api.id(`runic_arcana:${k}`);
  const SHARD = R('lumina_shard'), ALTAR = R('arcane_altar'), WISP = R('wisp_light');
  const WAND_BLINK = R('wand_blink'), WAND_GROWTH = R('wand_growth'), WAND_LIGHT = R('wand_light');
  const RUNE_HEAL = R('rune_healing'), RUNE_DAY = R('rune_daybreak');
  const ESSENCE = api.id('ESSENCE');
  const DIRT = api.id('DIRT'), GRASS = api.id('GRASS');
  const nextStage = cropGrowth(api);
  // Verdant Wilds is an optional dependency: loaded before this mod when present, so its names resolve now.
  const flowers = [];
  for (const k of GAME_FLOWERS) { try { flowers.push(api.id(k)); } catch { /* not in this game */ } }
  for (const k of VERDANT_FLOWERS) { try { flowers.push(api.id(`verdant_wilds:${k}`)); } catch { /* Verdant Wilds is not loaded */ } }

  const sparkle = (player, x, y, z) => player.sound('place', [x + 0.5, y + 0.5, z + 0.5]);
  const noShard = (player) => player.toast('You need a lumina shard to use this');
  const pay = (player, n = 1) => {
    if (player.take(SHARD, n)) return true;
    noShard(player);
    return false;
  };
  const isAir = (x, y, z) => api.world.getBlock(x, y, z) === 0;
  const earn = (player, key) => { if (!player.achievements.has(key)) player.achievements.grant(key); };
  // One shard buys two wisps; the second is credited to the player who paid. A world from before
  // multiplayer kept one credit for its only player: whoever asks first takes it over.
  const creditOf = (player) => {
    const own = api.storage.get(`wispCredit:${player.name}`, null);
    if (own !== null) return own;
    const old = api.storage.get('wispCredit', 0);
    if (old > 0) api.storage.set('wispCredit', 0);
    return old;
  };

  function blink(player) {
    const eye = player.eye(), d = player.look();
    const hit = player.raycast(16);
    let tx, ty, tz;
    if (hit) {
      // Stand on top of the block you pointed at if there is room, else in front of it.
      if (isAir(hit.x, hit.y + 1, hit.z) && isAir(hit.x, hit.y + 2, hit.z)) [tx, ty, tz] = [hit.x, hit.y + 1, hit.z];
      else [tx, ty, tz] = [hit.x + hit.normal[0], hit.y + hit.normal[1], hit.z + hit.normal[2]];
    } else [tx, ty, tz] = [Math.floor(eye[0] + d[0] * 16), Math.floor(eye[1] + d[1] * 16), Math.floor(eye[2] + d[2] * 16)];
    if (!isAir(tx, ty, tz) || !isAir(tx, ty + 1, tz)) { player.toast('No room to land there'); return; }
    if (!pay(player)) return;
    player.teleport(tx + 0.5, ty, tz + 0.5);
    player.sound('splash');
  }

  // Within 2 blocks of the block looked at: crops grow one stage, bare dirt grows grass, and open
  // grass sometimes sprouts a flower (the game's, and Verdant Wilds' too when it is loaded). A shard is spent only if something changed,
  // and nothing changes without a shard to pay with.
  function grow(player, hit) {
    if (!hit) return;
    if (player.stats().mode !== 'creative' && player.count(SHARD) < 1) { noShard(player); return; }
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
    if (!changed) { player.toast('Nothing here to grow'); return; }
    if (!pay(player)) return;
    sparkle(player, hit.x, hit.y, hit.z);
    if (crops) earn(player, 'green_thumb');
  }

  function light(player, hit) {
    if (!hit) return;
    const x = hit.x + hit.normal[0], y = hit.y + hit.normal[1], z = hit.z + hit.normal[2];
    if (!isAir(x, y, z)) return;
    let credit = creditOf(player);
    if (credit <= 0) { if (!pay(player)) return; credit = 2; }
    api.storage.set(`wispCredit:${player.name}`, credit - 1);
    api.world.setBlock(x, y, z, WISP);
    sparkle(player, x, y, z);
  }

  api.events.on('useItem', (e) => {
    const player = e.player;
    if (!player) return;
    // The altar turns gloom essence into lumina.
    if (e.hit && e.hit.id === ALTAR) {
      e.preventDefault();
      if (e.item !== ESSENCE) { player.toast('The altar hums. It wants gloom essence.'); return; }
      if (!player.take(ESSENCE, 1)) return;
      player.give(SHARD, 4);
      sparkle(player, e.hit.x, e.hit.y, e.hit.z);
      earn(player, 'gloom_to_glow');
      return;
    }
    switch (e.item) {
      case WAND_BLINK: e.preventDefault(); blink(player); break;
      case WAND_GROWTH: e.preventDefault(); grow(player, player.raycast(6)); break;
      case WAND_LIGHT: e.preventDefault(); light(player, player.raycast(24)); break;
      case RUNE_HEAL: {
        e.preventDefault();
        if (player.stats().health >= 20) { player.toast('You are already at full health'); return; }
        if (!player.take(RUNE_HEAL, 1)) return;
        player.heal(8);
        player.sound('burp');
        break;
      }
      case RUNE_DAY: {
        e.preventDefault();
        if (!api.world.isNight()) { player.toast('The rune only works at night'); return; }
        if (!player.take(RUNE_DAY, 1)) return;
        api.world.setTime(0); // for everyone: the world has one sky
        player.toast('The sun rises early');
        break;
      }
    }
  });
}
