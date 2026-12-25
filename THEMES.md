# Adding a theme

Run everything from this folder (`claude-themes`).

1. **Create `scenes/source/<name>.ts`.** The file name becomes the name in the list, so `night-train.ts` shows as Night Train. Use small letters, digits and hyphens.
2. **Build it.** This checks the theme and stops with the reason if something is wrong.

   ```bash
   node scenes/source/build.mjs
   ```
3. **Look at it** behind a mock of the app in every layout. This writes `preview/<name>.html`.

   ```bash
   node preview/make.mjs night-train
   ```
4. **Measure the text** over the scene. Add a layout number from 0 to 3 for the others, and `--map` to see where it falls short.

   ```bash
   node preview/contrast.mjs night-train
   ```
5. **Install it.** This tests everything and backs up the installed copy first.

   ```bash
   scenes/install.sh
   ```

It then shows up in `/scene` by itself. Open a new session if it doesn't.

To remove a theme, delete its files in `scenes/source/` and `scenes/themes/`, then install.

## The smallest theme

```ts
import { makeColors } from '../hooks/make-colors.js'

const { theme: colors } = makeColors({
  label: 'Night Train',
  only: 'dark',
  dark: {
    gray: {
      anchors: {
        'surface-0': '#080b12', // the window
        'surface-1': '#0b0f18', // the right panel
        'surface-2': '#121826',
        'surface-3': '#1a2233',
        'text-primary': '#eef1f7',
        'text-secondary': '#c8cedb',
        'text-muted': '#a3acbd',
      },
    },
    roles: { accent: { seed: '#7aa2ff', fillShade: 400 } },
  },
})

export default { colors }
```

To add a backdrop, put this beside `colors`:

```ts
scene: {
  svg: SCENE, // '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">...</svg>'
  alt: 'What the picture shows, in one line',
  glass: { tint: '#05070c', blur: 0, opacity: 0.3 },
},
```

`motion` in `scene` keeps the SVG still and moves things over it with a shader. **Anything that moves should be done this way.** The app draws a still SVG once, but one with any animation in it is drawn again on every screen refresh, however slowly it moves. There are two shaders, each made to fit its own scene, so another scene needs its own:

- **`'snow'`**, `scenes/hooks/snow.ts`, for Packers. It holds a copy of where the flakes are, and the build stops if that differs from `scenes/source/packers.ts`.
- **`'rain'`**, `scenes/hooks/rain.ts`, for Rainy City. This one also stops when the window isn't in front or nothing has happened for two minutes. Its wave of city lights needs to know where the buildings are, so it keeps a copy of `BUILDINGS` from `scenes/source/rainy-city.ts`, and the build stops if the two differ.

`strip` is what shows above the message box. There are two kinds, and another needs code in `scenes/hooks/`, then a new session:

- **`'football'`**, `scenes/hooks/football.ts`, for Packers, with its touchdown, flag and whistle.
- **`'bridge'`**, `scenes/hooks/bridge.ts`, for Rainy City, with step names, a finish and a failure. `node preview/bridge.mjs` draws every state to `preview/bridge.html`.

## Size and motion

- **Keep a scene under 55,000 characters.** The build stops at that. The app itself takes 131,072, but a scene that is too heavy is held still. Packers uses about 51,500.
- **Move only a few things.** Packers moves 232 flakes of snow, and Rainy City its rain, steam, the cat's tail and a slow wave of city lights. Keep everything else still.
- **To save space,** use patterns for crowds and textures, put many shapes in one path, and round to one decimal.
- **Don't use** blur, blend effects, flashing, photos, custom fonts or logos.
- **Make it look finished standing still.** Reduce Motion stops it, and the app's high-contrast setting hides it.
- **Give each gradient and pattern its own id.** The football strip already uses `turf`, `trail`, `strip-gold` and `spill`.

## Where things sit

Measured from screenshots of your window at 1440 x 904 points, on December 24, 2026. The scene is 1600 x 1000 units, so **points ÷ 0.9 = scene units**.

| Layout | Left sidebar | Right panel | Text column |
|---|---|---|---|
| Usual (sidebar open) | 267 | none | 451 to 1256 |
| Both closed | none | none | 317 to 1123 |
| Right panel open | none | 454 | 90 to 896 |
| Both open | 267 | 369 | 325 to 1013 |

| Top edge, in points | Empty | Two lines typed | Images attached |
|---|---|---|---|
| Message box | 814 | 747 | 676 |
| Football strip | 730 | 663 | 592 |
| Bridge strip (worked out, not measured) | 714 | 647 | 576 |

- **The clear space** in the usual layout is the gap on each side of the text: about 267 to 430 and 1280 to 1440 points, or 297 to 478 and 1422 to 1600 in scene units. Put the bright art there.
- **Keep the art you care about above the strip.** To clear it with two lines typed, stay above 663 points, or 737 in scene units.
- **A theme can't tell which layout is open,** so check all four.
- **The right panel** is solid `surface-1`. **The sidebar** is always 74% `tint` over a blurred scene. To make them match, choose a tint a little darker than `surface-1` and darken the scene behind the sidebar.

## Keeping text readable

- **Aim for 4.5:1 or better** for main and muted text over everything in the text column. Muted text fails first.
- **Dim the middle, brighten the sides.** The app lays `tint` over the chat at `glass.opacity`, and it fades out across the side gaps. That gives text only a little help.
- **Watch white lines, light pools and gold behind text.** Dim them where the text crosses, and fade the dimming so no edge shows.
- **Only the smallest moving things** should pass behind text.
- **Packers has one agreed exception.** Over the middle PACKERS letters, main text is about 3.5:1 and muted text about 1.9:1.
