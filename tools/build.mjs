#!/usr/bin/env node
// Validate and pack every mod in mods/ into dist/<id>-<version>.bhmod.
//
//   node tools/build.mjs [--bhmod <path to Minecraft-2-Modding-Support>] [--out dist] [mod ids...]
//
// Uses the bhmod library from a checkout of Minecraft-2-Modding-Support (run
// `npm install` there once). By default it looks next to this repository.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; };
const out = path.resolve(opt('--out', path.join(root, 'dist')));
const candidates = [opt('--bhmod'), process.env.BHMOD_HOME, '../Minecraft-2-Modding-Support', '../minecraft-2-modding-support']
  .filter(Boolean).map((p) => path.resolve(root, p));
const tools = candidates.find((p) => fs.existsSync(path.join(p, 'lib', 'project.js')));
if (!tools) {
  console.error('Could not find Minecraft-2-Modding-Support. Clone it next to this repository or pass --bhmod <path>.');
  process.exit(1);
}
const { validateMod, packMod } = createRequire(import.meta.url)(path.join(tools, 'lib', 'project.js'));

const modsDir = path.join(root, 'mods');
const ids = args.length ? args : fs.readdirSync(modsDir).filter((d) => fs.existsSync(path.join(modsDir, d, 'blockhaven.mod.json'))).sort();
fs.mkdirSync(out, { recursive: true });
let failed = 0;
for (const id of ids) {
  const dir = path.join(modsDir, id);
  const v = validateMod(dir);
  for (const w of v.warnings || []) console.warn(`  warn  ${id}: ${w}`);
  if (v.errors && v.errors.length) {
    failed++;
    for (const e of v.errors) console.error(`  error ${id}: ${e}`);
    continue;
  }
  const { file } = packMod(dir, out);
  console.log(`  packed ${path.relative(root, file)}`);
}
console.log(failed ? `\n${failed} mod(s) failed validation` : `\n${ids.length} mods packed into ${path.relative(root, out) || '.'}`);
process.exit(failed ? 1 : 0);
