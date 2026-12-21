import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP } from '../src/game/constants.ts';
import { createGame, resultOf, step } from '../src/game/game.ts';
import { LEVELS } from '../src/game/levels.ts';
import { continueLevel, emptySave, isUnlocked, parseSave, recordFinish } from '../src/game/save.ts';

// Short input replays verify real play, including enemies, moving platforms,
// timing and crumbling blocks that the static reachability check simplifies.
// Each character lasts 0.2 seconds. A dash waits for a platform.
// l/r = run, j = run right + jump, h = run right + short hop, u = jump in place.
const trails: Record<string, string> = {
  '1-1':
    'rrjjrrrjhrjjhhrjjrjjrhrjhrjjrjjrjhjjrjrjjjrrjhrjhrjhrhhjjjjrrrjhjjj-jrhhhrjjhjrjhrjjjrjhrjjr',
  '1-2':
    'rrjjrrjjjhrjhrjjjrjhrjhrjjjrjjhrjhrjhrjhhrjhrjhrjhrjjjrjjjhjjrjrrhjjrhrhjrrjjjjjjjjjrhjhrjjjhrjjr',
  '1-3':
    '---------------------------------------------------rrrjrjjrjjrjhj-ujuuuuuuuuuuuulrlr-----rjjrrjrjjj-jjrrrjjrrrrrrrrrrrrrrrrjrhrjjhjr-jljljlujluujljljlrlujluuuuuuuuu-uujluhlrjjrrjrjjrjjrhhrjhrjrrjjjrjjr',
  '2-1':
    'rrjjrjrjhrhhhjrhhhhrhjhrhhjjrjrrjrhrhrhrjhrrjhrjjrjjrjjhjhjjrrrjjjjhrjhrjjjhrjjrrjjjhhr',
  '2-2':
    '------------------------rrrrrrrrrrjuurr----------------hjjjuuuuuuuuuuuuuuuulrrjrrrrrrrrrrrrrrrrrrrrhhjjhjhrrrrrrrjhrrjhjjrjjrrrr',
  '2-3':
    'rjrjjjrjjrjjrjjhhjjrrrrhrjhrrhhjhrhhjhrjjrjjrrrjrhhjjjrjhjrrrrhhjhrjjrjrrrhr',
  '3-1':
    'rrjhrjrhrjjjrjrjjrjjrjjrjjjrrjjrjrjjjrjjrrrrhhjhrjhrjhrjhrjhhhjjrrjul-rjhjrrrjrrjjrjjrjrjjrjhrr',
  '3-2':
    'rrjrjjjrjjrjjrrjjrjjhhhjjjrrrhhjhrjhrjhrujurjjrrhhjjjrjrrrjjrrjrjhhhjjrhjhrjjrrrjrjjrrjjrr',
  '3-3':
    '----------------rrrrjjrjjrrjrjjrrrhhhjjrrrrrrrrrjjrjjrrrrrrrjhrrjrjjjr-jhrjjuuuuuuuuuuuu-jllrrjhjjuuuuuuuuuuuuuuu-jlrjjr-jhrrrrrjjrjhrrrr',
};

test('all nine trails can be completed in order using only player inputs', () => {
  const order = LEVELS.map((l) => l.id);
  let save = emptySave();
  for (const level of LEVELS) {
    assert.equal(continueLevel(save, order), level.id);
    assert.ok(isUnlocked(save, order, level.id));
    const g = createGame(level);
    for (const key of trails[level.id]) {
      for (let tick = 0; tick < 24; tick++) {
        const input = {
          left: key === 'l',
          right: key === 'r' || key === 'j' || key === 'h',
          jump: key === 'u' || key === 'j' || (key === 'h' && tick < 8),
        };
        step(g, input, STEP);
      }
    }
    assert.equal(g.status, 'complete', level.name);
    assert.equal(g.tumbles, 0, level.name);
    save.last = level.id;
    save = parseSave(JSON.stringify(recordFinish(save, level.id, resultOf(g))));
  }
  assert.equal(Object.keys(save.levels).length, 9);
});
