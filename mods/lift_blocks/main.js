// Lift Blocks: jump on a lift to rise to the next lift above, sneak to sink to the one below.
export default function init(api) {
  const LIFT = api.id('lift_blocks:lift');
  const RANGE = 48;
  let cooldown = 0, sneakUsed = false, lastVy = 0;
  const free = (x, y, z) => { const b = api.world.getBlock(x, y, z); return b === 0 || !api.blocks.info(b).solid; };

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
    if (cooldown > 0) return;
    // The lift under your feet: right below while standing, or just left while jumping.
    let under = -1;
    for (let dy = 0; dy <= 1; dy++) if (api.world.getBlock(x, y - dy, z) === LIFT) { under = y - dy; break; }
    if (under < 0) return;
    if (jumped) {
      for (let ty = under + 1; ty <= under + RANGE && ty < 126; ty++) {
        if (api.world.getBlock(x, ty, z) === LIFT && free(x, ty + 1, z) && free(x, ty + 2, z)) { go(px, ty + 1, pz); return; }
      }
    } else if (sneakPress && st.onGround) {
      for (let ty = under - 1; ty >= Math.max(1, under - RANGE); ty--) {
        if (api.world.getBlock(x, ty, z) === LIFT && free(x, ty + 1, z) && free(x, ty + 2, z)) { sneakUsed = true; go(px, ty + 1, pz); return; }
      }
    }
  });

  function go(x, y, z) {
    api.player.teleport(x, y, z);
    api.ui.sound('place', [x, y, z]);
    cooldown = 0.4;
  }
}
