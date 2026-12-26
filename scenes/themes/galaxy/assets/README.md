# Your own art

Put a file here under one of these names, then run `tools/install.sh` from the top folder. Without one, the theme's own drawing shows. Take the file away and install again to go back.

| File, as `.svg` or `.png` | Where it shows | Shape |
|---|---|---|
| `cameo` | Low on the right, above the message box | 88 by 96 points |
| `stars/yellow`, `stars/cyan`, `stars/pink`, `stars/violet`, `stars/green`, `stars/peach`, `stars/white` | Every star of that color, beside the words and behind them | Square |
| `planets/1-ember`, `planets/2-frost`, `planets/3-stripe`, `planets/4-clockwork`, `planets/5-reef`, `planets/6-lantern` | The six worlds on the strip. Only the number matters | Square |

- **SVG is best.** It has to be plain shapes, with styles as attributes and no `<style>`, script or outside links.
- **Keep PNGs small.** All the art in the scene has to fit in 55,000 characters, and a PNG takes about 1.4 for each byte. The build stops if it is over.
- **Files here stay on this Mac.** Git ignores them. But the build copies them into `drop-ins.ts` and `theme.json`, which Git does follow, so don't commit those two while your own art is in.
