import { BookOpen, Map, Play, Settings as Gear } from 'lucide-react';
import { Sprite } from './Sprite.tsx';
import { LEVELS } from '../game/levels.ts';
import { acornCount, type SaveData } from '../game/save.ts';

interface Props {
  save: SaveData;
  continueId: string;
  onPlay: (id: string) => void;
  onLevels: () => void;
  onHow: () => void;
  onSettings: () => void;
}

export function TitleScreen({ save, continueId, onPlay, onLevels, onHow, onSettings }: Props) {
  const started = Object.keys(save.levels).length > 0;
  const level = LEVELS.find((l) => l.id === continueId)!;
  const allDone = LEVELS.every((l) => save.levels[l.id]?.done);
  return (
    <div className="screen">
      <div className="column">
        <div className="title-hero">
          <div className="title-scene">
            <Sprite name="seed" scale={3} />
            <Sprite name="mossStand" scale={5} alt="Moss, the hero" />
            <Sprite name="acorn" scale={3} />
          </div>
          <h1>Bramblehop</h1>
          <p>Run, hop and glide Moss across meadows, caves and sky islands to the summit moongate.</p>
        </div>
        <div className="card menu">
          <button className="btn btn-primary btn-big" onClick={() => onPlay(continueId)}>
            <Play size={22} />
            {started ? `Continue: ${level.id} ${level.name}` : 'Play'}
          </button>
          <div className="menu-row">
            <button className="btn" onClick={onLevels}>
              <Map size={20} /> Levels
            </button>
            <button className="btn" onClick={onHow}>
              <BookOpen size={20} /> How to play
            </button>
            <button className="btn" onClick={onSettings}>
              <Gear size={20} /> Settings
            </button>
          </div>
          {started && (
            <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>
              {acornCount(save)} of {LEVELS.length * 3} golden acorns found{allDone ? ', and the summit reached!' : '.'}
            </p>
          )}
        </div>
        <p className="footer">
          Free and open source. <a href="https://github.com/bell-kevin/bramblehop">Source on GitHub</a>
        </p>
      </div>
    </div>
  );
}
