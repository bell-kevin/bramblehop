/*
 * A level checker used by the tests. It explores where Moss can get to with
 * the real movement code, trying many runs and jumps from every place he can
 * stand, and reports which acorns, seeds and the moongate are within reach.
 * Enemies are left out, crumbling stone is treated as solid, and each moving
 * platform is treated as a bridge along its whole path.
 */
import { PLATFORM_W, PLAYER_H, PLAYER_W, STEP, TILE } from './constants.ts';
import { parseLevel, T, type LevelDef } from './level.ts';
import { makePlayer, overlaps, stepPlayer, type Box, type Input, type World } from './physics.ts';

export interface Reach {
  gate: boolean;
  acorns: boolean[];
  seeds: boolean[];
  /** Places Moss can stand, as "column,row". */
  standing: Set<string>;
}

interface Macro {
  dir: -1 | 0 | 1;
  runup: number;
  hold: number;
  /** 0 keep the direction, 1 let go at the top of the jump, 2 go straight up first then steer. */
  air: 0 | 1 | 2;
  steer: -1 | 1;
}

function macros(): Macro[] {
  const list: Macro[] = [];
  for (const dir of [-1, 1] as const) {
    for (const runup of [0, 10, 30]) {
      list.push({ dir, runup, hold: 0, air: 0, steer: dir });
      for (const hold of [3, 12, 24, 60]) for (const air of [0, 1, 2] as const) list.push({ dir, runup, hold, air, steer: dir });
    }
  }
  for (const hold of [12, 60]) for (const steer of [-1, 1] as const) list.push({ dir: 0, runup: 0, hold, air: 2, steer });
  return list;
}

export function checkReach(def: LevelDef): Reach {
  const level = parseLevel(def);
  const tiles = level.tiles.slice();
  for (let i = 0; i < tiles.length; i++) if (tiles[i] === T.CRUMBLE) tiles[i] = T.SOLID;
  for (const t of level.things) {
    if (t.kind !== 'platform') continue;
    if (t.axis === 'x') {
      for (let c = Math.floor(t.min! / TILE); c < Math.ceil((t.max! + PLATFORM_W) / TILE); c++) {
        const i = t.ty * level.cols + c;
        if (tiles[i] === T.EMPTY) tiles[i] = T.ONEWAY;
      }
    } else {
      for (let r = Math.floor(t.min! / TILE); r <= Math.floor(t.max! / TILE); r++) {
        for (let c = t.tx; c < t.tx + 3; c++) {
          const i = r * level.cols + c;
          if (tiles[i] === T.EMPTY) tiles[i] = T.ONEWAY;
        }
      }
    }
  }
  const world: World = {
    cols: level.cols,
    rows: level.rows,
    tiles,
    crumble: new Float32Array(tiles.length),
    platforms: [],
    springs: level.things.filter((t) => t.kind === 'spring').map((t) => ({ x: t.tx * TILE, y: t.ty * TILE, squash: 0 })),
  };

  const box = (tx: number, ty: number, size: number): Box => ({
    x: tx * TILE + (TILE - size) / 2,
    y: ty * TILE + (TILE - size) / 2,
    w: size,
    h: size,
  });
  const gateThing = level.things.find((t) => t.kind === 'gate')!;
  const gate: Box = { x: gateThing.tx * TILE + 4, y: (gateThing.ty - 1) * TILE + 4, w: 8, h: 2 * TILE - 4 };
  const acornBoxes = level.things
    .filter((t) => t.kind === 'acorn')
    .sort((a, b) => a.index! - b.index!)
    .map((t) => box(t.tx, t.ty, 12));
  const seedBoxes = level.things.filter((t) => t.kind === 'seed').map((t) => box(t.tx, t.ty, 8));

  const result: Reach = {
    gate: false,
    acorns: acornBoxes.map(() => false),
    seeds: seedBoxes.map(() => false),
    standing: new Set(),
  };
  const touch = (p: Box) => {
    if (!result.gate && overlaps(p, gate)) result.gate = true;
    acornBoxes.forEach((b, i) => {
      if (!result.acorns[i] && overlaps(p, b)) result.acorns[i] = true;
    });
    seedBoxes.forEach((b, i) => {
      if (!result.seeds[i] && overlaps(p, b)) result.seeds[i] = true;
    });
  };

  const queue: [number, number][] = [[level.spawn.tx, level.spawn.ty]];
  result.standing.add(`${level.spawn.tx},${level.spawn.ty}`);
  const all = macros();
  const deathLine = world.rows * TILE + TILE;

  while (queue.length) {
    const [tx, ty] = queue.shift()!;
    for (const m of all) {
      const p = makePlayer(tx * TILE + (TILE - PLAYER_W) / 2, (ty + 1) * TILE - PLAYER_H);
      let airborne = false;
      let peaked = false;
      let airFrames = 0;
      let alive = true;
      for (let f = 0; f < 480; f++) {
        let dir: number = m.dir;
        const jumping = m.hold > 0 && f >= m.runup && f < m.runup + m.hold;
        if (m.hold === 0 && f >= m.runup) dir = 0;
        if (airborne) {
          airFrames++;
          if (m.air === 1 && peaked) dir = 0;
          if (m.air === 2) dir = airFrames < 14 ? 0 : m.steer;
        }
        const input: Input = { left: dir < 0, right: dir > 0, jump: jumping };
        const res = stepPlayer(world, p, input, STEP);
        touch(p);
        if (res.hurt || p.y > deathLine) {
          alive = false;
          break;
        }
        if (!p.onGround) airborne = true;
        if (airborne && p.vy >= 0) peaked = true;
        const done = m.hold === 0 ? f >= m.runup && p.onGround && p.vx === 0 : airborne && p.onGround && f > m.runup;
        if (done) break;
      }
      if (!alive || !p.onGround) continue;
      const key = `${Math.floor((p.x + p.w / 2) / TILE)},${Math.floor((p.y + p.h - 1) / TILE)}`;
      if (!result.standing.has(key)) {
        result.standing.add(key);
        const [kx, ky] = key.split(',').map(Number);
        queue.push([kx, ky]);
      }
    }
  }
  return result;
}
