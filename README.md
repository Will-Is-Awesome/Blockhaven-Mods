# Blockhaven-Mods

Mods for Minecraft 2 "Blockhaven". This repository holds the 16 mods of the
**Haven Unbound** set. Together they give the kind of game that big "kitchen sink"
modpacks offer: new ores and metals, better tools, farming and cooking, building
blocks, light-weight magic, machines, travel, and quality-of-life tools. Every mod
is original to Blockhaven, with its own art, names and design. Each mod also works
on its own, apart from the dependencies listed below.

Players can install any of them straight from the launcher (0.3.0+): open **Browse**. The ready-made pack with all of them is in
[Blockhaven-Modpacks](https://github.com/Will-Is-Awesome/Blockhaven-Modpacks).

## The mods

| Mod | What it adds | Needs |
| --- | --- | --- |
| **Deepvein Ores** (`deepvein_ores`) | Zinc ore and deep zinc ore, zinc ingots, brass from the game's copper and zinc, blocks of zinc and brass | game 2.5 |
| **Forgewright Arsenal** (`forgewright`) | Brass and silver tools (pickaxe, axe, shovel, sword, hoe) and armor (helmet, chestplate, leggings, boots) | Deepvein Ores, game 2.5 |
| **Hearthside Kitchen** (`hearthside_kitchen`) | Wild wheat, tomatoes and berry bushes. Plant them, let them grow, and cook bread, soup, stew, salad and tarts | Game 2.3 |
| **Mason's Palette** (`masons_palette`) | Marble, slate, basalt and limestone underground, with polished and brick forms; stone bricks, mossy cobblestone, chiseled stone and sandstone | — |
| **Timberwright** (`timberwright`) | Birch and pine planks, parquet, shingles, crates, bookshelves and lattice | — |
| **Lumen & Lantern** (`lumen_lanterns`) | Copper, silver and paper lanterns, sea lamps, and glowcap mushrooms in caves | Deepvein Ores, game 2.3 |
| **Verdant Wilds** (`verdant_wilds`) | Lavender, bluebells, ferns, cattails, marigolds and snowdrops by biome; mossy boulders, fallen logs and moss blocks | Game 2.3 |
| **Runic Arcana** (`runic_arcana`) | Lumina crystals and an altar that turns gloom essence into lumina. Wands of blinking, growth and light; runes of mending and daybreak | Game 2.3 |
| **Wayfarer Stones** (`wayfarer_stones`) | Waystones to travel between, and return scrolls | Game 2.3 |
| **Brassworks Engineering** (`brassworks`) | A cobblestone generator, a coal-fired drill rig and a crop harvester | Deepvein Ores, game 2.3 |
| **Compact Blocks** (`compact_blocks`) | Compressed cobblestone (single and double), dirt, sand, gravel, cobbled slate, cobbled deepstone, red sand and black sand | game 2.5 |
| **Feller & Vein** (`feller_and_vein`) | Chop down whole trees with an axe; sneak with a pickaxe to mine a whole ore vein | Game 2.3 |
| **Cartographer** (`cartographer_hud`) | A live minimap with coordinates, biome and time. **M** changes its size or hides it | Game 2.3 |
| **Survivalist's Kit** (`survivalist_kit`) | Bandages, medkits, trail rations, a bedroll, and campfires that cook meat and heal you | Game 2.3 |
| **Builder's Wand** (`builders_wand`) | Extend a block face by 3×3 (builder's wand) or 5×5 (architect's wand) at once | Deepvein Ores, game 2.3 |
| **Lift Blocks** (`lift_blocks`) | Jump on a lift block to rise to the next one; sneak to go down | Game 2.3 |

"Game 2.3" means the mod uses mod API 1.1 (game version 2.3.0 or newer). The
others only need mod API 1.0 (game 2.2.0). The launcher checks this for you.

### How things fit together

- **Metals.** Smelt two raw ore with one coal to get two ingots. Bronze is 3 copper and 1 tin, which makes 4. Brass is 2 copper and 2 zinc, which makes 4. Bronze makes the better tools and the builder's wand. Brass makes gears for machines. Silver makes lanterns, the silver sword and the architect's wand.
- **Farming.** Break tall grass for a chance at seeds, or find wild patches. Plant seeds on grass or dirt, and crops ripen in three stages. Right-click a ripe berry bush to pick it without uprooting it.
- **Magic.** Lumina ore is deep underground (y 4–28) and needs a stone pickaxe. Each charge of a wand costs a lumina shard; the wand of light gets two lights per shard. The arcane altar turns one gloom essence (dropped by night creatures) into four shards.
- **Machines.** Right-click a machine to collect what it made, or sneak + right-click to see its status. Fuel the drill rig by right-clicking it with coal: each coal digs 16 blocks. A machine only works while its chunk is loaded.
- **Travel.** Each waystone is named after its biome. Right-click one to travel to its destination; sneak + right-click to change the destination.

### Mods working together

The mods share a few things at runtime, and each also works on its own:

- **Hearthside Kitchen** publishes `globalThis.havenCrops`:
  - `next`: maps each growing stage to the stage after it.
  - `ripe`: maps each ripe crop to what it resets to.
  - `harvest(ripeId)`: what a harvest yields.
  - `track(x, y, z)`: tells the growth timer about a crop placed by another mod.

  The Runic Arcana wand of growth and the Brassworks crop harvester use it. Any other crop mod can publish the same shape.
- **Feller & Vein** treats every block whose key ends in `_ore` as ore, so ores from other mods can be vein-mined too.
- **Verdant Wilds** uses Mason's Palette mossy cobblestone in its boulders when that mod is installed. The wand of growth plants Verdant Wilds flowers when that mod is installed.

### Forgewright Arsenal: the numbers

Brass tools are tier 4 (with the game's bronze), silver tools tier 5 (with iron). Each set differs from
the game's sets and none beats skyglass. Brass is faster than bronze but wears sooner; silver is faster
than iron and its sword hits harder, but it wears sooner still. Recipes use the game's tool and armor
shapes with brass ingots (Deepvein Ores) or the game's silver ingots, and sticks.

| Tools | Tier | Speed | Durability | Damage (tool / sword) |
| --- | --- | --- | --- | --- |
| Game bronze | 4 | 6 | 320 | 4 / 6 |
| **Brass** | 4 | 6.5 | 280 | 4 / 6 |
| Game iron | 5 | 7 | 480 | 4 / 6 |
| **Silver** | 5 | 7.5 | 400 | 4 / 7 |
| Game skyglass | 6 | 8 | 900 | 5 / 7 |

Swords swing at speed 1 and hoes do 1 damage, like the game's (the hoe otherwise has the tool numbers above).

| Armor (points / durability) | Helmet | Chestplate | Leggings | Boots | Total points |
| --- | --- | --- | --- | --- | --- |
| Game bronze | 2 / 140 | 4 / 210 | 3 / 182 | 1 / 154 | 10 |
| **Brass** | 2 / 160 | 4 / 240 | 4 / 208 | 1 / 176 | 11 |
| Game iron | 2 / 200 | 5 / 300 | 4 / 260 | 2 / 220 | 13 |
| **Silver** | 3 / 180 | 5 / 270 | 4 / 234 | 2 / 198 | 14 |
| Game skyglass | 3 / 340 | 6 / 510 | 5 / 442 | 2 / 374 | 16 |

Achievement **Fully Fitted**: forge all four pieces of a brass or a silver armor set in Survival.

## Building

You need Node.js 18 or newer and a checkout of
[Minecraft-2-Modding-Support](https://github.com/Will-Is-Awesome/Minecraft-2-Modding-Support)
next to this repository. Run `npm install` there once. Then:

```bash
node tools/build.mjs                 # validate and pack every mod into dist/
node tools/build.mjs runic_arcana    # just one
node tools/build.mjs --bhmod ../path/to/Minecraft-2-Modding-Support
```

Each mod becomes `dist/<id>-<version>.bhmod`.

### Publishing to the launcher

```bash
node tools/build.mjs --publish
```

This adds new versions to `repository/` and rewrites `repository/index.json`. That catalog is what
the launcher's **Browse** page reads from this repository's `main` branch. A published version
never changes: change a mod, bump its `version` in `blockhaven.mod.json`, then publish again. Players
then see it as an update. The format is described in Minecraft-2-Modding-Support's
`docs/content-index.md`. To install one, open the launcher
and choose **Mods › + Add mods**. While developing, you can instead copy a mod
folder into a profile's `mods` folder.

## Textures

All 117 textures are 32×32 and generated by code in the same style as the game's
own art:
- tileable noise mapped through muted color ramps
- per-pixel grain
- outlines that match each sprite's own color

To regenerate them:

```bash
node tools/textures.mjs              # all mods
node tools/textures.mjs runic_arcana # one mod
```

The script uses three files:
- `tools/paint.mjs`: the painter and PNG writer, with no dependencies.
- `tools/styles.mjs`: the material palettes and painters for surfaces, plants and items.
- `tools/textures.mjs`: says which texture each mod gets.

The whole set uses 117 of the 144 texture slots the game allows mods in one session.

## License

MIT, for code and textures alike.
