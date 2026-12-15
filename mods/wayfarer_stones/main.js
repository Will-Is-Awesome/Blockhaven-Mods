// Wayfarer Stones: a network of waystones and return scrolls.
//
// Placing a waystone names it after its biome. Right-click one to travel to the
// selected destination; sneak + right-click to choose the next destination.
// A return scroll takes you back to the last waystone you used or arrived at.
// Travelling from one waystone to another earns Far Wanderer.
//
// Mod API 2.0, server side: the stones and their destinations are the world's, shared by everyone
// on a server; the last stone used is each player's own (kept by name), and travelling moves and
// tells only the player who clicked.
export default function init(api) {
  if (api.side !== 'server') return;
  const STONE = api.id('wayfarer_stones:waystone'), SCROLL = api.id('wayfarer_stones:return_scroll');
  // The game's own name for the biome (api.biomes.info), its key made readable if it has none.
  const pretty = (b) => api.biomes.info(b)?.name ?? b.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  const key = (s) => `${s.x},${s.y},${s.z}`;
  const load = () => api.storage.get('stones', []);
  const store = (list) => api.storage.set('stones', list);
  const dist = (a, b) => Math.round(Math.hypot(a.x - b.x, a.z - b.z));
  // A world from before multiplayer kept one last stone for its only player: a player with none of
  // their own starts from it.
  const lastOf = (player) => { const own = api.storage.get(`last:${player.name}`, '?'); return own === '?' ? api.storage.get('last') : own; };
  const setLast = (player, k) => api.storage.set(`last:${player.name}`, k);

  api.events.on('blockPlaced', ({ x, y, z, id, player }) => {
    if (id !== STONE) return;
    const list = load();
    const base = pretty(api.world.biome(x, z));
    const n = list.filter((s) => s.name.startsWith(base)).length + 1;
    const stone = { x, y, z, name: n > 1 ? `${base} ${n}` : base, target: null };
    list.push(stone);
    store(list);
    if (player) player.toast(`Waystone "${stone.name}" attuned`);
  });

  api.events.on('blockBroken', ({ x, y, z, id }) => {
    if (id !== STONE) return;
    const list = load().filter((s) => !(s.x === x && s.y === y && s.z === z));
    store(list);
  });

  // blockBroken above also hears a waystone that another mod's script breaks, when that mod sends
  // events (mod API 1.4). A script that sends none (or a mod written for an older API) can still
  // remove one silently, so before travelling: refuse, and forget the stone, when it is gone. A stone
  // in a chunk that is not loaded cannot be looked at, so the trip goes ahead. Returns whether the
  // player travelled.
  const gone = (s) => api.world.isLoaded(s.x, s.z) && api.world.getBlock(s.x, s.y, s.z) !== STONE;
  function travel(player, to) {
    if (gone(to)) {
      const list = load().filter((s) => key(s) !== key(to));
      for (const s of list) if (s.target === key(to)) s.target = null;
      store(list);
      if (lastOf(player) === key(to)) setLast(player, null);
      player.toast(`The waystone ${to.name} is gone`);
      return false;
    }
    player.teleport(to.x + 0.5, to.y + 1, to.z + 0.5);
    setLast(player, key(to));
    player.sound('thunder');
    player.toast(`Arrived at ${to.name}`);
    return true;
  }

  api.events.on('useItem', (e) => {
    const player = e.player;
    if (!player) return;
    if (e.hit && e.hit.id === STONE) {
      e.preventDefault();
      const list = load();
      let here = list.find((s) => s.x === e.hit.x && s.y === e.hit.y && s.z === e.hit.z);
      if (!here) { // A waystone placed before this mod tracked it.
        here = { x: e.hit.x, y: e.hit.y, z: e.hit.z, name: pretty(api.world.biome(e.hit.x, e.hit.z)), target: null };
        list.push(here);
      }
      setLast(player, key(here));
      const others = list.filter((s) => s !== here);
      if (!others.length) { store(list); player.toast(`${here.name}: no other waystones yet`); return; }
      let i = Math.max(0, others.findIndex((s) => key(s) === here.target));
      if (player.stats().sneaking) {
        i = here.target ? (i + 1) % others.length : 0;
        here.target = key(others[i]);
        store(list);
        player.toast(`Destination: ${others[i].name} (${dist(here, others[i])} blocks)`);
        return;
      }
      here.target = key(others[i]);
      store(list);
      if (travel(player, others[i]) && !player.achievements.has('far_wanderer')) player.achievements.grant('far_wanderer');
      return;
    }
    if (e.item === SCROLL) {
      e.preventDefault();
      const last = load().find((s) => key(s) === lastOf(player));
      if (!last) { player.toast('You have not used a waystone yet'); return; }
      if (!gone(last) && !player.take(SCROLL, 1)) return; // a gone stone: travel refuses, the scroll is kept
      travel(player, last);
    }
  });
}
