# Scenes

Themes for the desktop Code tab, picked with `/scene`.

- `/scene` asks which theme to use, and shows which one is on. If you close the question, it lists the themes by number.
- `/scene <name or number>` switches. `/scene off` or `/scene 0` goes back to the default Claude Code look.
- A switch in one session reaches your other open sessions within about three seconds.
- `/scene preview` plays what the strip can do. For just one, add `flag`, `whistle` or `touchdown` in Packers, or `working`, `finished` or `failed` in Rainy City.

It isn't called `/theme` because Claude Code has its own `/theme`, and a mod can't take a built-in name.

The football strip in Packers follows the task list. It plays a touchdown when every step is done. When something fails, a ref throws a flag, which stays until your next message, and more failures add nothing. A whistle beside the ball means Claude is waiting on you: for an approval, for a question box, or because its reply ended with a question.

The bridge strip in Rainy City follows the same list, and shows each step by its name. With no list yet, it says Working or Ready. Its bulbs and windows light up from left to right, each stone tower turns from gray to gold as the light passes it, and when every step is done the middle tower glows. A few windows are always faintly on. When something fails, the lights dim and a red bulb blinks where it stopped, until your next message. If Claude gets past the failure, the lights come back and only the bulb stays. The bulb stops blinking, but stays lit, while the window isn't in front or nothing has happened for two minutes. Apart from that bulb, nothing in the strip moves unless the progress has just changed.

Outside the window in Rainy City, a soft wave of extra lit windows crosses the skyline every 25 seconds, starting about 5 seconds after the theme does. It takes about 9 seconds. When every step is done, windows light up across the whole city once and settle about 6 seconds later.

- `themes/<name>.json` is one theme: `colors`, and optionally `scene` (an SVG backdrop) and `strip` (what is drawn above the message box). Only the theme in use is read.
- `source/<name>.ts` is what a theme is built from. `node source/build.mjs` builds them.
- `hooks/` is the switcher. Themes hold data only, as the app can't load a theme's code on demand. A new kind of strip has to be added here.

To add a theme, see [THEMES.md](../THEMES.md).

Check with `claude plugin validate .` and `claude plugin test .`.

This folder is the source. The app loads the copy in `~/.claude/skills/scenes`, so edit here and run `./install.sh`. It builds and tests the mod, backs up the installed copy to `../backups/`, then replaces it. `node ../preview/make.mjs <name>` draws a theme behind a mock of the app window.
