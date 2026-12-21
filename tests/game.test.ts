import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHYS, TILE } from '../src/game/constants.ts';
import { resultOf } from '../src/game/game.ts';
import { game, idle, right, run } from './helpers.ts';

test('glowseeds and acorns are collected and counted', () => {
  const g = game(['PoooA.A.A.G', '###########']);
  run(g, 3, right, (gg) => gg.status === 'complete');
  assert.equal(g.seeds, 3);
  assert.equal(g.seedsTotal, 3);
  assert.deepEqual(g.acorns, [true, true, true]);
  assert.equal(g.status, 'complete');
  const r = resultOf(g);
  assert.equal(r.seeds, 3);
  assert.ok(r.time > 0.5);
});

test('stomping a grubble defeats it and bounces Moss up', () => {
  const g = game(['.P..', '....', '....', '.b.G', '####']);
  g.enemies[0].dir = 1;
  const events = run(g, 0.6, idle, (gg) => gg.enemies[0].state !== 'alive');
  assert.ok(events.includes('stomp'));
  assert.equal(g.enemies[0].state, 'squashed');
  assert.ok(g.player.vy < 0);
  assert.equal(g.tumbles, 0);
});

test('walking into a grubble sends Moss back to the start', () => {
  const g = game(['P..b....G', '#########']);
  const events = run(g, 3, right, (gg) => gg.tumbles > 0);
  assert.ok(events.includes('tumble'));
  run(g, PHYS.deathTime + 0.1);
  assert.equal(g.status, 'playing');
  assert.equal(g.player.x, 0 * TILE + 3);
});

test('a thornback cannot be stomped', () => {
  const g = game(['.P..', '....', '....', '.t.G', '####']);
  const events = run(g, 0.6, idle, (gg) => gg.tumbles > 0);
  assert.ok(events.includes('tumble'));
  assert.equal(g.enemies[0].state, 'alive');
});

test('the bloom absorbs one hit and is lost', () => {
  const g = game(['PB..b.......G', '#############']);
  const events = run(g, 1.5, right, (gg) => gg.events.some((e) => e.type === 'shrink'));
  assert.ok(events.includes('bloom'));
  assert.ok(events.includes('shrink'));
  assert.equal(g.player.bloom, false);
  assert.equal(g.tumbles, 0);
  assert.ok(g.player.invuln > 0);
});

test('lanterns move the respawn point; seeds stay collected after a tumble', () => {
  const g = game(['P.o.C.....b..G', '##############']);
  const events = run(g, 4, right, (gg) => gg.tumbles > 0);
  assert.ok(events.includes('checkpoint'));
  assert.equal(g.seeds, 1);
  run(g, PHYS.deathTime + 0.1);
  assert.equal(g.player.x, 4 * TILE + 3);
  assert.equal(g.seeds, 1);
  // The grubble is back where it started.
  assert.equal(g.enemies[0].state, 'alive');
});

test('falling into a pit is a tumble', () => {
  const g = game(['P......G', '###..###']);
  run(g, 3, right, (gg) => gg.tumbles > 0);
  assert.equal(g.tumbles, 1);
});

test('walkers turn around at ledges instead of walking off', () => {
  const g = game(['P........G', '##........', '##........', '....b.....', '...###....', '..........']);
  const e = g.enemies[0];
  e.active = true;
  run(g, 6);
  assert.equal(e.state, 'alive');
  assert.ok(e.x >= 3 * TILE && e.x + e.w <= 6 * TILE);
});

test('enemies far ahead stay asleep until Moss comes near', () => {
  const row = 'P' + '.'.repeat(40) + 'b.G';
  const g = game([row, '#'.repeat(row.length)]);
  run(g, 0.5);
  assert.equal(g.enemies[0].active, false);
  assert.equal(g.enemies[0].x, g.enemies[0].baseX);
});

test('the clock stops when the level is finished', () => {
  const g = game(['P.G', '###']);
  run(g, 2, right);
  assert.equal(g.status, 'complete');
  const t = g.time;
  run(g, 1);
  assert.equal(g.time, t);
});
