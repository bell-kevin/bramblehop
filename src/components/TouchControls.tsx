import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowBigUp, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Input } from '../game/physics.ts';

interface Props {
  /** Called whenever the held buttons change. */
  onChange: (input: Input) => void;
  size: number;
  overlay: boolean;
}

/**
 * Run buttons on the left and a jump button on the right. A thumb can slide
 * between left and right without lifting, and each button tracks its own
 * finger, so running and jumping work at the same time.
 */
export function TouchControls({ onChange, size, overlay }: Props) {
  const state = useRef<Input>({ left: false, right: false, jump: false });
  const padPointers = useRef(new Map<number, 'left' | 'right' | null>());
  const jumpPointers = useRef(new Set<number>());
  const padRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<Input>({ left: false, right: false, jump: false });

  const publish = () => {
    const dirs = [...padPointers.current.values()];
    const next: Input = { left: dirs.includes('left'), right: dirs.includes('right'), jump: jumpPointers.current.size > 0 };
    const s = state.current;
    if (next.left !== s.left || next.right !== s.right || next.jump !== s.jump) {
      state.current = next;
      setShown(next);
      onChange(next);
    }
  };

  const padDir = (e: ReactPointerEvent) => {
    const box = padRef.current!.getBoundingClientRect();
    if (e.clientY < box.top - size || e.clientY > box.bottom + size) return null;
    return e.clientX < box.left + box.width / 2 ? 'left' : 'right';
  };

  const padDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    padPointers.current.set(e.pointerId, padDir(e));
    publish();
  };
  const padMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!padPointers.current.has(e.pointerId)) return;
    padPointers.current.set(e.pointerId, padDir(e));
    publish();
  };
  const padUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    padPointers.current.delete(e.pointerId);
    publish();
  };
  const jumpDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    jumpPointers.current.add(e.pointerId);
    publish();
  };
  const jumpUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    jumpPointers.current.delete(e.pointerId);
    publish();
  };

  const icon = Math.round(size * 0.55);
  return (
    <div className={`pad-row ${overlay ? 'overlay' : ''}`} style={{ ['--btn' as string]: `${size}px` }} onContextMenu={(e) => e.preventDefault()}>
      <div
        className="dpad"
        ref={padRef}
        onPointerDown={padDown}
        onPointerMove={padMove}
        onPointerUp={padUp}
        onPointerCancel={padUp}
        onLostPointerCapture={padUp}
        role="group"
        aria-label="Run left or right"
      >
        <div className={`touch-btn ${shown.left ? 'down' : ''}`} aria-hidden>
          <ChevronLeft size={icon} strokeWidth={3} />
        </div>
        <div className={`touch-btn ${shown.right ? 'down' : ''}`} aria-hidden>
          <ChevronRight size={icon} strokeWidth={3} />
        </div>
      </div>
      <button
        className={`touch-btn jump ${shown.jump ? 'down' : ''}`}
        onPointerDown={jumpDown}
        onPointerUp={jumpUp}
        onPointerCancel={jumpUp}
        onLostPointerCapture={jumpUp}
        aria-label="Jump"
        tabIndex={-1}
      >
        <ArrowBigUp size={icon} strokeWidth={2.5} />
      </button>
    </div>
  );
}
