import { useMemo } from 'react';
import { spriteUrl } from '../game/sprites.ts';

/** Three acorn icons, dimmed for the ones not found yet. */
export function Acorns({ found, size = 18 }: { found: boolean[]; size?: number }) {
  const url = useMemo(() => spriteUrl('acorn', 4), []);
  const count = found.filter(Boolean).length;
  return (
    <span className="acorns" role="img" aria-label={`${count} of 3 golden acorns`}>
      {[0, 1, 2].map((i) => (
        <img key={i} className={`pixel ${found[i] ? '' : 'missing'}`} src={url} width={size} height={(size * 11) / 12} alt="" draggable={false} />
      ))}
    </span>
  );
}
