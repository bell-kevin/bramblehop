import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHYS, PLAYER_H, TILE } from '../src/game/constants.ts';
import { game, idle, left, right, run } from './helpers.ts';

const flat = ['P.............G.', '################'];
const groundY = 14 * TILE - PLAYER_H;

test('Moss stands on the ground and does not sink into it', () => {
  const g = game(flat);
  run(g, 1);
  assert.equal(g.player.y, groundY);
  assert.ok(g.player.onGround);
});

test('running speeds up to the top speed and stops quickly when let go', () => {
  const g = game(flat);
  run(g, 0.5, right);
  assert.equal(g.player.vx, PHYS.maxRun);
  run(g, 0.2);
  assert.equal(g.player.vx, 0);
  assert.equal(g.player.facing, 1);
  run(g, 0.05, left);
  assert.equal(g.player.facing, -1);
});

test('a held jump goes a little over four tiles high, a tap only about two', () => {
  const high = (hold: number) => {
    const g = game(flat);
    let top = g.player.y;
    run(g, 1.2, (t) => ({ left: false, right: false, jump: t < hold }), (gg) => {
      top = Math.min(top, gg.player.y);
      return false;
    });
    return (groundY - top) / TILE;
  };
  const full = high(1);
  const tap = high(0.02);
  assert.ok(full > 4 && full < 4.6, `full jump ${full}`);
  assert.ok(tap > 1.5 && tap < 2.5, `tap ${tap}`);
});

test('a jump pressed just before landing still happens', () => {
  const g = game(flat);
  run(g, 0.05, { left: false, right: false, jump: true });
  run(g, 0.3);
  // Falling now; press jump a few frames before touching down.
  let jumped = false;
  run(g, 1, (t) => ({ left: false, right: false, jump: g.player.y > groundY - 6 || t > 0.5 }), (gg) => {
    if (gg.events.some((e) => e.type === 'jump')) jumped = true;
    return jumped;
  });
  assert.ok(jumped);
});

test('Moss can still jump for a moment after running off a ledge', () => {
  const g = game(['P...G', '##...', '##...']);
  let jumpedInAir = false;
  let leftGroundAt = -1;
  run(g, 1, (t) => {
    if (!g.player.onGround && leftGroundAt < 0) leftGroundAt = t;
    const press = leftGroundAt >= 0 && t - leftGroundAt > 0.04;
    return { left: false, right: true, jump: press };
  }, (gg) => {
    if (gg.events.some((e) => e.type === 'jump')) jumpedInAir = true;
    return jumpedInAir;
  });
  assert.ok(jumpedInAir);
});

test('walls stop Moss', () => {
  const g = game(['P...=......G', '############']);
  run(g, 2, right);
  assert.equal(g.player.x + g.player.w, 4 * TILE);
});

test('one-way clouds can be jumped up through and stood on', () => {
  const g = game(['....', '..', '----', '....', 'P..G', '####']);
  run(g, 1, { left: false, right: false, jump: true }, (gg) => gg.player.onGround && gg.player.y < groundY);
  assert.equal(g.player.y, 11 * TILE - PLAYER_H);
});

test('thorns hurt when landed on but are safe to brush past from the side', () => {
  const g = game(['P.......G', '##^######']);
  const events = run(g, 1.5, right);
  assert.ok(events.includes('tumble'));
  const side = game(['P..^....G', '#########']);
  run(side, 1.5, right);
  assert.equal(side.tumbles, 0);
  assert.equal(side.player.x + side.player.w, 3 * TILE);
});

test('a spring launches Moss far higher than a jump', () => {
  const g = game(['PS..G', '#####']);
  let top = g.player.y;
  const events = run(g, 1.5, (t) => ({ left: false, right: t < 0.15, jump: false }), (gg) => {
    top = Math.min(top, gg.player.y);
    return false;
  });
  assert.ok(events.includes('spring'));
  assert.ok((groundY - top) / TILE > 7, `rose ${(groundY - top) / TILE} tiles`);
});

test('an updraft lifts Moss and catches him when he falls into it', () => {
  const g = game(['.....', '.....', '..uu.', 'P.uuG', '##uu#', '##uu#']);
  let top = g.player.y;
  run(g, 3, (t) => ({ left: false, right: t < 0.4, jump: false }), (gg) => {
    top = Math.min(top, gg.player.y);
    return false;
  });
  assert.equal(g.tumbles, 0);
  assert.ok(top < 11 * TILE, 'lifted above the start');
});

test('with the bloom, holding jump glides down slowly', () => {
  const g = game(['...', '...', '...', '...', 'P.G', '...', '...', '...', '...', '...', '...', '...', '...']);
  g.player.bloom = true;
  run(g, 0.6, { left: false, right: false, jump: true });
  assert.ok(g.player.gliding);
  assert.equal(g.player.vy, PHYS.glideFall);
});

test('crumbling stone falls away after Moss stands on it, then comes back', () => {
  const g = game(['P.....', 'xx...G', '......', '######']);
  const events = run(g, 1);
  assert.ok(events.includes('crumble'));
  // Moss dropped to the floor below; the stone returns once he is clear of it.
  assert.equal(g.player.y, groundY);
  assert.ok(g.world.crumble[12 * g.world.cols] < 0);
  run(g, 3);
  assert.equal(g.world.crumble[12 * g.world.cols], 0);
  assert.equal(g.tumbles, 0);
});

test('crumbled stone is restored when Moss tumbles', () => {
  const g = game(['P...', 'xx.G', '....', '....']);
  run(g, 1, idle, (gg) => gg.tumbles > 0);
  assert.equal(g.tumbles, 1);
  run(g, PHYS.deathTime + 0.02);
  // Solid again (Moss is standing on it, so it may already be shaking).
  assert.ok(g.world.crumble[12 * g.world.cols] >= 0);
  assert.equal(g.status, 'playing');
});

test('a moving platform carries Moss along', () => {
  const g = game(['..........', '..P.......', 'M.......|.', '..........', '..........', '........G.', '##########']);
  run(g, 0.5);
  assert.equal(g.player.ride, 0);
  const x0 = g.player.x;
  run(g, 0.8);
  assert.ok(g.player.x > x0 + 10, `moved ${g.player.x - x0}`);
  assert.equal(g.player.ride, 0);
});
