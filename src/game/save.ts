/** Progress and settings, kept in the browser's local storage. */

export interface LevelRecord {
  done: boolean;
  acorns: boolean[];
  bestSeeds: number;
  /** Fastest finish in seconds, or null if never finished. */
  bestTime: number | null;
}

export interface Settings {
  sound: boolean;
  music: boolean;
  graphics: 'illustrated' | 'pixel';
  /** Show the on-screen buttons: automatically on touch screens, always, or never. */
  touch: 'auto' | 'on' | 'off';
  buttonSize: 'small' | 'medium' | 'large';
  /** 'system' follows the device's reduce-motion setting. */
  motion: 'system' | 'reduced' | 'full';
}

export interface SaveData {
  version: 1;
  levels: Record<string, LevelRecord>;
  settings: Settings;
  /** Id of the level last played, for the Continue button. */
  last: string | null;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  music: true,
  graphics: 'illustrated',
  touch: 'auto',
  buttonSize: 'medium',
  motion: 'system',
};

export function emptySave(): SaveData {
  return { version: 1, levels: {}, settings: { ...DEFAULT_SETTINGS }, last: null };
}

const pick = <K extends string>(value: unknown, allowed: readonly K[], fallback: K): K =>
  allowed.includes(value as K) ? (value as K) : fallback;

/** Reads saved data, falling back to a fresh save for anything missing or damaged. */
export function parseSave(raw: string | null): SaveData {
  const save = emptySave();
  if (!raw) return save;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return save;
  }
  if (!data || typeof data !== 'object') return save;
  const d = data as Record<string, unknown>;
  const levels = d.levels && typeof d.levels === 'object' ? (d.levels as Record<string, unknown>) : {};
  for (const [id, value] of Object.entries(levels)) {
    if (!value || typeof value !== 'object') continue;
    const v = value as Record<string, unknown>;
    const acorns = Array.isArray(v.acorns) ? v.acorns.slice(0, 3).map((a) => a === true) : [];
    while (acorns.length < 3) acorns.push(false);
    save.levels[id] = {
      done: v.done === true,
      acorns,
      bestSeeds: typeof v.bestSeeds === 'number' && v.bestSeeds >= 0 ? Math.floor(v.bestSeeds) : 0,
      bestTime: typeof v.bestTime === 'number' && v.bestTime > 0 ? v.bestTime : null,
    };
  }
  const s = d.settings && typeof d.settings === 'object' ? (d.settings as Record<string, unknown>) : {};
  save.settings = {
    sound: typeof s.sound === 'boolean' ? s.sound : DEFAULT_SETTINGS.sound,
    music: typeof s.music === 'boolean' ? s.music : DEFAULT_SETTINGS.music,
    touch: pick(s.touch, ['auto', 'on', 'off'] as const, DEFAULT_SETTINGS.touch),
    buttonSize: pick(s.buttonSize, ['small', 'medium', 'large'] as const, DEFAULT_SETTINGS.buttonSize),
    graphics: pick(s.graphics, ['illustrated', 'pixel'] as const, DEFAULT_SETTINGS.graphics),
    motion: pick(s.motion, ['system', 'reduced', 'full'] as const, DEFAULT_SETTINGS.motion),
  };
  save.last = typeof d.last === 'string' ? d.last : null;
  return save;
}

/** Merges a finished run into the save, keeping the best of each. */
export function recordFinish(
  save: SaveData,
  id: string,
  run: { acorns: boolean[]; seeds: number; time: number },
): SaveData {
  const old = save.levels[id];
  const acorns = [0, 1, 2].map((i) => Boolean(old?.acorns[i] || run.acorns[i]));
  const bestTime = old?.bestTime == null ? run.time : Math.min(old.bestTime, run.time);
  return {
    ...save,
    levels: {
      ...save.levels,
      [id]: { done: true, acorns, bestSeeds: Math.max(old?.bestSeeds ?? 0, run.seeds), bestTime },
    },
  };
}

/** The first level is always open; each later one opens when the one before it is finished. */
export function isUnlocked(save: SaveData, order: string[], id: string): boolean {
  const i = order.indexOf(id);
  if (i <= 0) return i === 0;
  return save.levels[order[i - 1]]?.done === true;
}

export function acornCount(save: SaveData): number {
  return Object.values(save.levels).reduce((n, l) => n + l.acorns.filter(Boolean).length, 0);
}

/** The level the Continue button should open: the last one played if still open, else the first unfinished one. */
export function continueLevel(save: SaveData, order: string[]): string {
  const firstOpen = order.find((id) => !save.levels[id]?.done && isUnlocked(save, order, id));
  if (save.last && order.includes(save.last) && isUnlocked(save, order, save.last) && !save.levels[save.last]?.done) {
    return save.last;
  }
  return firstOpen ?? order[order.length - 1];
}

export function formatTime(seconds: number): string {
  // Round the total first so a run of 59.99 s reads 1:00.0.
  const tenths = Math.round(Math.max(0, seconds) * 10);
  const m = Math.floor(tenths / 600);
  const rest = (tenths % 600) / 10;
  return `${m}:${rest.toFixed(1).padStart(4, '0')}`;
}
