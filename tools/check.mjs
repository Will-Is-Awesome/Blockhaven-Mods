// Checks the 2.x and 3.x mods against the game and each other.
//
//   node tools/check.mjs --game <game dir> [--mods <mods dir>] [mod ids...]
//
// Checks every mod in mods/ whose version is 2.x or 3.x (or only the ids given). Prints one line per
// problem as "<mod id>: <problem>" and exits 1 if there is any, else prints
// "check: N mods, no problems" and exits 0. It finds:
//   (a) a recipe that shares a grid layout or a shapeless ingredient set with a game recipe or
//       another checked mod's recipe, decided by the game's own matcher (src/recipes.js);
//   (b) a block or item named like a game block or item (case-insensitive), or whose key is in
//       GAME_HAS (things the game now has itself);
//   (c) window.game, globalThis., document. or an import in a main.js;
//   (d) a manifest that breaks the first Global Constraint of the 2.0 plan (any 2.x.y version), with
//       the game and mod API its minor version needs (manifestFor);
//   (e) a recipe, smelting or fuel naming a block or item that neither the game nor a declared
//       dependency has.
// --mods defaults to the mods/ folder of this repository.
// Blocks, items, crops, recipes, smelting and fuels are read from each mod's content.json only:
// things a main.js registers with api.blocks/items/recipes are not seen (apart from the key of a
// register('key') call, for the name checks), so the mods keep all of those in content.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/**
 * The manifest every 2.x mod has (2.0 plan, Global Constraints, first rule); `version` is any 2.x.y.
 * The game and mod API a version needs depend on its minor version (MANIFEST_BY_MINOR): 2.0.x is
 * for game 2.5.0 (mod API 1.3), 2.1.x and later for game 2.5.1 (mod API 1.4).
 */
export const MANIFEST = { version: /^[23]\.\d+\.\d+$/, gameVersions: '>=2.5.0-snapshot.7', modApi: '^1.3.0', havenDependency: '^2.0.0' };
export const MANIFEST_BY_MINOR = [{ gameVersions: '>=2.5.0-snapshot.7', modApi: '^1.3.0' }, { gameVersions: '>=2.5.1', modApi: '^1.4.0' }];
/** gameVersions and modApi a 2.x.y version must have (the last row for minor versions past the table). */
/** 3.x.y is for game 2.6 (mod API 2.0, multiplayer); snapshots of 2.6 load it. */
export const MANIFEST_3 = { gameVersions: '>=2.6.0-snapshot.1', modApi: '^2.0.0', havenDependency: '^3.0.0' };
export const manifestFor = (version) => {
  if (/^3\./.test(String(version))) return { ...MANIFEST, ...MANIFEST_3 };
  const minor = Number(/^2\.(\d+)\./.exec(String(version))?.[1] ?? 0);
  return { ...MANIFEST, ...MANIFEST_BY_MINOR[Math.min(minor, MANIFEST_BY_MINOR.length - 1)] };
};

/**
 * Mod keys whose thing the game now has itself, from the "covered by the game" rows of
 * docs/superpowers/specs/2026-12-08-mods-on-game-2.5-inventory.md. A 2.x mod registers none of them.
 */
export const GAME_HAS = [
  'compact_blocks:coal_block',
  ...['copper_ore', 'tin_ore', 'silver_ore', 'copper_block', 'tin_block', 'silver_block', 'bronze_block',
    'raw_copper', 'raw_tin', 'raw_silver', 'copper_ingot', 'tin_ingot', 'silver_ingot', 'bronze_ingot'].map((k) => `deepvein_ores:${k}`),
  ...['copper_pickaxe', 'copper_axe', 'copper_shovel', 'copper_sword', 'bronze_pickaxe', 'bronze_axe', 'bronze_shovel', 'bronze_sword'].map((k) => `forgewright:${k}`),
  ...['wheat_seeds', 'wheat_young', 'wheat_ripe', 'tomato_seeds', 'tomato_young', 'tomato_ripe', 'wheat', 'tomato', 'bread', 'tomato_soup'].map((k) => `hearthside_kitchen:${k}`),
  ...['marble', 'polished_marble', 'marble_bricks', 'slate', 'polished_slate', 'slate_bricks', 'basalt', 'polished_basalt', 'basalt_bricks',
    'limestone', 'polished_limestone', 'limestone_bricks', 'stone_bricks', 'mossy_cobble', 'sandstone', 'sandstone_bricks'].map((k) => `masons_palette:${k}`),
  'timberwright:birch_planks', 'timberwright:pine_planks',
  'lumen_lanterns:copper_lantern', 'lumen_lanterns:silver_lantern', 'lumen_lanterns:glowcap',
  'verdant_wilds:fern', 'verdant_wilds:cattail', 'verdant_wilds:moss_block',
];

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

/** Source without comments, strings kept (so "// x" inside a string is not a comment). */
export function stripComments(src) {
  let out = '', i = 0;
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 2; out += ' '; continue; }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
      out += src.slice(i, j + 1); i = j + 1; continue;
    }
    out += c; i++;
  }
  return out;
}

function parseArgs(argv) {
  const args = { game: null, mods: path.join(HERE, '..', 'mods'), ids: [] };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--game') args.game = argv[++i];
    else if (argv[i] === '--mods') args.mods = argv[++i];
    else args.ids.push(argv[i]);
  }
  return args;
}

/** Runs the check; returns { problems: [line], checked: [id] }. */
export async function check({ game, mods, ids = [] }) {
  const src = (f) => import(pathToFileURL(path.join(path.resolve(game), 'src', f)).href);
  const [{ B, BLOCKS, isBlockId }, { I, ITEMS, isKnownItem }, { RECIPES, shaped, recipeMatches, isBulk }] = await Promise.all([src('blocks.js'), src('items.js'), src('recipes.js')]);

  // ---------- the mods ----------
  const man = {}, content = {}, mainSrc = {};
  for (const id of fs.readdirSync(mods).sort()) {
    const mf = path.join(mods, id, 'blockhaven.mod.json');
    if (!fs.existsSync(mf)) continue;
    man[id] = readJson(mf);
    const ep = man[id].entrypoints || {};
    content[id] = ep.content && fs.existsSync(path.join(mods, id, ep.content)) ? readJson(path.join(mods, id, ep.content)) : {};
    mainSrc[id] = ep.main && fs.existsSync(path.join(mods, id, ep.main)) ? fs.readFileSync(path.join(mods, id, ep.main), 'utf8') : null;
  }
  const haven = new Set(Object.keys(man));
  const checked = ids.length ? ids : Object.keys(man).filter((id) => /^[23]\./.test(String(man[id].version)));
  const problems = [];
  const say = (id, problem) => problems.push(`${id}: ${problem}`);
  for (const id of checked) if (!man[id]) say(id, `no mod folder with a blockhaven.mod.json in ${mods}`);
  const live = checked.filter((id) => man[id]);

  // ---------- names: the game's, and each mod's keys (content, crops, and register('key') in main.js) ----------
  // Mod things get made-up ids above every real one; the matcher only compares numbers.
  const modIds = new Map(), modNames = new Map();
  let nextId = 1e9;
  const keysOf = (id) => {
    const c = content[id], keys = new Map();
    for (const sec of ['blocks', 'items', 'crops']) for (const [k, def] of Object.entries(c[sec] || {})) keys.set(k, def?.name ?? k);
    const m = mainSrc[id] && stripComments(mainSrc[id]);
    if (m) for (const [, k] of m.matchAll(/\.register\(\s*['"`]([a-z][a-z0-9_]*)['"`]/g)) if (!keys.has(k)) keys.set(k, k);
    return keys;
  };
  for (const id of Object.keys(man)) for (const [k, name] of keysOf(id)) { modIds.set(`${id}:${k}`, nextId++); modNames.set(`${id}:${k}`, name); }
  const gameName = (gid) => (isBlockId(gid) ? BLOCKS[gid]?.name : ITEMS[gid]?.name);
  const vanillaId = (ref) => {
    const up = ref.toUpperCase();
    const gid = up in B ? B[up] : up in I ? I[up] : undefined;
    return gid !== undefined && isKnownItem(gid) ? gid : undefined;
  };
  const gameNames = new Map(); // lower-case name -> vanilla key
  for (const [k, gid] of Object.entries(B)) if (isKnownItem(gid) && BLOCKS[gid]?.name) gameNames.set(BLOCKS[gid].name.toLowerCase(), k);
  for (const [k, gid] of Object.entries(I)) if (ITEMS[gid]?.name) gameNames.set(ITEMS[gid].name.toLowerCase(), k);
  const nameOfId = (n) => { for (const [k, v] of modIds) if (v === n) return modNames.get(k); return gameName(n) ?? String(n); };

  /** The id a mod's ref names, or a reason it names nothing. */
  const resolveFor = (id, ref) => {
    if (typeof ref === 'number') return isKnownItem(ref) ? { id: ref } : { why: `${ref} is no block or item` };
    if (typeof ref !== 'string') return { why: `${JSON.stringify(ref)} is not a name` };
    if (ref.includes(':')) {
      const owner = ref.split(':')[0];
      const deps = { ...man[id].dependencies, ...man[id].optionalDependencies };
      if (owner !== id && !(owner in deps)) return { why: `"${ref}" belongs to ${owner}, which is not a declared dependency` };
      return modIds.has(ref) ? { id: modIds.get(ref) } : { why: `"${ref}" is not registered by ${owner}` };
    }
    const gid = vanillaId(ref);
    return gid !== undefined ? { id: gid } : { why: `"${ref}" names no block or item of the game` };
  };

  // ---------- per mod: manifest, scripts, names, references ----------
  const modRecipes = []; // { mod, at, r, name }
  for (const id of live) {
    const m = man[id];
    // (d) the manifest
    if (typeof m.version !== 'string' || !MANIFEST.version.test(m.version)) say(id, `manifest version is ${JSON.stringify(m.version)}, should be a 2.x.y or 3.x.y version`);
    const want = manifestFor(m.version);
    for (const f of ['gameVersions', 'modApi']) if (m[f] !== want[f]) say(id, `manifest ${f} is ${JSON.stringify(m[f])}, should be "${want[f]}"`);
    for (const sec of ['dependencies', 'optionalDependencies']) {
      for (const [dep, range] of Object.entries(m[sec] || {})) {
        if (haven.has(dep) && range !== want.havenDependency) say(id, `manifest ${sec}.${dep} is ${JSON.stringify(range)}, should be "${want.havenDependency}"`);
      }
    }
    // (c) scripts use only the mod API
    if (mainSrc[id]) {
      const code = stripComments(mainSrc[id]);
      if (/\bwindow\s*\.\s*game\b/.test(code)) say(id, 'main.js uses window.game');
      if (/\bglobalThis\s*\./.test(code)) say(id, 'main.js uses globalThis.');
      if (/\bdocument\s*\./.test(code)) say(id, 'main.js uses document. (draw with api.ui.panel, read keys with api.keys)');
      if (/(^|[^.\w$])import\b/.test(code)) say(id, 'main.js has an import');
    }
    // (b) nothing the game has
    const c = content[id];
    for (const [sec, kind] of [['blocks', 'block'], ['items', 'item'], ['crops', 'crop']]) {
      for (const [k, def] of Object.entries(c[sec] || {})) {
        const name = def?.name;
        if (typeof name === 'string' && gameNames.has(name.toLowerCase())) say(id, `${kind} ${k} is named "${name}", as the game's ${gameNames.get(name.toLowerCase())} is`);
        if (GAME_HAS.includes(`${id}:${k}`)) say(id, `${kind} ${k} is something the game has (GAME_HAS)`);
      }
    }
    // (e) every name a recipe, smelting or fuel uses exists
    const refAt = (where, ref) => {
      const got = resolveFor(id, ref);
      if (got.why) { say(id, `${where}: ${got.why}`); return undefined; }
      return got.id;
    };
    const ingAt = (where, spec) => {
      if (!Array.isArray(spec)) return refAt(where, spec);
      const list = spec.map((r, j) => refAt(`${where}[${j}]`, r));
      return list.includes(undefined) ? undefined : { any: list, label: `any of ${list.length}` };
    };
    const outAt = (where, o) => (Array.isArray(o) ? [refAt(where, o[0]), o.length > 1 ? o[1] : 1] : [refAt(where, o), 1]);
    (c.recipes || []).forEach((rec, n) => {
      const at = `recipes[${n}]`;
      const out = outAt(`${at}.output`, rec.output);
      let r = null;
      if (rec.pattern !== undefined) {
        const key = {};
        let ok = true;
        for (const [ch, spec] of Object.entries(rec.key || {})) { key[ch] = ingAt(`${at}.key.${ch}`, spec); if (key[ch] === undefined) ok = false; }
        if (ok && out[0] !== undefined) { try { r = shaped(out, rec.pattern, key); } catch (e) { say(id, `${at}: ${e.message}`); } }
      } else {
        const inputs = (rec.inputs || []).map((e, j) => [ingAt(`${at}.inputs[${j}]`, Array.isArray(e) ? e[0] : e), Array.isArray(e) && e.length > 1 ? e[1] : 1]);
        if (out[0] !== undefined && inputs.every(([ing]) => ing !== undefined)) r = { out, in: inputs };
      }
      if (r) modRecipes.push({ mod: id, at, r, name: nameOfId(out[0]) });
    });
    (c.smelting || []).forEach((s, n) => { ingAt(`smelting[${n}].input`, s.input); outAt(`smelting[${n}].output`, s.output); });
    (c.fuels || []).forEach((f, n) => refAt(`fuels[${n}].item`, f.item));
  }

  // ---------- (a) recipe clashes, decided by the game's matcher ----------
  const idsOf = (ing) => (typeof ing === 'number' ? [ing] : ing.any);
  const allIds = (r) => new Set(r.in.flatMap(([ing]) => idsOf(ing)));
  /** Every product of the lists, or null when there would be more than `cap`. */
  const product = (lists, cap = 4096) => {
    if (lists.reduce((n, l) => n * l.length, 1) > cap) return null;
    return lists.reduce((acc, l) => acc.flatMap((a) => l.map((x) => [...a, x])), [[]]);
  };
  /**
   * Grids (3×3, row-major) that recipe `a` makes, using only ids recipe `b` also uses (any other
   * id could never match b). One id per cell when there are few enough choices, else one per
   * pattern key (or per shapeless input), else the k-th choice for every slot.
   */
  function layouts(a, b) {
    const want = allIds(b);
    const pick = (ing) => idsOf(ing).filter((x) => want.has(x));
    let slots; // [{ ing, cells: [cell index] }]
    if (a.pattern) {
      const byChar = new Map();
      a.pattern.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ' ') { if (!byChar.has(ch)) byChar.set(ch, []); byChar.get(ch).push(y * 3 + x); } }));
      slots = [...byChar].map(([ch, cells]) => ({ ing: a.key[ch], cells }));
    } else {
      let i = 0;
      slots = a.in.map(([ing, n]) => ({ ing, cells: Array.from({ length: n }, () => i++) }));
    }
    const choices = slots.map((s) => pick(s.ing));
    if (choices.some((l) => !l.length)) return [];
    const grid = (assign) => { const cells = new Array(9).fill(null); for (const [cell, v] of assign) cells[cell] = v; return cells; };
    const perCell = slots.flatMap((s, k) => s.cells.map((cell) => ({ cell, opts: choices[k] })));
    const full = product(perCell.map((p) => p.opts));
    if (full) return full.map((vals) => grid(vals.map((v, j) => [perCell[j].cell, v])));
    const perSlot = product(choices);
    if (perSlot) return perSlot.map((vals) => grid(vals.flatMap((v, k) => slots[k].cells.map((cell) => [cell, v]))));
    const most = Math.max(...choices.map((l) => l.length));
    return Array.from({ length: most }, (_, j) => grid(slots.flatMap((s, k) => s.cells.map((cell) => [cell, choices[k][j % choices[k].length]]))));
  }
  const bulkKey = (r) => JSON.stringify(r.in.map(([ing, n]) => [idsOf(ing).slice().sort((x, y) => x - y), n]).sort((p, q) => JSON.stringify(p) < JSON.stringify(q) ? -1 : 1));
  const clash = (a, b) => {
    if (isBulk(a) || isBulk(b)) return isBulk(a) && isBulk(b) && bulkKey(a) === bulkKey(b);
    return layouts(a, b).some((cells) => recipeMatches(b, cells, 3)) || layouts(b, a).some((cells) => recipeMatches(a, cells, 3));
  };
  for (const m of modRecipes) {
    for (const g of RECIPES) {
      if (g.mod) continue;
      if (clash(m.r, g)) say(m.mod, `${m.at} (${m.name}) shares its layout with the game's ${nameOfId(g.out[0])} recipe`);
    }
  }
  for (let i = 0; i < modRecipes.length; i++) {
    for (let j = i + 1; j < modRecipes.length; j++) {
      const [a, b] = [modRecipes[i], modRecipes[j]];
      if (clash(a.r, b.r)) say(a.mod, `${a.at} (${a.name}) shares its layout with ${b.mod} ${b.at} (${b.name})`);
    }
  }
  return { problems, checked: live };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  if (!args.game) { console.error('usage: node tools/check.mjs --game <game dir> [--mods <mods dir>] [mod ids...]'); process.exit(2); }
  const { problems, checked } = await check(args);
  for (const p of problems) console.log(p);
  if (problems.length) process.exit(1);
  console.log(`check: ${checked.length} mods, no problems`);
}
