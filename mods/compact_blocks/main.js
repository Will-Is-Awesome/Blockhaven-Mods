// Compact Blocks: earns Packed Tight the first time a player crafts Double Compressed Cobblestone.
// Crafting is heard on the server side (mod API 2.0), with the player who crafted.
export default function init(api) {
  if (api.side !== 'server') return;
  const DOUBLE = api.id('compact_blocks:double_compressed_cobble');
  api.events.on('craft', ({ id, player }) => {
    if (id === DOUBLE && player && !player.achievements.has('packed_tight')) player.achievements.grant('packed_tight');
  });
}
