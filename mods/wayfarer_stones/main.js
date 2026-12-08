// Wayfarer Stones: a network of waystones and return scrolls.
//
// Placing a waystone names it after its biome. Right-click one to travel to the
// selected destination; sneak + right-click to choose the next destination.
// A return scroll takes you back to the last waystone you used or arrived at.
// Travelling from one waystone to another earns Far Wanderer.
export default function init(api) {
  const STONE = api.id('wayfarer_stones:waystone'), SCROLL = api.id('wayfarer_stones:return_scroll');
  // The game's own name for the biome (api.biomes.info), its key made readable if it has none.
  const pretty = (b) => api.biomes.info(b)?.name ?? b.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  const key = (s) => `${s.x},${s.y},${s.z}`;
  const load = () => api.storage.get('stones', []);
  const store = (list) => api.storage.set('stones', list);
  const dist = (a, b) => Math.round(Math.hypot(a.x - b.x, a.z - b.z));

  api.events.on('blockPlaced', ({ x, y, z, id }) => {
    if (id !== STONE) return;
    const list = load();
    const base = pretty(api.world.biome(x, z));
    const n = list.filter((s) => s.name.startsWith(base)).length + 1;
    const stone = { x, y, z, name: n > 1 ? `${base} ${n}` : base, target: null };
    list.push(stone);
    store(list);
    api.ui.toast(`Waystone "${stone.name}" attuned`);
  });

  api.events.on('blockBroken', ({ x, y, z, id }) => {
    if (id !== STONE) return;
    const list = load().filter((s) => !(s.x === x && s.y === y && s.z === z));
    store(list);
  });

  function travel(to) {
    api.player.teleport(to.x + 0.5, to.y + 1, to.z + 0.5);
    api.storage.set('last', key(to));
    api.ui.sound('thunder');
    api.ui.toast(`Arrived at ${to.name}`);
  }

  api.events.on('useItem', (e) => {
    if (e.hit && e.hit.id === STONE) {
      e.preventDefault();
      const list = load();
      let here = list.find((s) => s.x === e.hit.x && s.y === e.hit.y && s.z === e.hit.z);
      if (!here) { // A waystone placed before this mod tracked it.
        here = { x: e.hit.x, y: e.hit.y, z: e.hit.z, name: pretty(api.world.biome(e.hit.x, e.hit.z)), target: null };
        list.push(here);
      }
      api.storage.set('last', key(here));
      const others = list.filter((s) => s !== here);
      if (!others.length) { store(list); api.ui.toast(`${here.name}: no other waystones yet`); return; }
      let i = Math.max(0, others.findIndex((s) => key(s) === here.target));
      if (api.player.stats().sneaking) {
        i = here.target ? (i + 1) % others.length : 0;
        here.target = key(others[i]);
        store(list);
        api.ui.toast(`Destination: ${others[i].name} (${dist(here, others[i])} blocks)`);
        return;
      }
      here.target = key(others[i]);
      store(list);
      travel(others[i]);
      if (!api.achievements.has('far_wanderer')) api.achievements.grant('far_wanderer');
      return;
    }
    if (e.item === SCROLL) {
      e.preventDefault();
      const last = load().find((s) => key(s) === api.storage.get('last'));
      if (!last) { api.ui.toast('You have not used a waystone yet'); return; }
      if (!api.player.take(SCROLL, 1)) return;
      travel(last);
    }
  });
}
