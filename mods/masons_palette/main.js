// Mason's Palette: earns Raised in Stone the first time the player crafts a pillar.
const FAMILIES = ['stone', 'slate', 'granite', 'marble', 'basalt'];

export default function init(api) {
  const pillars = new Set(FAMILIES.map((f) => api.id(`masons_palette:${f}_pillar`)));
  api.events.on('craft', ({ id }) => {
    if (pillars.has(id) && !api.achievements.has('raised_in_stone')) api.achievements.grant('raised_in_stone');
  });
}
