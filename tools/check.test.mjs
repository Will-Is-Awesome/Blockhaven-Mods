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

test('any 2.x.y version passes the manifest check; 1.x and 3.x do not', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-version-'));
  try {
    const mf = path.join(FIXTURES, 'clean', 'blockhaven.mod.json');
    const results = {};
    for (const v of ['2.0.1', '2.3.0', '1.0.0', '3.0.0']) {
      const dir = path.join(tmp, v.replaceAll('.', '_'), 'clean');
      fs.cpSync(path.join(FIXTURES, 'clean'), dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'blockhaven.mod.json'), JSON.stringify({ ...JSON.parse(fs.readFileSync(mf, 'utf8')), version: v }));
      const r = spawnSync(process.execPath, [path.join(HERE, 'check.mjs'), '--game', GAME, '--mods', path.dirname(dir), 'clean'], { encoding: 'utf8' });
      results[v] = { code: r.status, out: r.stdout };
    }
    assert.equal(results['2.0.1'].code, 0, results['2.0.1'].out);
    assert.equal(results['2.3.0'].code, 0, results['2.3.0'].out);
    assert.equal(results['1.0.0'].code, 1, results['1.0.0'].out);
    assert.ok(results['1.0.0'].out.includes('version'), results['1.0.0'].out);
    assert.equal(results['3.0.0'].code, 1, results['3.0.0'].out);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
