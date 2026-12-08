# Mod API gaps

Things the Haven Unbound 2.0.0 mods wanted that mod API 1.3 (game 2.5) cannot do, how each mod works
around it inside the API, and what a later API version could add. None of these is a defect of a
mod: each mod does the nearest thing the API allows, and its test in the game's `tests/e2e/mods2.mjs`
covers what it does instead.

| Gap | Mods |
| --- | --- |
| [Ores: no deep form](#ores-no-deep-form) | deepvein_ores |
| [Armor: no way to see what the player wears](#armor-no-way-to-see-what-the-player-wears) | forgewright |
| [Blocks: no orientation for a full block](#blocks-no-orientation-for-a-full-block) | masons_palette |
| [Crops: no wild form](#crops-no-wild-form) | hearthside_kitchen |
| [Foods: no container left behind](#foods-no-container-left-behind) | hearthside_kitchen |
| [Smelting: a mod cannot read the game's smelting list](#smelting-a-mod-cannot-read-the-games-smelting-list) | survivalist_kit |
| [Smelting: no mod furnace or cooking block](#smelting-no-mod-furnace-or-cooking-block) | survivalist_kit |
| [Crops: no way to tell a ripe crop or a crop's next stage](#crops-no-way-to-tell-a-ripe-crop-or-a-crops-next-stage) | runic_arcana, brassworks |
| [Fuels: a mod cannot read the game's fuel list](#fuels-a-mod-cannot-read-the-games-fuel-list) | brassworks |
| [Screen: no way to draw on the screen or read a key](#screen-no-way-to-draw-on-the-screen-or-read-a-key) | cartographer_hud |
| [Blocks: no way to tell which item places a block form](#blocks-no-way-to-tell-which-item-places-a-block-form) | builders_wand |
| [Breaking: `api.world.breakBlock` drops ignore the held tool](#breaking-apiworldbreakblock-drops-ignore-the-held-tool) | feller_and_vein |
| [Blocks: no way to tell a block with a use of its own; script placements and breaks send no events](#blocks-no-way-to-tell-a-block-with-a-use-of-its-own-script-placements-and-breaks-send-no-events) | builders_wand, brassworks, wayfarer_stones |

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

## Smelting: a mod cannot read the game's smelting list

- **Wanted:** a campfire that cooks every raw food the game's furnace cooks, including any a later
  game version adds (survivalist_kit).
- **API 1.3:** `api.recipes.addSmelting` adds rows, but nothing reads the smelting table back
  (neither the game's rows nor other mods'); `api.items.info` has `food` but says nothing of what
  an item smelts into.
- **Workaround (survivalist_kit):** `main.js` keeps `COOKING`, a copy of game 2.5's raw → cooked
  foods (Raw Venison → Roast Venison, Potato → Baked Potato, Carrot → Roasted Carrot). A raw food a
  later game adds is not cooked until the table is updated; the game test compares the table with
  the game's smelting list.
- **Could add:** `api.recipes.smeltResult(item)` returning `[id, count]` or `null` (the game has
  `smeltResult` in `src/recipes.js`).

## Smelting: no mod furnace or cooking block

- **Wanted:** a campfire that cooks like a furnace (survivalist_kit).
- **API 1.3:** smelting rows and fuels only work in the game's Furnace; a mod block cannot be made
  a furnace, have slots, or burn fuel.
- **Workaround (survivalist_kit):** right-clicking a campfire with a raw food of `COOKING` cooks up
  to 8 at once in the `useItem` event (no fuel, no wait), as the 1.0 mod did for meat.
- **Could add:** a block field `furnace: true` (or `station: "<kind>"` with smelting rows naming
  the station) giving the block the Furnace's screen and timing.

## Crops: no way to tell a ripe crop or a crop's next stage

- **Wanted:** a growth wand that moves any crop one stage on, and a harvester that picks any ripe
  crop and replants it, for the game's crops and every mod's `api.crops` crop (runic_arcana,
  brassworks), without a global object shared between mods (the 1.0 mods used `globalThis.havenCrops`).
- **API 1.3:** crops are blocks, and `api.blocks.info` says nothing of crops: not whether a block is
  a crop stage, not its stage, its next stage, its first stage or its seed. `api.blocks.drops` rolls
  the drops of a stage but does not say which item planted it.
- **Workaround (runic_arcana, brassworks, the same logic in each):** stages are read from block
  names with `api.world.nameOf`. A mod crop's stages are `mod:key`, `mod:key~1`, ... (ripe: no
  `~n+1`, replanted as `mod:key`); the game's are `<CROP>_<n>`, with a table in each `main.js` of
  game 2.5's crops and their last stage (and, for the harvester, their seed). A crop a later game
  adds is not grown or harvested until the tables are updated. A mod crop's replant costs no seed,
  since its seed cannot be found; a game crop's replant takes one seed from the harvest.
- **Could add:** `crop` in `api.blocks.info`: `{ key, stage, stages, next, first, seed }` (the game
  has `BLOCKS[id].crop` with `key`, `stage` and `next`).

## Fuels: a mod cannot read the game's fuel list

- **Wanted:** a drill rig that burns whatever the furnace burns, for as long as it burns (brassworks).
- **API 1.3:** `api.recipes.addFuel` adds a fuel, but nothing reads the fuel table back.
- **Workaround (brassworks):** `DRILL_FUEL` in `main.js` names Coal, Charcoal (16 blocks each) and
  the Block of Coal (144).
- **Could add:** `api.recipes.fuelTime(item)` returning the seconds an item burns, or 0.

## Screen: no way to draw on the screen or read a key

- **Wanted:** a minimap in a corner of the screen with a line of text under it, and a key (M) that
  changes its size or hides it (cartographer_hud).
- **API 1.3:** `api.ui` has `toast` and `sound` only; nothing draws on the screen, adds a panel to
  the HUD, or reports a key press (there is no key event and no binding a mod can register).
- **Workaround (cartographer_hud):** as in 1.0, `main.js` builds its panel with `document` (a canvas
  and a text line, placed after the game's canvas), listens for `keydown` on the page and reads
  `document.pointerLockElement` so M only acts while playing. Everything it shows comes from the
  API (`api.world`, `api.player`, `api.blocks.info`, `api.biomes.info`), but the page itself is
  outside what the API keeps stable, and M can clash with a key the player binds in the game. This is
  the one place a Haven Unbound mod reaches outside the mod API, and it does so only because the API
  has no screen or key access: it is a gap in API 1.3, not a defect of the mod. `tools/check.mjs` still
  passes it (it uses no `window.game`, shared global or import).
- **Could add:** `api.ui.panel({ corner, width, height })` returning a canvas and a text line the
  game places and hides with its HUD, and `api.keys.register(name, defaultKey, fn)` listed in the
  game's Controls settings.

## Blocks: no way to tell which item places a block form

- **Wanted:** a builder's wand that copies any block the player clicks, taking the right item from
  the inventory in Survival (builders_wand).
- **API 1.3:** a furnace, chest, lit furnace or wet farmland in the world is a form with its own id
  (`FURNACE_E`, `CHEST_S`, `FURNACE_LIT_N`, `FARMLAND_WET`), but nothing says which item places it
  or which form to place for a facing; `api.blocks.info` gives the shared display name only.
- **Workaround (builders_wand):** the wand copies full cube blocks that the game keeps in one form
  only (found once from `api.vanilla.blocks` by shared names); it says "The wand can only copy full
  blocks" for slabs, stairs, doors, plants and the several-form cubes.
- **Could add:** `item` in `api.blocks.info` (the id of the item that places the block, as the
  game's pick-block uses) and `api.world.placeBlock(x, y, z, item, face)` placing as the player does.

## Breaking: `api.world.breakBlock` drops ignore the held tool

- **Wanted:** mining the rest of an ore vein as the player would, so a pickaxe too weak for the ore
  gets nothing (feller_and_vein).
- **API 1.3:** `api.world.breakBlock(x, y, z, { drops: true })` drops the block's drops whatever the
  player holds. The facts to decide are there: `api.blocks.info(id)` has `tool` and `tier`, and
  `api.items.info(id).tool` has the held tool's `type` and `tier`.
- **Workaround (feller_and_vein):** `main.js` applies the game's rule itself (`canHarvest`: no tool
  or no tier, or a tool of the block's kind and at least its tier) and leaves the vein unbroken when
  the pickaxe could not harvest the ore. No table of the game's ore tiers is kept.
- **Could add:** a `{ tool: 'held' }` option for `breakBlock` that drops only what the held tool
  harvests and wears it as the player's breaking does.

## Blocks: no way to tell a block with a use of its own; script placements and breaks send no events

- **Wanted:** a builder's wand that copies any full block and a drill rig that mines any block,
  without making a dead copy of another mod's waystone or machine, or breaking one and losing what
  its mod keeps for it (builders_wand, brassworks); a waystone that knows when a destination stone
  has gone (wayfarer_stones).
- **API 1.3:** `api.blocks.info` says nothing about whether a block acts when right-clicked or is
  tracked by its mod. `api.world.setBlock` sends no `blockPlaced` and `api.world.breakBlock` no
  `blockBroken`, so a block one mod's script places or breaks is never seen by the mod that owns it.
  Every mod hears every `useItem`, and `preventDefault` only stops the game's own action: a mod
  cannot see that another mod has already handled the click. A script cannot look at a block in a
  chunk that is not loaded.
- **Workaround:** builders_wand keeps a list of the Haven Unbound blocks with a use of their own
  (waystone, campfire, arcane altar, the three Brassworks machines) and does not copy them; it also
  places only into empty cells, as it cannot tell which plants the game lets a block replace. The
  drill rig stops at any mod block whose key does not end in `_ore`. A waystone checks that the
  destination stone is still there before travelling, refuses with a message and forgets it when it
  is gone; a stone in a chunk that is not loaded is travelled to as before.
- **Could add:** an `interactive` (or `tracked`) flag in block definitions and `api.blocks.info`;
  an option on `setBlock` and `breakBlock` to send `blockPlaced` and `blockBroken` as the player's
  placing and breaking do; `defaultPrevented` on the `useItem` event.
