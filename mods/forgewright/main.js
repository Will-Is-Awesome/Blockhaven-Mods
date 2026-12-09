// Forgewright Arsenal: earns Fully Fitted when the player wears all four pieces of one armor set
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
  const check = (worn) => {
    if (api.achievements.has('full_kit') || api.player.stats().mode !== 'survival') return;
    if (fullSet(worn, setOf)) api.achievements.grant('full_kit');
  };
  api.events.on('armorChanged', (worn) => check(worn));
  // Also on load, and now and then, for a player who switches to Survival already wearing a set.
  api.events.on('ready', () => check(api.player.armor()));
  let t = 0;
  api.events.on('tick', ({ dt }) => { if ((t += dt) >= 2) { t = 0; check(api.player.armor()); } });
}
