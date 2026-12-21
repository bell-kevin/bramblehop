# Bramblehop

[Play Bramblehop](https://bell-kevin.github.io/bramblehop/)

Guide Moss through nine trails in Greenwood Meadow, Glimmer Caves and Skyreach Heights. Reach the moongate at the right end of each trail to unlock the next one. Try to collect all 27 golden acorns, or replay a favorite level to improve your time.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Run | Left and right arrows or A and D | Hold or slide between arrows |
| Jump | Space, Up, W or Z | Tap Jump |
| Jump higher | Hold a jump key | Hold Jump |
| Pause | Esc or P | Tap the pause icon |

Jump on enemies from above and steer clear of spiky thornbacks. A sunpetal absorbs one hit and lets you glide while holding jump. Spring leaves bounce you high, cracked rocks crumble, and rising wind carries you up. Touch a lantern to set your checkpoint. Retries are unlimited.

Best times, acorns, glowseed records and settings stay in this browser. Leaving a level returns you to its start on your next visit. Settings lets you switch between illustrated and pixel art, change sound and music independently, adjust touch controls and reduce motion. You can also reset your progress from the title screen settings after confirming. The graphics and audio are drawn and synthesized in the browser.

## Development

Use Node.js 22.18 or newer. Run the following from the repository root.

```sh
npm ci
npm run dev
```

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

Vite writes a static site to `dist/` with relative paths. The Pages workflow checks, builds and publishes pushes to `main` when GitHub Pages uses GitHub Actions as its source.

The level layouts are in `src/game/levels.ts`. The simulation advances at 120 fixed steps per second. The replay tests finish every level using deterministic input sequences, with all hazards and moving platforms active. Browser input, pause handling and progress live in `src/main.ts`. The illustrated renderer lives in `src/paint.ts`. The pixel art renderer and original sprites are in `src/scene.ts` and `src/art.ts`. The soundtrack and effects are in `src/audio.ts`.

Licensed under [AGPL-3.0-or-later](LICENSE).
