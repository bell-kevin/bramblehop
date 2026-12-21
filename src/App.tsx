import { useCallback, useEffect, useState } from 'react';
import { GameScreen } from './components/GameScreen.tsx';
import { HowToPlay } from './components/HowToPlay.tsx';
import { LevelSelect } from './components/LevelSelect.tsx';
import { SettingsPanel } from './components/SettingsPanel.tsx';
import { TitleScreen } from './components/TitleScreen.tsx';
import { sound } from './game/audio.ts';
import type { LevelResult } from './game/game.ts';
import { LEVELS } from './game/levels.ts';
import { continueLevel, emptySave, recordFinish, type SaveData, type Settings } from './game/save.ts';
import { loadSave, storeSave } from './lib/storage.ts';

type Screen = { name: 'title' } | { name: 'levels' } | { name: 'game'; id: string; run: number };

const ORDER = LEVELS.map((l) => l.id);

export default function App() {
  const [save, setSave] = useState<SaveData>(loadSave);
  const [screen, setScreen] = useState<Screen>({ name: 'title' });
  const [dialog, setDialog] = useState<'none' | 'how' | 'settings'>('none');

  const update = useCallback((fn: (s: SaveData) => SaveData) => {
    setSave((s) => {
      const next = fn(s);
      storeSave(next);
      return next;
    });
  }, []);

  useEffect(() => {
    sound.sfxOn = save.settings.sound;
    sound.musicOn = save.settings.music;
  }, [save.settings]);

  useEffect(() => {
    if (screen.name !== 'game') sound.music('title');
  }, [screen.name]);

  // Sound can only start after the first tap, click or key press.
  useEffect(() => {
    const unlock = () => sound.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  const play = useCallback(
    (id: string) => {
      sound.unlock();
      update((s) => ({ ...s, last: id }));
      setScreen((prev) => ({ name: 'game', id, run: prev.name === 'game' ? prev.run + 1 : 0 }));
      setDialog('none');
    },
    [update],
  );

  const finish = useCallback(
    (id: string, r: LevelResult) => update((s) => recordFinish(s, id, r)),
    [update],
  );

  const setSettings = useCallback((settings: Settings) => update((s) => ({ ...s, settings })), [update]);

  if (screen.name === 'game') {
    return (
      <GameScreen
        key={`${screen.id}:${screen.run}`}
        levelId={screen.id}
        save={save}
        settings={save.settings}
        onSettings={setSettings}
        onFinish={finish}
        onPlay={play}
        onQuit={() => setScreen({ name: 'levels' })}
      />
    );
  }

  return (
    <div className="app">
      {screen.name === 'title' ? (
        <TitleScreen
          save={save}
          continueId={continueLevel(save, ORDER)}
          onPlay={play}
          onLevels={() => setScreen({ name: 'levels' })}
          onHow={() => setDialog('how')}
          onSettings={() => setDialog('settings')}
        />
      ) : (
        <LevelSelect save={save} onPlay={play} onBack={() => setScreen({ name: 'title' })} />
      )}
      {dialog === 'how' && <HowToPlay onClose={() => setDialog('none')} />}
      {dialog === 'settings' && (
        <SettingsPanel
          settings={save.settings}
          onChange={setSettings}
          onReset={() => update((s) => ({ ...emptySave(), settings: s.settings }))}
          onClose={() => setDialog('none')}
        />
      )}
    </div>
  );
}
