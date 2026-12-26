# Making a theme

Every theme is one folder in `scenes/themes/`, with the same files. Copy the closest one and change it.

| File | What it is | Needed? |
|---|---|---|
| `scene.ts` | The colors and the still picture | Yes |
| `theme.json` | What the app reads. The build writes it, so don't edit it | Yes |
| `strip.ts` | The picture above the message box that follows Claude's progress | No |
| `strip.test.ts` | Tests for the strip | With a strip |
| `motion.ts` | What moves over the scene | No |
| `README.md` | What it looks like and what it does, laid out like the others | Yes |
| `picture.jpg` | The picture on the front page | Yes |

## The bar

A theme is finished when it meets all of these:

1. **One still picture.** Only a few small things move, and `motion.ts` draws them.
2. **Low power.** Under 1,300 mW more than no theme, measured on battery. Both themes so far use about 550.
3. **Easy to read.** 4.5:1 or better for main and muted text, measured with `tools/contrast.mjs`.
4. **Calm.** Every change is quick and silent, and never covers the text or buttons.
5. **Finished without motion.** It looks complete with Reduce Motion on.
6. **Original art,** drawn in code: no photos, logos or custom fonts.

## Steps

Run everything from the top folder.

1. **Make the folder,** `scenes/themes/<name>/`, and write `scene.ts`. The folder's name becomes the name in the list, so `night-train` shows as Night Train. Use small letters, digits and hyphens.
2. **Build it.** This checks the theme and stops with the reason if something is wrong.

   ```bash
   node tools/build.mjs
   ```
3. **Look at it** behind a mock of the app in every layout. This writes `preview/<name>.html`.

   ```bash
   node tools/preview.mjs night-train
   ```
4. **Measure the text** over the scene. Add a layout number from 0 to 3 for the others, and `--map` to see where it falls short.

   ```bash
   node tools/contrast.mjs night-train
   ```
5. **Add a strip and motion** if it has them, below. Then look at the strip on its own, in `preview/<name>-strip.html`.

   ```bash
   node tools/strip.mjs night-train
   ```
6. **Install it.** This builds and tests everything and backs up the installed copy first. Open a new session to see it.

   ```bash
   tools/install.sh
   ```
7. **Measure the power,** then write its `README.md`, take its picture and add it to the front page.

   ```bash
   node tools/picture.mjs night-train
   ```

To remove a theme, delete its folder and its lines in `scenes/themes/index.tsx`, then install.

## The smallest scene

```ts
import { makeColors } from '../../hooks/make-colors.js'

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

## Adding a strip

`strip.ts` exports one `Strip`, described in [`scenes/hooks/strip.ts`](../scenes/hooks/strip.ts). It says what happens at each moment, how to draw it and what `/scene preview` can play:

| Moment | What it answers |
|---|---|
| `run` | Claude's task list changed |
| `finish` | The turn ended well |
| `fail` | Something failed |
| `answer` | You sent a message |
| `restart` | The next turn began |
| `settle` | The change has played out, so nothing is left to replay |
| `wait` | Claude started or stopped waiting on you. Leave it out if it doesn't show |

If yours shows each step by name, as Rainy City and Galaxy do, [`named-steps.ts`](../scenes/hooks/named-steps.ts) answers all of these for you, and only the drawing is left.

Then add it to `STRIPS` in [`scenes/themes/index.tsx`](../scenes/themes/index.tsx), and put that name beside `colors` in `scene.ts`, as in `strip: 'football'`. The switcher needs no changes.

## Adding motion

**Anything that moves belongs in `motion.ts`.** The app draws a still SVG once, but one with any animation in it is drawn again on every screen refresh, however slowly it moves. That alone took Packers from 2,855 mW to 618.

Add it to `MOTIONS` in `scenes/themes/index.tsx`, and name it in `scene`, as in `motion: 'snow'`. Set `rests: true` to stop it when the window isn't in front or nothing has happened for two minutes. New themes should. Pass `values={now}` as Rainy City does, and the file gets `awake`, which is 0 while it should hold still, and `lit`, which is 1 while the strip plays its finish.

A motion file can't import anything. If it needs places from the scene, such as where the buildings are, keep a copy of the list in it and export the original from `scene.ts` as `MOTION_TABLE`. The build stops if the two differ.

## Size

- **Keep a scene under 55,000 characters.** The build stops at that. The app itself takes 131,072, but a scene that is too heavy is held still. Packers uses about 51,500.
- **To save space,** use patterns for crowds and textures, put many shapes in one path, and round to one decimal.
- **Don't use** blend effects or flashing, or blur on anything that moves. A little blur in the still picture is fine, as it is only drawn once.
- **Give each gradient and pattern its own id.** The football strip already uses `turf`, `trail`, `strip-gold` and `spill`.

## Where things sit

Measured from screenshots of the app at 1440 by 904 points, on December 24, 2026. The scene is 1600 x 1000 units, so **points ÷ 0.9 = scene units**.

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

- **Muted text fails first,** so check it over everything in the text column.
- **Dim the middle, brighten the sides.** The app lays `tint` over the chat at `glass.opacity`, and it fades out across the side gaps. That gives text only a little help.
- **Watch white lines, light pools and gold behind text.** Dim them where the text crosses, and fade the dimming so no edge shows.
- **Only the smallest moving things** should pass behind text.
- **Packers has one agreed exception:** the PACKERS letters, where text is fainter.
