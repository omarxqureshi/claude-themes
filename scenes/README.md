# Scenes

The mod itself: one switcher, and the themes it shows. The app calls it `scenes`, and `/scene` runs it.

| Type | What happens |
|---|---|
| `/scene` | Asks which theme to use |
| `/scene packers` | Turns on a theme by name or number |
| `/scene off` | Goes back to the default look |
| `/scene preview` | Plays everything the strip can do. Add a name for just one |

Your choice is remembered, and your other open sessions follow it within a few seconds. It isn't called `/theme` because Claude Code has its own.

## What's here

| Path | What it holds |
|---|---|
| `themes/<name>/` | One theme. Every folder has the same files |
| `themes/index.tsx` | The list of strips and motions. A new theme adds its lines here |
| `hooks/register.tsx` | The switcher. It names no theme, so adding one doesn't change it |
| `hooks/strip.ts` | What every strip answers: a step done, a finish, a failure, a wait |
| `hooks/named-steps.ts` | How a strip that shows each step by name keeps track. Rainy City and Galaxy use it |
| `hooks/drawing.ts` | Small drawing helpers that themes share |
| `hooks/picker.ts` | The `/scene` list and reading a theme's file |
| `hooks/watch.tsx` | Notices when the window leaves the front |
| `hooks/make-colors.js` | Anthropic's color helper, unchanged |
| `types/` | What the mod remembers while it runs |

This folder is the source. The app loads a copy from `~/.claude/skills/scenes`, so edit here and run [`tools/install.sh`](../tools/install.sh).
