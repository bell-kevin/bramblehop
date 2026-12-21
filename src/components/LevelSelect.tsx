import { ArrowLeft, Lock } from 'lucide-react';
import { LEVELS, WORLDS } from '../game/levels.ts';
import { acornCount, formatTime, isUnlocked, type SaveData } from '../game/save.ts';
import { Acorns } from './Acorns.tsx';
import { Sprite } from './Sprite.tsx';
import type { SpriteName } from '../game/sprites.ts';

interface Props {
  save: SaveData;
  onPlay: (id: string) => void;
  onBack: () => void;
}

const WORLD_ICON: Record<string, SpriteName> = { meadow: 'grubble1', cave: 'thornback1', sky: 'wisp1' };

export function LevelSelect({ save, onPlay, onBack }: Props) {
  const order = LEVELS.map((l) => l.id);
  return (
    <div className="screen">
      <div className="column">
        <div className="topbar">
          <button className="icon-btn" onClick={onBack} aria-label="Back to the title screen">
            <ArrowLeft size={24} />
          </button>
          <h1>Levels</h1>
          <span className="muted small">
            {acornCount(save)}/{LEVELS.length * 3} acorns
          </span>
        </div>
        {WORLDS.map((w) => (
          <section key={w.number} className="card world">
            <h2>
              <Sprite name={WORLD_ICON[w.theme]} scale={2} />
              World {w.number}: {w.name}
            </h2>
            <div className="levels">
              {LEVELS.filter((l) => l.world === w.number).map((l) => {
                const open = isUnlocked(save, order, l.id);
                const rec = save.levels[l.id];
                return (
                  <button key={l.id} className="level-card" disabled={!open} onClick={() => onPlay(l.id)}>
                    <span className="num">{l.id}</span>
                    <span className="name">{l.name}</span>
                    {open ? (
                      <>
                        <Acorns found={rec?.acorns ?? [false, false, false]} />
                        <span className="muted small">{rec?.bestTime ? `Best ${formatTime(rec.bestTime)}` : 'Not finished yet'}</span>
                      </>
                    ) : (
                      <span className="muted small" style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                        <Lock size={14} /> Finish {order[order.indexOf(l.id) - 1]} to open
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
