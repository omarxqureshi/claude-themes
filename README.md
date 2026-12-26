# Claude Themes

Themes I've made for the Code tab of the Claude desktop app. Each one is a scene behind the chat, with a strip above the message box that follows Claude's progress.

All the art is original and drawn in code. There are no photos, logos or custom fonts.

## [Packers](scenes/themes/packers/)

A football field on a snowy night, seen from the end zone seats. The ball moves down the field as Claude works, and finishing is a touchdown.

[![A snowy football field under the lights, with a strip above the message box showing a ball at the 50 yard line](scenes/themes/packers/picture.jpg)](scenes/themes/packers/)

*An unofficial fan theme. It isn't affiliated with or endorsed by the Green Bay Packers or the NFL.*

## [Rainy City](scenes/themes/rainy-city/)

A dark room with a desk lamp and a cat, looking out at New York in the rain. A bridge lights up as Claude works, and finishing lights up the city.

[![A desk lamp and a cat at a rainy window over New York at night, with a strip above the message box showing a half-lit bridge](scenes/themes/rainy-city/picture.jpg)](scenes/themes/rainy-city/)

## [Galaxy](scenes/themes/galaxy/)

A deep night sky with folded paper stars, a small comet and now and then a drifting pinwheel. A gold star travels past six small worlds as Claude works, and finishing lights up the last one.

[![Folded paper stars on both sides of a dark sky, with a strip above the message box showing a gold star partway along a line of six small worlds](scenes/themes/galaxy/picture.jpg)](scenes/themes/galaxy/)

*The pictures show each theme behind a mock of the app.*

## How it's built

Every theme is one folder with the same parts, and one switcher runs them all.

| Path | What it holds |
|---|---|
| [scenes/themes/](scenes/themes/) | The themes, one folder each |
| [scenes/hooks/](scenes/hooks/) | The switcher, and what every theme shares |
| [tools/](tools/) | Scripts to build, preview, measure and install |
| [docs/making-a-theme.md](docs/making-a-theme.md) | How to add a theme, and the bar each one meets |

Each scene is one still picture that the app draws once, with only a few small things moving over it. That keeps the power use low: about 620 mW for Packers and 630 mW for Rainy City, against 64 to 85 mW with no theme (CPU and graphics together, on one Mac). Galaxy hasn't been measured yet.

To run them, you need a Mac with the Claude desktop app and Node 22.18 or later. Run `tools/install.sh`, reopen Claude and type `/scene`. They are dark only, and lined up for a 1440 by 904 window.

## License

[MIT](LICENSE), except `scenes/hooks/make-colors.js` and `make-colors.d.ts`, which come from Anthropic's plugin tools.
