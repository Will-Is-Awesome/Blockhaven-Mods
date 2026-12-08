// Compact Blocks: earns Packed Tight the first time the player crafts Double Compressed Cobblestone.
export default function init(api) {
  const DOUBLE = api.id('compact_blocks:double_compressed_cobble');
  api.events.on('craft', ({ id }) => {
    if (id === DOUBLE && !api.achievements.has('packed_tight')) api.achievements.grant('packed_tight');
  });
}
