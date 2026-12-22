# Mod API gaps

What the Haven Unbound mods wanted and the mod API could not do, how each mod works around it
inside the API, and what a later API version could add. None of these is a defect of a mod: each mod
does the nearest thing the API allows, and its test in the game's `tests/e2e/mods2.mjs` (and `mods2online.mjs` with several players) covers what
it does instead. This list is the wish list for the next API version.

## Closed by mod API 1.4 (mods 2.1.0, game 2.5.1)

The 13 gaps the 2.0.0 mods hit on mod API 1.3 are all closed in 2.1.0. The 2.0.0 mods keep their
workarounds (they serve game 2.5.0 and never change).

| Gap (2.0.0) | Mod | What 2.1.0 does with 1.4 |
| --- | --- | --- |
| Ores: no deep form | deepvein_ores | The Deepstone-layer row is zinc ore with `deep: deep_zinc_ore` |
| Armor: no way to see what the player wears | forgewright | Fully Fitted is earned by wearing a full set (`armorChanged`, `api.player.armor()`) |
| Blocks: no orientation for a full block | masons_palette | Pillars are `shape: "pillar"` |
| Crops: no wild form | hearthside_kitchen | Wild bushes are `berry_bush~wild` (crop `wild`) |
| Foods: no container left behind | hearthside_kitchen | Hearty Stew and Garden Salad take a Bowl and return it (`returns`) |
| Smelting: cannot read the smelting list | survivalist_kit | The campfire cooks whatever `api.recipes.smeltResult` turns into a food |
| Smelting: no mod furnace | survivalist_kit | Not used on purpose: the campfire stays instant (owner's choice, 2026-12-09) |
| Crops: no ripe or next stage | runic_arcana, brassworks | `crop` in `api.blocks.info` |
| Fuels: cannot read the fuel list | brassworks | The drill uses `api.recipes.fuelTime` (one block per 4 seconds of burning) |
| Screen: no drawing or keys | cartographer_hud | `api.ui.panel` and `api.keys`; the mod no longer touches `document` |
| Blocks: which item places a form | builders_wand | `item` in `api.blocks.info` and `api.world.placeBlock` |
| Breaking: drops ignore the held tool | feller_and_vein | `breakBlock(..., { tool: 'held' })` |
| Blocks with a use; script changes send no events | builders_wand, brassworks, wayfarer_stones | `interactive`, `{ events: true }` with `by`, `defaultPrevented` |

New in 2.1.0 beyond the gaps: Brassworks machines and the Timberwright crate are `storage` blocks.

## Open (found while building 2.1.0)

| Gap | Mods | Workaround | Could add |
| --- | --- | --- | --- |
| A storage block has no slot of its own for fuel | brassworks | The drill is fuelled by right-clicking with fuel, kept as a number in `api.storage`, so it never burns coal it mined into its slots | Named slots for `storage` blocks, or a separate fuel slot |
| No way to know a fuel leaves a container behind | brassworks | The drill takes by hand only stackable fuels worth at least 8 blocks, so a Lava Bucket (whose bucket the furnace hands back) is never burnt | `returns` in `api.items.info` |
| A HUD panel has one size | cartographer_hud | The minimap's M key switches a close view (128 blocks across), a wide view (256) and hidden, all at 192 × 224 pixels, instead of resizing | A way to resize a panel after it is made |
| The panel's text line is narrow | cartographer_hud | Both text lines are drawn on the canvas | A text line wider than the canvas, or several lines |
| No "could the held tool harvest this" question | feller_and_vein | Its own copy of the game's harvest rule decides whether to mine a vein at all; drops are the game's | `api.items.canHarvest(tool, block)` |
| A script cannot look at an unloaded chunk | wayfarer_stones | A waystone in an unloaded chunk is travelled to without checking it is still there | Reading blocks of unloaded chunks from the save |
| Memory is unreadable once a block is gone | brassworks | The drill's fuel and depth are kept in `api.storage`, so breaking it can give its coal back | Block memory in the `blockBroken` event |

## Mod API 2.0 (mods 3.0.0, game 2.6): what multiplayer changed, and gaps found

2.0 added no new content features; it split each script into a server and a client side so the mods
work with several players. Every mod's rules run on the server side, for the player the event
names; `lift_blocks` also has a client side (it starts the ride), `hearthside_kitchen` and
`verdant_wilds` register `chunkGenerated` on both sides, and `cartographer_hud` is a client mod.

| Gap | Mods | Workaround | Could add |
| --- | --- | --- | --- |
| No storage of a player's own | runic_arcana, verdant_wilds, wayfarer_stones | Keys in `api.storage` end in the player's name (`last:Ada`); a renamed player starts fresh, and data of players who left stays in the world | `player.storage.get/set`, kept with the player |
| No "jumped" or "sneak pressed" event | lift_blocks | Its client side reads `api.player.stats()` every tick (the upward speed, the sneak flag) and sends `ride` | `keys.on('jump' / 'sneak')` on the client side |
| An achievement cannot be given to a player who is offline | brassworks | Clockwork Harvest goes to a harvester's owner only while they are online | `api.players.grantLater(name, key)` |
| `chunkGenerated` must be the same code on both sides | hearthside_kitchen, verdant_wilds | Registered outside any side check; the test compares a player's game with the server | The server sending mod-made terrain, or a check that both sides registered |
