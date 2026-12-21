import { parseSave, type SaveData } from '../game/save.ts';

const KEY = 'bramblehop.save.v1';

export function loadSave(): SaveData {
  try {
    return parseSave(localStorage.getItem(KEY));
  } catch {
    return parseSave(null);
  }
}

export function storeSave(save: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private browsing or full storage: the game still plays, it just won't remember.
  }
}
