import { Dialog } from './Dialog.tsx';
import { Sprite } from './Sprite.tsx';
import type { SpriteName } from '../game/sprites.ts';

const ITEMS: [SpriteName, string, string][] = [
  ['seed', 'Glowseeds', 'Collect as many as you can on the way.'],
  ['acorn', 'Golden acorns', 'Three are hidden in every level. They stay found even if you tumble.'],
  ['bloom', 'Sunpetal', 'Moss blooms: he can take one extra hit, and holding jump while falling lets him glide.'],
  ['spring', 'Spring leaf', 'Jump or walk onto it to fly high.'],
];

const FOES: [SpriteName, string, string][] = [
  ['grubble1', 'Grubble', 'Walks back and forth. Jump on it.'],
  ['hopper', 'Hopper', 'Hops toward you. Jump on it.'],
  ['wisp1', 'Wisp', 'Floats to and fro. Jump on it.'],
  ['thornback1', 'Thornback', 'Too spiky to jump on. Jump over it.'],
];

export function HowToPlay({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="How to play" onClose={onClose}>
      <p style={{ marginTop: 4 }}>
        Guide Moss to the glowing <strong>moongate</strong> at the end of each level. Touching a <strong>lantern</strong> lights it, and if
        Moss tumbles he starts again from there. There are no lives to lose, so try as often as you like.
      </p>
      <h3>Controls</h3>
      <dl className="keys">
        <dt>Phone or tablet</dt>
        <dd>Left and right buttons to run, the big button to jump.</dd>
        <dt>Keyboard</dt>
        <dd>
          <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> to run, <kbd>Space</kbd>, <kbd>↑</kbd>, <kbd>W</kbd> or <kbd>Z</kbd> to jump,{' '}
          <kbd>Esc</kbd> or <kbd>P</kbd> to pause.
        </dd>
        <dt>Gamepad</dt>
        <dd>Stick or d-pad to run, A or B to jump, Start to pause.</dd>
      </dl>
      <p className="muted small">Tap jump for a small hop and hold it for a big jump. You can steer in the air.</p>
      <h3>Things to find</h3>
      <ul className="legend">
        {ITEMS.map(([s, name, text]) => (
          <li key={name}>
            <span className="icon">
              <Sprite name={s} scale={2} />
            </span>
            <span>
              <strong>{name}:</strong> {text}
            </span>
          </li>
        ))}
      </ul>
      <h3>Who to watch out for</h3>
      <ul className="legend">
        {FOES.map(([s, name, text]) => (
          <li key={name}>
            <span className="icon">
              <Sprite name={s} scale={2} />
            </span>
            <span>
              <strong>{name}:</strong> {text}
            </span>
          </li>
        ))}
      </ul>
      <p className="muted small">
        Thorns hurt to land on. Cracked stone crumbles soon after you step on it. In the sky, rising wind lifts Moss up.
      </p>
    </Dialog>
  );
}
