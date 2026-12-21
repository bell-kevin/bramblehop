import { moss, rect, spark, sprite } from './art.ts';
import { TILE, PLATFORM_W } from './game/constants.ts';
import type { Game, GameEvent } from './game/game.ts';
import { DECO, T, type Theme } from './game/level.ts';

type Pen = CanvasRenderingContext2D;

const colors = {
  meadow: {
    sky: ['#43abd0', '#9eeadf', '#ffefb9'],
    far: '#7dcdb6', near: '#56b6a0', trees: '#368c82',
    grass: ['#e8fc82', '#a6db3d', '#4f9b35', '#2f663a'],
    rock: ['#bb7751', '#955340', '#743f3e', '#502f3c'],
  },
  cave: {
    sky: ['#171a3d', '#513b80', '#a65aa5'],
    far: '#443774', near: '#392b5b', trees: '#271e47',
    grass: ['#affff6', '#57dfce', '#27adad', '#247084'],
    rock: ['#9171c2', '#685292', '#483467', '#281f49'],
  },
  sky: {
    sky: ['#5753b0', '#ed899d', '#ffda96'],
    far: '#f9b3ac', near: '#c97e9f', trees: '#9d6896',
    grass: ['#fffce0', '#ffc754', '#f77a58', '#9b4865'],
    rock: ['#c28199', '#a95c84', '#663d69', '#442744'],
  },
};

function disk(c: Pen, x: number, y: number, radius: number, color: string) {
  for (let i = 1 - radius; i < radius; i++) {
    const half = Math.round(Math.sqrt(radius ** 2 - i ** 2));
    rect(c, color, x - half, y + i, 2 * half + 1, 1);
  }
}

function cloud(c: Pen, x: number, y: number, width: number, color: string) {
  const r = Math.round(width / 6);
  for (const [dx, dy, dr] of [[0, 0, 0.65], [1, -0.45, 1], [2.2, 0, 0.8], [3.1, 0.2, 0.4]]) {
    disk(c, x + r * dx, y + r * dy, Math.round(r * dr), color);
  }
  rect(c, color, x - r, y + 1, r * 5, Math.ceil(r * 0.75));
  rect(c, color, x - 2 * r, y + r + 2, 3 * r, 1);
}

function pine(c: Pen, x: number, base: number, h: number, color: string) {
  rect(c, color, x - 2, base - h / 2, 4, Math.ceil(h / 2));
  for (let layer = 0; layer < 3; layer++) {
    const start = base - h + layer * h * 0.2;
    for (let i = 0; i < h * 0.38; i += 2) {
      const half = Math.round(i * (0.45 + layer * 0.1));
      rect(c, color, x - half, start + i, 2 * half + 1, 2);
    }
  }
}

function backdrop(c: Pen, theme: Theme, scroll: number, t: number) {
  const { width: w, height: h } = c.canvas;
  const palette = colors[theme];
  const gradient = c.createLinearGradient(0, 0, 0, h * 0.8);
  palette.sky.forEach((color, i) => gradient.addColorStop(i / 2, color));
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  if (theme !== 'cave') {
    const x = Math.round(w * 0.75 - scroll * 0.018);
    const y = Math.round(h * 0.28);
    disk(c, x, y, 29, '#fff8bf24');
    disk(c, x, y, 21, '#fff8bf4d');
    disk(c, x, y, 16, '#fffccc');
    for (let i = 0; i < 7; i++) {
      const dx = ((i * 107 + 25 + t * 3 - scroll * 0.06 + 4000 * (w + 110)) % (w + 110)) - 60;
      cloud(c, dx, (i * 57) % Math.floor(h * 0.36) + 24, 18 + i * 6, theme === 'sky' ? '#ffdbc9' : '#f4ffea');
    }
  }
  const layers = [palette.far, palette.near, palette.trees];
  for (let k = 0; k < layers.length; k++) {
    const offset = Math.floor(scroll * [0.12, 0.21, 0.37][k]);
    const color = layers[k];
    for (let x = -24; x < w + 24; x++) {
      const i = offset + x;
      const phase = i * 0.028 + k * 3;
      const y = Math.round(h * (0.6 + k * 0.124) + Math.sin(phase) * 16 + Math.cos(phase * 1.68) * 8);
      rect(c, color, x, y, 1, h);
      if (theme === 'cave') {
        const peak = Math.abs(Math.sin(i * 0.067 + k * 7));
        rect(c, color, x, 0, 1, Math.round(8 + (3 - k) * peak ** 4 * 22));
        rect(c, color, x, y - Math.round(peak ** 7 * 34), 1, h);
      } else if (theme === 'meadow' && k !== 0 && i % 19 === 0) {
        pine(c, x, y + 8, Math.round(32 + 15 * Math.cos(phase * 3)), color);
      } else if (theme === 'sky' && i % 43 === 0) {
        cloud(c, x, y - 3, 56, color);
      }
    }
  }
  for (let i = 0; i < 36; i++) {
    const x = (i * 97 + 8 * Math.sin(t + i) + 12 * w - scroll * 0.25) % w;
    const y = (i * 79 + 10 * Math.sin(t * 0.8 + i) + h) % h;
    if (Math.sin(i + t) > 0.86) spark(c, x, y, '#fffadba6');
    else rect(c, '#ffffff80', x, y, 1, 1);
  }
}

function grass(c: Pen, x: number, y: number, style: Theme, index: number) {
  const [sun, leaf, mid, shadow] = colors[style].grass;
  rect(c, shadow, x, y, 16, 7);
  rect(c, mid, x, y, 16, 5);
  rect(c, leaf, x, y, 16, 3);
  rect(c, sun, x, y, 16, 1);
  for (let j = 0; j < 4; j++) {
    const long = (j + index) % 3;
    rect(c, shadow, x + j * 4, y + 6, 3, long + 1);
    rect(c, mid, x + j * 4 + 1, y + 4, 2, long + 1);
    rect(c, leaf, x + j * 4, y + 2, 2, long + 1);
  }
}

function ground(c: Pen, x: number, y: number, theme: Theme, i: number, top: boolean) {
  const [, base, dark, seam] = colors[theme].rock;
  rect(c, seam, x, y, 16, 16);
  rect(c, dark, x, y, 15, 15);
  rect(c, base, x + 1, y, 13, 12);
  rect(c, dark, x + 2, y + 4, 5, 3);
  rect(c, dark, x + 5 + i % 5, y + 9, 3, 2);
  rect(c, dark, x + 1, y + 10, 2, 3);
  if (top) grass(c, x, y, theme, i);
}

function tuft(c: Pen, x: number, y: number) {
  for (let i = 0; i < 5; i++) {
    const h = 2 + ((i * 7) % 5);
    rect(c, '#356539', x + 2 * i, y - h, 2, h);
    rect(c, '#9adb45', x + 2 * i, y - h - 1, 1, 2);
  }
}

export function titleScene(c: Pen, t: number) {
  const { width: w, height: h } = c.canvas;
  const floor = Math.floor(h * 0.84);
  backdrop(c, 'meadow', 0, t);
  // Large firs and shaded foliage frame the clearing.
  for (const side of [1, -1]) {
    c.save();
    c.translate(side === 1 ? 0 : w, 0);
    c.scale(side, 1);
    pine(c, 7, floor, 150, '#1c7164');
    pine(c, 27, floor, 84, '#225857');
    for (let j = 0; j < 9; j++) {
      disk(c, j * 13, floor + j * 2, 29 - j, '#164846');
      disk(c, j * 13, floor + j * 3, 24 - j, '#23654a');
      disk(c, j * 13, floor + j * 3, 21 - j, '#368c4a');
    }
    c.restore();
  }
  for (let x = 0; x < w; x += 16) {
    ground(c, x, floor, 'meadow', x / 16, true);
    if ((x / 16) % 3 === 1) sprite(c, 'flower', x + 5, floor);
    else tuft(c, x, floor);
  }
  rect(c, '#183e3b', 0, floor + 12, w, h - floor);
  for (let x = 0; x < w; x += 9) rect(c, '#183e3b', x, floor + 10 + (x % 4), 6, 5);
  const scale = w < 320 ? 2 : 3;
  c.save();
  c.translate(Math.round(w * 0.17), floor);
  c.scale(scale, scale);
  moss(c, t, 'idle', false, false);
  c.restore();
  c.save();
  c.translate(Math.round(w * 0.84), floor);
  c.scale(scale, scale);
  sprite(c, 'grubble', 0, -1);
  rect(c, '#24203a', -5, -1, 3, 1);
  rect(c, '#24203a', 2, -1, 3, 1);
  c.restore();
  for (const side of [-1, 1]) {
    const x = w / 2 + w * 0.36 * side;
    const y = h * 0.35 + 3 * Math.sin(t * 2 + side);
    sprite(c, 'acorn', x, y);
    spark(c, x + 8, y - 13);
  }
}

function terrain(c: Pen, g: Game, camera: number, t: number) {
  const { tiles, cols, rows, deco } = g.level;
  const { theme } = g.def;
  const [light, base, dark, line] = colors[theme].rock;
  const left = Math.max(0, Math.floor(camera / TILE));
  const right = Math.min(cols, Math.ceil((camera + c.canvas.width) / TILE));
  for (let col = left; col < right; col++) {
    for (let row = 0; row < rows; row++) {
      const i = row * cols + col;
      const type = tiles[i];
      const x = col * TILE;
      const y = row * TILE;
      if (type === T.SOLID && g.def.rows[row][col] === '#') {
        ground(c, x, y, theme, col, tiles[i - cols] !== T.SOLID);
      } else if (type === T.SOLID || type === T.CRUMBLE) {
        const crumble = g.world.crumble[i];
        if (crumble < 0) continue;
        const dx = x + (crumble ? Math.round(Math.sin(t * 55)) : 0);
        rect(c, line, dx, y, 16, 16);
        rect(c, light, dx + 1, y + 1, 14, 13);
        rect(c, base, dx + 2, y + 4, 13, 9);
        rect(c, dark, dx + 4, y + 11, 3, 2);
        rect(c, dark, dx + 12, y + 5, 2, 2);
        if (type === T.CRUMBLE) {
          for (let r = 0; r < 16; r++) rect(c, line, dx + 7 + Math.round(Math.sin(r * 0.75) * 2), y + r, 2, 1);
          rect(c, '#ffcb91', dx + 1, y + 1, 5, 2);
        }
      } else if (type === T.ONEWAY) {
        rect(c, line, x, y, 16, 5);
        rect(c, '#d08a5b', x + 1, y + 1, 14, 3);
        rect(c, '#ffe391', x, y, 16, 1);
        rect(c, line, x + 2, y + 2, 1, 1);
      } else if (type === T.SPIKE_UP || type === T.SPIKE_DOWN) {
        for (let j = 0; j < 2; j++) {
          for (let r = 0; r < 16; r++) {
            const half = Math.floor(r / 4);
            const py = type === T.SPIKE_UP ? y + r : y + 15 - r;
            rect(c, '#571f38', x + j * 8 + 3 - half, py, 2 + 2 * half, 1);
            if (r > 1) rect(c, r < 6 ? '#ffdec2' : '#ff554e', x + j * 8 + 4 - half, py, 2 * half, 1);
          }
        }
      } else if (type === T.UPDRAFT) {
        rect(c, '#b0ffeb55', x, y, 16, 16);
        const dy = y + 12 - ((t * 18 + col * 3) % 12);
        for (let d = -3; d <= 3; d++) rect(c, '#edfffc', x + 8 + d, dy + Math.abs(d), 1, 2);
      }
      if (deco[i] === DECO.FLOWER) sprite(c, 'flower', x + 8, y + 16);
      if (deco[i] === DECO.TUFT) tuft(c, x + 3, y + 16);
      if (deco[i] === DECO.CRYSTAL) sprite(c, 'crystal', x + 8, y + 16);
    }
  }
}

function fixtures(c: Pen, g: Game, t: number) {
  for (const p of g.world.platforms) {
    const horiz = p.axis === 'x';
    for (let z = p.min; z <= p.max; z += 6) {
      rect(c, '#ffffffa1', (horiz ? z : p.x) + PLATFORM_W / 2, (horiz ? p.y : z) + 2, 2, 2);
    }
    rect(c, '#482b54', p.x, p.y, PLATFORM_W, 6);
    rect(c, '#ac629b', p.x + 1, p.y + 2, PLATFORM_W - 2, 3);
    rect(c, '#fff6bd', p.x, p.y, PLATFORM_W, 2);
    for (let dx = 4; dx < PLATFORM_W; dx += 8) rect(c, '#fde284', p.x + dx, p.y + 3, 2, 1);
  }
  for (const s of g.world.springs) {
    rect(c, '#1b5738', s.x + 6, s.y + 7, 4, 9);
    const y = s.y + 7 + Math.round(s.squash * 16);
    rect(c, '#1b5738', s.x, y, 16, 5);
    rect(c, '#a6f54c', s.x + 1, y + 1, 14, 3);
    rect(c, '#ffffa6', s.x + 2, y, 12, 2);
    for (let i = -3; i <= 3; i++) rect(c, '#265246', s.x + 8 + i, y - 5 + Math.abs(i), 1, 2);
  }
  for (const point of g.checkpoints) {
    const x = point.x + 5;
    const y = point.y + 8;
    rect(c, '#52323f', x - 2, y, 4, 24);
    if (point.lit) disk(c, x, y, 14, '#fff8ab8f');
    rect(c, '#48283e', x - 6, y - 5, 12, 12);
    rect(c, '#48283e', x - 7, y - 6, 14, 3);
    rect(c, '#48283e', x - 3, y - 8, 6, 2);
    rect(c, point.lit ? '#ffbc34' : '#9586ad', x - 4, y - 3, 8, 8);
    if (point.lit) spark(c, x, y, '#fffad3');
  }
  const { x, y } = g.gate;
  disk(c, x + 4, y + 13, 20, '#fffccc4d');
  disk(c, x + 4, y + 9, 13, '#352544');
  rect(c, '#352544', x - 9, y + 9, 27, 19);
  disk(c, x + 4, y + 9, 10, '#fce48a');
  rect(c, '#fce48a', x - 6, y + 9, 21, 19);
  disk(c, x + 4, y + 10, 8, '#6251ac');
  rect(c, '#6251ac', x - 4, y + 10, 17, 18);
  disk(c, x + 4, y + 11, 5, '#fff5a1');
  disk(c, x + 6, y + 9, 4, '#6251ac');
  spark(c, x + 4, y + 22 + 2 * Math.sin(t * 4));
}

type Particle = { x: number; y: number; dx: number; dy: number; color: string; life: number };

export class Scene {
  particles: Particle[] = [];
  camera = 0;
  clock = 0;

  effect(event: GameEvent) {
    const dust = event.type === 'jump' || event.type === 'land';
    const color = dust ? '#ffffdb' : event.type === 'tumble' ? '#ff6644' : '#ffe265';
    for (let i = 0; i < (dust ? 4 : 10); i++) {
      this.particles.push({
        color, x: event.x, y: event.y + (dust ? 6 : 0),
        dx: Math.random() * 90 - 45, dy: Math.random() * -65, life: dust ? 0.18 : 0.45,
      });
    }
  }

  draw(c: Pen, g: Game, dt: number, reduced: boolean) {
    this.clock += dt;
    const t = reduced ? 0 : this.clock;
    const width = c.canvas.width;
    const p = g.player;
    const target = Math.max(0, Math.min(g.world.cols * TILE - width, p.x - width * 0.38));
    if (reduced || Math.abs(target - this.camera) > width / 3) this.camera = target;
    else this.camera += (target - this.camera) * (1 - Math.exp(-dt * 12));
    const camera = Math.round(this.camera);
    c.imageSmoothingEnabled = false;
    backdrop(c, g.def.theme, camera, t);
    c.save();
    c.translate(-camera, 0);
    terrain(c, g, camera, t);
    fixtures(c, g, t);
    for (const item of g.pickups) {
      if (item.taken || item.x < camera - 20 || item.x > camera + width + 20) continue;
      const x = item.x + item.w / 2;
      const y = item.y + item.h + Math.sin(t * 4 + item.x) * 1.5;
      disk(c, x, y - item.h / 2, item.h, '#fff77b36');
      sprite(c, item.kind, x, y);
      if (item.kind !== 'seed') spark(c, x + 7, y - 12);
    }
    for (const e of g.enemies) {
      if (e.state === 'gone' || e.x < camera - 20 || e.x > camera + width + 20) continue;
      const x = Math.round(e.x + e.w / 2);
      const y = Math.round(e.y + e.h);
      if (e.state === 'squashed') {
        rect(c, '#682547', x - 7, y - 2, 14, 2);
        continue;
      }
      if (e.kind !== 'wisp') {
        const d = Math.round(Math.sin(t * 15));
        for (const side of [-1, 1]) rect(c, '#251e36', x + side * (3 + d) - 2, y - 2, 4, 2);
      }
      sprite(c, e.kind, x, y - 1, e.dir > 0);
    }
    if (p.invuln <= 0 || Math.floor(p.invuln * 12) % 2 === 0 || reduced) {
      c.save();
      c.translate(Math.round(p.x + p.w / 2), Math.round(p.y + p.h));
      if (g.status === 'tumbling' && !reduced) c.rotate(g.statusTime * 10);
      c.scale(p.facing, 1);
      moss(c, t, !p.onGround ? 'air' : Math.abs(p.vx) > 10 ? 'run' : 'idle', p.bloom, p.gliding);
      c.restore();
    }
    for (const a of this.particles) {
      a.x += a.dx * dt;
      a.y += a.dy * dt;
      a.dy += dt * 175;
      a.life -= dt;
      rect(c, a.color, a.x, a.y, 2, 2);
    }
    this.particles = this.particles.filter(a => a.life > 0);
    c.restore();
  }
}
