// Forgewright Arsenal: earns Fully Fitted once the player has forged all four pieces of one armor
// set (brass or silver) in Survival in this world.
// API 1.3 has no way to see what the player wears (worn armor is outside api.player.count, and no
// event reports putting armor on), so the achievement follows crafting, the nearest thing it can see.
const SETS = ['brass', 'silver'];
const PIECES = ['helmet', 'chestplate', 'leggings', 'boots'];

export default function init(api) {
  const pieceOf = new Map();
  for (const set of SETS) for (const piece of PIECES) pieceOf.set(api.id(`forgewright:${set}_${piece}`), [set, piece]);
  api.events.on('craft', ({ id }) => {
    const hit = pieceOf.get(id);
    if (!hit || api.player.stats().mode !== 'survival' || api.achievements.has('full_kit')) return;
    const [set, piece] = hit;
    const forged = api.storage.get('forged', {});
    const have = new Set(forged[set] || []);
    if (have.has(piece)) return;
    have.add(piece);
    forged[set] = PIECES.filter((p) => have.has(p));
    api.storage.set('forged', forged);
    if (forged[set].length === PIECES.length) api.achievements.grant('full_kit');
  });
}
