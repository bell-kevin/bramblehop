import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acornCount, continueLevel, emptySave, formatTime, isUnlocked, parseSave, recordFinish } from '../src/game/save.ts';
import { LEVELS } from '../src/game/levels.ts';

const order = LEVELS.map((l) => l.id);

test('a missing or damaged save starts fresh', () => {
  assert.deepEqual(parseSave(null), emptySave());
  assert.deepEqual(parseSave('not json'), emptySave());
  assert.deepEqual(parseSave('42'), emptySave());
});

test('a saved game reads back the same', () => {
  let s = recordFinish(emptySave(), '1-1', { acorns: [true, false, true], seeds: 12, time: 61.5 });
  s.settings.music = false;
  s.settings.graphics = 'pixel';
  s.settings.touch = 'on';
  s.last = '1-2';
  s = parseSave(JSON.stringify(s));
  assert.deepEqual(s.levels['1-1'], { done: true, acorns: [true, false, true], bestSeeds: 12, bestTime: 61.5 });
  assert.equal(s.settings.music, false);
  assert.equal(s.settings.graphics, 'pixel');
  assert.equal(s.settings.touch, 'on');
  assert.equal(s.last, '1-2');
});

test('bad values in a save are replaced with defaults', () => {
  const s = parseSave(JSON.stringify({ levels: { '1-1': { done: 'yes', acorns: [1, true], bestTime: -3 } }, settings: { touch: 'sometimes' } }));
  assert.deepEqual(s.levels['1-1'], { done: false, acorns: [false, true, false], bestSeeds: 0, bestTime: null });
  assert.equal(s.settings.touch, 'auto');
  assert.equal(s.settings.graphics, 'illustrated');
});

test('finishing again keeps the best time, the most seeds and every acorn ever found', () => {
  let s = recordFinish(emptySave(), '1-1', { acorns: [true, false, false], seeds: 20, time: 80 });
  s = recordFinish(s, '1-1', { acorns: [false, false, true], seeds: 15, time: 70 });
  assert.deepEqual(s.levels['1-1'].acorns, [true, false, true]);
  assert.equal(s.levels['1-1'].bestSeeds, 20);
  assert.equal(s.levels['1-1'].bestTime, 70);
  assert.equal(acornCount(s), 2);
});

test('levels open one at a time', () => {
  let s = emptySave();
  assert.ok(isUnlocked(s, order, '1-1'));
  assert.ok(!isUnlocked(s, order, '1-2'));
  s = recordFinish(s, '1-1', { acorns: [false, false, false], seeds: 0, time: 30 });
  assert.ok(isUnlocked(s, order, '1-2'));
  assert.ok(!isUnlocked(s, order, '1-3'));
  assert.ok(!isUnlocked(s, order, 'nope'));
});

test('Continue opens the last unfinished level played, or the next new one', () => {
  let s = emptySave();
  assert.equal(continueLevel(s, order), '1-1');
  s = recordFinish(s, '1-1', { acorns: [false, false, false], seeds: 0, time: 30 });
  assert.equal(continueLevel(s, order), '1-2');
  s.last = '1-1';
  assert.equal(continueLevel(s, order), '1-2');
});

test('times read as minutes and seconds', () => {
  assert.equal(formatTime(0), '0:00.0');
  assert.equal(formatTime(59.98), '1:00.0');
  assert.equal(formatTime(65.25), '1:05.3');
});
