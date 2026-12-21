import type { GameEventType } from './game/game.ts';
import type { Settings } from './game/save.ts';

const notes: Partial<Record<GameEventType, number[]>> = {
  jump: [330, 495], seed: [790, 1050], acorn: [523, 659, 784, 1046],
  bloom: [440, 550, 660], stomp: [220, 130], spring: [330, 520, 780],
  shrink: [390, 240, 180], tumble: [294, 220, 165, 110], respawn: [392, 523],
  checkpoint: [659, 784, 988], crumble: [130, 98], goal: [392, 523, 659, 784, 1046, 1318],
};

const tune = [
  60, 64, 67, 71, 72, 0, 67, 64,
  57, 60, 64, 67, 69, 0, 64, 60,
  53, 57, 60, 64, 65, 0, 69, 72,
  55, 59, 62, 67, 71, 0, 67, 62,
];

export class Audio {
  context?: AudioContext;
  next = 0;
  beat = 0;

  unlock() {
    try {
      this.context ??= new AudioContext();
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
    } catch {
      // Game play still works on browsers without Web Audio.
    }
  }

  tone(hz: number, delay: number, length: number, volume: number) {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running') return;
    const time = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = hz;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(time);
    osc.stop(time + length);
  }

  sound(event: GameEventType, settings: Settings) {
    if (!settings.sound) return;
    notes[event]?.forEach((hz, i) => this.tone(hz, i * (event === 'goal' ? 0.13 : 0.065), 0.22, 0.16));
  }

  music(world: number, settings: Settings) {
    const ctx = this.context;
    if (!settings.music || !ctx || ctx.currentTime < this.next) return;
    const key = tune[this.beat % tune.length];
    if (key) {
      const hz = 440 * 2 ** ((key + [0, -5, 2][world - 1] - 69) / 12);
      this.tone(hz, 0, 0.7, 0.05);
      if (this.beat % 8 === 0) this.tone(hz / 2, 0, 1.5, 0.08);
    }
    this.beat++;
    this.next = ctx.currentTime + [0.34, 0.42, 0.29][world - 1];
  }
}
