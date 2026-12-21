import { TILE, ROWS, PLATFORM_W } from './game/constants.ts';
import { T, DECO, type Theme } from './game/level.ts';
import { type Game, type Enemy, type GameEvent } from './game/game.ts';

let c: CanvasRenderingContext2D;
const H = ROWS * TILE;
let width = 420;
let time = 0;
const ink = '#153740';
const sun = '#ffdd4a';
const cream = '#fffbdc';
const tau = Math.PI * 2;
const { sin, cos, floor } = Math;

function fill(color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function finish(color: string, line = '', size = 1) {
  if (color) {
    c.fillStyle = color;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = size;
    c.stroke();
  }
}

function oval(x: number, y: number, w: number, h: number, color: string, line = '', size = 1, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, tau);
  finish(color, line, size);
}

function path(d: string, color: string, line = '', size = 1) {
  const p = new Path2D(d);
  if (color) {
    c.fillStyle = color;
    c.fill(p);
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = size;
    c.stroke(p);
  }
}

function at(x: number, y: number, scale = 1) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
}

function sky(top: string, bottom: string) {
  const gradient = c.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, top);
  gradient.addColorStop(0.76, bottom);
  c.fillStyle = gradient;
  c.fillRect(0, 0, width, H);
}

function star(x: number, y: number, scale: number, color = cream) {
  at(x, y, scale);
  path('M0 -3 Q.4 -.5 2 0 Q.4 .5 0 3 Q-.4 .5 -2 0 Q-.4 -.5 0 -3', color);
  c.restore();
}

function cloud(x: number, y: number, scale: number, color: string) {
  at(x, y, scale);
  path('M-35 0 Q-33 -5 -25 -4 Q-23 -16 -12 -12 C-8 -27 14 -25 14 -10 Q26 -12 27 -5 Q34 -5 38 0Z', color);
  oval(0, 0, 36, 1.8, color);
  oval(27, 5, 14, 1, color);
  c.restore();
}

function crystal(x: number, y: number, k: number, color: string) {
  at(x, y, k);
  path('M-6 0L-8 -9L-5 -7L-3 -18L2 -24L4 -18L4 -10L10 -15L7 0Z', color);
  path('M-3 -18L2 -24L0 -2ZM4 -10L10 -15L4 -1Z', '#c7ffff55');
  c.restore();
}

function background(theme: Theme, camera: number, home: boolean) {
  const cave = theme === 'cave';
  const high = theme === 'sky';
  if (cave) sky('#181b42', '#367898');
  else if (high) sky('#8f88ee', '#ffdbac');
  else sky('#5dc8ec', '#fff6b8');

  if (!cave) {
    const sx = width * 0.77;
    for (const r of [48, 36, 26, 19]) oval(sx, 47, r, r, r === 19 ? '#fffbd7' : '#fffcc832');
    const drift = camera * 0.1 + time * 1.4;
    for (let i = floor(drift / 114); i * 114 < drift + width + 70; i++) {
      cloud(i * 114 + 34 - drift, 39 + 22 * (i % 3), 0.65 + (i % 2) * 0.45, '#fffef0c9');
    }
    at(width * 0.18, 61 + 2 * sin(time));
    path('M-8 6Q-5 6 -4 8Q-3 5 0 5M3 1Q7 1 9 4Q11 0 15 0', '', '#39869d', 1.1);
    c.restore();
  }
  for (let j = 0; j < 3; j++) {
    const off = camera * (0.14 + 0.16 * j);
    const stride = 75 - 16 * j;
    const color = (
      cave
        ? ['#255378', '#253866', '#20284c']
        : high
          ? ['#edb2b8', '#c796c4', '#9c83c1']
          : ['#83caa9', '#52b5a0', '#308e84']
    )[j];
    for (let i = floor(off / stride) - 2; i * stride < off + width + stride; i++) {
      const x = i * stride - off;
      const y = 112 + 31 * j + 23 * sin(i * 17 + j * 5) + 9 * sin(i * 23);
      at(x, y, stride / 60);
      if (cave) {
        crystal(0, 100, 4.5, color);
        fill(color, -36, 98, 75, 110);
      } else {
        path('M-50 200Q-41 0 0 0Q34 0 44 200Z', color);
        path('M0 0Q34 0 44 200L-10 190Q23 20 0 0', '#faffd62e');
        if (j === 1) {
          for (let k = -2; k <= 2; k++) {
            at(k * 8, k * k * 4, 1 + 0.32 * sin(k + i));
            path('M-7 3L-4 -6H-6L0 -21L6 -6H4L7 3Z', color);
            c.restore();
          }
        }
      }
      c.restore();
    }
  }
  if (!cave) {
    for (let i = -1; i * 65 < width + 130; i++) {
      const x = i * 65 - ((camera * 0.55) % 130);
      if (high) cloud(x, 188 + (i % 2) * 28, 2.2, '#fff2e4');
      else {
        oval(x, 214, 52, 38, '#207e76');
        oval(x + 24, 221, 38, 26, '#176769');
      }
    }
    if (home) {
      fill('#46bdc3', 0, 173, width, 65);
      for (let i = 0; i < 32; i++) {
        const x = width * ((i * 0.413 + 0.01 * time) % 1);
        oval(x, 176 + ((i * 13) % 35), 3 + 6 * (i % 3), 0.5, '#fffbd88c');
      }
    }
  }
  for (let i = 0; i < width / 9; i++) {
    const x = (i * 78.476 + 4 * time) % width;
    const y = 28 + ((i * 91.75) % 166) + 6 * sin(time * 0.9 + i);
    oval(x, y, 0.6, 0.6, cave ? '#97fff3' : '#fffdc4');
  }
}

// A leaf-eared garden sprite, drawn from the feet up so the silhouette
// stays anchored on platforms while the stride and scarf animate.
function moss(stride: number, air: boolean, bloom: boolean, glide: boolean) {
  const leaf = bloom ? '#ffcc41' : '#a4dc4a';
  const dark = bloom ? '#ff892f' : '#42a552';
  const lift = air ? 0.8 : Math.abs(stride) * 0.8;
  oval(-2.8 - stride * 1.6, -1 - lift, 2.4, 1.35, '#674440', ink);
  oval(2.6 + stride * 1.6, -1 - (air ? 2 : 0), 2.5, 1.35, '#875845', ink);
  c.translate(0, -lift);
  path('M-3 -7 Q-13 -8 -9 -2L-6 -3L-6 -2L-2 -5Z', '#ef543e', ink);
  oval(0, -4.5, 4.3, 3.7, dark, ink);
  oval(0.9, -4, 2.2, 2.3, cream);
  oval(-3.5, -4, 1.7, 2, cream, ink, 0.7);
  oval(3.9, -4, 1.4, 1.8, cream, ink, 0.7);
  oval(0, -6.4, 5, 1.6, '#ff6535', ink, 0.8);
  at(-0.8, -14);
  c.rotate(glide ? 0 : -0.15 + sin(time * 3) * 0.11);
  if (glide) c.scale(1.65, 0.65);
  path('M0 0Q-8 0 -8 -6Q-1 -7 0 0Q0 -8 7 -8Q8 0 0 0Z', leaf, ink);
  path('M-6 -4L0 0L5 -6', '', dark, 0.8);
  c.restore();
  oval(-0.3, -11, 6.7, 5.6, leaf, ink, 1);
  path('M-6 -11Q-5 -15 -2 -15', '', '#ecff98', 1.1);
  oval(0.8, -10, 5.2, 3.9, cream, ink, 0.7);
  const blink = time % 4.5 > 4.36;
  for (const x of [-1.2, 3.3]) {
    oval(x, -10.4, 0.78, blink ? 0.2 : 1.33, ink);
    if (!blink) oval(x + 0.2, -11, 0.23, 0.3, cream);
    oval(x * 1.4 - 0.35, -8.8, 0.85, 0.52, '#ff9b76');
  }
  path('M.4 -9Q1 -8 1.9 -9', '', ink, 0.5);
}

function flower(x: number, y: number, scale: number, color: string) {
  at(x, y, scale);
  fill('#3d914a', -0.6, -7, 1.2, 7);
  oval(1.5, -3, 2.5, 1, '#a2d33e', '', 1, -0.5);
  for (let i = 0; i < 5; i++) oval(cos((i * tau) / 5) * 2.6, -8 + sin((i * tau) / 5) * 2.6, 2, 2, color);
  oval(0, -8, 1.9, 1.9, '#ffb321');
  c.restore();
}

function leafCluster(x: number, y: number, scale: number, light: string, shade: string) {
  at(x, y, scale);
  for (let i = 0; i < 6; i++) {
    const h = 27 + 6 * sin(i * 2);
    oval(i * 14 - 36, 10, 18, h, shade);
    oval(i * 14 - 36, 4, 18, h - 3, light);
    oval(i * 14 - 39, 9 - h, 6, 2, '#e1fa9a55', '', 1, -0.44);
  }
  c.restore();
}

export function title(ctx: CanvasRenderingContext2D, t: number) {
  begin(ctx, t);
  background('meadow', 0, true);
  const small = width < 230;
  const inset = small ? 1 : width * 0.1;
  for (const sign of [1, -1]) {
    at(sign === 1 ? 0 : width, 0);
    c.scale(sign, 1);
    at(small ? -17 : 0, 0);
    if (small) c.scale(Math.min(0.82, width / 198), 1);
    path('M-12 -10L31 -10Q12 51 28 98Q54 90 69 58Q65 90 31 111Q37 177 61 205H-12Z', '#216257');
    path('M21 113Q25 174 50 206H23Q6 158 21 113Z', '#347353');
    leafCluster(24, 29, 1.18, '#35995a', '#28674e');
    leafCluster(17, 0, small ? 1.28 : 1.7, '#87bf3d', '#59a344');
    leafCluster(34, 191, 0.95, '#57b04e', '#30714f');
    c.restore();
    c.restore();
  }
  const base = small ? 204 : 198;
  fill('#255546', 0, base, width, H - base);
  fill('#4d9943', 0, base, width, 11);
  for (let i = 0; i * 13 < width + 13; i++) {
    oval(i * 13, base + 4, 10, 8 + 3 * sin(i * 3), '#74bf38');
    oval(i * 13, base + 1, 10, 4, '#b3df43');
    oval(i * 13, base - 1, 9, 1.9, '#e0f369');
    if (i % 3 === 0) flower(i * 13, base, 1 + 0.4 * sin(i), i % 2 ? cream : '#ff8880');
    oval(i * 13, base + 22 + 4 * sin(i), 5, 2, '#1b443c', '', 1, 0.35 * sin(i));
  }
  const playerX = small ? width * 0.35 : inset + width * 0.12;
  oval(playerX, base, small ? 16 : 32, 4, '#4e8d35');
  at(playerX, base - 1, small ? 2 : 3.25);
  moss(0, false, false, false);
  c.restore();
  for (let i = 0; i < 3; i++) {
    at(
      playerX + (small ? 23 : 37) + i * (small ? 10 : 16),
      base - 25 - 8 * sin(i * 1.7) + 1.5 * sin(t * 2 + i),
      small ? 1 : 1.45,
    );
    pickup('seed');
    c.restore();
  }
  leafCluster(0, 232, small ? 0.74 : 1.2, '#298457', '#164e42');
  leafCluster(width, 232, small ? 0.8 : 1.1, '#298457', '#164e42');
}

function pickup(kind: 'seed' | 'acorn' | 'bloom') {
  if (kind === 'seed') {
    oval(0, 0, 6.6, 7.5, '#fff27766');
    oval(0, 0, 3.4, 4.3, sun, '#9c510c', 0.85, 0.38);
    oval(-0.8, -1, 1.2, 2.3, cream, '', 1, 0.38);
    star(3, -3, 0.65);
  } else if (kind === 'acorn') {
    oval(0, 0, 9, 9, '#fff58466');
    c.rotate(0.53);
    path('M-5 -1Q-6 3 0 7Q6 3 5 -1Z', '#ffac1f', '#743520');
    path('M-3 0Q-3 2 -1 3', '', cream, 1.5);
    path('M-6 -1Q-6 -5 -1 -5L0 -8H2L1 -5Q6 -5 6 -1Z', '#a6db39', '#613f29');
    star(-7, 0, 1);
  } else {
    oval(0, 0, 9, 9, '#ffec74aa');
    for (let i = 0; i < 7; i++) oval(cos((i * tau) / 7) * 4, sin((i * tau) / 7) * 4, 2.6, 2.6, sun, '#bc5a20', 0.6);
    oval(0, 0, 3.3, 3.3, '#ff742e', '#753a33');
    star(0, 0, 0.82);
  }
}

function enemy(e: Enemy) {
  if (e.state === 'gone') return;
  at(e.x + e.w / 2, e.y + e.h);
  c.scale(e.dir, e.state === 'squashed' ? 0.2 : 1);
  if (e.kind === 'wisp') {
    const flap = sin(time * 23);
    oval(-5, -9 + flap * 2, 4, 2.3, cream, ink, 0.6, 0.5);
    oval(5, -9 + flap * 2, 4, 2.3, cream, ink, 0.6, -0.5);
  } else {
    const stride = sin(time * 10);
    oval(-4 - stride, -1, 2, 1.6, ink);
    oval(4 + stride, -1, 2, 1.6, ink);
  }
  if (e.kind === 'hopper') {
    oval(-4, -11, 2, 3, '#ad69d0', ink);
    oval(3, -11, 2, 3, '#ad69d0', ink);
  }
  const color = { grubble: '#ef6943', wisp: '#428dd6', thornback: '#bc2448', hopper: '#ad69d0' }[e.kind];
  oval(0, -5, 6.5, 5, color, ink);
  if (e.kind === 'thornback') path('M-7 -7L-7 -13L-3 -10L0 -15L3 -10L7 -13L7 -7Z', cream, '#7a1830', 0.9);
  else oval(-3, -8, 1.4, 0.55, '#ffffffaa');
  oval(1, -5, 4.6, 3, ink);
  fill(cream, -1.5, -6.5, 1.5, 2.6);
  fill(cream, 2, -6.5, 1.5, 2.6);
  c.restore();
}

function tiles(g: Game, camera: number) {
  const { cols, tiles, crumble } = g.world;
  const { rows, theme } = g.def;
  const [soil, edge, grass, tip] = {
    meadow: ['#754639', '#432e32', '#57a945', '#bcf249'],
    cave: ['#503663', '#271e45', '#2d9c9b', '#78eedb'],
    sky: ['#754c76', '#4d325e', '#e49192', '#fff1cb'],
  }[theme];
  for (let y = 0; y < ROWS; y++) {
    for (let x = floor(camera / TILE); x < Math.min(cols, (camera + width) / TILE); x++) {
      const i = y * cols + x;
      const type = tiles[i];
      const deco = g.level.deco[i];
      if (!type && !deco) continue;
      at(x * TILE, y * TILE);
      if (type === T.SOLID && rows[y][x] === '#') {
        fill(soil, 0, 0, 16.2, 16.2);
        const top = y === 0 || rows[y - 1][x] !== '#';
        const grain = sin(i * 14);
        oval(6 + grain * 3, 11, 3.5, 1.5, '#280e2a38', '', 1, grain * 0.4);
        oval(12, 6 + grain * 4, 2, 1, '#ffc38744');
        if (rows[y][x - 1] !== '#') fill(edge, 0, 0, 1.5, 16);
        if (rows[y][x + 1] !== '#') fill(edge, 14.5, 0, 1.5, 16);
        if (top) {
          path('M0 0H16V6Q12 10 9 6Q4 12 0 6Z', edge);
          path('M0 0H16V4Q12 8 9 4Q4 10 0 4Z', grass);
          fill(tip, 0, 0, 16.1, 2.4);
          if (grain > 0.1) path('M3 1L1 -4L5 -1L7 -5L8 1Z', tip);
        }
      } else if (type === T.SOLID || type === T.CRUMBLE) {
        if (crumble[i] >= 0) {
          if (crumble[i] > 0) c.translate(sin(time * 85), 0);
          const fragile = type === T.CRUMBLE;
          fill(edge, 0, 0, 16, 16);
          fill(fragile ? '#e29d6b' : '#9b7a64', 1, 1, 14, 13);
          fill(fragile ? '#ffc693' : '#e3bd88', 1, 1, 14, 2);
          if (fragile) path('M6 0L10 6L5 8L9 15M10 6L14 5', '', edge, 1.4);
          else path('M3 4V11H13', '', '#62444c', 1);
        }
      } else if (type === T.SPIKE_UP || type === T.SPIKE_DOWN) {
        if (type === T.SPIKE_DOWN) {
          c.translate(0, 16);
          c.scale(1, -1);
        }
        path('M0 16L1 1L7 12L12 0L16 16Z', '#ed3352', '#681933');
        path('M1 1L6 10L2 8ZM12 1L9 9L13 7Z', cream);
      } else if (type === T.ONEWAY) {
        fill(edge, 0, 0, 16, 5);
        fill('#dda356', 0.5, 0.5, 15, 3.5);
        fill('#ffebab', 0.5, 0.5, 15, 1);
        oval(3, 2.5, 0.7, 0.7, edge);
      } else if (type === T.UPDRAFT) {
        fill('#afffff4d', 0, 0, 16, 16);
        c.translate(0, 13 - ((time * 20) % 12));
        path('M4 2L8 -1L12 2', '', cream, 1.1);
      }
      if (deco === DECO.FLOWER) flower(8, 16, 0.76, cream);
      if (deco === DECO.CRYSTAL) crystal(8, 16, 0.52, '#58e7eb');
      if (deco === DECO.TUFT) path('M3 16L0 10L6 13L8 7L10 13L14 10L12 16Z', grass);
      c.restore();
    }
  }
}

type Spark = { x: number; y: number; life: number; color: string; start: number };
const sparks: Spark[] = [];

export function clearBursts() {
  sparks.length = 0;
}

export function burst(event: GameEvent, now: number) {
  const color =
    event.type === 'shrink' || event.type === 'tumble' ? '#ff8857' : event.type === 'land' ? cream : sun;
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    sparks.push({ x: event.x + cos(a) * 8, y: event.y + sin(a) * 6, life: 0.3 + 0.1 * sin(i), color, start: now });
  }
}

function begin(ctx: CanvasRenderingContext2D, t: number) {
  c = ctx;
  const canvas = c.canvas;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
  const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  width = (w * H) / h;
  time = t;
  c.setTransform(h / H, 0, 0, h / H, 0, 0);
  c.lineJoin = 'round';
  c.lineCap = 'round';
}

export function draw(ctx: CanvasRenderingContext2D, g: Game, reduced: boolean) {
  begin(ctx, reduced ? 0 : g.time);
  const p = g.player;
  const camera = Math.max(0, Math.min(g.world.cols * TILE - width, p.x - width * 0.34));
  background(g.def.theme, camera, false);
  at(-camera, 0);
  tiles(g, camera);
  for (const platform of g.world.platforms) {
    const horizontal = platform.axis === 'x';
    for (let pos = platform.min; pos <= platform.max; pos += 6) {
      oval((horizontal ? pos : platform.x) + PLATFORM_W / 2, (horizontal ? platform.y : pos) + 3, 0.9, 0.9, '#ffffffaa');
    }
    at(platform.x, platform.y);
    fill(ink, 0, 0, PLATFORM_W, 6);
    fill('#39b6bb', 1, 1, PLATFORM_W - 2, 4);
    fill('#b2fff0', 1, 1, PLATFORM_W - 2, 1);
    for (const x of [4, 24, 44]) oval(x, 3.4, 1.3, 1.3, sun, ink, 0.6);
    c.restore();
  }
  for (const s of g.world.springs) {
    at(s.x + 8, s.y + 16);
    if (s.squash > 0) c.scale(1, 0.6);
    path('M-4 0L3 -2L-3 -4L3 -6', '', ink, 1.6);
    oval(0, -7, 7, 2.7, '#a5eb36', ink);
    path('M-3 -7L0 -10L3 -7', '', ink, 1);
    c.restore();
  }
  for (const l of g.checkpoints) {
    at(l.x + 5, l.y);
    fill('#492e3f', -1.5, 13, 3, 19);
    if (l.lit) oval(0, 10, 14, 14, '#ffef6f77');
    path('M-5 5L0 0L5 5V15H-5Z', l.lit ? sun : '#724945', ink, 1.4);
    fill(l.lit ? cream : '#ffc755', -3, 6, 6, 7);
    c.restore();
  }
  at(g.gate.x + 4, g.gate.y + g.gate.h);
  path('M-10 0V-20A10 10 0 0 1 10 -20V0Z', '#28627d', ink, 1.7);
  path('M-7 0V-20A7 7 0 0 1 7 -20V0Z', '#70dfd0', sun, 1.8);
  path('M2 -21A5 5 0 1 0 5 -14Q-1 -14 2 -21Z', cream);
  star(-3, -6 + sin(time * 3), 0.8);
  c.restore();
  for (const pk of g.pickups) {
    if (pk.taken || pk.x < camera - 20 || pk.x > camera + width + 10) continue;
    at(pk.x + pk.w / 2, pk.y + pk.h / 2 + sin(time * 3 + pk.x) * 1.2);
    pickup(pk.kind);
    c.restore();
  }
  for (const e of g.enemies) if (e.x > camera - 20 && e.x < camera + width + 10) enemy(e);
  at(p.x + p.w / 2, p.y + p.h);
  c.scale(p.facing, 1);
  if (p.invuln > 0) c.globalAlpha = 0.68 + 0.26 * cos(time * 18);
  if (!reduced && g.status === 'tumbling') c.rotate(g.statusTime * 8);
  moss((sin(time * 18) * p.vx) / 118, !p.onGround, p.bloom, p.gliding);
  c.restore();
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    const age = (g.time - s.start) / s.life;
    if (age >= 1 || age < 0 || reduced) sparks.splice(i, 1);
    else star(s.x, s.y - age * 14, 1 - age, s.color);
  }
  c.restore();
}
