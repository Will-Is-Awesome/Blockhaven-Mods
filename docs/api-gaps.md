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

## Blocks: no orientation for a full block

- **Wanted:** pillars that lie along the axis they are placed against, as log-like blocks do
  (masons_palette's stone, slate, granite, marble and basalt pillars).
- **API 1.3:** a cube block has one set of faces (`all`, `top`, `side`, `bottom`); only slabs and
  stairs get placed forms, and a mod cannot add axis forms or choose the form when it is placed.
- **Workaround (masons_palette):** pillars always stand upright: the fluted side on the four sides,
  the round end on the top and bottom.
- **Could add:** a `shape: "pillar"` (or `axis: true`) that registers `~x` and `~z` forms with the
  top texture turned to face the clicked side, placed like stairs pick their facing.

## Crops: no wild form

- **Wanted:** wild ripe berry bushes on forest grass, as the game has `WILD_WHEAT` and the like
  beside its crops (hearthside_kitchen; the game has no berries, so wild bushes are their only source).
- **API 1.3:** a crop's stages are blocks that need farmland under them; a crop block on anything
  else is removed (dropping what it drops) as soon as a block next to it changes. A mod cannot give
  a crop a wild block that stands on grass and drops the harvest.
- **Workaround (hearthside_kitchen):** `chunkGenerated` sets the crop's ripe stage
  (`berry_bush~3`) on forest grass. It never grows (no farmland), and breaking it harvests it as a
  ripe crop. If the player changes a block beside it first, it pops off and drops its berries.
- **Could add:** a `wild` field on a crop (a texture), registering a plant block that stands on
  grass and drops the ripe drops, for the mod to place in generation.

## Foods: no container left behind

- **Wanted:** stews and salads served in a bowl that comes back when eaten, as the game's Tomato
  Soup does (hearthside_kitchen's Hearty Stew and Garden Salad).
- **API 1.3:** an item has `food` and `saturation` but no `returns`; a mod food is used up whole.
- **Workaround (hearthside_kitchen):** the dishes need no Bowl in their recipes, so none is lost.
- **Could add:** an item field `returns: "<name>"`, the item left in the slot when one is eaten.
