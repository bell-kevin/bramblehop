import { STEP } from './game/constants.ts';
import { createGame, step, resultOf, type Game, type GameEventType } from './game/game.ts';
import { LEVELS, WORLDS, levelIndex } from './game/levels.ts';
import {
  acornCount,
  continueLevel,
  emptySave,
  formatTime,
  isUnlocked,
  parseSave,
  recordFinish,
  type Settings,
} from './game/save.ts';
import { burst, draw, title } from './paint.ts';
import { enableAudio, effect, music } from './audio.ts';

const get = (id: string) => document.getElementById(id)!;
const root = document.querySelector('main')!;
const menu = get('menu');
const controls = get('controls');
const notice = get('notice');
const hud = get('hud');
const loot = get('loot');
const progress = document.querySelector('progress')!;
const storageKey = 'bramblehop.v1';
const order = LEVELS.map((l) => l.id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(any-pointer: coarse)');

type Screen = 'home' | 'play' | 'pause' | 'map' | 'guide' | 'settings' | 'finish' | 'reset';
type Key = 'left' | 'right' | 'jump';
let page: Screen = 'home';
let game: Game | undefined;
let save = emptySave();
let saved = true;
let bannerUntil = 0;
let lastTime = 0;
let lastPaint = -Infinity;
let elapsed = 0;
let jumpQueued = false;
const keys = new Map<string, Key>();
const pointers = new Map<number, Key>();
const keyCodes: Record<string, Key> = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'jump',
  KeyW: 'jump',
  ArrowUp: 'jump',
};

try {
  save = parseSave(localStorage.getItem(storageKey));
} catch {
  saved = false;
}

function write() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(save));
    saved = true;
  } catch {
    saved = false;
  }
}

function reduced() {
  return save.settings.motion === 'reduced' || (save.settings.motion === 'system' && reduce.matches);
}

function layout() {
  const touch =
    save.settings.touch === 'on' ||
    (save.settings.touch === 'auto' && (coarse.matches || navigator.maxTouchPoints > 0));
  controls.hidden = page !== 'play' || !touch;
  controls.dataset.size = save.settings.buttonSize;
  root.classList.toggle('with-touch', !controls.hidden);
  root.classList.toggle('reduced', reduced());
}
coarse.addEventListener('change', layout);
reduce.addEventListener('change', layout);

function button(action: string, label: string, style = '') {
  return `<button class="${style}" data-action="${action}">${label}</button>`;
}

function icon(path: string) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
}

const play = icon('M6 3L20 12L6 21Z');
const map = icon('M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22');
const gear = icon(
  'M12 8A4 4 0 1 1 12 16A4 4 0 1 1 12 8ZM10 2H14L15 5L18 4L21 7L20 10L23 11V14L20 15L21 18L18 21L15 20L14 22H10L9 20L6 21L3 18L4 15L1 14V11L4 10L3 7L6 4L9 5Z',
);
const help = icon('M7 8A5 5 0 1 1 14 12Q12 13 12 15M12 19V20');
const lock = icon('M6 10V7A6 6 0 0 1 18 7V10M4 10H20V22H4Z');
const home = icon('M2 11L12 2L22 11M5 9V21H19V9');
const seedIcon = '<i class="seed"></i>';
const acornIcon = '<i class="acorn"></i>';

function splash() {
  return `<nav>
    <button class="round" aria-label="How to play" title="How to play" data-action="guide">${help}</button>
    <button class="round" aria-label="Settings" title="Settings" data-action="settings">${gear}</button>
  </nav>
  <div id="splash">
    <h1>Bramble<span>hop</span></h1>
    <div class="actions">
      ${button('start', play + (save.last ? 'Continue' : 'Play'), 'primary')}
      ${button('map', map + 'Trail map')}
    </div>
  </div>
  <footer><span>${acornIcon} ${acornCount(save)} / 27</span>
    <a href="https://github.com/bell-kevin/bramblehop" target="_blank" rel="noopener">Source code</a>
  </footer>`;
}

function trail() {
  const chapters = WORLDS.map((world) => {
    const levels = LEVELS.filter((l) => l.world === world.number)
      .map((l) => {
        const record = save.levels[l.id];
        const open = isUnlocked(save, order, l.id);
        return `<button class="level" data-action="level-${l.id}" ${open ? '' : 'disabled'}>
        <span>${l.id} · ${l.name}</span>
        ${
          !open
            ? lock
            : record?.done
              ? `<small>${record.acorns.filter(Boolean).length}${acornIcon} ${record.bestSeeds}${seedIcon} ${formatTime(record.bestTime ?? 0)}</small>`
              : play
        }
      </button>`;
      })
      .join('');
    return `<h3>${world.name}</h3>${levels}`;
  }).join('');
  return `<h2>Trail map</h2>${chapters}`;
}

function select(key: keyof Settings, label: string, values: string[]) {
  return `<label>${label}<select data-setting="${key}">${values
    .map((v) => `<option value="${v}"${save.settings[key] === v ? ' selected' : ''}>${v}</option>`)
    .join('')}</select></label>`;
}

function settings() {
  return `<h2>Settings</h2>
    <label>Sound effects<input type="checkbox" data-setting="sound" ${save.settings.sound ? 'checked' : ''}></label>
    <label>Music<input type="checkbox" data-setting="music" ${save.settings.music ? 'checked' : ''}></label>
    ${select('touch', 'Touch buttons', ['auto', 'on', 'off'])}
    ${select('buttonSize', 'Button size', ['small', 'medium', 'large'])}
    ${select('motion', 'Motion', ['system', 'reduced', 'full'])}
    ${game ? '' : button('reset', 'Erase progress…', 'quiet')}`;
}

function guide() {
  return `<h2>How to play</h2>
    <p>Guide Moss to the <b>moongate</b> at the right end of each trail. Touch a lantern to set your checkpoint. You have unlimited tries.</p>
    <p><b>Run</b> with A / D or ← / →. <b>Jump</b> with Space, W or ↑. On touchscreens hold a direction and tap the up button with your other thumb. Hold longer to jump higher.</p>
    <p>Collect glowseeds ${seedIcon} and three golden acorns ${acornIcon} per trail. Grab a yellow flower for one extra hit and hold jump to glide.</p>
    <p>Land on enemies to bounce. Avoid spiked backs and red thorns. Green springs launch you, updrafts lift you and cracked blocks break underfoot.</p>
    <p>Press P or Esc to pause. Your best runs are saved on this device.</p>`;
}

function finish(g: Game) {
  const next = LEVELS[levelIndex(g.def.id) + 1];
  const run = resultOf(g);
  return `<h3>${g.def.name}</h3>
    <h2>${next ? 'Trail cleared!' : 'Summit reached!'}</h2>
    <p class="stats">${acornIcon} ${run.acorns.filter(Boolean).length} / 3 &nbsp; ${seedIcon} ${run.seeds} / ${run.seedsTotal}</p>
    <p class="stats">${formatTime(run.time)} · ${run.tumbles} ${run.tumbles === 1 ? 'tumble' : 'tumbles'}</p>
    ${
      next
        ? button('level-' + next.id, play + next.name, 'primary')
        : `<p>Moss made it through all nine trails with <b>${acornCount(save)} of 27 acorns</b>. ${acornCount(save) === 27 ? 'The woodland is whole again!' : 'Revisit the trail map to find the rest.'}</p>`
    }
    ${button('retry', 'Play again')}${button('map', map + 'Trail map')}${button('home', home + 'Home')}`;
}

function panel(screen: Screen) {
  switch (screen) {
    case 'finish':
      return finish(game!);
    case 'pause':
      return `<h3>${game!.def.name}</h3><h2>Paused</h2>
      ${button('play', play + 'Resume', 'primary')}${button('retry', 'Restart level')}
      ${button('guide', help + 'How to play')}${button('settings', gear + 'Settings')}${button('home', home + 'Home')}`;
    case 'reset':
      return `<h2>Erase progress?</h2><p>This permanently clears unlocked levels, records and settings on this device.</p>
      ${button('settings', 'Keep progress', 'primary')}${button('confirm', 'Erase everything', 'quiet')}`;
    case 'guide':
      return guide();
    case 'map':
      return trail();
    case 'settings':
      return settings();
    default:
      return '';
  }
}

function show(screen: Screen) {
  const initial = !menu.childElementCount;
  page = screen;
  lastPaint = -Infinity;
  if (screen === 'home' || screen === 'map') game = undefined;
  keys.clear();
  pointers.clear();
  jumpQueued = false;
  highlight();
  elapsed = 0;
  menu.hidden = screen === 'play';
  hud.hidden = screen !== 'play';
  notice.hidden = true;
  root.classList.toggle('playing', screen === 'play');
  layout();
  if (screen === 'play') return;
  const back = ['guide', 'settings', 'map'].includes(screen);
  const warning = saved
    ? ''
    : '<p class="warning">Storage unavailable. Progress lasts until you close this page.</p>';
  menu.className = screen;
  menu.innerHTML =
    screen === 'home'
      ? splash() + warning
      : `<article>${panel(screen)}${warning}${back ? button('back', 'Back', 'primary back') : ''}</article>`;
  if (!initial) {
    const target = menu.querySelector<HTMLElement>(
      '.actions .primary, article button:not(:disabled), article input',
    );
    target?.focus({ preventScroll: true });
  }
}

function start(id: string) {
  if (!isUnlocked(save, order, id)) return;
  game = createGame(LEVELS[levelIndex(id)]);
  save.last = id;
  write();
  get('stage-name').textContent = id + ' · ' + game.def.name;
  show('play');
  announce('Run right to the moongate');
}

function back() {
  if (page === 'play') show('pause');
  else if (page === 'pause') show('play');
  else if (page === 'reset') show('settings');
  else if (page !== 'home') show(game && page !== 'finish' ? 'pause' : 'home');
}

root.addEventListener('click', (e) => {
  const action = (e.target as Element).closest('button')?.dataset.action;
  if (!action) return;
  enableAudio();
  switch (action) {
    case 'start':
      start(continueLevel(save, order));
      break;
    case 'retry':
      start(game!.def.id);
      break;
    case 'confirm':
      save = emptySave();
      write();
      show('home');
      break;
    case 'back':
      back();
      break;
    case 'home':
    case 'play':
    case 'pause':
    case 'guide':
    case 'settings':
    case 'map':
    case 'reset':
      show(action);
      break;
    default:
      if (action.startsWith('level-')) start(action.slice(6));
  }
});

menu.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement | HTMLSelectElement;
  const key = input.dataset.setting as keyof Settings;
  if (!key) return;
  const value = input instanceof HTMLInputElement ? input.checked : input.value;
  save.settings = { ...save.settings, [key]: value };
  write();
  layout();
  if (key === 'sound' && value) effect('seed', save.settings);
});

function highlight() {
  for (const el of controls.querySelectorAll('button')) {
    el.classList.toggle('pressed', [...pointers.values()].includes(el.dataset.key as Key));
  }
}

controls.addEventListener('pointerdown', (e) => {
  const button = (e.target as Element).closest('button');
  if (!button || e.button !== 0) return;
  e.preventDefault();
  const key = button.dataset.key as Key;
  button.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, key);
  if (key === 'jump') jumpQueued = true;
  highlight();
});
controls.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId) || pointers.get(e.pointerId) === 'jump') return;
  const key = document.elementFromPoint(e.clientX, e.clientY)?.closest('button')?.dataset.key;
  if (key === 'left' || key === 'right') {
    pointers.set(e.pointerId, key);
    highlight();
  }
});
function release(e: PointerEvent) {
  pointers.delete(e.pointerId);
  highlight();
}
controls.addEventListener('lostpointercapture', release);
controls.addEventListener('pointerup', release);
controls.addEventListener('pointercancel', release);
controls.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Escape' || (e.code === 'KeyP' && (page === 'play' || page === 'pause'))) {
    if (!e.repeat) back();
    return;
  }
  if (page === 'home' && (e.code === 'Space' || e.code === 'Enter') && e.target === document.body) {
    e.preventDefault();
    if (!e.repeat) {
      enableAudio();
      start(continueLevel(save, order));
    }
    return;
  }
  if (page !== 'play') return;
  const key = keyCodes[e.code];
  if (!key) return;
  e.preventDefault();
  if (e.repeat) return;
  keys.set(e.code, key);
  if (key === 'jump') jumpQueued = true;
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => {
  if (page === 'play') show('pause');
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && page === 'play') show('pause');
});

const messages: Partial<Record<GameEventType, string>> = {
  checkpoint: 'Lantern lit',
  bloom: 'Hold jump to glide',
  acorn: 'Golden acorn!',
  shrink: 'Bloom lost',
  tumble: 'Try again!',
  respawn: 'Back on the trail',
};
function announce(text: string) {
  notice.textContent = text;
  notice.hidden = false;
  bannerUntil = performance.now() + 1650;
}

function advance(g: Game, dt: number) {
  const pressed = [...keys.values(), ...pointers.values()];
  const input = {
    left: pressed.includes('left'),
    right: pressed.includes('right'),
    jump: pressed.includes('jump'),
  };
  elapsed += dt;
  while (elapsed >= STEP) {
    elapsed -= STEP;
    step(g, jumpQueued ? { ...input, jump: true } : input, STEP);
    jumpQueued = false;
    for (const event of g.events) {
      effect(event.type, save.settings);
      if (!reduced()) burst(event, g.time);
      const text = messages[event.type];
      if (text) announce(text);
    }
    if (g.status === 'complete') {
      save = recordFinish(save, g.def.id, resultOf(g));
      write();
      show('finish');
      return;
    }
  }
  music(g.def.world, save.settings);
  const count = g.acorns.filter(Boolean).length;
  const value = g.seeds + '/' + count;
  if (loot.dataset.value !== value) {
    loot.dataset.value = value;
    loot.innerHTML = `${seedIcon} ${g.seeds} &nbsp; ${acornIcon} ${count}/3`;
  }
  progress.value = g.player.x / g.gate.x;
}

function frame(now: number) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (page === 'play' && game) advance(game, dt);
  if (now > bannerUntil) notice.hidden = true;
  // Static overlays need a fresh background only when opened or resized.
  if (page === 'play' || lastPaint === -Infinity || (page === 'home' && !reduced() && now - lastPaint >= 32)) {
    lastPaint = now;
    if (game) draw(game, reduced());
    else title(reduced() ? 0 : now / 1000);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  lastPaint = -Infinity;
});
show('home');
requestAnimationFrame(frame);
