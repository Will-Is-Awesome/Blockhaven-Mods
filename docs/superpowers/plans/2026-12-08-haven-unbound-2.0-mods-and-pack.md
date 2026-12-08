# Haven Unbound 2.0 (mods and pack) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Version 2.0.0 of the 16 Haven Unbound mods and of the Haven Unbound pack, for game 2.5 and mod API 1.3, with no content the game already has and every known 2.5 problem fixed.

**Architecture:** Each mod stays a folder of `blockhaven.mod.json`, `content.json`, optional `main.js`, and code-painted textures. A new check script in this repository proves there are no recipe clashes and no duplicates of the game. The game's end-to-end mods test splits in two: the old one runs against the published 1.0.0 files, a new one runs the 2.0.0 sources in the real game. Mods are converted in dependency order, a few per task, each task adding its checks to the new test.

**Tech Stack:** JavaScript (ES modules, Node 22), the `bhmod` library from Minecraft-2-Modding-Support, Playwright through the game's `tests/e2e/lib.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-08-mods-2.0-and-launcher-version-matching-design.md` (Part 1). Facts per mod: `docs/superpowers/specs/2026-12-08-mods-on-game-2.5-inventory.md`. This plan covers Part 1 only; the launcher has its own plan.

**Checkouts:** this repository `/home/user/blockhaven-mods`; game `/home/user/Minecraft-2` (branch `claude/zen-keller-cs32st`, version 2.5.0-snapshot.7, mod API in `src/modding.js`); tools and API docs `/home/user/minecraft-2-modding-support` (`docs/api.md`); pack `/home/user/blockhaven-modpacks`; launcher `/home/user/minecraft-2-launcher`.

## Global Constraints

- Every 2.0.0 mod: `"version": "2.0.0"`, `"gameVersions": ">=2.5.0-snapshot.7"`, `"modApi": "^1.3.0"`; dependencies on other Haven Unbound mods are `"^2.0.0"`.
- A 2.0.0 mod registers nothing the game has under any name. It uses the game's own blocks and items by their vanilla names.
- No recipe may share a grid layout, or the same shapeless ingredients, with a recipe in the game or in another of the 16 mods.
- A recipe that takes planks, logs or leaves accepts all eight woods: OAK, BIRCH, PINE, REDWOOD, ACACIA, PALM, MANGROVE, MAPLE.
- Tool tiers are the game's 1–7 (1 Wooden, 2 Stone, 3 Copper, 4 Bronze, 5 Iron, 6 Skyglass, 7 Emberforged). Ore heights are real heights for sea level 192 in a 512-block world. Nothing assumes height 128 or sea level 64: use `api.world.height` and `api.world.seaLevel`.
- Scripts use only the mod API: no `window.game`, no `globalThis.*` shared between mods, no imports of game files. A mod that uses another mod's content names it `othermod:key` and declares the dependency (optional when it can do without it).
- Smelting uses `api.recipes.addSmelting`, fuels `addFuel`, crops `api.crops`, slabs and stairs the 1.3 `shape`, armor the item `armor` field.
- Textures are painted by code in `tools/` (no image files); art and names are original to Blockhaven.
- `bhmod validate` passes each 2.0.0 mod with no errors and no warnings.
- Published files never change: `repository/mods/*/*-1.0.0.bhmod` stay byte-for-byte the same.
- No changes to the game's `src/` or to the mod API. A gap in the API is worked around and written into `docs/api-gaps.md`.
- Commit in each repository touched; commit messages carry no model names. In the game repository commit and push to `claude/zen-keller-cs32st` only. Do not open pull requests, push tags, or push to main.
- Only one browser at a time: never run two e2e files at once, and never `npm test` during an e2e run.

## Review Focus

1. A recipe that says "any wood" but only works with the first three: the test crafts with MAPLE and MANGROVE, not OAK (Tasks 4, 6, 7).
2. A mod loaded without its optional dependencies, or alone with only its required ones, throws at load: every mod is loaded in its smallest set with no errors or warnings (Task 1 harness, used by every task).
3. Heights above 126: the wand places and the lift lifts at y 300, and a tall redwood is felled whole (Task 8).
4. Scripts that act on crops destroying an unripe crop or spending a charge for nothing: the harvester leaves an unripe crop alone, the growth wand does not spend a shard on a ripe crop (Task 7).
5. Vein mining giving ore the held tool could not harvest: a wooden pickaxe on a skyglass vein drops nothing extra (Task 8).

---

### Task 1: Check script and the split game test

**Files:**
- Create: `tools/check.mjs`, `tools/check.test.mjs`, `tools/fixtures/check/` (tiny fake mods)
- Modify (game): `tests/e2e/mods.mjs`
- Create (game): `tests/e2e/mods2.mjs`

**Interfaces:**
- Produces: `node tools/check.mjs --game <game dir> [mod ids...]` — checks every mod in `mods/` whose version is 2.x (or the ids given). Prints one line per problem as `<mod id>: <problem>` and exits 1 if any, else prints `check: N mods, no problems` and exits 0. Problems it finds: (a) a recipe that shares a grid layout or shapeless ingredient set with a game recipe or another checked mod's recipe, using the game's own matching code loaded from `<game dir>/src` so the answer is the game's; (b) a block or item whose display name equals a game block or item name, case-insensitive, or whose key is in the `GAME_HAS` list (a list in the script, seeded from the inventory's "covered by the game" rows); (c) `window.game`, `globalThis.` or an `import` in any `main.js`; (d) a manifest that breaks the first Global Constraint; (e) a recipe ingredient or output naming a block or item that neither the game nor a declared dependency has.
- Produces (game): `BLOCKHAVEN_MODS_REPO=<repository dir> node tests/e2e/mods.mjs` unpacks each `<id>-1.0.0.bhmod` from `<repository dir>/mods/<id>/` into a temporary folder and runs the existing 37 checks against that. `BLOCKHAVEN_MODS` keeps working as before.
- Produces (game): `BLOCKHAVEN_MODS=<mods dir> node tests/e2e/mods2.mjs` takes the mods whose version is 2.x. It exports nothing; later tasks add sections to it. It provides helpers at the top of the file: `loadSet(ids)` returns the ids plus their required dependencies in load order; `withMods(ids, fn)` starts the game with `loadSet(ids)` and calls `fn(g, idsMap)` where `idsMap` maps every vanilla name and `mod:key` to its number; `noProblems(g)` is true when every loaded mod is ok and the game logged no mod warning. The base section, for every 2.x mod: load it in its smallest set (`loadSet([id])`, optional dependencies absent) and `check('<id> loads alone', noProblems)`; then load all 2.x mods together and check the same. With no 2.x mods it prints `no 2.x mods yet` and exits 0.

- [ ] **Step 1:** Write `tools/check.test.mjs` (node:test) with fixtures: a mod whose shaped recipe equals the game's crafting table layout → problem names both; two mods with the same shapeless ingredients → problem; a block named "Marble" → problem; `main.js` containing `window.game` → problem; manifest with `modApi: "^1.1.0"` → problem; a recipe using `UNKNOWN_THING` → problem; a clean mod → exit 0.
- [ ] **Step 2:** Run `node --test tools/` → fails (no script).
- [ ] **Step 3:** Write `tools/check.mjs`. Load the game's recipe and content modules with dynamic `import()` from the `--game` path (they run in Node; the game's unit tests do the same).
- [ ] **Step 4:** `node --test tools/` passes; `node tools/check.mjs --game /home/user/Minecraft-2` prints `check: 0 mods, no problems`.
- [ ] **Step 5:** In the game, add the `BLOCKHAVEN_MODS_REPO` path to `tests/e2e/mods.mjs`; run `BLOCKHAVEN_MODS_REPO=/home/user/blockhaven-mods/repository node tests/e2e/mods.mjs` → 37 pass.
- [ ] **Step 6:** Write `tests/e2e/mods2.mjs` with the helpers and base section; run it → `no 2.x mods yet`.
- [ ] **Step 7:** Commit in both repositories; push the game branch.

### Task 2: Deepvein Ores and Compact Blocks

**Files:** `mods/deepvein_ores/*`, `mods/compact_blocks/*`, `tools/textures.mjs`/`styles.mjs` as needed; game `tests/e2e/mods2.mjs`.

**Interfaces:**
- Produces: `deepvein_ores:zinc_ore`, `deepvein_ores:deep_zinc_ore`, `deepvein_ores:raw_zinc`, `deepvein_ores:zinc_ingot`, `deepvein_ores:zinc_block`, `deepvein_ores:brass_ingot`, `deepvein_ores:brass_block`. Later tasks use `brass_ingot` and `zinc_ingot` by these names.

Requirements:
- deepvein_ores drops copper, tin, silver ores, raws, ingots, blocks and bronze. Zinc ore and its deep form need harvest tier 3 and drop raw zinc; heights sit in the band of the game's copper and tin (read the game's ore table). Raw zinc smelts to a zinc ingot (`addSmelting`). Brass: 2 game COPPER_INGOT + 2 zinc ingots → 4 brass. Block ↔ 9 ingots both ways for zinc and brass. One achievement for the first brass ingot (on `craft`).
- compact_blocks drops the coal block and its uncraft, keeps its five, and adds compressed forms for three or four 2.5 materials the game has no storage form of (builder's choice; check the game first).

- [ ] **Step 1:** Add to `mods2.mjs`: zinc ore generates between its declared heights in a generated chunk and not outside; a tier-2 pickaxe gets no drop from zinc ore and a tier-3 one gets raw zinc; smelting raw zinc gives a zinc ingot; the brass recipe crafts 4; `deepvein_ores` registers none of copper/tin/silver/bronze; each compact block crafts and uncrafts; crafting 9 COAL gives the game's COAL_BLOCK.
- [ ] **Step 2:** Run `BLOCKHAVEN_MODS=/home/user/blockhaven-mods/mods node tests/e2e/mods2.mjs` → the new checks fail.
- [ ] **Step 3:** Convert the two mods (manifest, content, textures).
- [ ] **Step 4:** `node tools/check.mjs --game /home/user/Minecraft-2` → no problems; `node /home/user/minecraft-2-modding-support/bin/bhmod.js validate mods/deepvein_ores` and `mods/compact_blocks` → no errors, no warnings (find the real CLI entry in that repository's `package.json`); `mods2.mjs` passes.
- [ ] **Step 5:** Commit in both repositories; push the game branch.

### Task 3: Forgewright

**Files:** `mods/forgewright/*`, texture tools; game `tests/e2e/mods2.mjs`.

**Interfaces:** Consumes `deepvein_ores:brass_ingot`; the game's SILVER_INGOT.

Requirements: drops copper and bronze tools. Keeps the silver sword. Adds brass and silver pickaxe, axe, shovel, sword, hoe (silver sword already exists) and brass and silver helmet, chestplate, leggings, boots. Brass tools tier 4, silver tools tier 5. Read the game's bronze, iron and skyglass tool and armor numbers and set brass and silver so that neither equals a game set and neither beats skyglass in any number; write the chosen numbers in a table in the mod's section of the README. Recipes use the game's usual tool and armor shapes with brass or silver ingots and STICK. Depends on `deepvein_ores ^2.0.0`. One achievement for wearing a full set of either.

- [ ] **Step 1:** Add to `mods2.mjs`: all 10 tools and 8 armor pieces craft from their recipes; a brass pickaxe harvests the game's iron ore and not skyglass ore, a silver pickaxe harvests skyglass ore (tier 5 does; confirm against the game's ore table and pin whichever the table says); wearing the four brass pieces shows the declared armor points; the brass hoe tills dirt; no forgewright item key contains `copper` or `bronze`.
- [ ] **Step 2:** Run → fail. **Step 3:** Convert the mod. **Step 4:** check script, `bhmod validate`, `mods2.mjs` pass. **Step 5:** Commit both; push the game branch.

### Task 4: Mason's Palette and Timberwright

**Files:** `mods/masons_palette/*`, `mods/timberwright/*`, texture tools; game `tests/e2e/mods2.mjs`.

Requirements:
- masons_palette drops every stone the game has and all ore generation. Keeps chiseled stone. Adds chiseled, tile and pillar blocks for at least four of the game's stone families (from STONE, SLATE, DEEPSTONE, GRANITE, LIMESTONE, BASALT, MARBLE, SANDSTONE, RED_SANDSTONE), with slab and stairs for the tile blocks; 12 to 18 full blocks in all. Each is crafted from the game's own stone of that family in a layout the game does not use.
- timberwright drops birch and pine planks. Keeps parquet, shingles, crate, bookshelf, lattice. Every recipe takes any of the eight woods' planks or logs. Parquet's recipe is not a 2×2 of planks. Shingles gain slab and stairs.
- One achievement in each.

- [ ] **Step 1:** Add to `mods2.mjs`: every masons block crafts from its family's game stone and places; a tile slab and a tile stairs place and report their shape; 4 game STONE in a square still gives the game's result (read what the game gives and pin it); parquet, shingles, crate, bookshelf and lattice each craft from MAPLE planks and again from MANGROVE planks; 4 BIRCH planks in a square give the game's CRAFTING_TABLE; shingle slab and stairs place.
- [ ] **Step 2:** Run → fail. **Step 3:** Convert both mods. **Step 4:** check script, `bhmod validate`, `mods2.mjs` pass. **Step 5:** Commit both; push the game branch.

### Task 5: Hearthside Kitchen and Verdant Wilds

**Files:** `mods/hearthside_kitchen/*`, `mods/verdant_wilds/*`, texture tools; game `tests/e2e/mods2.mjs`.

**Interfaces:**
- Produces: crop `hearthside_kitchen:berry_bush` registered through `api.crops` (stages `hearthside_kitchen:berry_bush~1`…, ripe is the last); items `hearthside_kitchen:berries`, `hearthside_kitchen:flour`. No `globalThis.havenCrops`.

Requirements:
- hearthside_kitchen drops wheat, tomato, their seeds and crop blocks, bread and tomato soup. The berry bush is an `api.crops` crop: planted on farmland from berries (berries are the seed), harvested by breaking. Wild ripe berry bushes are placed at chunk generation in forest biomes picked through `api.biomes` (thin: a few per chunk at most, on the surface, never replacing a non-air block). Flour comes from the game's WHEAT. Keeps hearty stew, garden salad, berry tart, made from the game's crops; adds two or three dishes that use the game's CARROT, POTATO, PUMPKIN. The growth script, wheat and tomato patches, the tall-grass seed drop and right-click picking are removed. One or two achievements.
- verdant_wilds drops fern, cattail, moss, boulders and fallen logs. Keeps lavender, bluebell, marigold, snowdrop, placed by biome through `api.biomes`; adds two or three plants for biomes 2.5 added. No use of masons_palette. One achievement.

- [ ] **Step 1:** Add to `mods2.mjs`: planting berries on farmland places stage 1; after enough game time the bush is ripe (use the game test hooks other crop tests in `tests/e2e` use to advance growth); breaking a ripe bush drops berries and breaking a young one drops what `youngDrops` says; a generated forest chunk can contain a wild ripe bush and a desert chunk never does (scan a fixed set of chunks at seed `e2e`); flour crafts from the game's WHEAT; each dish crafts and eating it restores its declared food; the game's BREAD recipe still gives BREAD; hearthside registers no wheat or tomato; each verdant flower appears only in biomes its content names, over a scan of fixed chunks; verdant registers no fern, cattail or moss and places no log or cobble blocks.
- [ ] **Step 2:** Run → fail. **Step 3:** Convert both mods. **Step 4:** check script, `bhmod validate`, `mods2.mjs` pass. **Step 5:** Commit both; push the game branch.

### Task 6: Lumen & Lantern, Survivalist's Kit, Wayfarer Stones

**Files:** `mods/lumen_lanterns/*`, `mods/survivalist_kit/*`, `mods/wayfarer_stones/*`, texture tools; game `tests/e2e/mods2.mjs`.

Requirements:
- lumen_lanterns drops the copper and silver lanterns, the glowcap and its generator, and the dependency on deepvein_ores. Keeps paper lantern and sea lamp. Adds gold and iron lanterns from the game's GOLD_INGOT and IRON_INGOT and three coloured paper lanterns (use dyes or flowers the game has; check what exists). Each gives light. `main.js` goes if nothing is left for it.
- survivalist_kit keeps its five. Recipes take any of the eight woods and any leaves. The campfire still warms and heals the player nearby, and cooks every raw food the game's smelting list has; because a mod cannot read that list (an API gap, record it for Task 9), keep a table of the game's raw → cooked foods in the mod.
- wayfarer_stones keeps both; recipes take any wood. Waystone names come from `api.biomes.info`.
- One achievement each for survivalist_kit and wayfarer_stones.

- [ ] **Step 1:** Add to `mods2.mjs`: each lantern crafts, places and lights its surroundings (light level at the block next to it above 0 in a dark box); the game's LANTERN_COPPER recipe still gives the game's lantern; bedroll and campfire craft from MAPLE planks or logs and from MANGROVE; a campfire cooks one raw food the 1.0 mod did not know (pick one 2.5 added); a waystone crafts with ACACIA wood, and travel between two waystones moves the player.
- [ ] **Step 2:** Run → fail. **Step 3:** Convert the three mods. **Step 4:** check script, `bhmod validate`, `mods2.mjs` pass. **Step 5:** Commit both; push the game branch.

### Task 7: Runic Arcana and Brassworks

**Files:** `mods/runic_arcana/*`, `mods/brassworks/*`, texture tools; game `tests/e2e/mods2.mjs`.

**Interfaces:** Consumes `deepvein_ores:brass_ingot`; `hearthside_kitchen:berry_bush` stages (only in tests; neither mod depends on hearthside_kitchen).

Requirements:
- Both mods must act on crops without any shared global. The game's crops and any `api.crops` crop are blocks; work out ripeness from what the API gives (for mod crops the stage is in the block name `mod:key~n`; for the game's crops use their block names and a small table of each crop's last stage). Put the shared logic in each mod separately (no shared file between mods). Record "is this block a ripe crop / what is its next stage" as an API gap for Task 9.
- runic_arcana keeps all nine. Lumina ore gets real heights deep in the world (below the game's iron band; read the ore table) and harvest tier 2. The growth wand advances a game crop or a mod crop one stage, spends a shard only when something changed, and plants verdant_wilds flowers on grass only when that mod is loaded (`optionalDependencies: verdant_wilds ^2.0.0`). Recipes take any wood. One or two achievements.
- brassworks keeps all four. Depends on `deepvein_ores ^2.0.0`; uses the game's BRONZE_INGOT where it used the mod's bronze. The harvester harvests ripe game crops and ripe mod crops around it, replants them at stage 1, and leaves unripe crops alone. The drill rig digs down to the bottom of the 512-block world and stops at blocks it must not break (read the 1.0 rules in the inventory and keep them). One achievement.

- [ ] **Step 1:** Add to `mods2.mjs`: lumina ore generates only inside its declared heights; the growth wand on young game WHEAT moves it one stage and takes one shard; on ripe WHEAT it changes nothing and takes no shard; on a young `hearthside_kitchen:berry_bush` it moves one stage; with verdant_wilds absent the wand on grass does nothing and nothing throws; the harvester with a ripe WHEAT and an unripe CARROT next to it yields wheat, leaves a stage-1 wheat, and the carrot is untouched; a ripe berry bush next to it is harvested; a drill rig placed at y 300 and fuelled digs below y 126; runic and brassworks each load alone (base section already covers it; make sure it passes).
- [ ] **Step 2:** Run → fail. **Step 3:** Convert both mods. **Step 4:** check script, `bhmod validate`, `mods2.mjs` pass. **Step 5:** Commit both; push the game branch.

### Task 8: Builder's Wand, Lift Blocks, Cartographer, Feller & Vein

**Files:** `mods/builders_wand/*`, `mods/lift_blocks/*`, `mods/cartographer_hud/*`, `mods/feller_and_vein/*`; game `tests/e2e/mods2.mjs`.

Requirements:
- builders_wand: works at every height up to `api.world.height`. Recipes use the game's BRONZE_INGOT and SILVER_INGOT; no dependency on deepvein_ores.
- lift_blocks: searches up to `api.world.height` and down to the bottom of the world.
- cartographer_hud: biome names from `api.biomes.info`; shows the underground biome name when the player is below ground (`api.world.underBiome`); every other cartographer problem in the inventory fixed.
- feller_and_vein: fells all eight woods (logs by the game's names) however tall the tree; vein-mines every game ore including DEEP_ forms and any mod block whose key ends in `_ore`; an extra block in a vein drops only if the held tool could harvest it (keep a table of the game's ore harvest tiers in the mod if the API cannot answer, and record the gap); mod ores without a known tier follow the block that was actually broken by the player.
- One achievement each for builders_wand and feller_and_vein.

- [ ] **Step 1:** Add to `mods2.mjs`: the builder's wand used on a platform at y 300 places its 3×3; a lift at y 300 carries the player up to a lift at y 340 and sneaking brings them down; the minimap's biome text equals `api.biomes.info` name for the player's biome at two places; a 30-block column of REDWOOD logs with leaves is felled whole by one axe break and gives 30 logs; the same for one MAPLE trunk; sneak-mining one block of a 5-block DEEP_IRON vein with an iron pickaxe gives 5 raw iron; with a wooden pickaxe on a skyglass vein nothing extra drops and the other blocks stay; a `deepvein_ores:zinc_ore` vein is mined whole with a copper pickaxe.
- [ ] **Step 2:** Run → fail. **Step 3:** Convert the four mods. **Step 4:** check script, `bhmod validate`, `mods2.mjs` pass. **Step 5:** Commit both; push the game branch.

### Task 9: Docs, catalog files, the pack, and the full run

**Files:**
- Modify: `README.md`; Create: `docs/api-gaps.md`; `repository/` (built files and `index.json`)
- Modify (pack): `packs/haven-unbound/modpack.json`, `README.md`, `repository/`
- Modify (game): `tests/e2e/mods2.mjs` (final section), `README.md` only if it names mod versions

Requirements:
- README: the mods table and "How things fit together" rewritten for 2.0.0 (what each adds now, needs game 2.5); a short "Versions" section: 2.0.0 for game 2.5, 1.0.0 for game 2.3–2.4, the launcher picks; the `havenCrops` section removed.
- `docs/api-gaps.md`: every gap the earlier tasks recorded (collect them from the task reports and from comments in the mods), one paragraph each: what the mod wanted, what it does instead.
- Build and publish into `repository/`: `node tools/build.mjs --publish`. `repository/index.json` lists 1.0.0 and 2.0.0 for all 16.
- Pack: `haven_unbound` 2.0.0 with `"gameVersions": ">=2.5.0-snapshot.7"`, `"modApi": "^1.3.0"`, all 16 mods `"^2.0.0"`; description updated; built beside the 1.0.0 zip with the pack's `tools/build.mjs` (read its usage first).

- [ ] **Step 1:** Record `sha256sum repository/mods/*/*-1.0.0.bhmod` to a scratch file before building.
- [ ] **Step 2:** Add the final section to `mods2.mjs`: with all 16 loaded, the count of achievements registered by the mods is between 16 and 26, and every block of every mod places and every item can be given, with no error.
- [ ] **Step 3:** Write the README and `docs/api-gaps.md`.
- [ ] **Step 4:** `node tools/check.mjs --game /home/user/Minecraft-2` → `check: 16 mods, no problems`. `bhmod validate` on all 16 → no errors, no warnings.
- [ ] **Step 5:** `node tools/build.mjs --publish`; `sha256sum` of the 1.0.0 files equals Step 1; `index.json` has two versions per mod.
- [ ] **Step 6:** Build the pack 2.0.0; its `repository/index.json` lists 1.0.0 and 2.0.0; the 1.0.0 zip's sha256 is unchanged.
- [ ] **Step 7:** Full run, one at a time: `BLOCKHAVEN_MODS=… node tests/e2e/mods2.mjs`; `BLOCKHAVEN_MODS_REPO=… node tests/e2e/mods.mjs` (37 pass); in the game `npm test`.
- [ ] **Step 8:** Pack through the launcher's core: write a scratch script (not committed) that uses `/home/user/minecraft-2-launcher/src/core` with both catalogs served from local folders to install pack 2.0.0 into a temporary game directory for game version `2.5.0-snapshot.7` and pack 1.0.0 for `2.4.0`; check 16 `.bhmod` files of the right version land in each. Report exactly what was run and what it showed.
- [ ] **Step 9:** Commit in all three repositories; push the game branch. Do not push the mods or pack repositories (the controller does).
