# Bramblehop

[Play Bramblehop](https://bell-kevin.github.io/bramblehop/) in your browser.

Guide Moss, a little leaf-eared woodland sprite, through nine hand-built trails. Follow the glowseeds from Greenwood Meadow into Glimmer Caves and ride the updrafts to the last moongate in Skyreach Heights.

## Playing

| Action | Keyboard | Touch |
| --- | --- | --- |
| Run | A / D or ← / → | Hold a direction or slide between arrows |
| Jump | Space, W or ↑ | Tap the gold arrow |
| Jump higher | Hold jump | Hold the gold arrow |
| Pause | Esc or P | Tap the pause button |

Touch a lantern to set a checkpoint. Falling costs a little time, but you keep your seeds and acorns. Bounce off enemies from above and avoid spiny backs. Green springs give you extra height. With a yellow sunpetal, hold jump on the way down to glide. The flower also absorbs one hit.

Reaching a moongate opens the next trail. The trail map tracks your fastest time, best seed count and the three golden acorns on each trail. You can collect the 27 acorns over multiple runs.

Progress and settings stay in this browser's local storage. If storage is blocked, you can still play through the game in one session. Settings include independent sound and music switches, touch button size and visibility, and a reduced-motion option.

## Running locally

Use Node.js 22.18 or later and npm.

```sh
npm ci
npm run dev
```

Run the checks and preview the production build with the following commands.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

The simulation runs at a fixed 120 steps per second. Level layouts and the tile key are in [levels.ts](src/game/levels.ts). The browser draws the scenery and characters directly on Canvas and synthesizes all audio with Web Audio. Vite produces a static site in `dist/` with relative asset paths, suitable for a GitHub Pages project site.

## License

[GNU Affero General Public License v3.0 or later](LICENSE).
