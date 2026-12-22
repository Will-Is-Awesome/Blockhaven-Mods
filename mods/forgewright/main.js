// Forgewright Arsenal: earns Fully Fitted when a player wears all four pieces of one armor set
// (all brass or all silver) in Survival.
const SETS = ['brass', 'silver'];
const PIECES = ['helmet', 'chestplate', 'leggings', 'boots'];

/** The set (brass or silver) worn in full, from api.player.armor() and a map of piece id -> set; else null. */
export function fullSet(worn, setOf) {
  let set = null;
  for (const piece of PIECES) {
    const s = worn && worn[piece] ? setOf.get(worn[piece].id) : undefined;
    if (!s || (set && s !== set)) return null;
    set = s;
  }
  return set;
}

export default function init(api) {
  const setOf = new Map();
  for (const set of SETS) for (const piece of PIECES) setOf.set(api.id(`forgewright:${set}_${piece}`), set);
  if (api.side !== 'server') return; // armor is the server side's to see, for each player
  const check = (player, worn) => {
    if (!player || player.achievements.has('full_kit') || player.stats().mode !== 'survival') return;
    if (fullSet(worn, setOf)) player.achievements.grant('full_kit');
  };
  api.events.on('armorChanged', (worn) => check(worn.player, worn));
  // Also when a player comes in, and now and then, for one who switches to Survival already wearing a set.
  api.events.on('playerJoined', ({ player }) => check(player, player.armor()));
  let t = 0;
  api.events.on('tick', ({ dt }) => {
    if ((t += dt) < 2) return;
    t = 0;
    for (const player of api.players.list()) check(player, player.armor());
  });
}
