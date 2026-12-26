# Galaxy

Deep space at night, with folded paper stars down both sides and a small comet low on the right.

![Folded paper stars in seven colors on both sides of a dark sky, a red and blue comet, and a strip above the message box showing a gold star on a constellation](picture.jpg)

**Dark mode only, and for private, local use.**

## The scene

Fifteen paper stars glow in yellow, cyan, magenta, violet, green, peach and orange, spread out so none are bunched together. Now and then one of 22 small sparkles brightens and fades, only a few at a time. Behind the words there is only faint dust.

## The strip

| When | What happens |
|---|---|
| A step is done | A gold star travels along a constellation, and the sparkle for that step lights up behind it. The step's name shows on the right |
| Every step is done | One burst of light around the star, and the sparkles outside brighten once |
| Something fails | The lights dim and a still red ring marks where it stopped, until your next message |

Preview them with `/scene preview`, or just one with `/scene preview working`, `finished` or `failed`.

## Changing the comet

It is the group `<g id="galaxy-cameo">`, drawn by `CAMEO` in `scene.ts`. Put other shapes there and run `node tools/build.mjs`. Stay between 1430 and 1596 across and 575 and 765 down to keep clear of the words. The build turns down images, so it has to be SVG shapes.

## Good to know

- **Power:** not measured yet.
- **Text:** easy to read everywhere with the sidebar open. With it closed, or the right panel open, two or three stars sit behind the words, as a theme can't tell which layout is open.
- **Motion:** it all stops when the window isn't in front, or after two minutes with nothing happening. It also stops with Reduce Motion on. The app doesn't tell a theme whether the Mac is on battery or in Low Power Mode.
