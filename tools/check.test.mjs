// node --test tools/*.test.mjs   (the game checkout: BLOCKHAVEN_GAME, default /home/user/Minecraft-2)
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = process.env.BLOCKHAVEN_GAME || '/home/user/Minecraft-2';
const FIXTURES = path.join(HERE, 'fixtures', 'check');

/** Runs the check script on fixture mods; returns { code, lines }. */
function run(...ids) {
  const r = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--game', GAME, '--mods', FIXTURES, ...ids], { encoding: 'utf8' });
  return { code: r.status, lines: r.stdout.split('\n').filter(Boolean), err: r.stderr };
}
const has = (lines, mod, ...words) => lines.some((l) => l.startsWith(`${mod}: `) && words.every((w) => l.includes(w)));

test('a shaped recipe with the crafting table layout is a problem naming both recipes', () => {
  const r = run('table_twin');
  assert.equal(r.code, 1, r.err);
  assert.ok(has(r.lines, 'table_twin', "Joiner's Bench", 'Crafting Table'), r.lines.join('\n'));
});

test('two mods with the same shapeless ingredients are a problem', () => {
  const r = run('pair_a', 'pair_b');
  assert.equal(r.code, 1, r.err);
  assert.ok(has(r.lines, 'pair_a', 'Grit Pellet A', 'pair_b', 'Grit Pellet B'), r.lines.join('\n'));
  // Each alone is fine: the clash is between the two.
  assert.equal(run('pair_a').code, 0);
});

test('a block named "Marble" is a problem', () => {
  const r = run('marble_mod');
  assert.equal(r.code, 1, r.err);
  assert.ok(has(r.lines, 'marble_mod', 'white_stone', '"Marble"'), r.lines.join('\n'));
});

test('main.js with window.game is a problem', () => {
  const r = run('window_mod');
  assert.equal(r.code, 1, r.err);
  assert.ok(has(r.lines, 'window_mod', 'window.game'), r.lines.join('\n'));
});

test('a manifest with modApi "^1.1.0" is a problem', () => {
  const r = run('old_api');
  assert.equal(r.code, 1, r.err);
  assert.ok(has(r.lines, 'old_api', 'modApi', '^1.1.0', '^1.3.0'), r.lines.join('\n'));
});

test('a recipe using UNKNOWN_THING is a problem', () => {
  const r = run('unknown_ref');
  assert.equal(r.code, 1, r.err);
  assert.ok(has(r.lines, 'unknown_ref', 'UNKNOWN_THING'), r.lines.join('\n'));
});

test('a clean mod passes with exit 0', () => {
  const r = run('clean');
  assert.equal(r.code, 0, r.lines.join('\n') + r.err);
  assert.deepEqual(r.lines, ['check: 1 mods, no problems']);
});

test('with no ids it checks the 2.x mods of the folder', () => {
  const r = run();
  assert.equal(r.code, 1);
  for (const id of ['table_twin', 'pair_a', 'marble_mod', 'window_mod', 'old_api', 'unknown_ref']) assert.ok(r.lines.some((l) => l.startsWith(`${id}: `)), id);
  assert.ok(!r.lines.some((l) => l.startsWith('clean: ')), r.lines.join('\n'));
});

test('any 2.x.y or 3.x.y version passes the manifest check with the game and API it needs; 1.x and 4.x do not', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-version-'));
  try {
    const mf = path.join(FIXTURES, 'clean', 'blockhaven.mod.json');
    const NEW = { gameVersions: '>=2.5.1', modApi: '^1.4.0' };
    const THREE = { gameVersions: '>=2.6.0-snapshot.1', modApi: '^2.0.0' };
    const cases = { '2.0.1': {}, '2.3.0': NEW, '2.1.0': NEW, '2.1.0-old': { version: '2.1.0' }, '2.0.2-new': { version: '2.0.2', ...NEW }, '1.0.0': {}, '3.0.0': THREE, '3.1.2': THREE, '3.0.0-old': { version: '3.0.0', ...NEW }, '4.0.0': THREE };
    const results = {};
    for (const [v, extra] of Object.entries(cases)) {
      const dir = path.join(tmp, v.replaceAll('.', '_'), 'clean');
      fs.cpSync(path.join(FIXTURES, 'clean'), dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'blockhaven.mod.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(mf, 'utf8')), version: v, ...extra }));
      const r = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--game', GAME, '--mods', path.dirname(dir), 'clean'], { encoding: 'utf8' });
      results[v] = { code: r.status, out: r.stdout };
    }
    for (const v of ['2.0.1', '2.3.0', '2.1.0']) assert.equal(results[v].code, 0, `${v}: ${results[v].out}`);
    assert.ok(results['2.1.0-old'].code === 1 && results['2.1.0-old'].out.includes('>=2.5.1') && results['2.1.0-old'].out.includes('^1.4.0'), results['2.1.0-old'].out);
    assert.ok(results['2.0.2-new'].code === 1 && results['2.0.2-new'].out.includes('^1.3.0'), results['2.0.2-new'].out);
    assert.equal(results['1.0.0'].code, 1, results['1.0.0'].out);
    assert.ok(results['1.0.0'].out.includes('version'), results['1.0.0'].out);
    for (const v of ['3.0.0', '3.1.2']) assert.equal(results[v].code, 0, `${v}: ${results[v].out}`);
    assert.ok(results['3.0.0-old'].code === 1 && results['3.0.0-old'].out.includes('>=2.6.0-snapshot.1') && results['3.0.0-old'].out.includes('^2.0.0'), results['3.0.0-old'].out);
    assert.equal(results['4.0.0'].code, 1, results['4.0.0'].out);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('main.js using document is a problem', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-document-'));
  try {
    const dir = path.join(tmp, 'clean');
    fs.cpSync(path.join(FIXTURES, 'clean'), dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'main.js'), "// document.body in a comment is fine\nexport default function init(api) { document.body.append('x'); }\n");
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'blockhaven.mod.json'), 'utf8'));
    m.entrypoints = { ...(m.entrypoints || {}), main: 'main.js' };
    fs.writeFileSync(path.join(dir, 'blockhaven.mod.json'), JSON.stringify(m));
    const r = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--game', GAME, '--mods', tmp, 'clean'], { encoding: 'utf8' });
    assert.equal(r.status, 1, r.stdout);
    assert.ok(r.stdout.includes('clean: main.js uses document.'), r.stdout);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
