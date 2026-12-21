import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/game/levels.ts';
import { checkReach } from '../src/game/reach.ts';
import { testLevel } from './helpers.ts';

// Every level must be finishable without the bloom, and every acorn and
// glowseed must be reachable, using the real movement code.
for (const def of LEVELS) {
  test(`level ${def.id}: the moongate, all three acorns and every glowseed can be reached`, () => {
    const r = checkReach(def);
    assert.ok(r.gate, 'moongate out of reach');
    assert.deepEqual(r.acorns, [true, true, true]);
    const missed = r.seeds.filter((s) => !s).length;
    assert.equal(missed, 0, `${missed} glowseeds out of reach`);
  });
}

test('the checker does not let Moss cross a gap that is too wide', () => {
  const def = testLevel(['P........A.A.A.G.', '####.......######', '####.......######']);
  const r = checkReach(def);
  assert.equal(r.gate, false);
});

test('the checker finds a goal across a gap Moss can jump', () => {
  const def = testLevel(['P.......A.A.A.G.', '####...#########', '####...#########']);
  assert.equal(checkReach(def).gate, true);
});

test('a spring is the only way over a tall wall, and the checker finds it', () => {
  const wall = [
    '.........A.A.A..',
    '......=====.....',
    '......=====.....',
    '......=====.....',
    '......=====.....',
    '......=====.....',
    '.P.S..=====...G.',
    '################',
  ];
  assert.equal(checkReach(testLevel(wall)).gate, true);
  assert.equal(checkReach(testLevel(wall.map((r) => r.replace('S', '.')))).gate, false);
});
