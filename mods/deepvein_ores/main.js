// Deepvein Ores: earns Brass Tacks the first time the player crafts brass ingots.
export default function init(api) {
  api.events.on('craft', ({ id }) => {
    if (id === api.id('deepvein_ores:brass_ingot') && !api.achievements.has('brass_tacks')) api.achievements.grant('brass_tacks');
  });
}
