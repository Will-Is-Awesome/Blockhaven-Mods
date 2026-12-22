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

Version 3.0.0 of each mod, for game 2.6 (mod API 2.0). It uses the game's own blocks and items by
their names and adds nothing the game already has.

| Mod | What it adds | Needs |
| --- | --- | --- |
| **Deepvein Ores** (`deepvein_ores`) | Zinc ore and deep zinc ore, raw zinc and zinc ingots, brass from the game's copper and zinc, blocks of zinc and brass | — |
| **Forgewright Arsenal** (`forgewright`) | Brass and silver tools (pickaxe, axe, shovel, sword, hoe) and armor (helmet, chestplate, leggings, boots) | Deepvein Ores |
| **Hearthside Kitchen** (`hearthside_kitchen`) | Berry bushes, wild in the forests and grown on farmland; flour from the game's wheat; hearty stew, garden salad, berry tart, carrot cake, potato dumplings and pumpkin loaf | — |
| **Mason's Palette** (`masons_palette`) | Chiseled, tile and pillar forms of the game's stone, slate, granite, marble and basalt, with tile slabs and stairs | — |
| **Timberwright** (`timberwright`) | Parquet floors, roof shingles with slabs and stairs, crates, bookshelves and lattice, from any wood | — |
| **Lumen & Lantern** (`lumen_lanterns`) | Gold and iron lanterns, paper lanterns in red, yellow, blue and violet, and sea lamps | — |
| **Verdant Wilds** (`verdant_wilds`) | Lavender, bluebells, marigolds, snowdrops, heather, marsh irises and fire lilies, each in its own biomes | — |
| **Runic Arcana** (`runic_arcana`) | Lumina ore deep underground and an altar that turns gloom essence into lumina. Wands of blinking, growth and light; runes of mending and daybreak | Verdant Wilds (optional) |
| **Wayfarer Stones** (`wayfarer_stones`) | Waystones named after their biome to travel between, and return scrolls | — |
| **Brassworks Engineering** (`brassworks`) | A cobblestone generator, a drill rig that digs to the bottom of the world, and a crop harvester | Deepvein Ores |
| **Compact Blocks** (`compact_blocks`) | Compressed cobblestone (single and double), dirt, sand, gravel, cobbled slate, cobbled deepstone, red sand and black sand | — |
| **Feller & Vein** (`feller_and_vein`) | Chop down a whole tree of any wood with an axe; sneak with a pickaxe that can harvest the ore to mine a whole vein | — |
| **Cartographer** (`cartographer_hud`) | A live minimap with coordinates, biome (the underground biome when you are below ground) and time. **M** changes its size or hides it | — |
| **Survivalist's Kit** (`survivalist_kit`) | Bandages, medkits, trail rations, a bedroll, and campfires that cook the game's raw foods and heal you | — |
| **Builder's Wand** (`builders_wand`) | Extend a block face by 3×3 (builder's wand) or 5×5 (architect's wand) at once, at any height | — |
| **Lift Blocks** (`lift_blocks`) | Jump on a lift block to rise to the next one in the column; sneak to go down | — |

Every 3.0.0 mod needs game 2.6 or newer (mod API 2.0) and works alone or with friends on a server; "Needs" lists only other mods.
Each mod registers one or two achievements for its own content (16 in all; Lumen & Lantern and
Cartographer have none). See [docs/api-gaps.md](docs/api-gaps.md) for the things the mod API cannot do
yet.

### Versions

- **3.0.0** is for game 2.6 and newer (mod API 2.0, multiplayer), the mods as described here.
- **2.1.x** is for game 2.5.1 to 2.5.x (mod API 1.4); four mods stay at 2.0.0 there.
- **2.0.0** is for game 2.5.0 (mod API 1.3).
- **1.0.0** is for game 2.3 and 2.4 (mod API 1.1). It stays published unchanged in `repository/`.

All of them are in the catalog. The launcher picks the version that fits the game version of each
installation, so a 2.4 installation keeps 1.0.0, a 2.5.3 installation keeps 2.1.x and a 2.6 installation gets 3.0.0.

### How things fit together

- **Metals.** Zinc ore sits with the game's copper and tin (y 115 to 195), deep zinc ore in the
  Deepstone (y 12 to 44); both need a copper pickaxe. Smelt raw zinc into zinc ingots. Brass is 2 of
  the game's copper ingots and 2 zinc ingots, which makes 4. Brass makes Forgewright's brass gear and
  Brassworks' gears; silver gear, the builder's wand and the architect's wand use the game's own
  silver, bronze and copper ingots. Lift blocks, waystones, return scrolls, sea lamps and the
  builder's wand are made from copper, tin or bronze, so they can be made before iron; only the
  architect's wand and the wand of blinking need skyglass shards.
- **Farming and food.** Find wild berry bushes in the forests. Plant berries on farmland: the bush
  grows in three stages, and breaking a ripe one gives berries. Flour comes from the game's wheat,
  and the dishes use the game's crops.
- **Magic.** Lumina ore is deep underground (y 8 to 36) and needs a stone pickaxe. Each charge of a
  wand costs a lumina shard, spent only when the wand does something; the wand of light gets two
  lights per shard. The wand of growth moves the game's crops and other mods' crops one stage on, and
  plants flowers on grass: the game's, and Verdant Wilds' too when that mod is installed. The arcane altar turns one gloom
  essence (dropped by night creatures) into four lumina shards.
- **Machines.** Right-click a machine to collect what it made, or sneak + right-click to see its
  status. Fuel the drill rig by right-clicking it with coal or charcoal (16 blocks each) or a block
  of coal (144). It mines like a stone pickaxe and stops at water, at blocks it cannot break and at
  any mod block that is not an ore (other Brassworks machines, waystones, altars). The crop
  harvester picks ripe crops within 4 blocks, the game's and other mods', and replants them; a
  pumpkin grown on farmland counts, a pumpkin placed elsewhere does not, and unripe crops are left
  alone. A machine only works while its chunk is loaded.
- **Travel.** Each waystone is named after its biome. Right-click one to travel to its destination;
  sneak + right-click to change the destination. A return scroll takes you back to the last one you used.

### Mods working together

Each mod also works on its own. Mods only share content by name (`othermod:key`), through the mod API:

- **Forgewright Arsenal** and **Brassworks Engineering** use Deepvein Ores' brass ingots.
- **Runic Arcana**'s wand of growth and **Brassworks**' crop harvester read every crop by its block
  names: the game's and any mod's `api.crops` crop, such as Hearthside Kitchen's berry bush.
- **Runic Arcana**'s wand of growth also plants Verdant Wilds flowers when that mod is installed.
- **Feller & Vein** treats every block whose key ends in `_ore` as ore, so ores from other mods, such
  as zinc ore, can be vein-mined too.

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

To check the 2.x mods against the game and each other (recipe clashes, things the game already has,
scripts that reach outside the mod API, manifests), with a game checkout:

```bash
node tools/check.mjs --game ../Minecraft-2
node --test tools/*.test.mjs          # the check script's own tests
```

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

All 113 textures are 32×32 and generated by code in the same style as the game's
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


## License

MIT, for code and textures alike.
