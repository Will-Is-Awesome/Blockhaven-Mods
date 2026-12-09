// Deepvein Ores: earns Brass Tacks the first time the player alloys brass ingots.
//
// Alloying gives brass ingots in fours, taking a brass block apart gives them in nines, and the
// craft event only says how many were taken. So a count that is a multiple of 9 does not earn it
// (2.1.1): that is a block taken apart. The one count both can give in a stack, 36, earns nothing
// either; the next alloying does.
export const alloyed = (count) => count % 9 !== 0;

export default function init(api) {
  api.events.on('craft', ({ id, count }) => {
    if (id === api.id('deepvein_ores:brass_ingot') && alloyed(count) && !api.achievements.has('brass_tacks')) api.achievements.grant('brass_tacks');
  });
}
