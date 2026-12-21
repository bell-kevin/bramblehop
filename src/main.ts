import * as paint from './paint.ts';
import { logo, sprite } from './art.ts';
import { Audio } from './audio.ts';
import { Scene, titleScene } from './scene.ts';
import { ROWS, STEP, TILE } from './game/constants.ts';
import { createGame, resultOf, step, type Game } from './game/game.ts';
import { LEVELS, WORLDS, levelIndex } from './game/levels.ts';
import type { Input } from './game/physics.ts';
import {
  acornCount, continueLevel, emptySave, formatTime, isUnlocked, parseSave, recordFinish,
  type Settings,
} from './game/save.ts';

const el = (id: string) => document.getElementById(id)!;
const pen = (id: string) => (el(id) as HTMLCanvasElement).getContext('2d')!;
const clearing = pen('clearing');
const world = pen('world');
const track = el('track').querySelector('span')!;
const dialog = document.querySelector('dialog')!;
const audio = new Audio();
const order = LEVELS.map(level => level.id);
const touchDevice = matchMedia('(any-pointer: coarse)');
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)');
const storageKey = 'bramblehop.v1';
let storageOK = true;

function read() {
  try {
    return parseSave(localStorage.getItem(storageKey));
  } catch {
    storageOK = false;
    return parseSave(null);
  }
}
let save = read();

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(save));
    storageOK = true;
  } catch {
    storageOK = false;
  }
}

let game: Game | null = null;
let scene = new Scene();
let hintTimer = 0;
let accumulator = 0;
let lastFrame = 0;
let queuedJump = false;
let backAction: () => void;
let homeTime = 0;
const held = new Map<string, keyof Input>();
const keys: Record<string, keyof Input> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'jump',
};

function reduceMotion() {
  return save.settings.motion === 'reduced' || (save.settings.motion === 'system' && lowMotion.matches);
}

function releaseControls() {
  held.clear();
  queuedJump = false;
  document.querySelectorAll('.pressed').forEach(btn => btn.classList.remove('pressed'));
}

function hasTouch() {
  const { touch } = save.settings;
  return touch === 'on' || (touch === 'auto' && (touchDevice.matches || navigator.maxTouchPoints > 0));
}

function drawTitle() {
  if (save.settings.graphics === 'illustrated') paint.title(clearing, homeTime);
  else titleScene(clearing, homeTime);
}

function drawGame(g: Game, dt: number) {
  if (save.settings.graphics === 'illustrated') paint.draw(world, g, reduceMotion());
  else scene.draw(world, g, dt, reduceMotion());
}

function resize() {
  document.documentElement.dataset.graphics = save.settings.graphics;
  el('game').classList.toggle('touch', hasTouch());
  paint.clearBursts();
  scene.particles = [];

  el('pad').hidden = !hasTouch();
  el('keys').hidden = hasTouch();
  document.documentElement.style.setProperty('--key', { small: '54px', medium: '68px', large: '84px' }[save.settings.buttonSize]);
  if (game) {
    const { clientWidth: w, clientHeight: h } = el('view');
    world.canvas.width = Math.round((w / Math.max(h, 1)) * ROWS * TILE);
    world.canvas.height = ROWS * TILE;
    drawGame(game, 0);
  } else {
    const { clientWidth: w, clientHeight: h } = el('home');
    const scale = Math.min(w / 225, h / 240);
    clearing.canvas.width = Math.round(w / scale);
    clearing.canvas.height = Math.round(h / scale);
    clearing.imageSmoothingEnabled = false;
    drawTitle();
  }
}

function home() {
  releaseControls();
  game = null;
  dialog.close();
  el('game').hidden = true;
  el('home').hidden = false;
  el('warning').hidden = storageOK;
  el('total').textContent = acornCount(save) + ' / ' + order.length * 3;
  el('play').querySelector('span')!.textContent = save.last ? 'Continue' : 'Play';
  resize();
}

function show(title: string, back: () => void, backLabel = 'Back') {
  releaseControls();
  backAction = back;
  el('back').textContent = backLabel;
  el('back').classList.toggle('primary', back === resume);
  el('heading').textContent = title;
  el('content').replaceChildren();
  if (!dialog.open) dialog.showModal();
  el('content').scrollTop = 0;
  el('back').focus({ preventScroll: true });
}

function addButton(label: string, action: () => void, style = '') {
  const btn = document.createElement('button');
  btn.className = style;
  btn.textContent = label;
  btn.onclick = action;
  el('content').append(btn);
  if (style === 'primary') btn.focus({ preventScroll: true });
  return btn;
}

function paragraph(text: string) {
  const p = document.createElement('p');
  p.textContent = text;
  el('content').append(p);
}

function pickLevel() {
  show('Choose a level', home, 'Title screen');
  for (const area of WORLDS) {
    const h = document.createElement('h3');
    h.textContent = area.name;
    el('content').append(h);
    for (const level of LEVELS.filter(item => item.world === area.number)) {
      const stats = save.levels[level.id];
      const button = addButton(level.id + '  ' + level.name, () => start(level.id), 'stage');
      button.disabled = !isUnlocked(save, order, level.id);
      const info = document.createElement('span');
      if (stats?.done) {
        for (const [icon, count] of [['acorn', stats.acorns.filter(Boolean).length], ['seed', stats.bestSeeds]] as const) {
          const marker = document.createElement('canvas');
          marker.width = 14;
          marker.height = 13;
          marker.setAttribute('aria-label', icon === 'seed' ? 'Best glowseeds' : 'Acorns');
          sprite(marker.getContext('2d')!, icon, 7, icon === 'seed' ? 10 : 13);
          info.append(marker, String(count));
        }
        info.append(' · ' + formatTime(stats.bestTime ?? 0));
      } else info.textContent = button.disabled ? 'Locked' : 'Play';
      button.append(info);
      if (stats?.done) button.title = 'Best glowseeds: ' + stats.bestSeeds;
    }
  }
}

function help() {
  show('How to play', game ? pause : home);
  paragraph('Guide Moss to the glowing moongate on the right. Reach it to open the next level. Glowseeds and the three golden acorns on each trail are optional.');
  paragraph('Move with ← → or A and D. Jump with Space, ↑, W or Z. Slide between arrows with one thumb and jump with the other. Tap for a hop or hold for a high jump.');
  paragraph('Stomp enemies from above, except spiky thornbacks. Touch a lantern for a checkpoint. You have unlimited retries.');
  paragraph('A yellow sunpetal absorbs a hit and lets you glide when you hold jump. Green leaves bounce you up, cracked rocks break, and wind lifts you.');
  paragraph('Press Esc or P to pause. Your browser saves finished levels, best times and acorns.');
}

function confirmReset() {
  show('Erase progress?', settings, 'Keep progress');
  paragraph('This clears unlocked levels, best scores and settings in this browser. You cannot undo it.');
  addButton('Erase everything', () => {
    save = emptySave();
    persist();
    home();
  }, 'danger');
}

function settings() {
  show('Settings', game ? pause : home);
  function field(title: string, control: HTMLElement) {
    const label = document.createElement('label');
    label.append(title, control);
    el('content').append(label);
  }
  for (const key of ['sound', 'music'] as const) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = save.settings[key];
    input.onchange = () => {
      save.settings[key] = input.checked;
      persist();
      if (key === 'sound') audio.sound('seed', save.settings);
    };
    field(key === 'sound' ? 'Sound effects' : 'Music', input);
  }
  function chooser<K extends 'graphics' | 'touch' | 'buttonSize' | 'motion'>(label: string, key: K, options: Record<Settings[K], string>) {
    const select = document.createElement('select');
    for (const value of Object.keys(options) as Settings[K][]) select.add(new Option(options[value], value));
    select.value = save.settings[key];
    select.onchange = () => {
      save.settings[key] = select.value as Settings[K];
      persist();
      resize();
    };
    field(label, select);
  }
  chooser('Touch controls', 'touch', { auto: 'Automatic', on: 'Always', off: 'Hidden' });
  chooser('Button size', 'buttonSize', { small: 'Small', medium: 'Medium', large: 'Large' });
  chooser('Graphics', 'graphics', { illustrated: 'Illustrated', pixel: 'Pixel art' });
  chooser('Motion', 'motion', { system: 'System', full: 'Full', reduced: 'Reduced' });
  if (!game && save.last) addButton('Erase progress…', confirmReset, 'danger');
  if (!storageOK) paragraph('Storage is blocked. Progress lasts only until you leave this page.');
}

function notice(message: string, seconds = 2.5) {
  el('notice').textContent = message;
  el('notice').hidden = false;
  hintTimer = seconds;
}

function updateStats(g: Game) {
  el('seeds').textContent = g.seeds + '/' + g.seedsTotal;
  el('acorns').textContent = g.acorns.filter(Boolean).length + '/3';
  el('stage').textContent = g.def.id + '  ' + g.def.name;
}

function start(id: string) {
  if (!isUnlocked(save, order, id)) return;
  audio.unlock();
  releaseControls();
  dialog.close();
  game = createGame(LEVELS[levelIndex(id)]);
  save.last = id;
  persist();
  scene = new Scene();
  accumulator = 0;
  lastFrame = performance.now();
  el('game').hidden = false;
  el('home').hidden = true;
  updateStats(game);
  el('timer').textContent = formatTime(0);
  track.style.transform = 'scaleX(0)';
  resize();
  const tips: Record<string, string> = {
    '1-1': hasTouch() ? 'Hold Jump to go higher' : 'Move with ← → · Hold Space to jump higher',
    '1-2': 'Avoid the spiky thornbacks',
    '2-1': 'Watch for thorns overhead',
    '3-1': 'Ride the rising wind',
  };
  notice(tips[id] ?? WORLDS[game.def.world - 1].name, 2);
}

function resume() {
  dialog.close();
  lastFrame = performance.now();
  audio.unlock();
}

function pause() {
  if (!game || game.status === 'complete') return;
  const id = game.def.id;
  show('Paused', resume, 'Resume');
  paragraph(game.def.name + ' · ' + formatTime(game.time));
  addButton('Restart level', () => start(id));
  addButton('How to play', help);
  addButton('Settings', settings);
  addButton('Title screen', home);
}

function finish(g: Game) {
  const run = resultOf(g);
  const next = order[levelIndex(g.def.id) + 1];
  save = recordFinish(save, g.def.id, run);
  persist();
  show(next ? 'Level clear!' : 'All nine gates open!', home, 'Title screen');
  paragraph(g.def.name + ' · ' + formatTime(run.time));
  paragraph(run.acorns.filter(Boolean).length + '/3 acorns · ' + run.seeds + '/' + run.seedsTotal + ' glowseeds · ' + run.tumbles + (run.tumbles === 1 ? ' tumble' : ' tumbles'));
  const record = save.levels[g.def.id];
  paragraph('Best run time ' + formatTime(record.bestTime!) + ' · Best glowseeds ' + record.bestSeeds);
  if (acornCount(save) === 27) paragraph('You found all 27 golden acorns!');
  else if (!next) paragraph('Moss made it to the summit with ' + acornCount(save) + ' of 27 golden acorns. Replay any level to find the rest.');
  if (!storageOK) paragraph('Storage is blocked. Keep this tab open to keep your progress.');
  if (next) addButton('Next level', () => start(next), 'primary');
  addButton('Choose a level', pickLevel, next ? '' : 'primary');
  addButton('Replay', () => start(g.def.id));
}

function press(key: string, command: keyof Input) {
  held.set(key, command);
  if (command === 'jump') queuedJump = true;
}

window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (dialog.open) {
    if (event.code === 'KeyP' && !event.repeat && backAction === resume) resume();
    return;
  }
  if (!game) {
    if (!event.repeat && (event.code === 'Space' || event.code === 'Enter') && document.activeElement === document.body) {
      event.preventDefault();
      el('play').click();
    }
    return;
  }
  if (event.code === 'Escape' || event.code === 'KeyP') {
    if (!event.repeat) {
      event.preventDefault();
      pause();
    }
    return;
  }
  const command = keys[event.code];
  if (!command) return;
  event.preventDefault();
  if (!event.repeat) press(event.code, command);
});
window.addEventListener('keyup', event => held.delete(event.code));

const controls = document.querySelectorAll<HTMLButtonElement>('[data-control]');
function highlight() {
  const active = [...held.values()];
  controls.forEach(button => button.classList.toggle('pressed', active.includes(button.dataset.control as keyof Input)));
}

function releasePointer(event: PointerEvent) {
  held.delete('touch' + event.pointerId);
  highlight();
}

for (const button of controls) {
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    press('touch' + event.pointerId, button.dataset.control as keyof Input);
    highlight();
  });
  button.addEventListener('pointermove', event => {
    const key = 'touch' + event.pointerId;
    if (!held.has(key) || held.get(key) === 'jump') return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('button')?.dataset.control;
    if (target === 'left' || target === 'right') {
      press(key, target);
      highlight();
    }
  });
  button.addEventListener('pointerup', releasePointer);
  button.addEventListener('pointercancel', releasePointer);
  button.addEventListener('lostpointercapture', releasePointer);
}

function run(g: Game, dt: number) {
  const buttons = [...held.values()];
  const input = { left: buttons.includes('left'), right: buttons.includes('right'), jump: buttons.includes('jump') };
  accumulator += dt;
  while (accumulator >= STEP) {
    step(g, queuedJump ? { ...input, jump: true } : input, STEP);
    queuedJump = false;
    accumulator -= STEP;
    for (const event of g.events) {
      if (!reduceMotion()) {
        if (save.settings.graphics === 'illustrated') paint.burst(event, g.time);
        else scene.effect(event);
      }
      audio.sound(event.type, save.settings);
      if (event.type === 'acorn') notice('Golden acorn!', 1.25);
      if (event.type === 'shrink') notice('Sunpetal lost', 1.25);
      if (event.type === 'tumble') notice('Try again!', 1);
      if (event.type === 'checkpoint') notice('Lantern lit!');
      if (event.type === 'bloom') notice('Hold jump to glide');
      if (event.type === 'acorn' || event.type === 'seed') updateStats(g);
      if (event.type === 'goal') finish(g);
    }
    if (dialog.open) break;
  }
  hintTimer -= dt;
  if (hintTimer <= 0) el('notice').hidden = true;
  const start = g.level.spawn.tx * TILE;
  const distance = g.status === 'complete' ? 1 : Math.min(1, Math.max(0, (g.player.x - start) / (g.gate.x - start)));
  track.style.transform = 'scaleX(' + distance + ')';
  const time = formatTime(g.time);
  if (el('timer').textContent !== time) el('timer').textContent = time;
  if (!dialog.open) audio.music(g.def.world, save.settings);
  drawGame(g, dt);
}

function frame(now: number) {
  const dt = Math.min(0.08, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (!dialog.open) {
    if (game) run(game, dt);
    else if (!reduceMotion()) {
      const before = homeTime;
      homeTime += dt;
      if (Math.floor(homeTime * 24) !== Math.floor(before * 24)) drawTitle();
    }
  }
  requestAnimationFrame(frame);
}

dialog.oncancel = event => {
  event.preventDefault();
  backAction();
};
el('back').onclick = () => backAction();
el('play').onclick = () => start(continueLevel(save, order));
el('levels').onclick = pickLevel;
el('settings').onclick = settings;
el('pause').onclick = pause;
el('help').onclick = help;
el('pad').oncontextmenu = event => event.preventDefault();
window.addEventListener('resize', resize);
touchDevice.addEventListener('change', resize);
lowMotion.addEventListener('change', resize);
window.addEventListener('blur', () => {
  releaseControls();
  if (game && !dialog.open) pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && !dialog.open) pause();
});

logo(pen('logo'));
sprite(pen('seed'), 'seed', 4, 8);
document.querySelectorAll<HTMLCanvasElement>('.acorn').forEach(canvas => sprite(canvas.getContext('2d')!, 'acorn', 7, 13));
home();
requestAnimationFrame(frame);
