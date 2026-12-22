// Mason's Palette: earns Raised in Stone the first time a player crafts a pillar.
const FAMILIES = ['stone', 'slate', 'granite', 'marble', 'basalt'];

export default function init(api) {
  if (api.side !== 'server') return; // crafting is heard on the server side, with the player who crafted
  const pillars = new Set(FAMILIES.map((f) => api.id(`masons_palette:${f}_pillar`)));
  api.events.on('craft', ({ id, player }) => {
    if (pillars.has(id) && player && !player.achievements.has('raised_in_stone')) player.achievements.grant('raised_in_stone');
  });
}
