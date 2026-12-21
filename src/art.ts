// Tiny hand-drawn sprites share one palette. Their anchor is the middle of
// their bottom edge so changing poses never moves the character's feet.
type Pen = CanvasRenderingContext2D;
const palette: Record<string, string> = {
  x: '#24203a', k: '#42314d', p: '#ae456a', r: '#ff6658', o: '#ff9439',
  y: '#ffdb45', s: '#fff5a6', w: '#fff9e7', c: '#f5c69b', b: '#a36855',
  a: '#653b46', h: '#0f6356', g: '#30ae63', l: '#a6e148', m: '#d8f165',
  t: '#4de6cd', i: '#cfffea', u: '#8458ad', v: '#d592ec', e: '#fdb9b2',
};

const art = {
  moss: [
    '....xx..xx......',
    '...xlmxxlmx.....',
    '...xglxxglx.....',
    '....xglxglx.....',
    '...xxlllllxx....',
    '..xlmmllllllx...',
    '.xlmlllllllgxx..',
    '.xlgllllgwwwwx..',
    '.xglllgwwxwwxwx.',
    '.xggglgwexwwxwx.',
    '..xhgggwwewwwcx.',
    '...xhhggwwcccxx.',
    '..xxrrrrroorx...',
    '..xgxxppprxxgx..',
    '..xllgxwwwwxlx..',
    '...xggxcwwcxx...',
    '....xxkkkkxx....',
  ],
  seed: [
    '...kk...', '..kyyk..', '.kyswyk.', '.kyswyk.', '.kyyyok.', '..kook..', '...kk...',
  ],
  acorn: [
    '.......xx....', '......xlx....', '...xxxxgxx...', '..xbboooobx..',
    '.xboooyoobbx.', '.xaoobobobax.', '.xxxxxxxxxxx.', '..xysyyyrox..',
    '..xysyyyrox..', '...xyyyrox...', '....xoox.....', '.....xx......',
  ],
  bloom: [
    '....xxxx....', '.xxxyssyxxx.', 'xysyyssyysyx', 'xyyooooooyyx',
    '.xoyswwsyox.', '.xoswxxwsox.', '.xoyswwsyox.', 'xyyooooooyyx',
    'xysyyssyysyx', '.xxxyssyxxx.', '....xxxx....',
  ],
  grubble: [
    '....xxxxxx....', '..xxrrrrrrxx..', '.xroorrrrpppx.', 'xroorrrrrrpppx',
    'xrrrrrrrrrpppx', 'xxxxxxxxxxxxxx', '.xwwwxwxcwccx.', '.xcwwxwxcwccx.',
    '..xccccccccx..', '...xxxxxxxx...',
  ],
  thornback: [
    '......xx.....', '..xx..xx..xx.', '..xwxxyxxywx.', '..xwrxwrxrwx.',
    'xxxrrrwrrrrxx', 'xwrrpppppprrx', '.xppxxxxxxppx', '.xpxrrxrrrxpx',
    '.xpkxykxyxkpx', '..xkkkkkkkkx.', '...xxxxxxxx..',
  ],
  hopper: [
    '...xx..xx...', '..xlxxxllx..', '.xlwwxwwwgx.', '.xlwxwwxwgx.',
    '.xglgllglgx.', '..xggggggx..', '.xlgwwwwwgx.', 'xlgxwwwwxglx',
    'xggxccccxggx', '.xxxxxxxxxx.',
  ],
  wisp: [
    '..xx.....xx...', '.xtixxxxiitx..', 'xittiiiittix..', 'xtiiiiiittx...',
    'xtixiiixitxxxx', 'xtixiiixitttix', '.xtiiiiittttx.', '..xxtttttxxx..',
    '....xxxxx.....',
  ],
  flower: ['..yy...', '.ywyy..', '.yyyy..', '..hg.l.', 'lghglg.', '.ghgg..', '..hh...'],
  crystal: ['...x...', '..xix..', '..xitx.', 'x.xitx.', 'txxttxx', 'ttxttht', 'htxhhtt', 'hhxhhth'],
};

type Sprite = keyof typeof art;
const sheets = new Map<Sprite, HTMLCanvasElement>();
export function sprite(ctx: Pen, name: Sprite, x: number, y: number, mirror = false) {
  let img = sheets.get(name);
  if (!img) {
    const rows = art[name];
    img = document.createElement('canvas');
    img.width = Math.max(...rows.map(r => r.length));
    img.height = rows.length;
    const pen = img.getContext('2d')!;
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch !== '.') {
        pen.fillStyle = palette[ch];
        pen.fillRect(i, j, 1, 1);
      }
    }));
    sheets.set(name, img);
  }
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (mirror) ctx.scale(-1, 1);
  ctx.drawImage(img, -Math.floor(img.width / 2), -img.height);
  ctx.restore();
}

export function rect(ctx: Pen, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

export function spark(ctx: Pen, x: number, y: number, color = '#fff6b5') {
  rect(ctx, color, x - 2, y, 5, 1);
  rect(ctx, color, x, y - 2, 1, 5);
}

export function moss(ctx: Pen, time: number, pose: 'run' | 'idle' | 'air', bloom: boolean, glide: boolean) {
  const stride = pose === 'run' ? Math.sin(time * 25) : 0;
  const bounce = Math.round(Math.abs(stride)) + (pose === 'idle' && Math.sin(time * 4) < -0.5 ? 1 : 0);
  const diff = pose === 'air' ? 2 : Math.round(stride * 2);
  for (const side of [-1, 1]) {
    const y = side * diff > 0 ? -4 : -3;
    const x = side * (3 + Math.abs(diff)) - 2;
    rect(ctx, palette.x, x, y, 5, 3);
    rect(ctx, palette.b, x + 1, y + 1, 3, 1);
  }
  const tail = Math.round(Math.sin(time * 11));
  rect(ctx, palette.x, -10, -7 - bounce, 7, 4);
  rect(ctx, palette.r, -9, -6 - bounce, 6, 2);
  rect(ctx, palette.x, -13, -7 + tail - bounce, 4, 4);
  rect(ctx, palette.r, -12, -6 + tail - bounce, 4, 2);
  sprite(ctx, 'moss', 0, -2 - bounce);
  if (bloom) {
    if (glide) {
      rect(ctx, palette.h, 0, -24, 1, 6);
      ctx.save();
      ctx.translate(0, -22);
      ctx.scale(2, 1);
      sprite(ctx, 'bloom', 0, 0);
      ctx.restore();
    } else sprite(ctx, 'bloom', -5, -11 - bounce);
  }
}

// The title is lettered on a five-by-seven grid, then given a dark outline,
// a raised golden face, and a warm lower edge.
const glyphs: Record<string, number[]> = {
  B: [30, 19, 19, 30, 19, 19, 30],
  R: [30, 19, 19, 30, 28, 22, 19],
  A: [14, 19, 19, 31, 19, 19, 19],
  M: [17, 27, 31, 21, 17, 17, 17],
  L: [24, 24, 24, 24, 24, 24, 31],
  E: [31, 24, 24, 30, 24, 24, 31],
  H: [25, 25, 25, 31, 25, 25, 25],
  O: [14, 19, 19, 19, 19, 19, 14],
  P: [30, 19, 19, 30, 16, 16, 16],
};

export function logo(ctx: Pen) {
  const text = 'BRAMBLEHOP';
  const cells: [number, number][] = [];
  [...text].forEach((ch, i) => {
    glyphs[ch].forEach((bits, row) => {
      for (let col = 0; col < 5; col++) {
        if (bits & (16 >> col)) cells.push([4 + 3 * (i * 6 + col), 4 + 3 * row + Math.round(Math.abs(i - 4.5) ** 2 / 5)]);
      }
    });
  });
  for (const [x, y] of cells) rect(ctx, '#14393b', x - 2, y - 2, 7, 10);
  for (const [x, y] of cells) rect(ctx, '#88433d', x, y, 3, 5);
  for (const [x, y] of cells) {
    const green = x > 125;
    rect(ctx, green ? '#b4f667' : '#ffe672', x, y, 3, 3);
    if (y > 17) rect(ctx, green ? '#69cd52' : '#ffae3b', x, y, 3, 3);
    if (!cells.some(([a, b]) => a === x && b === y - 3)) rect(ctx, '#ffffcf', x, y, 3, 1);
  }
}
