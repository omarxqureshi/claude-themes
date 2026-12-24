# Packers: end zone seats on a snowy night

## Where we left off (December 24, 2026)

**Done: all five check-ins** are built, tested, installed and committed. The layout is approved and locked.

- **The theme is now called Packers.** Rainy City came later and isn't part of this plan. Game Day, Game Day Classic and the old `/packers` and `/sharp` mods were taken out after check-in 5. They are all in git under the tag `before-cleanup`.
- **`/scene` opens a list** of the themes and Off. [THEMES.md](THEMES.md) says how to add one. The rest of this file is the original plan, so it uses the old names.
- **PACKERS** has a brighter gold in the middle (`#e4a211`). Regular text over those letters is about 3.5:1 and muted text about 1.9:1, which was agreed.
- **Touchdown:** when every step is done, the ball crosses the goal line, the end zone glows and TOUCHDOWN shows on the strip for two seconds. The whole play takes 3.4 seconds.
- **Flag:** when a tool call in the main conversation fails, or an error ends a turn, a small ref pops up for about a second and throws a yellow flag, which lands above the ball's trail. It stays there until your next message, and more failures don't add another. Stopping a tool yourself doesn't count, and neither do failures inside subagents.
- **Whistle:** it shows beside the ball while an approval or a question is open, and after a reply that ends with a question. The app reports the first two itself. The last is worked out from the question mark.
- All three are silent and stay inside the strip. With Reduce Motion on, they appear and disappear without moving, and the ref isn't shown.
- **Preview:** `/scene preview` plays all three. Add `flag`, `whistle` or `touchdown` for one.
- **Snow:** it now falls over one still picture of the stadium, drawn by `scenes/hooks/snow.ts`, 15 moves a second. The app used to draw the whole stadium again on every screen refresh. That took Packers from 2,855 mW to 618 mW, against 64 to 85 mW with the theme off. The limit was 1,300 mW extra. Where the plan below has the snow moving inside the picture, this replaces it.

**Decided along the way:**

- The camera sits back a little from the check-in 1 numbers, so PACKERS clears the strip with up to two lines typed. Attached images still cover it.
- The far stand is three overlapping tiles of small, dim dots, which fade along the sides to hide the corners.
- The right panel is solid `#08150e`. The app keeps the sidebar 26% see-through and a theme can't change that, so its tint and the scene behind it are darkened to match.

**Still to confirm in the Claude app:** the snow is still falling after 10 minutes, and the scene looks finished with Reduce Motion on. In Chrome, the resting picture looks right and the snow's loop has no seam.

**Get an old theme back:** `git show before-cleanup --stat` lists the files, and `git checkout before-cleanup -- <path>` brings one back.

**Good to know:** edit only `scenes/` in this folder, then run `scenes/install.sh`. Open a new session after a change to anything in `scenes/hooks/`. The scene is about 51,500 of the 55,000 characters allowed.

## Context

The current Game Day scene looks across the field from the side, with two warm light towers. You want the view from the end zone seats, straight down the field, with bright white lights, packed stands, a scoreboard, gold PACKERS lettering, fans in beanies and snow with depth. The football strip, readable text and the current version all stay.

**Approving this plan saves it as `PLAN.md` in `claude-themes`, and nothing else.** Building starts only when you say "Start check-in 1."

## Decisions

- **Layout B, "Open band".** Straight down the field. PACKERS sits just above the football strip, with the scoreboard in the right gap.
- **Dim the middle.** The field is bright in the side gaps and a darker green behind text.
- **Centered for a large window with the sidebar open.**
- **Balanced without the scoreboard.** The left side carries as much weight as the right, so the scene still works when a side panel covers the scoreboard.
- **One coat of gold across PACKERS,** brightest at the ends and softer in the middle. Main text stays at 4.5:1 or better over it. Muted text may fall below that there (changed after check-in 3).
- **Original art only.** The photo is for mood and angle. No photo, tracing or logos. The scoreboard shows a plain made-up score, with no stadium name.
- **Left out:** the current scene's camera flashes. They aren't in the new vision, and flashing is one of the things that can freeze a scene.

## What is there now

The installed mod is `~/.claude/skills/scenes`.

| File | Job |
|---|---|
| `source/game-day.ts` | Draws the scene and picks the colors |
| `source/build.mjs` | Builds each source file into `themes/<name>.json` |
| `themes/game-day.json` | The built theme, which is what the app reads |
| `hooks/register.tsx`, `hooks/themes.ts` | `/scene`, your saved choice, and showing the backdrop |
| `hooks/football.ts` | The football strip |

A new theme needs only a source file and a build, so the switcher and strip stay untouched until the last check-in.

## What will be visible

Measured from screenshots of your window (about 1440 x 905 points), and confirmed in check-in 1. Scene units are 1600 x 1000. The app adds a 30% veil behind text that fades to nothing across the side gaps, and the sidebar is about 80% solid.

| Area | Where | With a full page of text | What goes there |
|---|---|---|---|
| Left gap | x 260-500 | Clear | Light bank, stands, sideline, the P, fans |
| Right gap | x 1360-1600 | Clear | Light bank, scoreboard, stands, the S, fans |
| Behind text | x 500-1360, y 52-750 | Seen between lines | Dim far field, uprights, small far lights |
| Band above the strip | y 750-830 | Mostly clear when scrolled to the bottom | Most of PACKERS |
| Strip and message box | x 500-1360, y 830-960 | Hidden | Nothing important |
| Sidebar | x 0-260 | Faint | Stands only |

## What the app can't do

- **Detect the sidebar, side panel or scrolling.** With the sidebar closed, the scene sits a little right of center. In a narrow window, the gaps shrink or vanish.
- **Keep text off the bright art in every setup.** An open side panel covers the right gap, and a closed sidebar moves the chat left. Either can put text over the bright turf or the gold P in the left gap, where muted text would fall below 4.5:1. Decided in check-in 1: tune for the usual layout with the side panel closed, and accept this.
- **Keep the scene lined up at every window size.** The scene scales with the window, but the strip and message box don't. PACKERS will line up best near your usual size.
- **Show a backdrop with the app's high-contrast setting on.** This happened to you before. Colors and the strip still show.
- **Theme permission prompts,** or show the scene in the terminal.
- **Use photos or custom fonts.** Everything must be drawn as vector shapes.
- **Redraw part of the backdrop safely.** A redraw may restart the snow, so live effects belong in the strip.

## What could freeze the backdrop

The app holds a scene still if it is too heavy or flashes. It doesn't publish an exact limit for "too heavy", so each check-in is tested in the real app.

| Risk | Plan |
|---|---|
| Too much to redraw while snow moves | Only three snow groups move. Everything else is still |
| The fade mask over moving snow (in the current scene) | Remove it. Large flakes get their own lanes in the side gaps |
| Hundreds of separate snowflake shapes (416 now) | Draw each snow layer as one path of dots |
| Blur and blend effects | None. Glow comes from simple gradients |
| Flashing or flickering | Lights stay steady, with no camera flashes |
| File too long (blank, not frozen) | Stay under 55,000 characters, as the current test requires. The current scene is 50,335, and the snow change frees room for the crowd |
| Reduce Motion on, or no graphics acceleration | The scene is held still, so it must look finished without motion |

If it still freezes, cut in this order: near snow, crowd dots, then mid snow.

## Where the source should live

**Recommendation: yes, keep the source in this folder.** Put the whole mod in `claude-themes/scenes/`, track it with git, and copy it to `~/.claude/skills/scenes` with a small `install.sh`.

- You get history and an undo for every check-in.
- A half-finished edit can't affect your open sessions, because nothing changes until you install.
- I'd copy instead of linking the folders, because I haven't confirmed that the app follows links there.
- From then on, edit only this folder. The installed copy gets overwritten.

**What `install.sh` does, in order:**

1. Runs the build, validation and tests. If any fail, it stops.
2. Copies the installed mod to `claude-themes/backups/scenes-<date-time>/` and checks that the copy matches. If not, it stops with the installed mod untouched.
3. Installs the new version and prints the backup's path and the command to restore it.

Backups stay out of `~/.claude/skills`, where the app could load one as a second mod. They are never deleted automatically, and git ignores them.

## Build order: five check-ins

Each check-in ends with a preview, an install and a look in the real app. Then I stop until you OK the next one.

### Check-in 1: setup and camera angle

- Copy the mod into `claude-themes/scenes/`, start git and add `install.sh`.
- Copy `source/game-day.ts` to `source/game-day-classic.ts`, changing only its label. Check that its scene and strip match today's exactly.
- Build the redesign as `source/game-day-next.ts`, so Game Day keeps working throughout.
- Draw the camera angle in plain shapes: field, yard lines, end zone, and blocks for the stands, lights and scoreboard.
- Starting numbers: center x 930, horizon y 380, near end line y 820, goal line y 728 (moved up 8 from the first estimate, as the strip is taller now), field 1560 wide at the near end line. That is a seat about 45 feet up.
- **You check:** the end zone lands just above the strip, and the view looks right with the side panel open and closed.

### Check-in 2: lights and PACKERS

- Large white light banks in both gaps, angled toward the field with rows of bulbs, two very faint ones far away, light pools on the turf, and the dim middle.
- The left bank is at least as large and bright as the right one, to hold the scene when the right gap is covered.
- PACKERS reuses the block letters and `paint()` from `source/game-day.ts`, turned to face the seats. It spans x 268-1592 at its base, so the P and S clear the text column in your usual layout.
- P and S are full gold, `#ffb612`. A, C, K, E and R are dark gold, `#6e4f0b`, on darker turf, `#0f3022`.
- **You check:** the field looks lit, and the middle letters still read as a word. They will be soft, at about 1.5:1 against the turf, which is the cost of keeping text readable over them.
- Decided in check-in 2: the plain dim letters. The version with a thin gold outline was tried and removed.

### Check-in 3: stands, scoreboard and fans

- Rows, aisles and a dense crowd with about a quarter gold specks, equally full on both sides.
- The scoreboard in the right gap, and the uprights at the far end.
- Dark beanie silhouettes along the bottom, some with gold hats, low enough not to cover PACKERS. The left group is slightly larger, to balance the scoreboard.
- Changed after check-in 3: blended PACKERS gold, a crowd that shrinks and dims with distance, no far lights, softer edges to the dimming, and faint yard numbers to the 50.
- **You check:** the scene feels complete with the side panel open and the scoreboard hidden.

### Check-in 4: snow

- Three depths with a slight wind. Only the smallest flakes pass behind text.
- As built: three moving groups and no mask. The large flakes have their own lanes in the side gaps. The scene is about 52,000 of the 55,000 characters allowed, so anything added to it later needs something else trimmed. Check-in 5's animations are in the strip, so they don't count toward this.
- **You check:** the snow has depth, doesn't distract, and is still moving after 10 minutes.

### Check-in 5: main theme, then touchdown and flag

- First, the new scene becomes Game Day, next to Game Day Classic. Switch to `/scene game day` before removing the "next" version, because a saved choice that no longer exists falls back to the default look.
- Then, in the strip only, add a short TOUCHDOWN when every step is done, and a small yellow flag when a tool call fails, cleared by your next message. This changes `hooks/football.ts`, `hooks/register.tsx` and `types/index.d.ts`.
- **You check:** switching between all themes works, and both animations look right.

## How each check-in is tested

- **Build and tests:** `node source/build.mjs`, `claude plugin validate .` and `claude plugin test .`. Extend the existing size and color test to cover every theme.
- **Readability in your usual layout,** with the panel tint included:

  | Behind text | Color | Main text | Muted text |
  |---|---|---|---|
  | Brightest turf | `#24603f` | 8.8:1 | 4.6:1 |
  | Middle PACKERS letters | `#b8830f` | 4.5:1 or better | About 2.3:1, as agreed |

  White yard lines and light pools behind text get dimmed to the same 4.5:1 floor. A small snowflake can still dip below it for a moment as it passes behind a letter.
- **Preview:** a mock window with a full page of text, an empty chat, the side panel open, and the sidebar closed.
- **Backup:** in check-in 1, confirm that the backup matches the installed copy, and that a failed build leaves the installed mod untouched.
- **Real app:** run `/scene game day next`, or open a new session if it doesn't update. From check-in 4, also check it with Reduce Motion on.
- **Switching:** `/scene game day classic`, `/scene game day` and `/scene off` all work, and the choice carries into a new session.
