import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step } from '../src/game/game.ts';
import { STEP } from '../src/game/constants.ts';
import { LEVELS } from '../src/game/levels.ts';

// Deterministic playthroughs found by searching sequences of ordinary controls.
// Unlike the geometric reachability check, these use the live enemies, moving
// platforms, and crumble timers. Each input lasts the given number of ticks.
// r/l/s = right/left/still. Upper case holds jump at the same time.
const routes: Record<string, [number, string]> = {
  '1-1': [18, 'rrrrrrrrrrrrrrrrrrrrrRRrrRRrRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrRRrRRRRRRrRRrRRRrRrrrRrRrRRrRRRRRRRRRRRRrRRRrRRrRRRRRRRRR'],
  '1-2': [18, 'rrrrRrrrrrrrrrRRrrrrrRRrrrrrrrrrrrrrrrrRrrrrrrrrrRrrrrrrrrrrrrrrrrrrrrrrrrrrrrRRrrrrrrrrrrrrrrrrrrrrrrrrrrRRrrrrrrrRRrrrrrrrrrrrR'],
  '1-3': [20, 'sssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssrrrrrrrrrrrrrrrRRSlrrllsrsrssSssrsSsssssslrsrrRllrrRrRRRRRRRrRRrrrrrRrRRRRRRRRRRRRRRRRRRRRRrRRrRRRrRRRrRRLLsSSSSsSSSSsSSSSsSSsSLLSSsSSsLSSSSSSSSSSrRRRrRRrRRRRRRrRrRrRRRRRRRRRRRRRRRR'],
  '2-1': [18, 'rrrrrrrrrrrrrrrRRrRRRRRRRRRRRRRRRRRRrRrrrRrrrRrRrRRrRRRRRRRRRRRRRRRRRRRRRrRrrRrRRRRRRRrrrrrrRRrrrrrRRrrrrrrrRRrrrrrrrR'],
  '2-2': [20, 'sssssssssssssssssssssssssssssrrrrrrrrrrrrrRRrssssssssssssssssslrrRrRSRSSSLLRLSRLRSLRRSLRRrRrRRRRRRRRRRRRRRRRRRRRRRRrRrRRRRrRrRRRRRRRRrRrRrRRrrrrrrrrrrrR'],
  '2-3': [18, 'rrrrrrrrrrrrrrrrrrrrrrrrrrRRRRRRRRRRRRRRRRRRRRRRRRRRRRRrRRRRRrRRrRRrRRRRRRrRrRRRRRRRrRRrRRrRRrRRRRRRR'],
  '3-1': [18, 'rrrrrrrrrrrrrrRrrrrrRrrrrRrrrrrRrRRRRRrRRrrRrrrrrrrrRRRRRRRRRRRRRRRRRRRRRRRRrRrrrrrrRRrrRLSsRSsSrRrRRRRRrRrRRRRRRRRRRRRRRRRRRRRR'],
  '3-2': [20, 'rrrrrrrrrRRRRRrrrrRRRRRRrrrRrRRRRRRRRRRRRRRRRRRrRrsrrsssRRrrrrrrRRRRRrRRrRRrrRRrRRRRRrrRrRrRrRRrRrRRRRRRRRRRRR'],
  '3-3': [20, 'rrrrrrrrrRrrrRrrrRrrrRrrrRrRRRRRRRRRRRRRRRRRRRRRRRRRRrRrRRRRRRRRRRrRrLSSSrRRrRlRSSSSSSSSSSSSSSSSSSSSSSSSSSSSrRRRRRLRRSSSSSSLRSSSLSSLRSRSSSSrRRRRrRRRRRRRrRRRRRRRRRR'],
};

for (const level of LEVELS) {
  test(level.id + ' can be completed from spawn using only controls', () => {
    const game = createGame(level);
    const [ticks, script] = routes[level.id];
    for (const token of script) {
      const dir = token.toLowerCase();
      const input = { left: dir === 'l', right: dir === 'r', jump: token !== dir };
      for (let i = 0; i < ticks; i++) step(game, input, STEP);
    }
    assert.equal(game.status, 'complete');
    assert.equal(game.tumbles, 0);
  });
}
