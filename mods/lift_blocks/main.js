// Lift Blocks: jump on a lift to rise to the next lift above, sneak to sink to the one below.
// A lift finds the next lift in its column however far: up to the top of the world, down to its bottom.
// Riding one up in Survival earns Going Up.
//
// Mod API 2.0, two sides. A player's own game (the client side) knows the moment they jump or press
// sneak, so it asks for the ride: the message `ride` with { dir: 'up' | 'down' }. The server side
// checks that the player stands on a lift and that there is a lift to go to, and moves them.

/** Seconds between rides the server allows one player (a little under the client's own 0.4). */
export const SERVER_COOLDOWN = 0.3;

export default function init(api) {
  const LIFT = api.id('lift_blocks:lift');
  const free = (x, y, z) => { const b = api.world.getBlock(x, y, z); return b === 0 || !api.blocks.info(b).solid; };
  // The lift under a player's feet: right below while standing, or just left while jumping
  // (`depth` cells are looked at). -1 when there is none.
  const liftUnder = (x, y, z, depth) => {
    for (let dy = 0; dy < depth; dy++) if (api.world.getBlock(x, y - dy, z) === LIFT) return y - dy;
    return -1;
  };

  if (api.side === 'client') {
    let cooldown = 0, sneakUsed = false, lastVy = 0;
    api.events.on('tick', ({ dt }) => {
      cooldown -= dt;
      const st = api.player.stats();
      const [px, py, pz] = api.player.position();
      const x = Math.floor(px), y = Math.floor(py - 0.05), z = Math.floor(pz);
      // One trip down per sneak press: release sneak to go down again.
      if (!st.sneaking) sneakUsed = false;
      const sneakPress = st.sneaking && !sneakUsed;
      const jumped = st.velocity[1] > 2 && lastVy <= 0.5;
      lastVy = st.velocity[1];
      if (cooldown > 0 || liftUnder(x, y, z, 2) < 0) return;
      if (jumped) { api.net.send('ride', { dir: 'up' }); cooldown = 0.4; }
      else if (sneakPress && st.onGround) { sneakUsed = true; api.net.send('ride', { dir: 'down' }); cooldown = 0.4; }
    });
    return;
  }

  // Server side. Each player's time of their last ride, by name; dropped when they leave.
  const lastRide = new Map();
  let now = 0;
  api.events.on('tick', ({ dt }) => { now += dt; });
  api.events.on('playerLeft', ({ player }) => { lastRide.delete(player.name); });

  api.net.on('ride', (data, player) => {
    const dir = data && data.dir;
    if (!player || (dir !== 'up' && dir !== 'down')) return;
    if (now - (lastRide.get(player.name) ?? -1) < SERVER_COOLDOWN) return;
    const [px, py, pz] = player.position();
    const x = Math.floor(px), y = Math.floor(py - 0.05), z = Math.floor(pz);
    // A jump has carried the player a little further up by the time the message arrives.
    const under = liftUnder(x, y, z, dir === 'up' ? 3 : 2);
    if (under < 0) return;
    const step = dir === 'up' ? 1 : -1;
    for (let ty = under + step; ty >= 0 && ty < api.world.height - 2; ty += step) {
      if (api.world.getBlock(x, ty, z) !== LIFT || !free(x, ty + 1, z) || !free(x, ty + 2, z)) continue;
      lastRide.set(player.name, now);
      player.teleport(px, ty + 1, pz);
      player.sound('place', [px, ty + 1, pz]);
      if (dir === 'up' && player.stats().mode === 'survival' && !player.achievements.has('going_up')) player.achievements.grant('going_up');
      return;
    }
  });
}
