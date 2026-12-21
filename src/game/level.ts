import { ROWS, TILE } from './constants.ts';

export type Theme = 'meadow' | 'cave' | 'sky';

export interface LevelDef {
  id: string;
  world: number;
  number: number;
  name: string;
  theme: Theme;
  rows: string[];
}

/** Tile kinds stored in the collision grid. */
export const T = {
  EMPTY: 0,
  SOLID: 1,
  ONEWAY: 2,
  SPIKE_UP: 3,
  SPIKE_DOWN: 4,
  CRUMBLE: 5,
  UPDRAFT: 6,
} as const;

/** Purely decorative tiles drawn behind Moss. */
export const DECO = { NONE: 0, FLOWER: 1, TUFT: 2, CRYSTAL: 3 } as const;

export type ThingKind =
  | 'gate'
  | 'checkpoint'
  | 'seed'
  | 'acorn'
  | 'bloom'
  | 'spring'
  | 'grubble'
  | 'thornback'
  | 'wisp'
  | 'hopper'
  | 'platform';

export interface Thing {
  kind: ThingKind;
  tx: number;
  ty: number;
  /** Moving platforms: travel axis, first direction and the pixel range. */
  axis?: 'x' | 'y';
  dir?: 1 | -1;
  min?: number;
  max?: number;
  /** Acorns are numbered 0 to 2 from left to right. */
  index?: number;
}

export interface ParsedLevel {
  cols: number;
  rows: number;
  tiles: Uint8Array;
  deco: Uint8Array;
  spawn: { tx: number; ty: number };
  things: Thing[];
}

/**
 * Levels are written as side-by-side chunks of text. A chunk lists its rows
 * from the top but is bottom-aligned: missing top rows are empty sky, and
 * short rows are padded with empty tiles on the right.
 */
export function chunk(rows: string[]): string[] {
  if (rows.length > ROWS) throw new Error(`a chunk has ${rows.length} rows, more than ${ROWS}`);
  const width = Math.max(...rows.map((r) => r.length));
  const padded = rows.map((r) => r.padEnd(width, '.'));
  while (padded.length < ROWS) padded.unshift('.'.repeat(width));
  return padded;
}

export function join(chunks: string[][], options: { ceiling?: number } = {}): string[] {
  const rows: string[] = [];
  for (let r = 0; r < ROWS; r++) {
    let row = chunks.map((c) => c[r]).join('');
    if (options.ceiling && r < options.ceiling) row = row.replace(/\./g, '=');
    rows.push(row);
  }
  return rows;
}

const TILE_CHARS: Record<string, number> = {
  '#': T.SOLID,
  '=': T.SOLID,
  '-': T.ONEWAY,
  '^': T.SPIKE_UP,
  v: T.SPIKE_DOWN,
  x: T.CRUMBLE,
  u: T.UPDRAFT,
};

const THING_CHARS: Record<string, ThingKind> = {
  G: 'gate',
  C: 'checkpoint',
  o: 'seed',
  A: 'acorn',
  B: 'bloom',
  S: 'spring',
  b: 'grubble',
  t: 'thornback',
  w: 'wisp',
  h: 'hopper',
};

const DECO_CHARS: Record<string, number> = { '*': DECO.FLOWER, ',': DECO.TUFT, '%': DECO.CRYSTAL };

/** Every character a level may use. `|` is an invisible stop for platforms. */
export const LEVEL_CHARS = new Set([
  '.',
  '|',
  'P',
  'M',
  'N',
  'V',
  'W',
  ...Object.keys(TILE_CHARS),
  ...Object.keys(THING_CHARS),
  ...Object.keys(DECO_CHARS),
]);

export function parseLevel(def: LevelDef): ParsedLevel {
  const rows = def.rows.length;
  const cols = def.rows[0].length;
  if (rows !== ROWS) throw new Error(`${def.id}: ${rows} rows, expected ${ROWS}`);
  const tiles = new Uint8Array(cols * rows);
  const deco = new Uint8Array(cols * rows);
  const stops = new Uint8Array(cols * rows);
  const things: Thing[] = [];
  let spawn: { tx: number; ty: number } | null = null;
  const platformMarks: { tx: number; ty: number; ch: string }[] = [];

  for (let ty = 0; ty < rows; ty++) {
    const line = def.rows[ty];
    if (line.length !== cols) throw new Error(`${def.id}: row ${ty} is ${line.length} wide, expected ${cols}`);
    for (let tx = 0; tx < cols; tx++) {
      const ch = line[tx];
      const i = ty * cols + tx;
      if (!LEVEL_CHARS.has(ch)) throw new Error(`${def.id}: unknown tile "${ch}" at ${tx},${ty}`);
      if (ch in TILE_CHARS) tiles[i] = TILE_CHARS[ch];
      else if (ch in THING_CHARS) things.push({ kind: THING_CHARS[ch], tx, ty });
      else if (ch in DECO_CHARS) deco[i] = DECO_CHARS[ch];
      else if (ch === '|') stops[i] = 1;
      else if (ch === 'P') {
        if (spawn) throw new Error(`${def.id}: more than one start`);
        spawn = { tx, ty };
      } else if (ch === 'M' || ch === 'N' || ch === 'V' || ch === 'W') platformMarks.push({ tx, ty, ch });
    }
  }
  if (!spawn) throw new Error(`${def.id}: no start`);

  const blocked = (tx: number, ty: number) =>
    tx < 0 || tx >= cols || ty < 0 || ty >= rows || stops[ty * cols + tx] === 1 || tiles[ty * cols + tx] === T.SOLID;

  for (const { tx, ty, ch } of platformMarks) {
    const horizontal = ch === 'M' || ch === 'N';
    const dir: 1 | -1 = ch === 'M' || ch === 'W' ? 1 : -1;
    let steps = 0;
    if (horizontal) {
      // The platform is three tiles wide, starting at its mark.
      while (!blocked(dir > 0 ? tx + 3 + steps : tx - 1 - steps, ty)) steps++;
    } else {
      const free = (row: number) => !blocked(tx, row) && !blocked(tx + 1, row) && !blocked(tx + 2, row);
      while (free(ty + dir * (steps + 1))) steps++;
    }
    if (steps === 0) throw new Error(`${def.id}: platform at ${tx},${ty} cannot move`);
    const start = horizontal ? tx * TILE : ty * TILE;
    const end = start + dir * steps * TILE;
    things.push({
      kind: 'platform',
      tx,
      ty,
      axis: horizontal ? 'x' : 'y',
      dir,
      min: Math.min(start, end),
      max: Math.max(start, end),
    });
  }

  // Acorns are numbered left to right, then top to bottom.
  const acorns = things.filter((t) => t.kind === 'acorn').sort((a, b) => a.tx - b.tx || a.ty - b.ty);
  acorns.forEach((a, i) => (a.index = i));

  return { cols, rows, tiles, deco, spawn, things };
}
