import { PLATFORM_W, ROWS, TILE } from './constants.ts';
import type { Game, GameEvent } from './game.ts';
import type { Theme } from './level.ts';
import { T } from './level.ts';
import { spriteImage, type SpriteName } from './sprites.ts';

export const VIEW_H = ROWS * TILE;

interface Palette {
  skyTop: string;
  skyBottom: string;
  far: string;
  near: string;
  dirt: string;
  dirtDark: string;
  top: string;
  topLight: string;
  stone: string;
  stoneDark: string;
  ledge: string;
  ledgeDark: string;
  thorn: string;
  thornBase: string;
}

const PALETTES: Record<Theme, Palette> = {
  meadow: {
    skyTop: '#7cc8f2',
    skyBottom: '#e3f5ff',
    far: '#a7d8c4',
    near: '#7fbf7a',
    dirt: '#8a5a3b',
    dirtDark: '#6b4329',
    top: '#5fae3e',
    topLight: '#9ad65f',
    stone: '#c4b597',
    stoneDark: '#8d7f63',
    ledge: '#c08650',
    ledgeDark: '#7c522b',
    thorn: '#eee3bd',
    thornBase: '#5a3d26',
  },
  cave: {
    skyTop: '#151226',
    skyBottom: '#2c2546',
    far: '#221d38',
    near: '#2f2849',
    dirt: '#3d3756',
    dirtDark: '#2a253d',
    top: '#6f5fae',
    topLight: '#a493ea',
    stone: '#514b6d',
    stoneDark: '#37324d',
    ledge: '#7fd8e8',
    ledgeDark: '#3f97ad',
    thorn: '#ddd3f5',
    thornBase: '#2a253d',
  },
  sky: {
    skyTop: '#5aa9f0',
    skyBottom: '#ffe6c4',
    far: '#c9d7f2',
    near: '#ffffff',
    dirt: '#a5876a',
    dirtDark: '#86694d',
    top: '#7fd1a0',
    topLight: '#c5f2d5',
    stone: '#e7e2f1',
    stoneDark: '#b7afca',
    ledge: '#ffffff',
    ledgeDark: '#cddcf0',
    thorn: '#f3ecd8',
    thornBase: '#86694d',
  },
};

/** Cheap repeatable noise, so the same tile always gets the same specks. */
function hash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  gravity: number;
}

export class Renderer {
  private game: Game;
  private pal: Palette;
  private terrain: HTMLCanvasElement;
  private particles: Particle[] = [];
  private shake = 0;

  constructor(game: Game) {
    this.game = game;
    this.pal = PALETTES[game.def.theme];
    this.terrain = this.buildTerrain();
  }

  get levelWidth(): number {
    return this.game.level.cols * TILE;
  }

  setGame(game: Game): void {
    if (game.def !== this.game.def) {
      this.game = game;
      this.pal = PALETTES[game.def.theme];
      this.terrain = this.buildTerrain();
    } else {
      this.game = game;
    }
    this.particles = [];
  }

  private charAt(tx: number, ty: number): string {
    const row = this.game.def.rows[ty];
    if (!row) return '.';
    if (tx < 0 || tx >= row.length) return '#';
    return row[tx];
  }

  private isGround(tx: number, ty: number): boolean {
    const c = this.charAt(tx, ty);
    return c === '#' || c === '=';
  }

  /** Draws every tile that never changes into one big canvas. */
  private buildTerrain(): HTMLCanvasElement {
    const { level } = this.game;
    const canvas = document.createElement('canvas');
    canvas.width = level.cols * TILE;
    canvas.height = level.rows * TILE;
    const ctx = canvas.getContext('2d')!;
    const p = this.pal;
    for (let ty = 0; ty < level.rows; ty++) {
      for (let tx = 0; tx < level.cols; tx++) {
        const ch = this.charAt(tx, ty);
        const x = tx * TILE;
        const y = ty * TILE;
        if (ch === '#') this.drawGround(ctx, tx, ty);
        else if (ch === '=') {
          ctx.fillStyle = p.stone;
          ctx.fillRect(x, y, TILE, TILE);
          ctx.fillStyle = p.stoneDark;
          ctx.fillRect(x, y + 7, TILE, 1);
          ctx.fillRect(x, y + 15, TILE, 1);
          ctx.fillRect(x + (ty % 2 ? 4 : 11), y, 1, 7);
          ctx.fillRect(x + (ty % 2 ? 11 : 4), y + 8, 1, 7);
          if (!this.isGround(tx, ty - 1)) {
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.fillRect(x, y, TILE, 1);
          }
        } else if (ch === '-') this.drawLedge(ctx, x, y, TILE, tx);
        else if (ch === '^' || ch === 'v') this.drawThorns(ctx, x, y, ch === '^');
        const deco = level.deco[ty * level.cols + tx];
        if (deco) this.drawDeco(ctx, x, y, deco, tx);
      }
    }
    // Shade the bottom of pits so they read as a fall, not as more ground.
    if (this.game.def.theme !== 'sky') {
      const fade = ctx.createLinearGradient(0, (level.rows - 2) * TILE, 0, level.rows * TILE);
      fade.addColorStop(0, 'rgba(10, 8, 20, 0)');
      fade.addColorStop(1, 'rgba(10, 8, 20, 0.75)');
      ctx.fillStyle = fade;
      for (let tx = 0; tx < level.cols; tx++) {
        const c = this.charAt(tx, level.rows - 1);
        if (c !== '#' && c !== '=' && c !== '^') ctx.fillRect(tx * TILE, (level.rows - 2) * TILE, TILE, 2 * TILE);
      }
    }
    return canvas;
  }

  private drawGround(ctx: CanvasRenderingContext2D, tx: number, ty: number): void {
    const p = this.pal;
    const x = tx * TILE;
    const y = ty * TILE;
    ctx.fillStyle = p.dirt;
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = p.dirtDark;
    for (let i = 0; i < 4; i++) {
      const sx = Math.floor(hash(tx * 7 + i, ty) * 14) + 1;
      const sy = Math.floor(hash(tx, ty * 5 + i) * 14) + 1;
      ctx.fillRect(x + sx, y + sy, 2, 1);
    }
    const open = (dx: number, dy: number) => !this.isGround(tx + dx, ty + dy) && this.charAt(tx + dx, ty + dy) !== '^';
    if (open(-1, 0)) ctx.fillRect(x, y, 1, TILE);
    if (open(1, 0)) ctx.fillRect(x + TILE - 1, y, 1, TILE);
    if (open(0, 1)) ctx.fillRect(x, y + TILE - 1, TILE, 1);
    if (open(0, -1)) {
      ctx.fillStyle = p.top;
      ctx.fillRect(x, y, TILE, 4);
      for (let i = 0; i < TILE; i += 2) {
        if (hash(tx * 16 + i, ty) > 0.45) ctx.fillRect(x + i, y + 4, 2, 1 + Math.floor(hash(i, tx) * 2));
      }
      ctx.fillStyle = p.topLight;
      ctx.fillRect(x, y, TILE, 1);
    }
  }

  private drawLedge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number): void {
    const p = this.pal;
    const theme = this.game.def.theme;
    if (theme === 'sky') {
      ctx.fillStyle = p.ledgeDark;
      ctx.fillRect(x, y + 3, w, 4);
      ctx.fillStyle = p.ledge;
      ctx.fillRect(x, y + 1, w, 4);
      for (let i = 0; i < w; i += 4) {
        const bump = hash(seed * 31 + i, 7) > 0.5 ? 1 : 0;
        ctx.fillRect(x + i + 1, y - bump, 3, 1 + bump);
      }
    } else if (theme === 'cave') {
      ctx.fillStyle = p.ledgeDark;
      ctx.fillRect(x, y + 2, w, 4);
      ctx.fillStyle = p.ledge;
      ctx.fillRect(x, y, w, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      for (let i = 2; i < w; i += 6) ctx.fillRect(x + i, y, 2, 1);
    } else {
      ctx.fillStyle = p.ledgeDark;
      ctx.fillRect(x, y, w, 6);
      ctx.fillStyle = p.ledge;
      ctx.fillRect(x, y, w, 4);
      ctx.fillStyle = p.ledgeDark;
      for (let i = 0; i < w; i += 16) {
        ctx.fillRect(x + i + 2, y + 1, 1, 1);
        ctx.fillRect(x + i + 13, y + 1, 1, 1);
      }
    }
  }

  private drawThorns(ctx: CanvasRenderingContext2D, x: number, y: number, up: boolean): void {
    const p = this.pal;
    ctx.fillStyle = p.thornBase;
    ctx.fillRect(x, up ? y + 12 : y, TILE, 4);
    ctx.fillStyle = p.thorn;
    for (let i = 0; i < 3; i++) {
      const cx = x + 2 + i * 5;
      for (let r = 0; r < 9; r++) {
        const half = Math.floor(r / 3);
        const yy = up ? y + 3 + r : y + 12 - r;
        ctx.fillRect(cx + 2 - half, yy, 1 + half * 2, 1);
      }
    }
  }

  private drawDeco(ctx: CanvasRenderingContext2D, x: number, y: number, kind: number, seed: number): void {
    const by = y + TILE;
    if (kind === 1) {
      ctx.fillStyle = '#3d7d2c';
      ctx.fillRect(x + 7, by - 6, 1, 6);
      ctx.fillStyle = seed % 2 ? '#f6a5c0' : '#fff3a0';
      ctx.fillRect(x + 5, by - 9, 5, 3);
      ctx.fillRect(x + 6, by - 10, 3, 5);
      ctx.fillStyle = '#e88a2a';
      ctx.fillRect(x + 7, by - 8, 1, 1);
    } else if (kind === 2) {
      ctx.fillStyle = this.pal.top;
      for (const [dx, h] of [
        [4, 4],
        [6, 6],
        [8, 3],
        [10, 5],
      ]) {
        ctx.fillRect(x + dx, by - h, 1, h);
      }
    } else {
      ctx.fillStyle = '#5fd0e0';
      ctx.fillRect(x + 6, by - 8, 3, 8);
      ctx.fillRect(x + 3, by - 5, 2, 5);
      ctx.fillRect(x + 10, by - 6, 2, 6);
      ctx.fillStyle = '#d9fbff';
      ctx.fillRect(x + 7, by - 7, 1, 4);
    }
  }

  /** Reacts to game events with small bursts of particles. */
  onEvent(e: GameEvent, reduced: boolean): void {
    const burst = (n: number, color: string, speed: number, gravity = 300, size = 2) => {
      const count = reduced ? Math.ceil(n / 3) : n;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + hash(i, this.particles.length) * 0.6;
        const s = speed * (0.5 + hash(this.particles.length, i) * 0.5);
        this.particles.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.3, life: 0.5, max: 0.5, color, size, gravity });
      }
    };
    switch (e.type) {
      case 'seed':
        burst(6, '#fff3a0', 50, 0);
        break;
      case 'acorn':
        burst(14, '#ffd84a', 90, 0, 3);
        break;
      case 'bloom':
        burst(12, '#ffb878', 80, 0, 3);
        break;
      case 'stomp':
        burst(8, '#ffffff', 60, 200);
        if (!reduced) this.shake = 0.12;
        break;
      case 'shrink':
        burst(10, '#ffd84a', 90, 300);
        if (!reduced) this.shake = 0.2;
        break;
      case 'tumble':
        if (!reduced) this.shake = 0.25;
        break;
      case 'crumble':
        burst(6, this.pal.stoneDark, 40, 500, 3);
        break;
      case 'checkpoint':
        burst(12, '#ffcf6a', 70, 0);
        break;
      case 'goal':
        burst(20, '#d7b8ff', 110, 0, 3);
        break;
      case 'land':
      case 'jump':
        if (!reduced) {
          for (const dir of [-1, 1]) {
            this.particles.push({ x: e.x, y: e.y + 7, vx: dir * 30, vy: -10, life: 0.25, max: 0.25, color: 'rgba(255,255,255,0.7)', size: 2, gravity: 0 });
          }
        }
        break;
      default:
        break;
    }
  }

  update(dt: number): void {
    this.shake = Math.max(0, this.shake - dt);
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  private drawBackground(ctx: CanvasRenderingContext2D, viewW: number, camX: number, time: number, reduced: boolean): void {
    const p = this.pal;
    const theme = this.game.def.theme;
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, p.skyTop);
    sky.addColorStop(1, p.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, viewW, VIEW_H);

    if (theme === 'meadow' || theme === 'sky') {
      // Drifting clouds.
      const drift = reduced ? 0 : time * 4;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 12; i++) {
        const span = viewW + 160;
        const x = (((i * 173 - camX * 0.15 - drift) % span) + span) % span - 80;
        const y = 12 + hash(i, 3) * (theme === 'sky' ? 120 : 60);
        const w = 30 + hash(i, 9) * 40;
        ctx.fillRect(x, y, w, 6);
        ctx.fillRect(x + 6, y - 4, w - 14, 4);
        ctx.fillRect(x + 12, y - 7, w * 0.35, 3);
      }
    }
    // Two layers of distant scenery.
    const layer = (color: string, speed: number, base: number, height: number, step: number, seed: number, peaks: boolean) => {
      ctx.fillStyle = color;
      const offset = camX * speed;
      const start = Math.floor(offset / step) - 1;
      for (let i = start; i < start + viewW / step + 3; i++) {
        const h = height * (0.4 + hash(i, seed) * 0.6);
        const x = i * step - offset;
        if (peaks) {
          for (let r = 0; r < h; r += 2) {
            const half = ((h - r) / h) * step * 0.8;
            ctx.fillRect(x + step / 2 - half, base - r, half * 2, 2);
          }
          ctx.fillRect(x - step * 0.3, base, step * 1.6, VIEW_H - base);
        } else {
          for (let r = 0; r < h; r += 2) {
            const half = Math.sqrt(1 - (r / h) ** 2) * step * 0.75;
            ctx.fillRect(x + step / 2 - half, base - r, half * 2, 2);
          }
          ctx.fillRect(x - step * 0.3, base, step * 1.6, VIEW_H - base);
        }
      }
    };
    if (theme === 'meadow') {
      layer(p.far, 0.2, 170, 70, 90, 1, false);
      layer(p.near, 0.4, 200, 50, 70, 2, false);
    } else if (theme === 'sky') {
      layer(p.far, 0.15, 200, 110, 120, 4, true);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(0, 205, viewW, VIEW_H - 205);
    } else {
      // Hanging rock and glowing crystals far back in the cave.
      ctx.fillStyle = p.far;
      const offset = camX * 0.25;
      for (let i = Math.floor(offset / 40) - 1; i < offset / 40 + viewW / 40 + 2; i++) {
        const x = i * 40 - offset;
        const h = 30 + hash(i, 11) * 60;
        for (let r = 0; r < h; r += 2) {
          const half = ((h - r) / h) * 14;
          ctx.fillRect(x + 20 - half, 32 + r, half * 2, 2);
        }
      }
      layer(p.near, 0.35, 215, 40, 60, 5, true);
      for (let i = 0; i < 24; i++) {
        const span = viewW + 40;
        const x = (((i * 97 - camX * 0.3) % span) + span) % span - 20;
        const y = 40 + hash(i, 21) * 150;
        const glow = reduced ? 0.6 : 0.4 + 0.4 * Math.sin(time * 2 + i);
        ctx.fillStyle = `rgba(150, 230, 255, ${glow})`;
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D, viewW: number, camX: number, time: number, reduced: boolean): void {
    const g = this.game;
    ctx.imageSmoothingEnabled = false;
    const sx = this.shake > 0 ? Math.round((hash(Math.floor(time * 60), 1) - 0.5) * 4) : 0;
    const sy = this.shake > 0 ? Math.round((hash(1, Math.floor(time * 60)) - 0.5) * 4) : 0;
    const cam = Math.round(camX);
    this.drawBackground(ctx, viewW, cam, time, reduced);
    ctx.save();
    ctx.translate(-cam + sx, sy);

    // Updrafts: rising streaks.
    const { level, world } = g;
    const c0 = Math.max(0, Math.floor(cam / TILE) - 1);
    const c1 = Math.min(level.cols - 1, Math.ceil((cam + viewW) / TILE) + 1);
    for (let ty = 0; ty < level.rows; ty++) {
      for (let tx = c0; tx <= c1; tx++) {
        const t = level.tiles[ty * level.cols + tx];
        if (t !== T.UPDRAFT) continue;
        const x = tx * TILE;
        const y = ty * TILE;
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (let i = 0; i < 2; i++) {
          const lx = x + 3 + Math.floor(hash(tx, i) * 10);
          const phase = hash(i, tx) * 16;
          const ly = reduced ? y + phase : y + ((((phase - time * 70) % 16) + 16) % 16);
          ctx.fillRect(lx, ly, 1, 5);
        }
      }
    }

    ctx.drawImage(this.terrain, c0 * TILE, 0, (c1 - c0 + 1) * TILE, VIEW_H, c0 * TILE, 0, (c1 - c0 + 1) * TILE, VIEW_H);

    // Crumbling stone.
    for (let ty = 0; ty < level.rows; ty++) {
      for (let tx = c0; tx <= c1; tx++) {
        const i = ty * level.cols + tx;
        if (level.tiles[i] !== T.CRUMBLE) continue;
        const state = world.crumble[i];
        if (state < 0) {
          if (state > -0.4) {
            ctx.fillStyle = 'rgba(255,255,255,0.25)';
            ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
          }
          continue;
        }
        const jitter = state > 0 && !reduced ? Math.round(Math.sin(time * 80 + tx) * 1) : 0;
        const x = tx * TILE + jitter;
        const y = ty * TILE;
        ctx.fillStyle = this.pal.stone;
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = this.pal.stoneDark;
        ctx.fillRect(x, y + TILE - 2, TILE, 2);
        ctx.fillRect(x + 4, y + 3, 1, 5);
        ctx.fillRect(x + 5, y + 7, 3, 1);
        ctx.fillRect(x + 8, y + 7, 1, 4);
        ctx.fillRect(x + 11, y + 2, 1, 4);
        if (state > 0) {
          ctx.fillStyle = 'rgba(255,80,40,0.25)';
          ctx.fillRect(x, y, TILE, TILE);
        }
      }
    }

    // Moving platforms.
    for (const p of world.platforms) this.drawLedge(ctx, Math.round(p.x), Math.round(p.y), PLATFORM_W, p.id + 3);

    // Springs.
    for (const s of world.springs) {
      const img = spriteImage(s.squash > 0 ? 'springSquash' : 'spring');
      ctx.drawImage(img, s.x, s.y + TILE - img.height);
    }

    // Lanterns.
    for (const c of g.checkpoints) {
      const x = Math.round(c.x + c.w / 2);
      const base = c.y + c.h;
      ctx.fillStyle = '#4a3a2a';
      ctx.fillRect(x - 1, base - 22, 2, 22);
      ctx.fillRect(x - 4, base - 2, 8, 2);
      ctx.fillRect(x - 5, base - 31, 10, 2);
      if (c.lit) {
        const glow = reduced ? 0.35 : 0.3 + Math.sin(time * 4) * 0.08;
        ctx.fillStyle = `rgba(255, 200, 90, ${glow})`;
        ctx.fillRect(x - 9, base - 35, 18, 18);
        ctx.fillStyle = '#ffd46a';
      } else {
        ctx.fillStyle = '#5d6470';
      }
      ctx.fillRect(x - 4, base - 29, 8, 7);
      ctx.fillStyle = '#4a3a2a';
      ctx.fillRect(x - 4, base - 23, 8, 1);
    }

    // The moongate.
    {
      const gx = g.gate.x - 4;
      const gy = g.gate.y - 4;
      ctx.fillStyle = 'rgba(190, 150, 255, 0.35)';
      ctx.fillRect(gx - 2, gy - 2, 20, 36);
      const swirl = reduced ? 0 : time * 3;
      ctx.fillStyle = '#5b3fa8';
      ctx.fillRect(gx + 3, gy + 6, 10, 26);
      ctx.fillStyle = '#c9a7ff';
      for (let i = 0; i < 6; i++) {
        const a = swirl + (i * Math.PI) / 3;
        ctx.fillRect(Math.round(gx + 7 + Math.cos(a) * 3), Math.round(gy + 18 + Math.sin(a) * 8), 2, 2);
      }
      ctx.fillStyle = '#d8d0c0';
      ctx.fillRect(gx, gy + 6, 3, 26);
      ctx.fillRect(gx + 13, gy + 6, 3, 26);
      ctx.fillRect(gx + 2, gy + 2, 12, 4);
      ctx.fillRect(gx + 4, gy, 8, 2);
      ctx.fillStyle = '#ffe680';
      ctx.fillRect(gx + 7, gy + 1, 2, 2);
    }

    // Pickups.
    for (const pk of g.pickups) {
      if (pk.taken) continue;
      const bob = reduced ? 0 : Math.round(Math.sin(time * 3 + pk.x * 0.05) * 1.5);
      const name: SpriteName = pk.kind === 'seed' ? 'seed' : pk.kind === 'acorn' ? 'acorn' : 'bloom';
      const img = spriteImage(name);
      if (pk.kind !== 'seed') {
        ctx.fillStyle = pk.kind === 'acorn' ? 'rgba(255, 220, 90, 0.25)' : 'rgba(255, 180, 110, 0.25)';
        ctx.fillRect(Math.round(pk.x + pk.w / 2 - 9), Math.round(pk.y + pk.h / 2 - 9) + bob, 18, 18);
      }
      ctx.drawImage(img, Math.round(pk.x + pk.w / 2 - img.width / 2), Math.round(pk.y + pk.h / 2 - img.height / 2) + bob);
    }

    // Enemies.
    for (const e of g.enemies) {
      if (e.state === 'gone') continue;
      let name: SpriteName;
      const step = Math.floor(time * 6) % 2 === 0;
      if (e.state === 'squashed') name = 'grubbleFlat';
      else if (e.kind === 'grubble') name = step ? 'grubble1' : 'grubble2';
      else if (e.kind === 'thornback') name = step ? 'thornback1' : 'thornback2';
      else if (e.kind === 'wisp') name = step ? 'wisp1' : 'wisp2';
      else name = e.onGround ? 'hopper' : 'hopperJump';
      const img = spriteImage(name, e.dir > 0);
      if (e.kind === 'wisp' && e.state === 'alive') {
        ctx.fillStyle = 'rgba(190, 235, 255, 0.25)';
        ctx.fillRect(Math.round(e.x - 3), Math.round(e.y - 3), e.w + 6, e.h + 6);
      }
      ctx.drawImage(img, Math.round(e.x + e.w / 2 - img.width / 2 + (e.dir > 0 ? 1 : 0)), Math.round(e.y + e.h - img.height));
    }

    this.drawPlayer(ctx, time, reduced);

    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, time: number, reduced: boolean): void {
    const g = this.game;
    const p = g.player;
    const bloom = p.bloom;
    let name: SpriteName;
    if (!p.onGround || g.status === 'tumbling') name = bloom ? 'bloomAir' : 'mossAir';
    else if (Math.abs(p.vx) > 8) {
      const f = Math.floor(time * 12) % 4;
      name = bloom ? (['bloomRun1', 'bloomStand', 'bloomRun2', 'bloomStand'] as const)[f] : (['mossRun1', 'mossStand', 'mossRun2', 'mossStand'] as const)[f];
    } else name = bloom ? 'bloomStand' : 'mossStand';
    const img = spriteImage(name, p.facing < 0);
    if (p.invuln > 0 && g.status === 'playing') {
      if (reduced) ctx.globalAlpha = 0.55;
      else if (Math.floor(time * 14) % 2 === 0) return;
    }
    const x = Math.round(p.x + p.w / 2 - img.width / 2);
    const y = Math.round(p.y + p.h - 15);
    if (g.status === 'tumbling') {
      ctx.save();
      ctx.translate(x + 8, y + 8);
      ctx.scale(1, -1);
      ctx.drawImage(img, -8, -8);
      ctx.restore();
    } else {
      // A little bob while standing still.
      const bob = !reduced && p.onGround && Math.abs(p.vx) <= 8 && Math.floor(time * 2) % 2 === 0 ? 1 : 0;
      ctx.drawImage(img, x, y + bob);
      if (p.gliding) {
        ctx.fillStyle = '#ffd84a';
        const spin = reduced ? 0 : time * 10;
        for (let i = 0; i < 3; i++) {
          const a = spin + (i * Math.PI * 2) / 3;
          ctx.fillRect(Math.round(x + 8 + Math.cos(a) * 6), y - 1, 2, 2);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** Keeps Moss a little left of centre, with room to see ahead. */
export function cameraTarget(g: Game, viewW: number): number {
  const p = g.player;
  const levelW = g.level.cols * TILE;
  const target = p.x + p.w / 2 - viewW * 0.42 + p.facing * 20;
  return Math.max(0, Math.min(levelW - viewW, target));
}
