# Haven Unbound 3.0 (mod API 2.0) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** All 16 Haven Unbound mods and the pack become 3.0.0 for game 2.6 (mod API 2.0), and work with two players online. Nothing is published.

**Architecture:** Each mod's script is split by `api.side`: rules (events, world changes, storage, achievements) on the server side with the event's `player` handle; screen things (panel, keys, own toasts) on the client side; `api.net` where the two must talk (lifts). "The player" state in a mod becomes per-player state keyed by handle. `chunkGenerated` hooks are registered on both sides with the same code. The game gains what the mods need that mod API 2.0 lacks today (a server player's live `sneaking`).

**Tech Stack:** Mod API 2.0 (`Minecraft-2/src/modding.js`, docs in Minecraft-2-Modding-Support `docs/api.md` and `docs/moving-to-2.0.md`), `tools/build.mjs`, `tools/check.mjs`, game e2e `tests/e2e/mods2.mjs` (single-player) and a new `tests/e2e/mods2online.mjs` (two players on a server).

**Spec:** `/mnt/project-files/multiplayer/2026-12-12-multiplayer-design.md` section 8 (also in Minecraft-2 `docs/superpowers/specs/2026-12-12-multiplayer-design.md`).

## Global Constraints

- Branch `claude/project-thread-0kpgr7` in Blockhaven-Mods, Blockhaven-Modpacks, Minecraft-2 and Minecraft-2-Modding-Support. No pull requests, no version bump of the game, no `--publish`: `repository/` in mods and modpacks is not touched.
- Every mod: `"version": "3.0.0"`, `"modApi": "^2.0.0"`, `"gameVersions": ">=2.6.0-snapshot.1"` (so 2.6 snapshots load them, as 2.0.0 did with `>=2.5.0-snapshot.7`). Dependencies between the mods: `^3.0.0`. Pack `haven_unbound` 3.0.0 with `^3.0.0` for all 16.
- A mod never adds a block, item or recipe the game has; content stays in `content.json`; scripts use only the mod API; textures are unchanged.
- Achievements, toasts and sounds go to the player who caused them (`player.achievements`, `player.toast`, `player.sound`). Only a player's own action earns (`by == null` and `player` set).
- A 2.5 world keeps working: storage keys and machine records written by 2.x are still read.
- `cartographer_hud` is `"environment": "client"` and adds no content.
- No AI model names in commits, code or docs. All content original.

## Review Focus

1. **Two players, one mod state.** Anything a 2.x mod kept "for the player" in a closure or one storage key (bandage regen, wisp credit, last waystone, lift cooldown, flowers picked): with two players, one's use must not spend, move or credit the other.
2. **A player leaves mid-action.** A handle kept in a map (regen, lift) after `playerLeft`: no handler may throw "is not online" every tick; per-player state is dropped.
3. **A machine works with nobody near, or with its owner offline.** Brassworks machines keep running for any player whose game keeps the chunk loaded; the harvest achievement goes to the owner only when online, and never throws.
4. **World decorations are the same on both sides.** Berry bushes and flower drifts must be placed by the same seeded code on the server and on every player's game: a bush a player sees must be one the server has.
5. **A 2.5 world opened in 2.6.** Machines, waystones, picked flowers, wisp credit and the last waystone from a 2.1.x world still work for the single player who made them.

---

### Task 1: The game tells mods a server player's sneaking as it is now

Repository Minecraft-2. Feller & Vein (sneak while breaking) and the waystones (sneak + right-click) read `player.stats().sneaking` on the server side; step 3 set it only from the last right-click.

**Files:** Modify `src/client/remote.js` (`queueMove` carries `sneaking`), `src/main.js` (the move it queues has `sneaking`), `src/engine/engine.js` (`move` stores `ps.sneaking`; LOCAL keeps reading the client), `src/net/protocol.js` (document), Minecraft-2-Modding-Support `docs/api.md` (the `stats()` row: live on a server). Test: `tests/unit/engine-player.test.mjs`, `tests/unit/remote.test.mjs` (or the file that covers `queueMove`).

**Interfaces:** Produces: on a server, `player.stats().sneaking` follows the player's game within one movement report.

- [ ] **Step 1: failing tests**: `engine.act(id, { t: 'move', …, sneaking: true })` makes `engine.modGame(id).sneaking()` true and a later move without it false; `RemoteEngine.queueMove({ …, sneaking: true })` sends `sneaking: true` in the move.
- [ ] **Step 2:** run them, expect fail. **Step 3:** implement. **Step 4:** `npm test` passes.
- [ ] **Step 5:** commit `a server player's sneaking follows their game`.

### Task 2: Tooling and manifests for 3.0

Repository Blockhaven-Mods.

**Files:** Modify `tools/check.mjs` (`MANIFEST.version` accepts `3.x`, `manifestFor('3.0.0')` gives `{ gameVersions: '>=2.6.0-snapshot.1', modApi: '^2.0.0', havenDependency: '^3.0.0' }`; 2.x rows unchanged; API-only script check knows `api.side`, `api.net`, `api.players`), `tools/check.test.mjs`, every `mods/*/blockhaven.mod.json` (version, ranges, dependencies; `cartographer_hud` gets `"environment": "client"`), `CLAUDE.md`.

- [ ] **Step 1: failing tests** in `tools/check.test.mjs`: `manifestFor('3.0.0')` as above; `manifestFor('2.1.1')` unchanged; a 3.x manifest with `^1.4.0` is reported.
- [ ] **Step 2:** `node --test tools/*.test.mjs` fails. **Step 3:** implement and move the 16 manifests. **Step 4:** tests pass; `node tools/build.mjs` and `node tools/check.mjs --game ../Minecraft-2` pass (script side errors are expected only from bhmod's 2.0 warnings: none).
- [ ] **Step 5:** commit `3.0.0 manifests for game 2.6 and mod API 2.0`.

### Tasks 3 to 6: the mods, with their section of `mods2.mjs`

For every mod: first change its section of Minecraft-2 `tests/e2e/mods2.mjs` to how a 2.0 game is driven (handles for achievements: `window.game` and the engine, not `api.player`), run `BLOCKHAVEN_MODS=<mods>/mods MODS2_ONLY=<id>,base node tests/e2e/mods2.mjs` and see it fail because the mod is refused or throws on a side; then change the mod; then see the section pass. Commit per task in both repositories.

**Task 3: achievement-only mods** (`compact_blocks`, `deepvein_ores`, `masons_palette`, `timberwright`, `forgewright`, and `lumen_lanterns` which has no script). Server side only: `craft` and `armorChanged` use `e.player.achievements`. Forgewright's 2-second check loops `api.players.list()`; its `ready` check goes (playerJoined does it: `api.events.on('playerJoined', ({ player }) => check(player, player.armor()))`).

**Task 4: things a player holds** (`builders_wand`, `feller_and_vein`, `runic_arcana`, `survivalist_kit`). Server side only. Every `api.player.*` becomes `e.player.*`; `api.ui.toast/sound` become `player.toast/sound`; `breakBlock(..., { tool: 'held', player })`.
- `feller_and_vein`: `blockBroken` needs `player` (not only `by == null`).
- `runic_arcana`: wisp credit is per player: storage key `wispCredit:<player.name>`, read falls back to the 2.x key `wispCredit` once (then that key is set to 0). Daybreak rune and its toast: the user.
- `survivalist_kit`: `regen` and `warm` are per player (`Map` by handle, entries dropped on `playerLeft`); the 2-second tick loops `api.players.list()`. Bedroll: sleeping sets the time for everyone (the design's shared time), toast to the sleeper.

**Task 5: things in the world** (`hearthside_kitchen`, `verdant_wilds`, `wayfarer_stones`, `lift_blocks`, `brassworks`).
- `hearthside_kitchen`, `verdant_wilds`: the `chunkGenerated` hook is registered on both sides, outside any side check, unchanged; everything else server side. Hearthside's old-bush sweep loops `api.players.list()`. Verdant's picked flowers: storage key `picked:<player.name>`, falling back to `picked`.
- `wayfarer_stones`: stones are shared by everyone; the last stone used is per player (`last:<player.name>`, falling back to `last`); travel teleports and tells the user only. The "attuned" toast goes to who placed it.
- `lift_blocks`: two sides. Client: reads its own `api.player.stats()` each tick, detects the jump and the sneak press exactly as 2.x did, and sends `api.net.send('ride', { dir: 'up' | 'down' })` (cooldown 0.4 s kept on the client). Server: `api.net.on('ride', (data, player) => …)` checks `dir`, finds the lift under the player's feet from `player.position()` (same two-cell look as 2.x), finds the next lift, `player.teleport`, `player.sound('place', pos)`, Going Up in Survival; a server-side cooldown of 0.3 s per player (a `Map`, dropped on `playerLeft`) so a modified game cannot ride faster.
- `brassworks`: server side only. A machine record gains `owner` (the placer's name, absent for machines from 2.x and for ones a script placed). Drill fuel toast and status toast: the clicker. Clockwork Harvest goes to the owner when `api.players.byName(owner)` is online; a machine with no owner gives it to the nearest player within 16 blocks, if any.

**Task 6: `cartographer_hud`** is a client mod: `"environment": "client"`, no `content.json` entries (check that it has none; if it has, they move nowhere: stop and rule). The script is unchanged except reading only client-side members (`api.player.position/look`, `api.world.topY/getBlock/isLoaded/biome/underBiome/getTime/isNight`); a member the client side lacks is a game fix with a unit test in `tests/unit/modding-sides.test.mjs`.

For tasks 3 to 6, `docs/api-gaps.md` gets a "Closed by 2.0" section and any new gap found.

### Task 7: The whole suite in single-player, and two players online

Repository Minecraft-2.

**Files:** Modify `tests/e2e/mods2.mjs` (the "base" and "all 16" sections on 2.0), `tests/e2e/run.mjs` (stop skipping `mods2.mjs` when `BLOCKHAVEN_MODS` is set), `tests/e2e/mods.mjs` text if it names step 4, `CLAUDE.md`. Create `tests/e2e/mods2online.mjs`: a server with all 16 mods (`startServer({ mods })`) and two games (`startPages`), checking the design's list:
- a cobblestone generator placed by A fills, and B opens it and sees the cobblestone;
- B uses the builder's wand: B's blocks are spent, A's are not, both see the copies;
- A fells a tree with an axe: A's axe wears, B's inventory is unchanged;
- A rides a lift up: A moves, B does not; B sees A higher;
- A uses a waystone: A travels, B stays; A's return scroll goes to A's last stone, B's says none used;
- A crafts double compressed cobble: A has Packed Tight, B has not;
- B (with the minimap) and A see no errors; the server has no `cartographer_hud` server side (it is not in the server's required list for a player without it: a third join without the minimap is accepted);
- a berry bush or flower the server generated at a position is the same block in A's game.

- [ ] Steps: write `mods2online.mjs` first, see it fail where a mod is wrong, fix the mod (with a note in its task's commit), until `mods2.mjs` (all sections) and `mods2online.mjs` pass. Commit `tests: Haven Unbound 3.0 alone and with two players`.

### Task 8: Pack 3.0.0

Repository Blockhaven-Modpacks: `packs/haven-unbound/modpack.json` to 3.0.0 (`>=2.6.0-snapshot.1`, `^2.0.0`, every mod `^3.0.0`, description says Blockhaven 2.6 and multiplayer), `tools/` if it pins 2.x, `CLAUDE.md`. `node tools/build.mjs` passes without `--publish`. Commit `Haven Unbound pack 3.0.0 (unpublished)`.

### Task 9: Docs, full run, review

- [ ] Mods `CLAUDE.md` (3.0.x serves game 2.6, sides rules), Modpacks `CLAUDE.md`, game `docs/handoff.md` (step 4 built; publishing waits for the release in step 6) and `CLAUDE.md`.
- [ ] Game `npm test`; every e2e file one at a time including `mods2.mjs`, `mods2online.mjs`, `modsonline.mjs`, `multiplayer.mjs` and the electron Invite friends test.
- [ ] Final whole-branch review (all four repositories' step 4 commits) by a fresh reviewer, one fix pass, push the four branches.
