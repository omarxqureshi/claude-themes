# Galaxy

Deep space at night, with folded paper stars down both sides, a small comet low on the right, and six paper worlds on a golden line.

![Folded paper stars in pastel colors on both sides of a dark sky, a small comet over an arc of stardust, and a strip above the message box where a gold star travels past six small worlds](picture.jpg)

**Dark mode only, and for private, local use.**

## The scene

From the back: soft blue and violet washes with a little dust, three blurred stars behind the words, eleven brighter ones beside them, and the comet. Five more stars are under the sidebar, for when it is closed.

The stars' glow breathes slowly, all out of step. Every 2 to 3 seconds a glint crosses one or two of them, some of the dust flickers, and every 3 to 6 seconds a shooting star crosses the sky beside the words. Every 7 to 13 seconds a small paper pinwheel drifts by, turning slowly, with a stitched thread behind it. The arc under the comet shimmers, and its four sparkles slowly brighten and fade. The comet itself holds still.

## The strip

Ember, Frost, Stripe, Clockwork, Reef and Lantern, whatever the number of steps.

| When | What happens |
|---|---|
| Nothing is running | An empty, unlit star marks the start of the line. The gold star lights up in it as Claude starts, and it stays there when the star moves on |
| Claude works on a step | The gold star glows a little brighter and back, and the gems between the worlds twinkle |
| A step is done | The star travels on, the line behind it turns gold, and each world it passes gets a crown |
| Every step is done | The star flies into the last world, which grows a little and lights up gold with sparkles around it. All six have crowns, and the sparkles outside brighten once |
| Something fails | The lights dim and a still red ring marks where it stopped, until your next message |

The step's own name is in the strip's description for screen readers. Preview it all with `/scene preview`, or just one with `/scene preview working`, `finished` or `failed`.

## Changing it

- **Your own art:** put files in [`assets/`](assets/), which lists the names, and install again.
- **Moving a star:** change its line in `SPRITE_SLOTS` in `scene.ts`. The build passes it on to `motion.ts`.
- **Moving the cameo:** change `CAMEO_SLOT` in `scene.ts`, and `ARC` for the stardust under it.

## Good to know

- **Power:** not measured yet.
- **Text:** easy to read everywhere with the sidebar open. With it closed, or the right panel open, a few of the bright stars sit behind the words, as a theme can't tell which layout is open.
- **Motion:** it all stops when the window isn't in front, or after two minutes with nothing happening. It also stops with Reduce Motion on. The app doesn't tell a theme whether the Mac is on battery or in Low Power Mode.
