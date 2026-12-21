import type { GameEventType } from './game/game.ts';
import type { Settings } from './game/save.ts';

let context: AudioContext | undefined;
let nextBeat = 0;
let beat = 0;

// Create and resume from a user gesture. Audio is optional, including in
// embedded browsers where the Web Audio API may not be available.
export function enableAudio() {
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume().catch(() => {});
  } catch {
    /* Play silently. */
  }
}

function note(hz: number, duration: number, delay: number, volume: number, endHz = hz) {
  if (!context || context.state !== 'running') return;
  const osc = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime + delay;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(hz, start);
  osc.frequency.exponentialRampToValueAtTime(endHz, start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(context.destination);
  osc.start(start);
  osc.stop(start + duration);
}

export function effect(type: GameEventType, settings: Settings) {
  if (!settings.sound) return;
  switch (type) {
    case 'jump':
      note(330, 0.17, 0, 0.075, 680);
      break;
    case 'seed':
      note(990, 0.19, 0, 0.09);
      break;
    case 'stomp':
      note(170, 0.18, 0, 0.12, 60);
      break;
    case 'spring':
      note(240, 0.35, 0, 0.09, 1300);
      break;
    case 'shrink':
    case 'tumble':
      note(460, 0.48, 0, 0.12, 90);
      break;
    case 'crumble':
      note(90, 0.19, 0, 0.1, 44);
      break;
    case 'bloom':
    case 'respawn':
    case 'checkpoint':
    case 'acorn':
    case 'goal': {
      const chime = type === 'goal' ? [392, 494, 587, 784, 988, 1175] : [660, 880, 1108];
      chime.forEach((hz, i) => note(hz, 0.4, i * 0.095, 0.085));
    }
  }
}

const tune = [
  392, 0, 494, 587, 659, 0, 587, 0, 440, 494, 0, 392, 330, 0, 294, 0, 392, 0, 494, 587, 784, 0, 740, 659, 587, 0,
  440, 0, 494, 0, 392, 0,
];

export function music(world: number, settings: Settings) {
  if (!settings.music || !context || context.currentTime < nextBeat) return;
  const pitch = [1, 0.75, 1.12][world - 1];
  nextBeat = context.currentTime + 0.235;
  if (tune[beat]) note(tune[beat] * pitch, 0.45, 0, 0.026);
  if (beat % 4 === 0) note([196, 165, 147, 131, 196, 165, 147, 196][beat / 4] * pitch, 0.8, 0, 0.047);
  beat = (beat + 1) % tune.length;
}
