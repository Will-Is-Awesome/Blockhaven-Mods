// Timberwright: earns Raise the Roof the first time the player crafts roof shingle stairs.
export default function init(api) {
  api.events.on('craft', ({ id }) => {
    if (id === api.id('timberwright:shingle_stairs') && !api.achievements.has('raise_the_roof')) api.achievements.grant('raise_the_roof');
  });
}
