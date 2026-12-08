# Mod API gaps

Things the Haven Unbound 2.0.0 mods wanted that mod API 1.3 cannot do, how each mod works around
it, and what a later API version could add.

## Ores: no deep form

- **Wanted:** an ore that takes a second form where the rock it replaces is Deepstone, as the game's
  ores do (`deep` in the game's ore table).
- **API 1.3:** an `ores` row names one block and replaces any stone of the stone family in its band.
- **Workaround (deepvein_ores):** the deep form, `deep_zinc_ore`, is a second ore row of its own,
  in the Deepstone layer (y 12 to 44), while `zinc_ore` sits in the game's copper and tin band
  (y 115 to 195). Deep zinc can also land in a basalt or marble pocket inside that layer.
- **Could add:** a `deep` field on an ore row naming the block to place in Deepstone.

## Armor: no way to see what the player wears

- **Wanted:** an achievement for wearing a full set of brass or silver armor (forgewright).
- **API 1.3:** worn armor sits outside the 36 inventory slots, so `api.player.count` does not see it;
  `api.player.stats()` has no armor; no event reports putting armor on or taking it off; and damage
  from `api.player.damage` is never reduced by armor, so a mod cannot measure it either.
- **Workaround (forgewright):** the achievement, Fully Fitted, follows crafting instead: it is earned
  when the player has forged all four pieces of one set (brass or silver) in Survival in that world.
  `main.js` keeps the pieces forged per set in `api.storage`. Its hint says "Forge", not "Wear".
- **Could add:** `api.player.armor()` returning the four worn stacks (or `null`s), and an
  `armorChanged` event with the same.
