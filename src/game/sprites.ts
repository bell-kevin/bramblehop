/*
 * All of Bramblehop's characters and items are original pixel art, written
 * here as rows of palette letters ('.' is see-through) and turned into small
 * canvases once at start-up.
 */

const PALETTE: Record<string, string> = {
  k: '#1d2a1b', // outline
  g: '#5fae3e', // moss
  G: '#9ad65f', // moss highlight
  d: '#3d7d2c', // moss shade
  w: '#ffffff',
  p: '#1a1a22', // pupil
  c: '#f29b9b', // cheek
  l: '#b8e36c', // leaf
  s: '#6b4f2a', // stem
  f: '#7a5230', // feet
  y: '#ffd84a', // petal / glow
  Y: '#fff6b0',
  o: '#f08a3c',
  O: '#ffb878',
  a: '#ffc93c', // acorn gold
  A: '#fff1a8',
  n: '#a8742a', // acorn cap
  N: '#d39a45',
  u: '#7b4fc0', // grubble shell
  U: '#a57ee6',
  b: '#8a5a3b', // thornback body
  B: '#b47c53',
  t: '#efe6c6', // thorns
  i: '#bfe9ff', // wisp
  I: '#effaff',
  h: '#e2663d', // hopper
  H: '#ffa070',
  e: '#3e9b8f', // spring
  E: '#7fd8c8',
};

const MOSS_TOP = ['.......lll......', '......ll.s......', '.........s......'];
const BLOOM_TOP = ['......y.y.y.....', '.....yyyoyyy....', '......yyyyy.....'];
const MOSS_BODY = [
  '.....kkkkkk.....',
  '....kGGggggk....',
  '...kGgggggggk...',
  '...kgwwggwwgk...',
  '..kggwpggwpggk..',
  '..kgggggggggdk..',
  '..kgcggkkgcgdk..',
  '..kggggggggddk..',
  '...kdggggggdk...',
  '....kkkkkkkk....',
];
const FEET = {
  stand: ['.....ff..ff.....', '.....kk..kk.....', '................'],
  run1: ['....ff....ff....', '....kk....kk....', '................'],
  run2: ['......ffff......', '......kkkk......', '................'],
  air: ['.....kffffk.....', '................', '................'],
};

function moss(top: string[], feet: string[]): string[] {
  return [...top, ...MOSS_BODY, ...feet];
}

export const SPRITES = {
  mossStand: moss(MOSS_TOP, FEET.stand),
  mossRun1: moss(MOSS_TOP, FEET.run1),
  mossRun2: moss(MOSS_TOP, FEET.run2),
  mossAir: moss(MOSS_TOP, FEET.air),
  bloomStand: moss(BLOOM_TOP, FEET.stand),
  bloomRun1: moss(BLOOM_TOP, FEET.run1),
  bloomRun2: moss(BLOOM_TOP, FEET.run2),
  bloomAir: moss(BLOOM_TOP, FEET.air),
  grubble1: [
    '....kkkkkk......',
    '...kuUUuuuk.....',
    '..kuUuuuuuuk....',
    '.kuuuuuuuuuuk...',
    'kwkuuuuuuuuuk...',
    'kkkuuuuuuuuuk...',
    '.kkkkkkkkkkkk...',
    '..f.f..f..f.....',
  ],
  grubble2: [
    '....kkkkkk......',
    '...kuUUuuuk.....',
    '..kuUuuuuuuk....',
    '.kuuuuuuuuuuk...',
    'kwkuuuuuuuuuk...',
    'kkkuuuuuuuuuk...',
    '.kkkkkkkkkkkk...',
    '.f..f..f..f.....',
  ],
  grubbleFlat: ['..kkkkkkkkkk....', '.kuUuuuuuuuuk...', 'kkkkkkkkkkkkkk..'],
  thornback1: [
    '..t..t..t..t....',
    '.ktkktkktkktk...',
    '.kbbbbbbbbbbbk..',
    'kbBBbbbbbbbbbk..',
    'kwkbbbbbbbbbbk..',
    'kkbbbbbbbbbbbk..',
    '.kkkkkkkkkkkk...',
    '..f.f....f.f....',
  ],
  thornback2: [
    '..t..t..t..t....',
    '.ktkktkktkktk...',
    '.kbbbbbbbbbbbk..',
    'kbBBbbbbbbbbbk..',
    'kwkbbbbbbbbbbk..',
    'kkbbbbbbbbbbbk..',
    '.kkkkkkkkkkkk...',
    '.f.f....f.f.....',
  ],
  wisp1: [
    '....kkkk....',
    '..kkiiiikk..',
    '.kiiIIIIiik.',
    'kiIIpIIpIIik',
    'kiIIIIIIIIik',
    '.kiIIIIIIik.',
    '..kiikkiik..',
    '...kk..kk...',
  ],
  wisp2: [
    '....kkkk....',
    '..kkiiiikk..',
    '.kiiIIIIiik.',
    'kiIIpIIpIIik',
    'kiIIIIIIIIik',
    '.kiIIIIIIik.',
    '..kikkkkik..',
    '..kk....kk..',
  ],
  hopper: [
    '...kkkkkk...',
    '..khhHHhhk..',
    '.khwphhwphk.',
    '.khhhhhhhhk.',
    '.khhhkkhhhk.',
    '..khhhhhhk..',
    '.kkkk..kkkk.',
  ],
  hopperJump: [
    '...kkkkkk...',
    '..khhHHhhk..',
    '.khwphhwphk.',
    '.khhhhhhhhk.',
    '.khhhkkhhhk.',
    '..khhhhhhk..',
    '..kk....kk..',
    '.kk......kk.',
  ],
  seed: ['...kk...', '..kyyk..', '.kyYYyk.', '.kyYYyk.', '.kyyyyk.', '..kyyk..', '...kk...'],
  acorn: [
    '.....s......',
    '...kkkkkk...',
    '..knNNnnnk..',
    '.knNnnnnnnk.',
    '.kkkkkkkkkk.',
    '..kaaaaAak..',
    '..kaaaaaAk..',
    '..kaaaaaak..',
    '...kaaaak...',
    '....kaak....',
    '.....kk.....',
  ],
  bloom: [
    '....y..y....',
    '...yyyyyy...',
    '..yyyooyyy..',
    '.yyyoOOoyyy.',
    '..yyoOOoyy..',
    '...yyooyy...',
    '....yyyy....',
    '.....s......',
    '...lls......',
    '.....s......',
  ],
  spring: [
    '..kkkkkkkkkkkk..',
    '.kEEEEEEEEEEEEk.',
    '..keeeeeeeeeek..',
    '......kssk......',
    '.....ks..sk.....',
    '......kssk......',
    '.....ks..sk.....',
    '....kkkkkkkk....',
  ],
  springSquash: [
    '..kkkkkkkkkkkk..',
    '.kEEEEEEEEEEEEk.',
    '..keeeeeeeeeek..',
    '.....kssssk.....',
    '....kkkkkkkk....',
  ],
} satisfies Record<string, string[]>;

export type SpriteName = keyof typeof SPRITES;

export type SpriteImage = HTMLCanvasElement;

const cache = new Map<string, SpriteImage>();

/** Draws a sprite into its own canvas, optionally mirrored, once per sprite. */
export function spriteImage(name: SpriteName, flip = false): SpriteImage {
  const key = `${name}${flip ? '<' : '>'}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = SPRITES[name];
  const w = Math.max(...rows.map((r) => r.length));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = rows.length;
  const ctx = canvas.getContext('2d')!;
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = PALETTE[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(flip ? w - 1 - x : x, y, 1, 1);
    }
  });
  cache.set(key, canvas);
  return canvas;
}

/** A sprite as a PNG data URL, for the menus. */
export function spriteUrl(name: SpriteName, scale = 4): string {
  const img = spriteImage(name);
  const c = document.createElement('canvas');
  c.width = img.width * scale;
  c.height = img.height * scale;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL();
}

export const PALETTE_KEYS = new Set(Object.keys(PALETTE));
