import { chunk, join, type LevelDef } from '../src/game/level.ts';
import { createGame, step, type Game } from '../src/game/game.ts';
import { STEP } from '../src/game/constants.ts';
import type { Input } from '../src/game/physics.ts';

/** A small test level built from bottom-aligned rows. */
export function testLevel(rows: string[], theme: LevelDef['theme'] = 'meadow'): LevelDef {
  return { id: 'test', world: 1, number: 1, name: 'Test', theme, rows: join([chunk(rows)]) };
}

export function game(rows: string[]): Game {
  return createGame(testLevel(rows));
}

export const idle: Input = { left: false, right: false, jump: false };

/** Runs the game for a number of seconds with fixed input, or until stop returns true. */
export function run(g: Game, seconds: number, input: Input | ((t: number) => Input) = idle, stop?: (g: Game) => boolean): string[] {
  const events: string[] = [];
  const frames = Math.round(seconds / STEP);
  for (let f = 0; f < frames; f++) {
    step(g, typeof input === 'function' ? input(f * STEP) : input, STEP);
    for (const e of g.events) events.push(e.type);
    if (stop?.(g)) break;
  }
  return events;
}

export const right: Input = { left: false, right: true, jump: false };
export const left: Input = { left: true, right: false, jump: false };
