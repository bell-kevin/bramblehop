import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunk, join, LEVEL_CHARS, parseLevel, T } from '../src/game/level.ts';
import { LEVELS, WORLDS } from '../src/game/levels.ts';
import { ROWS, TILE } from '../src/game/constants.ts';
import { testLevel } from './helpers.ts';

test('chunks are bottom-aligned and padded on the right', () => {
  const c = chunk(['ab', '####']);
  assert.equal(c.length, ROWS);
  assert.equal(c[ROWS - 1], '####');
  assert.equal(c[ROWS - 2], 'ab..');
  assert.equal(c[0], '....');
});

test('joining chunks places them side by side and can close the ceiling', () => {
  const rows = join([chunk(['P.', '##']), chunk(['G.', '##'])], { ceiling: 2 });
  assert.equal(rows[ROWS - 1], '####');
  assert.equal(rows[ROWS - 2], 'P.G.');
  assert.equal(rows[0], '====');
  assert.equal(rows[2], '....');
});

test('there are nine levels, three in each of three worlds, with unique ids', () => {
  assert.equal(LEVELS.length, 9);
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, 9);
  for (const w of WORLDS) assert.equal(LEVELS.filter((l) => l.world === w.number).length, 3);
  LEVELS.forEach((l, i) => {
    assert.equal(l.world, Math.floor(i / 3) + 1);
    assert.equal(l.number, (i % 3) + 1);
    assert.equal(l.id, `${l.world}-${l.number}`);
  });
});

for (const def of LEVELS) {
  test(`level ${def.id} "${def.name}" is well formed`, () => {
    assert.equal(def.rows.length, ROWS);
    const width = def.rows[0].length;
    assert.ok(width >= 100, `${def.id} is only ${width} tiles long`);
    for (const row of def.rows) {
      assert.equal(row.length, width);
      for (const ch of row) assert.ok(LEVEL_CHARS.has(ch), `unknown "${ch}"`);
    }
    const level = parseLevel(def);
    const count = (k: string) => level.things.filter((t) => t.kind === k).length;
    assert.equal(count('gate'), 1);
    assert.equal(count('acorn'), 3);
    assert.ok(count('checkpoint') >= 1, 'has a lantern');
    assert.ok(count('seed') >= 10, 'has glowseeds');
    // Moss starts standing on something solid.
    const below = level.tiles[(level.spawn.ty + 1) * level.cols + level.spawn.tx];
    assert.equal(below, T.SOLID);
    // The lantern comes after the start and before the gate.
    const gate = level.things.find((t) => t.kind === 'gate')!;
    for (const c of level.things.filter((t) => t.kind === 'checkpoint')) {
      assert.ok(c.tx > level.spawn.tx && c.tx < gate.tx);
    }
    // Acorns are numbered left to right.
    const acorns = level.things.filter((t) => t.kind === 'acorn');
    assert.deepEqual(
      acorns.map((a) => a.index).sort(),
      [0, 1, 2],
    );
  });
}

test('the parser rejects unknown tiles, uneven rows and a missing start', () => {
  assert.throws(() => parseLevel(testLevel(['P..Q', '####'])), /unknown tile/);
  assert.throws(() => parseLevel(testLevel(['....', '####'])), /no start/);
  const def = testLevel(['P...', '####']);
  def.rows[3] = '..';
  assert.throws(() => parseLevel(def), /wide/);
});

test('moving platforms get a range up to the next stop or wall', () => {
  const level = parseLevel(testLevel(['P.M.....|..', '#..........', '###########']));
  const plat = level.things.find((t) => t.kind === 'platform')!;
  assert.equal(plat.axis, 'x');
  assert.equal(plat.dir, 1);
  assert.equal(plat.min, 2 * TILE);
  assert.equal(plat.max, 5 * TILE); // its right edge stops against the | in column 8

  const lift = parseLevel(testLevel(['..|..', '.....', '.....', 'P.V..', '#####'])).things.find((t) => t.kind === 'platform')!;
  assert.equal(lift.axis, 'y');
  assert.equal(lift.dir, -1);
  assert.equal(lift.max, 13 * TILE);
  assert.equal(lift.min, 11 * TILE);
});
