import { useState } from 'react';
import { Dialog } from './Dialog.tsx';
import type { Settings } from '../game/save.ts';

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  onReset?: () => void;
  onClose: () => void;
}

function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
  return (
    <div className="field" role="group" aria-label={label}>
      <span className="field-label">{label}</span>
      <div className="segmented">
        {options.map(([v, text]) => (
          <button key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onPick(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SettingsPanel({ settings, onChange, onReset, onClose }: Props) {
  const [confirm, setConfirm] = useState(false);
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });
  return (
    <Dialog title="Settings" onClose={onClose}>
      <label className="switch-row">
        <span>Sound effects</span>
        <input type="checkbox" role="switch" checked={settings.sound} onChange={(e) => set({ sound: e.target.checked })} />
      </label>
      <label className="switch-row">
        <span>Music</span>
        <input type="checkbox" role="switch" checked={settings.music} onChange={(e) => set({ music: e.target.checked })} />
      </label>
      <Choice
        label="On-screen buttons"
        value={settings.touch}
        options={[
          ['auto', 'On touch screens'],
          ['on', 'Always'],
          ['off', 'Never'],
        ]}
        onPick={(touch) => set({ touch })}
      />
      <Choice
        label="Button size"
        value={settings.buttonSize}
        options={[
          ['small', 'Small'],
          ['medium', 'Medium'],
          ['large', 'Large'],
        ]}
        onPick={(buttonSize) => set({ buttonSize })}
      />
      <Choice
        label="Motion"
        value={settings.motion}
        options={[
          ['system', 'Like my device'],
          ['reduced', 'Calmer'],
          ['full', 'Full'],
        ]}
        onPick={(motion) => set({ motion })}
      />
      <p className="muted small" style={{ margin: 0 }}>
        Calmer turns off screen shake, bobbing and drifting clouds, and fewer sparkles burst out.
      </p>
      {onReset && (
        <div className="switch-row" style={{ marginTop: 12 }}>
          <span>{confirm ? 'Erase all levels, acorns and times?' : 'Start over from the first level'}</span>
          {confirm ? (
            <span style={{ display: 'flex', gap: 6 }}>
              <button className="btn" onClick={() => setConfirm(false)}>
                Keep
              </button>
              <button
                className="btn"
                style={{ color: 'var(--bad)' }}
                onClick={() => {
                  onReset();
                  setConfirm(false);
                }}
              >
                Erase
              </button>
            </span>
          ) : (
            <button className="btn" onClick={() => setConfirm(true)}>
              Reset progress
            </button>
          )}
        </div>
      )}
    </Dialog>
  );
}
