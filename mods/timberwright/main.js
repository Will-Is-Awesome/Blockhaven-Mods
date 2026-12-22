// Timberwright: earns Raise the Roof the first time a player crafts roof shingle stairs.
export default function init(api) {
  if (api.side !== 'server') return; // crafting is heard on the server side, with the player who crafted
  const STAIRS = api.id('timberwright:shingle_stairs');
  api.events.on('craft', ({ id, player }) => {
    if (id === STAIRS && player && !player.achievements.has('raise_the_roof')) player.achievements.grant('raise_the_roof');
  });
}
