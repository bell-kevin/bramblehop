import { PHYS, PLATFORM_PAUSE, PLATFORM_SPEED, PLATFORM_W, PLAYER_H, PLAYER_W, TILE } from './constants.ts';
import { T } from './level.ts';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MovingPlatform {
  id: number;
  axis: 'x' | 'y';
  x: number;
  y: number;
  min: number;
  max: number;
  dir: 1 | -1;
  pause: number;
  /** How far it moved in the latest step, so riders move with it. */
  dx: number;
  dy: number;
  start: { x: number; y: number; dir: 1 | -1 };
}

export interface Spring {
  x: number;
  y: number;
  /** Seconds left in the squash animation. */
  squash: number;
}

/** Everything the player's movement depends on. */
export interface World {
  cols: number;
  rows: number;
  tiles: Uint8Array;
  /** Per tile: 0 resting, above 0 shaking (seconds left), below 0 gone (seconds until back). */
  crumble: Float32Array;
  platforms: MovingPlatform[];
  springs: Spring[];
}

export interface Input {
  left: boolean;
  right: boolean;
  jump: boolean;
}

export const NO_INPUT: Input = { left: false, right: false, jump: false };

export interface Player extends Box {
  vx: number;
  vy: number;
  onGround: boolean;
  coyote: number;
  buffer: number;
  jumpWasDown: boolean;
  facing: 1 | -1;
  bloom: boolean;
  invuln: number;
  /** True while rising from a spring or stomp that ignores letting go of jump. */
  boosted: boolean;
  /** Id of the moving platform Moss stands on, or -1. */
  ride: number;
  gliding: boolean;
  inUpdraft: boolean;
}

export function makePlayer(x: number, y: number): Player {
  return {
    x,
    y,
    w: PLAYER_W,
    h: PLAYER_H,
    vx: 0,
    vy: 0,
    onGround: true,
    coyote: 0,
    buffer: 0,
    jumpWasDown: false,
    facing: 1,
    bloom: false,
    invuln: 0,
    boosted: false,
    ride: -1,
    gliding: false,
    inUpdraft: false,
  };
}

export function tileAt(w: World, tx: number, ty: number): number {
  if (ty < 0 || ty >= w.rows) return T.EMPTY;
  if (tx < 0 || tx >= w.cols) return T.SOLID; // the level's sides are walls
  return w.tiles[ty * w.cols + tx];
}

/** Whether a tile blocks movement from every side. */
export function isSolid(w: World, tx: number, ty: number): boolean {
  const t = tileAt(w, tx, ty);
  if (t === T.SOLID || t === T.SPIKE_UP || t === T.SPIKE_DOWN) return true;
  if (t === T.CRUMBLE) return w.crumble[ty * w.cols + tx] >= 0;
  return false;
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** Moves a box sideways, stopping at walls. Returns true if it hit one. */
export function moveX(w: World, b: Box, dx: number): boolean {
  if (dx === 0) return false;
  b.x += dx;
  const r0 = Math.floor(b.y / TILE);
  const r1 = Math.floor((b.y + b.h - 0.001) / TILE);
  if (dx > 0) {
    const c = Math.floor((b.x + b.w - 0.001) / TILE);
    for (let r = r0; r <= r1; r++) {
      if (isSolid(w, c, r)) {
        b.x = c * TILE - b.w;
        return true;
      }
    }
  } else {
    const c = Math.floor(b.x / TILE);
    for (let r = r0; r <= r1; r++) {
      if (isSolid(w, c, r)) {
        b.x = (c + 1) * TILE;
        return true;
      }
    }
  }
  return false;
}

export interface VerticalHit {
  /** 'down' when the box landed on something, 'up' when it bumped its head. */
  hit: 'down' | 'up' | null;
  /** Row of the tiles it landed on or bumped, or -1 for a platform. */
  row: number;
  platform: number;
  /** Pixels of the box's width over thorns pointing at it. */
  spikeOverlap: number;
  /** Columns of the tiles it stands on. */
  c0: number;
  c1: number;
}

function overlapWidth(b: Box, c: number): number {
  return Math.min(b.x + b.w, (c + 1) * TILE) - Math.max(b.x, c * TILE);
}

/** Moves a box up or down, landing on solid tiles, one-way tiles and platforms. */
export function moveY(w: World, b: Box, dy: number, platforms = true): VerticalHit {
  const result: VerticalHit = { hit: null, row: -1, platform: -1, spikeOverlap: 0, c0: 0, c1: -1 };
  if (dy === 0) return result;
  const prevBottom = b.y + b.h;
  b.y += dy;
  const c0 = Math.floor(b.x / TILE);
  const c1 = Math.floor((b.x + b.w - 0.001) / TILE);
  if (dy > 0) {
    const r = Math.floor((b.y + b.h - 0.001) / TILE);
    let landed = false;
    for (let c = c0; c <= c1; c++) {
      const t = tileAt(w, c, r);
      if (isSolid(w, c, r) || (t === T.ONEWAY && prevBottom <= r * TILE + 0.01)) {
        landed = true;
        if (t === T.SPIKE_UP) result.spikeOverlap += overlapWidth(b, c);
      }
    }
    if (landed) {
      b.y = r * TILE - b.h;
      Object.assign(result, { hit: 'down', row: r, c0, c1 });
      return result;
    }
    if (platforms) {
      for (const p of w.platforms) {
        if (prevBottom <= p.y + 0.01 && b.y + b.h >= p.y && b.x < p.x + PLATFORM_W && b.x + b.w > p.x) {
          b.y = p.y - b.h;
          Object.assign(result, { hit: 'down', platform: p.id });
          return result;
        }
      }
    }
  } else {
    const r = Math.floor(b.y / TILE);
    let bumped = false;
    for (let c = c0; c <= c1; c++) {
      if (isSolid(w, c, r)) {
        bumped = true;
        if (tileAt(w, c, r) === T.SPIKE_DOWN) result.spikeOverlap += overlapWidth(b, c);
      }
    }
    if (bumped) {
      b.y = (r + 1) * TILE;
      Object.assign(result, { hit: 'up', row: r, c0, c1 });
    }
  }
  return result;
}

export function touchesTile(w: World, b: Box, kind: number): boolean {
  const c0 = Math.floor(b.x / TILE);
  const c1 = Math.floor((b.x + b.w - 0.001) / TILE);
  const r0 = Math.floor(b.y / TILE);
  const r1 = Math.floor((b.y + b.h - 0.001) / TILE);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (tileAt(w, c, r) === kind) return true;
  return false;
}

/** Advances every moving platform one step. */
export function stepPlatforms(w: World, dt: number): void {
  for (const p of w.platforms) {
    p.dx = 0;
    p.dy = 0;
    if (p.pause > 0) {
      p.pause -= dt;
      continue;
    }
    const key = p.axis;
    const before = p[key];
    let next = before + p.dir * PLATFORM_SPEED * dt;
    if (next >= p.max) {
      next = p.max;
      p.dir = -1;
      p.pause = PLATFORM_PAUSE;
    } else if (next <= p.min) {
      next = p.min;
      p.dir = 1;
      p.pause = PLATFORM_PAUSE;
    }
    p[key] = next;
    if (key === 'x') p.dx = next - before;
    else p.dy = next - before;
  }
}

export interface PlayerStep {
  /** Moss touched thorns point-first this step. */
  hurt: boolean;
  jumped: boolean;
  landed: boolean;
  sprung: boolean;
  /** Ground tiles under Moss after the step, for crumbling blocks. */
  standRow: number;
  standC0: number;
  standC1: number;
}

const SPIKE_GRACE = 3;

/** One fixed step of Moss's movement against the level. Enemies are handled by the game. */
export function stepPlayer(w: World, p: Player, input: Input, dt: number): PlayerStep {
  const out: PlayerStep = { hurt: false, jumped: false, landed: false, sprung: false, standRow: -1, standC0: 0, standC1: -1 };

  // Ride a moving platform: move with it before anything else.
  if (p.ride >= 0) {
    const plat = w.platforms.find((q) => q.id === p.ride);
    if (plat && p.x < plat.x + PLATFORM_W && p.x + p.w > plat.x) {
      moveX(w, p, plat.dx);
      p.y = plat.y - p.h;
    } else {
      p.ride = -1;
    }
  }

  // Running.
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) {
    p.facing = dir as 1 | -1;
    let accel = p.onGround ? PHYS.accelGround : PHYS.accelAir;
    if (p.vx * dir < 0) accel *= PHYS.turnBoost;
    p.vx += dir * accel * dt;
    if (Math.abs(p.vx) > PHYS.maxRun) p.vx = Math.sign(p.vx) * PHYS.maxRun;
  } else {
    const drag = (p.onGround ? PHYS.friction : PHYS.airDrag) * dt;
    p.vx = Math.abs(p.vx) <= drag ? 0 : p.vx - Math.sign(p.vx) * drag;
  }

  // Jumping, with a short grace period after leaving a ledge and before landing.
  const pressed = input.jump && !p.jumpWasDown;
  p.jumpWasDown = input.jump;
  p.buffer = pressed ? PHYS.buffer : Math.max(0, p.buffer - dt);
  p.coyote = p.onGround ? PHYS.coyote : Math.max(0, p.coyote - dt);
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -PHYS.jumpSpeed;
    p.buffer = 0;
    p.coyote = 0;
    p.onGround = false;
    p.ride = -1;
    p.boosted = false;
    out.jumped = true;
  }

  // Gravity: lighter while rising with jump held, so the hold sets the height.
  if (p.vy >= 0) p.boosted = false;
  const gravity = p.vy < 0 && (input.jump || p.boosted) ? PHYS.gravityHold : PHYS.gravity;
  p.vy += gravity * dt;
  p.inUpdraft = touchesTile(w, p, T.UPDRAFT);
  if (p.inUpdraft) {
    // Falling into an updraft is caught quickly, then it lifts Moss up.
    p.vy -= (p.vy > 0 ? PHYS.updraftCatch : PHYS.updraft) * dt;
    if (p.vy < -PHYS.updraftMax) p.vy = -PHYS.updraftMax;
  }
  p.gliding = p.bloom && input.jump && p.vy > PHYS.glideFall && !p.onGround;
  if (p.gliding) p.vy = PHYS.glideFall;
  if (p.vy > PHYS.maxFall) p.vy = PHYS.maxFall;

  // Move and collide, sideways first.
  if (moveX(w, p, p.vx * dt)) p.vx = 0;
  const wasOnGround = p.onGround;
  const hit = moveY(w, p, p.vy * dt);
  p.onGround = false;
  if (hit.hit === 'down') {
    p.vy = 0;
    p.onGround = true;
    p.ride = hit.platform;
    if (!wasOnGround) out.landed = true;
    if (hit.row >= 0) {
      out.standRow = hit.row;
      out.standC0 = hit.c0;
      out.standC1 = hit.c1;
    }
    if (hit.spikeOverlap >= SPIKE_GRACE) out.hurt = true;
  } else if (hit.hit === 'up') {
    p.vy = 0;
    p.boosted = false;
    if (hit.spikeOverlap >= SPIKE_GRACE) out.hurt = true;
  } else {
    p.ride = -1;
  }

  // Springs launch Moss when he lands or walks onto them.
  if (p.vy >= 0) {
    for (const s of w.springs) {
      const top = s.y + 7;
      if (p.y + p.h >= top && p.y < s.y + TILE && p.x < s.x + 13 && p.x + p.w > s.x + 3) {
        p.y = top - p.h;
        p.vy = -PHYS.spring;
        p.boosted = true;
        p.onGround = false;
        p.ride = -1;
        p.coyote = 0;
        s.squash = 0.25;
        out.sprung = true;
        out.landed = false;
        break;
      }
    }
  }

  if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
  return out;
}
