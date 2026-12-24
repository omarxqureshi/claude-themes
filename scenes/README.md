# Scenes

Themes for the desktop Code tab, picked with `/scene`.

- `/scene` asks which theme to use, and shows which one is on. If you close the question, it lists the themes by number.
- `/scene <name or number>` switches. `/scene off` or `/scene 0` goes back to the default Claude Code look.
- `/scene preview` shows the touchdown and the flag. Add `touchdown` or `flag` for just one.

It isn't called `/theme` because Claude Code has its own `/theme`, and a mod can't take a built-in name.

The football strip in Packers follows the task list. It plays a touchdown when every step is done, and drops a flag when something fails, which your next message picks up.

- `themes/<name>.json` is one theme: `colors`, and optionally `scene` (an SVG backdrop) and `strip` (what is drawn above the message box). Only the theme in use is read.
- `source/<name>.ts` is what a theme is built from. `node source/build.mjs` builds them.
- `hooks/` is the switcher. Themes hold data only, as the app can't load a theme's code on demand. A new kind of strip has to be added here.

To add a theme, see [THEMES.md](../THEMES.md).

Check with `claude plugin validate .` and `claude plugin test .`.

This folder is the source. The app loads the copy in `~/.claude/skills/scenes`, so edit here and run `./install.sh`. It builds and tests the mod, backs up the installed copy to `../backups/`, then replaces it. `node ../preview/make.mjs <name>` draws a theme behind a mock of the app window.
