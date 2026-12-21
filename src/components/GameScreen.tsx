import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BookOpen, Expand, Map as MapIcon, Pause, Play, RotateCcw, Settings as Gear, SkipForward } from 'lucide-react';
import { STEP } from '../game/constants.ts';
import { createGame, resultOf, step, type LevelResult } from '../game/game.ts';
import { LEVELS, WORLDS } from '../game/levels.ts';
import { Controls } from '../game/input.ts';
import { cameraTarget, Renderer, VIEW_H } from '../game/render.ts';
import { formatTime, type SaveData, type Settings } from '../game/save.ts';
import { sound } from '../game/audio.ts';
import type { Input } from '../game/physics.ts';
import { useReducedMotion, useTouchButtons } from '../lib/hooks.ts';
import { Acorns } from './Acorns.tsx';
import { Sprite } from './Sprite.tsx';
import { TouchControls } from './TouchControls.tsx';
import { HowToPlay } from './HowToPlay.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';

interface Props {
  levelId: string;
  save: SaveData;
  settings: Settings;
  onSettings: (s: Settings) => void;
  /** Records a finished run; called once when the results appear. */
  onFinish: (id: string, result: LevelResult) => void;
  onPlay: (id: string) => void;
  onQuit: () => void;
}

const BUTTON_SIZE = { small: 60, medium: 72, large: 88 };
const MIN_VIEW_W = 256;
const MAX_VIEW_W = 432;

interface Layout {
  viewW: number;
  cssW: number;
  cssH: number;
  stacked: boolean;
}

function computeLayout(w: number, h: number, touch: boolean, btn: number): Layout {
  // On a phone held upright, the buttons get their own space under the game.
  const stacked = touch && h > w * 1.1;
  const reserve = stacked ? Math.round(btn * 1.2 + 48) : 0;
  const areaH = Math.max(120, h - reserve);
  const viewW = Math.round(Math.min(MAX_VIEW_W, Math.max(MIN_VIEW_W, (VIEW_H * w) / areaH)));
  let scale = Math.min(w / viewW, areaH / VIEW_H);
  // Whole-number scaling keeps every art pixel the same size, when it costs little room.
  if (scale >= 2 && Math.floor(scale) / scale > 0.86) scale = Math.floor(scale);
  return { viewW, cssW: Math.floor(viewW * scale), cssH: Math.floor(VIEW_H * scale), stacked };
}

export function GameScreen({ levelId, save, settings, onSettings, onFinish, onPlay, onQuit }: Props) {
  const index = LEVELS.findIndex((l) => l.id === levelId);
  const def = LEVELS[index];
  const next = LEVELS[index + 1];
  const reduced = useReducedMotion(settings);
  const touch = useTouchButtons(settings);
  const btn = BUTTON_SIZE[settings.buttonSize];

  const playRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<Controls | null>(null);
  const [layout, setLayout] = useState<Layout>(() => computeLayout(window.innerWidth, window.innerHeight, touch, btn));
  const layoutRef = useRef(layout);
  const reducedRef = useRef(reduced);
  const finishRef = useRef(onFinish);
  useLayoutEffect(() => {
    layoutRef.current = layout;
    reducedRef.current = reduced;
    finishRef.current = onFinish;
  });

  const [hud, setHud] = useState(() => ({
    seeds: 0,
    total: def.rows.join('').split('o').length - 1,
    acorns: [false, false, false],
  }));
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [panel, setPanel] = useState<'none' | 'how' | 'settings'>('none');
  const [results, setResults] = useState<LevelResult | null>(null);
  const resultsRef = useRef<LevelResult | null>(null);
  const [previousBest] = useState(() => save.levels[levelId]?.bestTime ?? null);

  const setPause = useCallback((p: boolean) => {
    if (resultsRef.current) return;
    pausedRef.current = p;
    setPaused(p);
    controlsRef.current?.clearHeld();
    if (!p) {
      setPanel('none');
      // Leave no menu button focused, or Space would press it instead of jumping.
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
  }, []);

  // Fit the game to the screen whenever it changes size.
  useLayoutEffect(() => {
    const el = playRef.current!;
    const update = () => setLayout(computeLayout(el.clientWidth, el.clientHeight, touch, btn));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [touch, btn]);

  // Music for this world, off while paused.
  useEffect(() => {
    sound.music(paused || results ? null : def.theme);
  }, [paused, results, def.theme]);

  // Pause when the tab is hidden or the window loses focus.
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) setPause(true);
    };
    const onBlur = () => setPause(true);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('blur', onBlur);
    };
  }, [setPause]);

  // The game loop.
  useEffect(() => {
    const game = createGame(def);
    const renderer = new Renderer(game);
    const controls = new Controls();
    controls.attach();
    controlsRef.current = controls;
    const ctx = canvasRef.current!.getContext('2d')!;
    let cam = cameraTarget(game, layoutRef.current.viewW);
    let last = performance.now();
    let acc = 0;
    let time = 0;
    let raf = 0;
    let shownSeeds = -1;
    let shownAcorns = '';

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const input = controls.read();
      if (input.pause) {
        if (resultsRef.current) {
          if (next) onPlay(next.id);
          else onQuit();
          return;
        }
        setPause(!pausedRef.current);
      }
      const viewW = layoutRef.current.viewW;
      const calm = reducedRef.current;
      if (!pausedRef.current && !resultsRef.current) {
        acc += dt;
        while (acc >= STEP) {
          step(game, input, STEP);
          for (const e of game.events) {
            sound.play(e.type);
            renderer.onEvent(e, calm);
            if (e.type === 'respawn' && calm) cam = cameraTarget(game, viewW);
          }
          acc -= STEP;
        }
        time += dt;
        renderer.update(dt);
        const target = cameraTarget(game, viewW);
        cam += (target - cam) * Math.min(1, dt * 6);
        if (game.seeds !== shownSeeds || game.acorns.join() !== shownAcorns) {
          shownSeeds = game.seeds;
          shownAcorns = game.acorns.join();
          setHud({ seeds: game.seeds, total: game.seedsTotal, acorns: [...game.acorns] });
        }
        if (game.status === 'complete' && game.statusTime > 1.3) {
          const r = resultOf(game);
          resultsRef.current = r;
          setResults(r);
          finishRef.current(def.id, r);
        }
      }
      if (ctx.canvas.width !== viewW) ctx.canvas.width = viewW;
      renderer.draw(ctx, viewW, Math.max(0, Math.min(cam, renderer.levelWidth - viewW)), time, calm);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      controls.detach();
      controlsRef.current = null;
    };
    // The loop is built once per level; everything it reads later comes through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def]);

  const onTouch = useCallback((i: Input) => {
    if (controlsRef.current) controlsRef.current.touch = i;
  }, []);

  const world = WORLDS[def.world - 1];
  const newBest = results !== null && previousBest !== null && results.time < previousBest;
  const canFullscreen = typeof document !== 'undefined' && document.fullscreenEnabled;
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  return (
    <div className={`play ${reduced ? 'reduced' : ''}`} ref={playRef}>
      <div className="stage" style={layout.stacked ? { flex: 'none', height: layout.cssH } : undefined}>
        <div className="view" style={{ width: layout.cssW, height: layout.cssH }}>
          <canvas
            ref={canvasRef}
            className="pixel"
            width={layout.viewW}
            height={VIEW_H}
            style={{ width: layout.cssW, height: layout.cssH }}
            aria-label={`Level ${def.id}, ${def.name}`}
            role="img"
          />
          <div className="hud">
            <button className="hud-btn" onClick={() => setPause(true)} aria-label="Pause">
              <Pause size={22} />
            </button>
            <span className="pill" aria-label={`${hud.seeds} of ${hud.total} glowseeds`}>
              <Sprite name="seed" scale={2} />
              {hud.seeds}/{hud.total}
            </span>
            <span className="pill">
              <Acorns found={hud.acorns} size={16} />
            </span>
            <span className="spacer" />
          </div>
          {!results && (
            <div className="banner" key={def.id}>
              {def.id} {def.name}
              <small>{world.name}</small>
            </div>
          )}
        </div>
        {touch && !layout.stacked && !paused && !results && <TouchControls onChange={onTouch} size={btn} overlay />}
      </div>
      {touch && layout.stacked && !paused && !results && <TouchControls onChange={onTouch} size={btn} overlay={false} />}

      {paused && panel === 'none' && (
        <div className="backdrop">
          <div className="dialog" role="dialog" aria-modal="true" aria-label="Paused">
            <div className="dialog-head">
              <h2>Paused</h2>
            </div>
            <p className="muted" style={{ marginTop: 0 }}>
              {def.id} {def.name}
            </p>
            <div className="menu">
              <button className="btn btn-primary btn-big" onClick={() => setPause(false)} autoFocus>
                <Play size={22} /> Keep playing
              </button>
              <div className="menu-row">
                <button className="btn" onClick={() => onPlay(def.id)}>
                  <RotateCcw size={20} /> Restart level
                </button>
                <button className="btn" onClick={onQuit}>
                  <MapIcon size={20} /> Levels
                </button>
                <button className="btn" onClick={() => setPanel('how')}>
                  <BookOpen size={20} /> How to play
                </button>
                <button className="btn" onClick={() => setPanel('settings')}>
                  <Gear size={20} /> Settings
                </button>
                {canFullscreen && (
                  <button className="btn" onClick={toggleFullscreen}>
                    <Expand size={20} /> Full screen
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {paused && panel === 'how' && <HowToPlay onClose={() => setPanel('none')} />}
      {paused && panel === 'settings' && <SettingsPanel settings={settings} onChange={onSettings} onClose={() => setPanel('none')} />}

      {results && (
        <div className="backdrop">
          <div className="dialog" role="dialog" aria-modal="true" aria-label="Level finished">
            <div className="dialog-head">
              <h2>{next ? 'Moongate reached!' : 'You reached the summit!'}</h2>
            </div>
            {!next && <p style={{ marginTop: 0 }}>Moss has made it all the way to the top of Skyreach Heights. Well done!</p>}
            <dl className="stats">
              <dt>Golden acorns</dt>
              <dd>
                <Acorns found={results.acorns} size={20} />
              </dd>
              <dt>Glowseeds</dt>
              <dd>
                {results.seeds} of {results.seedsTotal}
              </dd>
              <dt>Time</dt>
              <dd>
                {formatTime(results.time)}
                {newBest && <span className="new-best">New best!</span>}
              </dd>
              <dt>Tumbles</dt>
              <dd>{results.tumbles}</dd>
            </dl>
            <div className="menu">
              {next ? (
                <button className="btn btn-primary btn-big" onClick={() => onPlay(next.id)} autoFocus>
                  <SkipForward size={22} /> Next: {next.id} {next.name}
                </button>
              ) : (
                <button className="btn btn-primary btn-big" onClick={onQuit} autoFocus>
                  <MapIcon size={22} /> Back to the levels
                </button>
              )}
              <div className="menu-row">
                <button className="btn" onClick={() => onPlay(def.id)}>
                  <RotateCcw size={20} /> Play again
                </button>
                {next && (
                  <button className="btn" onClick={onQuit}>
                    <MapIcon size={20} /> Levels
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
