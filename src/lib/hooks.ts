import { useEffect, useState } from 'react';
import type { Settings } from '../game/save.ts';

function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}

/** Whether to calm the screen down: the setting wins, otherwise the device's choice. */
export function useReducedMotion(settings: Settings): boolean {
  const system = useMedia('(prefers-reduced-motion: reduce)');
  if (settings.motion === 'reduced') return true;
  if (settings.motion === 'full') return false;
  return system;
}

/** Whether to show the on-screen buttons. */
export function useTouchButtons(settings: Settings): boolean {
  const coarse = useMedia('(pointer: coarse)');
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    const on = () => setTouched(true);
    window.addEventListener('touchstart', on, { once: true, passive: true });
    return () => window.removeEventListener('touchstart', on);
  }, []);
  if (settings.touch === 'on') return true;
  if (settings.touch === 'off') return false;
  return coarse || touched;
}
