# Haven Unbound 2.1: the mods on mod API 1.4

Status: approved by the owner as recommended (all three choices), 2026-12-09.

## In one paragraph

Twelve of the 16 mods get a new version, **2.1.0**, that needs game **2.5.1** or newer. Every
workaround listed in `docs/api-gaps.md` goes away, the minimap stops reaching outside the mod API,
and a few mods pick up new features where they clearly help: Brassworks machines get a real
inventory, Timberwright crates hold items, the minimap key moves into Settings > Controls. Players
on game 2.5.0 keep getting the 2.0.0 mods and pack, untouched. No block or item is removed, so
worlds made with 2.0.0 open with 2.1.0 and nothing goes missing.

## Who gets what

| Player's game | Mods they get | Pack they get |
| --- | --- | --- |
| 2.4.0 | 1.0.0 (as now) | 1.0.0 (as now) |
| 2.5.0 | 2.0.0 (as now) | 2.0.0 (as now) |
| 2.5.1 or newer | 2.1.0 where a mod changed, 2.0.0 for the four that don't | new pack 2.1.0 |

The launcher already picks the newest mod and pack version that fits each installation's game
version, so this needs no launcher change.

**One catch.** The launcher re-matches mods by itself only when an installation's game version
changes. Someone who already moved to 2.5.1 and launched it before 2.1.0 is published has to press
**Match mods to this version** on the Mods page once to get the new versions. Anyone who moves to
2.5.1 after publishing gets them on their first launch. (A launcher change to offer mod updates on
its own is possible later; it is not in this plan.)

## Mod by mod: what a player will notice

**Deepvein Ores.** Deep Zinc Ore now appears only where a vein runs through Deepstone; in the
basalt and marble pockets of that layer it is ordinary Zinc Ore, the way the game's own ores
behave. Heights stay as they are. Only new chunks are affected.

**Forgewright Arsenal.** Fully Fitted is earned by *wearing* a full brass or full silver set, not by
crafting one. Anyone who already has it keeps it.

**Mason's Palette.** The five pillars lie along the side you place them against, like logs.
Pillars already placed stay upright.

**Hearthside Kitchen.** Wild berry bushes become a proper wild plant: they no longer pop off when
you dig next to them, and they get their own look (a new original texture). Hearty Stew and Garden
Salad now come in a bowl: the recipes take a Bowl, and you get the Bowl back when you eat, like the
game's Tomato Soup. Wild bushes already in old worlds are the old kind and still pop.

**Survivalist's Kit.** The campfire cooks whatever the game's furnace turns into food, including
foods other mods add and any a later game adds, instead of a fixed list of three. (See choice 1.)

**Runic Arcana.** The Wand of Growth works on every crop the game knows, now and in later game
versions, by asking the game instead of keeping its own list. Wild plants are not "grown".

**Brassworks Engineering.**
- Each machine gets its own 27-slot inventory: right-click opens it (the chest screen) and you
  take what it made. Breaking a machine drops what it holds, as a chest does. Sneak + right-click
  still shows its status. (See choice 2.)
- The drill rig burns anything the furnace burns, for as long as the furnace would (coal still
  lasts 16 blocks). You still load it by right-clicking with fuel in hand, so it never burns coal
  it mined itself.
- The drill stops at any block with a use of its own (the game's chests, furnaces and doors, and
  any mod's machines, waystones and altars) and digs through everything else, including plain
  blocks from other mods. In 2.0.0 it would break a chest in its path and lose what was inside;
  that stops.
- The crop harvester picks and replants every crop the game knows. A mod crop's replant now uses
  one of its own seeds from the harvest, like the game's crops already did.
- Clockwork Harvest is earned the first time a harvester picks a crop (you no longer "collect" from
  it by clicking).
- Machines from a 2.0.0 world keep what they had: their stored items move into their new inventory
  the first time their chunk loads.

**Builder's Wand.** Copies more kinds of full block (for example pillars, lying the same way as the
one you clicked), places over grass and other plants the game lets you build over, and leaves
alone any block with a use of its own, from any mod or the game, instead of a fixed list of six
Haven Unbound blocks.

**Feller & Vein.** Same behaviour, but the game itself now decides what a weak pickaxe gets and
wears the tool, instead of the mod copying the game's rule.

**Wayfarer Stones.** If another mod's machine or tool breaks a waystone, the network now hears
about it at once and forgets that stone. (The check before travelling stays, for older mods.)

**Cartographer.** The minimap is drawn in a HUD panel the game provides: it hides with F1, behind
menus and on the death screen, and can never cover the game's own bars. Its key (M by default)
appears in Settings > Controls under Mods, where you can change it. The large size shrinks
slightly, from 260 to 256 pixels across (the game's limit).

**Timberwright.** The Wooden Crate holds 27 stacks, like a chest. Crates already placed become
usable too. (See choice 3.)

**No change, stay at 2.0.0:** Compact Blocks, Lumen Lanterns, Lift Blocks, Verdant Wilds. They had
no workaround and nothing in 1.4 makes them better.

**Behind the scenes, in every updated mod:** achievements that mean "the player did this" (picking
a berry bush, a flower, felling) ignore blocks broken by another mod's script, so a drill digging
through a berry bush never hands you Bramble Picker.

## Three choices for you

1. **Campfire.** *Recommended: keep it instant* (right-click with raw food, up to 8 cooked at once,
   no fuel), reading the game's list as above. The alternative is making it a real furnace: the
   Furnace screen, fuel, waiting, and it would also smelt ores, which is odd for a campfire.
2. **Brassworks machines get an inventory screen.** *Recommended: yes.* The alternative keeps
   today's "right-click to collect everything at once", with the same other improvements.
3. **Timberwright crates hold items.** *Recommended: yes.* This is the one new feature that is not
   fixing a workaround. The alternative leaves crates decorative.

## Not doing

- No new blocks, items, recipes or achievements, apart from the Bowl in two recipes.
- No HUD panels or keys for mods other than the minimap: nothing else needs one.
- No change to the game, the launcher or the modding tools. (The game repository's tests for the
  mods change, but no game version is bumped, so nothing reaches players from there.)

## How it gets built and checked

1. Content changes (deep ore, pillars, wild bushes, bowls, crates, "has a use" flags).
2. Script changes, mod by mod, smallest first; Brassworks and the minimap last, as they are the
   biggest.
3. The game's mod tests (`mods2.mjs`) are updated for every change above, with new checks for the
   new behaviour, including opening a 2.0.0 world with 2.1.0 (machines keep their items, pillars
   and old bushes stay). A check that the published 2.0.0 mods still load on 2.5.1 stays.
4. The mod checker, the build, and the new pack 2.1.0 build (without publishing).
5. The full game test run on titan.
6. `docs/api-gaps.md` is rewritten to record that all 13 gaps are closed (and any new gap found on
   the way), and the handoff and each repository's `CLAUDE.md` updated.
7. An independent review of the finished work before I call it done.
8. Then pull requests in Blockhaven-Mods, Blockhaven-Modpacks and Minecraft-2 (tests), when you ask
   for them.

## Publishing

Nothing reaches players until the `repository/` folders change. **Merging a change to `repository/`
in Blockhaven-Mods or Blockhaven-Modpacks publishes to players**: everyone on 2.5.1 who matches
mods gets 2.1.0. Published versions never change afterwards, so any fix after that is 2.1.1. The
mods have to be published before, or together with, the pack. I will keep the publishing step in
its own pull requests so you can play the build first and publish only when you're happy.

## Rulings in this plan (cost if wrong)

- **Version 2.1.0, not 3.0.0**, because nothing is removed. Cost if wrong: none for worlds; it is
  only a label.
- **Four mods stay at 2.0.0** and the pack lists them as they are. Cost: none; they can be bumped
  later.
- **Deep zinc keeps its own depth band** (y 12 to 44) rather than one band running from the
  surface into Deepstone, so zinc stays where players already find it. Cost: a small content tweak.
- **Fully Fitted needs one material** (all brass or all silver), not a mix. Cost: easy to change.
- **The drill is fuelled by hand**, not from its inventory, so it can't run forever on coal it
  digs. Cost: slightly less convenient.
- **Mod-crop replants cost a seed** now that the harvester can find it. Cost: slightly fewer
  berries from an automatic farm.
- **The wand skips any block with a use of its own.** Cost: you can't wand-copy chests or
  furnaces; you couldn't before either.
- **Old wild bushes and old pillars are left as they were** rather than converted. Cost: old
  worlds keep a few poppable bushes and upright pillars.

## Not verified yet

- How a minimap at 256 pixels and its text line look on a real screen.
- That sneak + right-click on a machine shows status without the chest screen flickering open (the
  game's code says the mod's click comes first; not yet seen in play).
- Whether any existing player has machines with items in them in a 2.0.0 world (the move into the
  new inventory is designed for it either way).
