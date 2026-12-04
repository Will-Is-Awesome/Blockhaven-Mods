// Runic Arcana: the arcane altar, three wands and two runes.
export default function init(api) {
  const R = (k) => api.id(`runic_arcana:${k}`);
  const SHARD = R('lumina_shard'), ALTAR = R('arcane_altar'), WISP = R('wisp_light');
  const WAND_BLINK = R('wand_blink'), WAND_GROWTH = R('wand_growth'), WAND_LIGHT = R('wand_light');
  const RUNE_HEAL = R('rune_healing'), RUNE_DAY = R('rune_daybreak');
  const ESSENCE = api.id('ESSENCE');
  const DIRT = api.id('DIRT'), GRASS = api.id('GRASS');
  let flowers = [api.id('FLOWER_RED'), api.id('FLOWER_YELLOW')];

  api.events.on('ready', () => {
    // Verdant Wilds flowers join the growth wand's bouquet when installed.
    for (const k of ['lavender', 'bluebell', 'marigold']) { try { flowers.push(api.id(`verdant_wilds:${k}`)); } catch { /* not installed */ } }
    flowers = [...new Set(flowers)];
  });

  const sparkle = (x, y, z) => api.ui.sound('place', [x + 0.5, y + 0.5, z + 0.5]);
  const pay = (n = 1) => {
    if (api.player.take(SHARD, n)) return true;
    api.ui.toast('You need a lumina shard to use this');
    return false;
  };
  const isAir = (x, y, z) => api.world.getBlock(x, y, z) === 0;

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

  function grow(hit) {
    if (!hit) return;
    const crops = globalThis.havenCrops;
    let changed = 0;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = -1; dy <= 1; dy++) {
      const x = hit.x + dx, y = hit.y + dy, z = hit.z + dz, b = api.world.getBlock(x, y, z);
      if (crops && crops.next.has(b)) {
        const n = crops.next.get(b);
        api.world.setBlock(x, y, z, n);
        if (crops.next.has(n)) crops.track(x, y, z);
        changed++;
      } else if (b === DIRT && isAir(x, y + 1, z)) { api.world.setBlock(x, y, z, GRASS); changed++; }
      else if (b === GRASS && isAir(x, y + 1, z) && Math.random() < 0.12) {
        api.world.setBlock(x, y + 1, z, flowers[Math.floor(Math.random() * flowers.length)]);
        changed++;
      }
    }
    if (!changed) { api.ui.toast('Nothing here to grow'); return; }
    if (!pay()) return;
    sparkle(hit.x, hit.y, hit.z);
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
