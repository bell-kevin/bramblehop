/*
 * Sound effects and music, all made on the fly with the Web Audio API, so
 * there are no sound files. The three tunes are short loops written for
 * this game.
 */
import type { Theme } from './level.ts';
import type { GameEventType } from './game.ts';

type Note = number | null;

interface Tune {
  bpm: number;
  lead: Note[];
  bass: Note[];
  wave: OscillatorType;
}

const _ = null;

const TUNES: Record<Theme | 'title', Tune> = {
  title: {
    bpm: 100,
    wave: 'triangle',
    lead: [72, _, 76, _, 79, _, 81, _, 79, _, 76, _, 74, _, _, _, 72, _, 74, _, 76, _, 79, 77, 76, _, 74, _, 72, _, _, _],
    bass: [48, _, _, _, 55, _, _, _, 53, _, _, _, 55, _, _, _, 48, _, _, _, 57, _, _, _, 53, _, _, _, 55, _, _, _],
  },
  meadow: {
    bpm: 126,
    wave: 'square',
    lead: [72, _, 76, _, 79, _, 76, 74, 72, _, 74, 76, 74, _, _, _, 69, _, 72, _, 76, _, 74, 72, 71, _, 72, 74, 72, _, _, _],
    bass: [48, _, 55, _, 48, _, 55, _, 53, _, 60, _, 55, _, 62, _, 45, _, 52, _, 45, _, 52, _, 50, _, 57, _, 55, _, 59, _],
  },
  cave: {
    bpm: 96,
    wave: 'triangle',
    lead: [69, _, _, 72, _, 76, _, _, 74, _, 72, _, 71, _, _, _, 69, _, _, 72, _, 77, _, 76, 74, _, _, _, 71, _, _, _],
    bass: [45, _, 45, _, 52, _, 45, _, 41, _, 41, _, 48, _, 41, _, 43, _, 43, _, 50, _, 43, _, 40, _, 40, _, 44, _, 47, _],
  },
  sky: {
    bpm: 132,
    wave: 'square',
    lead: [77, _, 81, _, 84, _, 81, _, 79, _, 77, _, 79, 81, _, _, 74, _, 77, _, 81, _, 79, 77, 76, _, 77, _, 79, _, _, _],
    bass: [41, _, 48, _, 41, _, 48, _, 46, _, 53, _, 46, _, 53, _, 38, _, 45, _, 38, _, 45, _, 48, _, 55, _, 48, _, 55, _],
  },
};

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  sfxOn = true;
  musicOn = true;
  private tune: Tune | null = null;
  private stepIndex = 0;
  private nextTime = 0;
  private timer: number | null = null;

  /** Browsers only allow sound after a tap or key press; call this from one. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.musicGain.connect(this.master);
      const len = this.ctx.sampleRate * 0.3;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.startMusic();
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType = 'square', vol = 0.25, delay = 0, dest?: AudioNode): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(dest ?? this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private hiss(dur: number, vol = 0.2, cutoff = 1200): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    src.stop(ctx.currentTime + dur);
  }

  play(type: GameEventType | 'click'): void {
    if (!this.sfxOn || !this.ctx) return;
    switch (type) {
      case 'jump':
        this.tone(280, 620, 0.14, 'square', 0.12);
        break;
      case 'seed':
        this.tone(1320, 1320, 0.06, 'sine', 0.18);
        this.tone(1760, 1760, 0.09, 'sine', 0.15, 0.05);
        break;
      case 'acorn':
        [660, 880, 1100, 1320, 1760].forEach((f, i) => this.tone(f, f, 0.12, 'triangle', 0.22, i * 0.07));
        break;
      case 'bloom':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f * 1.01, 0.14, 'square', 0.12, i * 0.06));
        break;
      case 'stomp':
        this.tone(220, 70, 0.15, 'square', 0.2);
        this.hiss(0.08, 0.15, 900);
        break;
      case 'spring':
        this.tone(180, 900, 0.3, 'sine', 0.25);
        break;
      case 'shrink':
        this.tone(520, 160, 0.35, 'square', 0.18);
        break;
      case 'tumble':
        this.tone(600, 90, 0.6, 'triangle', 0.3);
        break;
      case 'checkpoint':
        this.tone(523, 523, 0.15, 'triangle', 0.25);
        this.tone(784, 784, 0.3, 'triangle', 0.25, 0.12);
        break;
      case 'crumble':
        this.hiss(0.25, 0.25, 500);
        break;
      case 'goal':
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this.tone(f, f, i === 5 ? 0.6 : 0.14, 'square', 0.16, i * 0.11));
        break;
      case 'click':
        this.tone(900, 900, 0.03, 'square', 0.08);
        break;
      default:
        break;
    }
  }

  /** Starts a looping tune, or stops the music when given null. */
  music(theme: Theme | 'title' | null): void {
    const next = theme ? TUNES[theme] : null;
    if (next === this.tune && this.timer !== null) return;
    this.stopMusic();
    this.tune = next;
    this.startMusic();
  }

  private startMusic(): void {
    if (!this.tune || !this.ctx || this.timer !== null) return;
    this.stepIndex = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  private stopMusic(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    const ctx = this.ctx;
    const tune = this.tune;
    if (!ctx || !tune || !this.musicGain) return;
    const stepLen = 60 / tune.bpm / 2;
    while (this.nextTime < ctx.currentTime + 0.15) {
      const i = this.stepIndex % tune.lead.length;
      if (this.musicOn && ctx.state === 'running') {
        const delay = Math.max(0, this.nextTime - ctx.currentTime);
        const lead = tune.lead[i];
        const bass = tune.bass[i];
        if (lead !== null) this.tone(freq(lead), freq(lead), stepLen * 1.6, tune.wave, 0.16, delay, this.musicGain);
        if (bass !== null) this.tone(freq(bass), freq(bass), stepLen * 1.8, 'triangle', 0.3, delay, this.musicGain);
      }
      this.stepIndex++;
      this.nextTime += stepLen;
    }
  }
}

export const sound = new Sound();
