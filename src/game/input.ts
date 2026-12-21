import type { Input } from './physics.ts';

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW', 'KeyZ', 'KeyK']);
const PAUSE = new Set(['Escape', 'KeyP']);

/**
 * Gathers the keyboard, any gamepad and the on-screen buttons into one input
 * for the game. Pause is reported once per press.
 */
export class Controls {
  private keys = new Set<string>();
  touch: Input = { left: false, right: false, jump: false };
  private pausePressed = false;
  private padPauseWas = false;
  /** Set when any gamepad button is used, so menus can say so. */
  usedGamepad = false;

  private onKeyDown = (e: KeyboardEvent) => {
    // Keep the page from scrolling, but let buttons in menus work as usual.
    const inControl = e.target instanceof Element && e.target.closest('button, input, a, [role="dialog"]');
    if (!inControl && (LEFT.has(e.code) || RIGHT.has(e.code) || JUMP.has(e.code))) e.preventDefault();
    if (PAUSE.has(e.code) && !e.repeat) this.pausePressed = true;
    this.keys.add(e.code);
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };
  private onBlur = () => {
    this.keys.clear();
    this.touch = { left: false, right: false, jump: false };
  };

  attach(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  private has(set: Set<string>): boolean {
    for (const k of set) if (this.keys.has(k)) return true;
    return false;
  }

  read(): Input & { pause: boolean } {
    let left = this.has(LEFT) || this.touch.left;
    let right = this.has(RIGHT) || this.touch.right;
    let jump = this.has(JUMP) || this.touch.jump;
    let pause = this.pausePressed;
    this.pausePressed = false;
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    let padPause = false;
    let padJump = false;
    for (const pad of pads) {
      if (!pad) continue;
      const b = (i: number) => Boolean(pad.buttons[i]?.pressed);
      const x = pad.axes[0] ?? 0;
      if (x < -0.4 || b(14)) left = true;
      if (x > 0.4 || b(15)) right = true;
      if (b(0) || b(1) || b(12)) padJump = true;
      if (b(9)) padPause = true;
    }
    if (padJump || padPause) this.usedGamepad = true;
    jump = jump || padJump;
    if (padPause && !this.padPauseWas) pause = true;
    this.padPauseWas = padPause;
    return { left, right, jump, pause };
  }

  /** Forgets held keys, so a key still down from a menu does not leak into play. */
  clearHeld(): void {
    this.keys.clear();
  }
}
