# Claude Themes

Themes for the Code tab of the Claude desktop app, with backdrops that move. They come as one mod, called `scenes`, and you switch between them with `/scene`.

| Theme | What it is | State |
|---|---|---|
| **Packers** | A football field on a snowy night, seen from the end zone seats. A strip above the message box moves a ball down the field as Claude works through its task list, with a touchdown, a penalty flag and a whistle. | Finished |
| **Rainy City** | A dark room with a desk lamp and a cat, at a window that looks across the water at New York in the rain. A strip above the message box lights up a bridge and the skyline as Claude works through its task list, and shows each step's name. | In progress, waiting on a last energy reading |

All the art is original and drawn in code. There are no photos, logos or custom fonts.

## Install

You need the Claude desktop app and Node 22.18 or later. From this folder:

```bash
scenes/install.sh
```

It builds and tests the mod, backs up the copy you have, and installs the new one to `~/.claude/skills/scenes`. If a build or test fails, the installed copy isn't touched. Then quit Claude and reopen it.

## Use

| Type | What happens |
|---|---|
| `/scene` | Asks which theme to use |
| `/scene packers` | Turns on a theme by name or number |
| `/scene off` | Goes back to the default look |
| `/scene preview` | Plays what the strip can do: the touchdown, flag and whistle in Packers, or working, finished and failed in Rainy City |

Your choice is remembered, and your other open sessions follow it.

## Power use

Each backdrop is one still picture that the app draws once, with only the snow or rain drawn over it. Packers measured 618 mW, against 64 to 85 mW with no theme (CPU and graphics together, over two minutes on one Mac). Rainy City measured 649 mW over one minute, before the wave of city lights was added.

## What's here

| Path | What it holds |
|---|---|
| [scenes/](scenes/README.md) | The mod: the switcher, the themes and their source |
| [preview/](preview/) | Scripts that draw a theme behind a mock of the app and measure how readable the text is |
| [THEMES.md](THEMES.md) | How to add a theme |
| [PLAN.md](PLAN.md) | The original plan for Packers, and what changed along the way |

Edit only this folder, then install. The installed copy gets overwritten.

Older themes are kept under the tag `before-cleanup`.
