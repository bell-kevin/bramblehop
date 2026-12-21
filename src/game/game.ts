import { CRUMBLE_DELAY, CRUMBLE_RETURN, PHYS, PLAYER_H, PLAYER_W, TILE, WAKE_DISTANCE } from './constants.ts';
import { parseLevel, T, type LevelDef, type ParsedLevel } from './level.ts';
import {
  makePlayer,
  moveX,
  moveY,
  overlaps,
  stepPlatforms,
  stepPlayer,
  tileAt,
  type Box,
  type Input,
  type MovingPlatform,
  type Player,
  type Spring,
  type World,
} from './physics.ts';

export type EnemyKind = 'grubble' | 'thornback' | 'wisp' | 'hopper';

export interface Enemy extends Box {
  id: number;
  kind: EnemyKind;
  vx: number;
  vy: number;
  dir: 1 | -1;
  onGround: boolean;
  active: boolean;
  state: 'alive' | 'squashed' | 'gone';
  timer: number;
  baseX: number;
  baseY: number;
  t: number;
}

export interface Pickup extends Box {
  kind: 'seed' | 'acorn' | 'bloom';
  taken: boolean;
  index: number;
}

export interface Checkpoint extends Box {
  lit: boolean;
  spawnX: number;
  spawnY: number;
}

export type GameEventType =
  | 'jump'
  | 'land'
  | 'seed'
  | 'acorn'
  | 'bloom'
  | 'stomp'
  | 'spring'
  | 'shrink'
  | 'tumble'
  | 'respawn'
  | 'checkpoint'
  | 'crumble'
  | 'goal';

export interface GameEvent {
  type: GameEventType;
  x: number;
  y: number;
}

export interface Game {
  def: LevelDef;
  level: ParsedLevel;
  world: World;
  player: Player;
  enemies: Enemy[];
  pickups: Pickup[];
  checkpoints: Checkpoint[];
  gate: Box;
  respawnAt: { x: number; y: number };
  status: 'playing' | 'tumbling' | 'complete';
  /** Seconds since the status last changed. */
  statusTime: number;
  time: number;
  seeds: number;
  seedsTotal: number;
  acorns: boolean[];
  tumbles: number;
  events: GameEvent[];
}

const ENEMY_SIZE: Record<EnemyKind, [number, number]> = {
  grubble: [14, 11],
  thornback: [14, 12],
  wisp: [12, 10],
  hopper: [12, 12],
};

const ENEMY_SPEED: Record<EnemyKind, number> = { grubble: 30, thornback: 22, wisp: 0, hopper: 0 };

function makeEnemies(level: ParsedLevel): Enemy[] {
  let id = 0;
  return level.things
    .filter((t) => t.kind === 'grubble' || t.kind === 'thornback' || t.kind === 'wisp' || t.kind === 'hopper')
    .map((t) => {
      const kind = t.kind as EnemyKind;
      const [w, h] = ENEMY_SIZE[kind];
      const x = t.tx * TILE + (TILE - w) / 2;
      const y = kind === 'wisp' ? t.ty * TILE + (TILE - h) / 2 : (t.ty + 1) * TILE - h;
      return {
        id: id++,
        kind,
        x,
        y,
        w,
        h,
        vx: 0,
        vy: 0,
        dir: -1 as const,
        onGround: false,
        active: false,
        state: 'alive' as const,
        timer: kind === 'hopper' ? 0.8 : 0,
        baseX: x,
        baseY: y,
        t: 0,
      };
    });
}

function makePlatforms(level: ParsedLevel): MovingPlatform[] {
  return level.things
    .filter((t) => t.kind === 'platform')
    .map((t, id) => {
      const x = t.tx * TILE;
      const y = t.ty * TILE;
      return {
        id,
        axis: t.axis!,
        x,
        y,
        min: t.min!,
        max: t.max!,
        dir: t.dir!,
        pause: 0.3,
        dx: 0,
        dy: 0,
        start: { x, y, dir: t.dir! },
      };
    });
}

function makeSprings(level: ParsedLevel): Spring[] {
  return level.things.filter((t) => t.kind === 'spring').map((t) => ({ x: t.tx * TILE, y: t.ty * TILE, squash: 0 }));
}

const PICKUP_SIZE = { seed: 8, acorn: 12, bloom: 12 } as const;

export function spawnPoint(tx: number, ty: number): { x: number; y: number } {
  return { x: tx * TILE + (TILE - PLAYER_W) / 2, y: (ty + 1) * TILE - PLAYER_H };
}

export function createGame(def: LevelDef): Game {
  const level = parseLevel(def);
  const world: World = {
    cols: level.cols,
    rows: level.rows,
    tiles: level.tiles,
    crumble: new Float32Array(level.cols * level.rows),
    platforms: makePlatforms(level),
    springs: makeSprings(level),
  };
  const pickups: Pickup[] = level.things
    .filter((t) => t.kind === 'seed' || t.kind === 'acorn' || t.kind === 'bloom')
    .map((t) => {
      const kind = t.kind as Pickup['kind'];
      const size = PICKUP_SIZE[kind];
      return {
        kind,
        x: t.tx * TILE + (TILE - size) / 2,
        y: t.ty * TILE + (TILE - size) / 2,
        w: size,
        h: size,
        taken: false,
        index: t.index ?? 0,
      };
    });
  const checkpoints: Checkpoint[] = level.things
    .filter((t) => t.kind === 'checkpoint')
    .map((t) => {
      const s = spawnPoint(t.tx, t.ty);
      return { x: t.tx * TILE + 3, y: (t.ty - 1) * TILE, w: 10, h: 2 * TILE, lit: false, spawnX: s.x, spawnY: s.y };
    });
  const gates = level.things.filter((t) => t.kind === 'gate');
  if (gates.length !== 1) throw new Error(`${def.id}: needs exactly one gate`);
  const g = gates[0];
  const start = spawnPoint(level.spawn.tx, level.spawn.ty);
  return {
    def,
    level,
    world,
    player: makePlayer(start.x, start.y),
    enemies: makeEnemies(level),
    pickups,
    checkpoints,
    gate: { x: g.tx * TILE + 4, y: (g.ty - 1) * TILE + 4, w: 8, h: 2 * TILE - 4 },
    respawnAt: start,
    status: 'playing',
    statusTime: 0,
    time: 0,
    seeds: 0,
    seedsTotal: pickups.filter((p) => p.kind === 'seed').length,
    acorns: [false, false, false],
    tumbles: 0,
    events: [],
  };
}

function emit(g: Game, type: GameEventType, x = g.player.x + g.player.w / 2, y = g.player.y + g.player.h / 2) {
  g.events.push({ type, x, y });
}

/** Moss takes a hit: the bloom absorbs one, otherwise he tumbles back to the last lantern. */
export function hurt(g: Game): void {
  const p = g.player;
  if (g.status !== 'playing' || p.invuln > 0) return;
  if (p.bloom) {
    p.bloom = false;
    p.invuln = PHYS.hurtInvuln;
    p.vy = -PHYS.hurtHop;
    p.onGround = false;
    p.ride = -1;
    emit(g, 'shrink');
    return;
  }
  tumble(g);
}

function tumble(g: Game): void {
  g.status = 'tumbling';
  g.statusTime = 0;
  g.tumbles++;
  g.player.vy = -300;
  g.player.vx = 0;
  emit(g, 'tumble');
}

/** Puts Moss back at the last lit lantern and resets enemies and moving parts. Seeds and acorns stay collected. */
export function respawn(g: Game): void {
  const { x, y } = g.respawnAt;
  const p = makePlayer(x, y);
  p.invuln = PHYS.respawnInvuln;
  p.facing = 1;
  g.player = p;
  g.enemies = makeEnemies(g.level);
  g.world.platforms = makePlatforms(g.level);
  g.world.crumble.fill(0);
  for (const pk of g.pickups) if (pk.kind === 'bloom') pk.taken = false;
  g.status = 'playing';
  g.statusTime = 0;
  emit(g, 'respawn');
}

function standable(w: World, tx: number, ty: number): boolean {
  const t = tileAt(w, tx, ty);
  return t === T.SOLID || t === T.ONEWAY || (t === T.CRUMBLE && w.crumble[ty * w.cols + tx] >= 0);
}

function stepEnemy(g: Game, e: Enemy, dt: number): void {
  const p = g.player;
  if (e.state === 'squashed') {
    e.timer -= dt;
    if (e.timer <= 0) e.state = 'gone';
    return;
  }
  if (!e.active) {
    if (Math.abs(e.x - p.x) < WAKE_DISTANCE) e.active = true;
    else return;
  }
  const w = g.world;
  e.t += dt;
  if (e.kind === 'wisp') {
    const x = e.baseX + Math.sin(e.t * 1.3) * 2.5 * TILE;
    e.dir = x >= e.x ? 1 : -1;
    e.x = x;
    e.y = e.baseY + Math.sin(e.t * 2.6) * 3;
    return;
  }
  if (e.kind === 'hopper') {
    if (e.onGround) {
      e.vx = 0;
      e.timer -= dt;
      if (e.timer <= 0) {
        e.dir = p.x + p.w / 2 < e.x + e.w / 2 ? -1 : 1;
        e.vy = -300;
        e.vx = 48 * e.dir;
        e.timer = 1.1;
        e.onGround = false;
      }
    }
  } else {
    e.vx = ENEMY_SPEED[e.kind] * e.dir;
  }
  e.vy = Math.min(e.vy + PHYS.gravity * dt, PHYS.maxFall);
  if (moveX(w, e, e.vx * dt)) {
    e.dir = -e.dir as 1 | -1;
    if (e.kind === 'hopper') e.vx = 0;
  }
  const hit = moveY(w, e, e.vy * dt, false);
  e.onGround = hit.hit === 'down';
  if (hit.hit) e.vy = 0;
  // Walkers turn around at ledges and thorns instead of stepping off.
  if (e.onGround && e.kind !== 'hopper') {
    const aheadX = e.dir > 0 ? e.x + e.w + 1 : e.x - 1;
    const tx = Math.floor(aheadX / TILE);
    const below = Math.floor((e.y + e.h + 1) / TILE);
    if (!standable(w, tx, below)) e.dir = -e.dir as 1 | -1;
  }
  if (e.y > w.rows * TILE + 2 * TILE) e.state = 'gone';
}

function interact(g: Game, prevBottom: number): void {
  const p = g.player;
  for (const e of g.enemies) {
    if (e.state !== 'alive' || !overlaps(p, e)) continue;
    const fromAbove = p.vy > 0 && prevBottom <= e.y + 6;
    if (fromAbove && e.kind !== 'thornback') {
      e.state = 'squashed';
      e.timer = 0.4;
      p.vy = -(p.jumpWasDown ? PHYS.stompBounceHold : PHYS.stompBounce);
      p.boosted = p.jumpWasDown;
      p.onGround = false;
      p.ride = -1;
      emit(g, 'stomp', e.x + e.w / 2, e.y);
    } else {
      hurt(g);
      if (g.status !== 'playing') return;
    }
  }
  for (const pk of g.pickups) {
    if (pk.taken || !overlaps(p, pk)) continue;
    pk.taken = true;
    if (pk.kind === 'seed') {
      g.seeds++;
      emit(g, 'seed', pk.x + pk.w / 2, pk.y + pk.h / 2);
    } else if (pk.kind === 'acorn') {
      g.acorns[pk.index] = true;
      emit(g, 'acorn', pk.x + pk.w / 2, pk.y + pk.h / 2);
    } else {
      p.bloom = true;
      emit(g, 'bloom');
    }
  }
  for (const c of g.checkpoints) {
    if (c.lit || !overlaps(p, c)) continue;
    for (const other of g.checkpoints) other.lit = false;
    c.lit = true;
    g.respawnAt = { x: c.spawnX, y: c.spawnY };
    emit(g, 'checkpoint', c.x + c.w / 2, c.y);
  }
  if (overlaps(p, g.gate)) {
    g.status = 'complete';
    g.statusTime = 0;
    emit(g, 'goal');
  }
}

function stepCrumbles(g: Game, dt: number): void {
  const { crumble, cols } = g.world;
  for (let i = 0; i < crumble.length; i++) {
    const c = crumble[i];
    if (c > 0) {
      crumble[i] = c - dt;
      if (crumble[i] <= 0) {
        crumble[i] = -CRUMBLE_RETURN;
        emit(g, 'crumble', (i % cols) * TILE + TILE / 2, Math.floor(i / cols) * TILE + TILE / 2);
      }
    } else if (c < 0) {
      const next = c + dt;
      if (next < 0) {
        crumble[i] = next;
        continue;
      }
      // Come back only once Moss is out of the way.
      const box = { x: (i % cols) * TILE, y: Math.floor(i / cols) * TILE, w: TILE, h: TILE };
      crumble[i] = overlaps(box, g.player) ? -0.1 : 0;
    }
  }
}

/** Advances the game by one fixed step. */
export function step(g: Game, input: Input, dt: number): void {
  g.events.length = 0;
  g.statusTime += dt;
  for (const s of g.world.springs) s.squash = Math.max(0, s.squash - dt);
  const p = g.player;

  if (g.status === 'tumbling') {
    p.vy = Math.min(p.vy + PHYS.gravity * 0.6 * dt, PHYS.maxFall);
    p.y += p.vy * dt;
    if (g.statusTime >= PHYS.deathTime) respawn(g);
    return;
  }
  if (g.status === 'complete') {
    p.vx = 0;
    return;
  }

  g.time += dt;
  stepPlatforms(g.world, dt);
  const prevBottom = p.y + p.h;
  const res = stepPlayer(g.world, p, input, dt);
  if (res.jumped) emit(g, 'jump');
  if (res.landed) emit(g, 'land');
  if (res.sprung) emit(g, 'spring');

  // Standing on crumbling stone starts it shaking.
  if (res.standRow >= 0) {
    for (let c = res.standC0; c <= res.standC1; c++) {
      const i = res.standRow * g.world.cols + c;
      if (tileAt(g.world, c, res.standRow) === T.CRUMBLE && g.world.crumble[i] === 0) g.world.crumble[i] = CRUMBLE_DELAY;
    }
  }
  stepCrumbles(g, dt);

  if (res.hurt) {
    hurt(g);
    if (g.status !== 'playing') return;
  }
  if (p.y > g.world.rows * TILE + TILE) {
    tumble(g);
    return;
  }
  for (const e of g.enemies) stepEnemy(g, e, dt);
  interact(g, prevBottom);
}

export interface LevelResult {
  acorns: boolean[];
  seeds: number;
  seedsTotal: number;
  time: number;
  tumbles: number;
}

export function resultOf(g: Game): LevelResult {
  return { acorns: [...g.acorns], seeds: g.seeds, seedsTotal: g.seedsTotal, time: g.time, tumbles: g.tumbles };
}
