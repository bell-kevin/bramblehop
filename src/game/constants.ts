// Sizes are in pixels of the game's own low-resolution screen, speeds in
// pixels per second. The view is always ROWS tiles tall.
export const TILE = 16;
export const ROWS = 15;

// The simulation always advances in fixed steps, so a jump goes exactly as far
// on a 60 Hz phone as on a 144 Hz monitor.
export const STEP = 1 / 120;

// Moss's hitbox, smaller than the 16 px sprite so near misses feel fair.
export const PLAYER_W = 10;
export const PLAYER_H = 14;

export const PHYS = {
  maxRun: 118,
  accelGround: 1000,
  accelAir: 720,
  turnBoost: 1.8,
  friction: 1300,
  airDrag: 380,
  // Holding jump while rising uses the lighter gravity, so a tap is a hop and
  // a hold is a full jump of a little over four tiles.
  jumpSpeed: 365,
  gravityHold: 950,
  gravity: 2100,
  maxFall: 430,
  coyote: 0.1,
  buffer: 0.13,
  stompBounce: 250,
  stompBounceHold: 390,
  spring: 520,
  // With the bloom, holding jump while falling floats gently down.
  glideFall: 55,
  updraft: 2600,
  updraftCatch: 5200,
  updraftMax: 230,
  hurtHop: 260,
  hurtInvuln: 1.6,
  respawnInvuln: 1.0,
  deathTime: 1.1,
} as const;

export const CRUMBLE_DELAY = 0.45;
export const CRUMBLE_RETURN = 2.6;
export const PLATFORM_SPEED = 40;
export const PLATFORM_PAUSE = 0.5;
export const PLATFORM_W = 3 * TILE;
export const PLATFORM_H = 6;
// Enemies wake up when Moss comes within this many pixels, so every level
// plays out the same way each time it starts.
export const WAKE_DISTANCE = 15 * TILE;
