# Your own art

Put a file here under one of these names, then run `tools/install.sh` from the top folder. Without one, the theme's own drawing shows. Take the file away and install again to go back.

| File, as `.svg` | Where it shows | Shape |
|---|---|---|
| `cameo` | Low on the right, above the message box | 106 by 116 points |
| `stars/yellow`, `stars/cyan`, `stars/pink`, `stars/violet`, `stars/green`, `stars/peach`, `stars/white` | Every star of that color, beside the words and behind them. The peach one is also the cameo's small companion | Square |
| `planets/1-ember`, `planets/2-frost`, `planets/3-stripe`, `planets/4-clockwork`, `planets/5-reef`, `planets/6-lantern` | The six worlds on the strip. Only the number matters | Square |

- **Only SVGs work.** They have to be plain shapes, with styles as attributes and no `<style>`, script, embedded picture or outside links.
- **A PNG has to be traced into an SVG first.** The app won't show a scene that has a picture in it, so the build stops at a PNG with no SVG of the same name. You can keep the PNG beside its SVG, and it is left alone.
- **Keep them small.** The whole scene, with the cameo and the stars, has to fit in 55,000 characters, and the build stops if it is over. The strip has to fit in 30,000, which leaves about 3,700 for each planet, and a test fails if it is over.
- **Files here stay on this Mac.** Git ignores them. But the build copies them into `drop-ins.ts` and `theme.json`, which Git does follow, so don't commit those two while your own art is in.
