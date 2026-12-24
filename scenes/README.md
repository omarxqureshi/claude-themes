# Scenes

Themes for the desktop Code tab. `/scene` lists them, `/scene <name>` switches, `/scene off` goes back to the default look.

Game Day's football strip follows the task list. It plays a touchdown when every step is done, and drops a flag when something fails, which your next message picks up. `/scene preview` shows both, and `/scene preview touchdown` or `/scene preview flag` shows one. `node ../preview/strip.mjs` draws them in a page.

- `themes/<name>.json` is one theme: `colors`, and optionally `scene` (an SVG backdrop) and `strip` (what is drawn above the message box). Only the theme in use is read.
- `source/<name>.ts` is what a theme is built from. `node source/build.mjs` builds them.
- `hooks/` is the switcher. Themes hold data only, as the app can't load a theme's code on demand. A new kind of strip has to be added here.

To add a theme, add its source file and build. Nothing else needs to change.

Check with `claude plugin validate .` and `claude plugin test .`.

This folder is the source. The app loads the copy in `~/.claude/skills/scenes`, so edit here and run `./install.sh`. It builds and tests the mod, backs up the installed copy to `../backups/`, then replaces it. `node ../preview/make.mjs <name>` draws a theme behind a mock of the app window.
