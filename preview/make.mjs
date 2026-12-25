// Draws a theme behind a mock of the app window, to preview/<theme>.html.
// Usage: node preview/make.mjs [theme] [setup number] [output name]
// The snow of Packers shows at rest. With no setup it draws every layout. Setups past the last one are bare, for
// contrast. The sidebar's 74% and its blur are the app's own. Sizes are measured from screenshots of the real window, 2026-12-24.
import './resolve.mjs'
import { readFileSync, writeFileSync } from 'node:fs'

const theme = process.argv[2] ?? 'packers'
const { scene, colors, strip: look } = JSON.parse(readFileSync(new URL(`../scenes/themes/${theme}.json`, import.meta.url), 'utf8'))
const { drawField } = await import('../scenes/hooks/football.ts')
const { BRIDGE_HEIGHT, drawBridge } = await import('../scenes/hooks/bridge.ts')
/** What each strip looks like partway, how tall its card is, and the colors of the panels around it. */
const STRIPS = {
  football: () => ({ svg: drawField({ steps: ['completed', 'completed', 'in_progress', 'pending'], from: 0.25 }), height: 74, card: '#10231a99', bubble: '#0b1b13', message: '#040a07' }),
  bridge: () => ({
    svg: drawBridge({ steps: ['Read the schedule loader', 'Skip byes in the record', 'Add a test', 'Run the tests'].map((name, i) => ({ name, status: i < 3 ? 'completed' : 'in_progress' })) }),
    height: BRIDGE_HEIGHT + 28, card: '#080f1c', bubble: '#1d3350', message: '#080f1c',
  }),
}
const { svg: strip, height: tall, card, bubble: said, message } = STRIPS[look]?.() ?? { ...STRIPS.football(), svg: undefined }
// A theme with no scene is its plain window color.
const gray = shade => colors.inputs.dark[`gray-${shade}`]
const { tint, opacity } = scene?.glass ?? { tint: gray(900), opacity: 0 }
// The app draws its own hairline at both panels, sampled from a screenshot.
const EDGE = '#ffffff16'
const WINDOW = { width: 1440, height: 904 }

/** Top of the message box: empty, with two lines typed, and with images attached. */
const BOX = { empty: 814, typing: 747, images: 676 }
const layouts = [
  { name: 'Usual layout: sidebar open', sidebar: 267, panel: 0 },
  { name: 'Both bars closed', sidebar: 0, panel: 0 },
  { name: 'Side panel open', sidebar: 0, panel: 454 },
  { name: 'Both bars open', sidebar: 267, panel: 369 },
]
const [usual, closed, panelOnly, both] = layouts
const setups = [
  { ...usual, name: `${usual.name}, reading`, box: BOX.empty, text: true },
  { ...usual, name: `${usual.name}, typing two lines`, box: BOX.typing, text: true, bubble: true },
  { ...closed, name: `${closed.name}, reading`, box: BOX.empty, text: true },
  { ...panelOnly, name: `${panelOnly.name}, reading`, box: BOX.empty, text: true },
  { ...both, name: `${both.name}, reading`, box: BOX.empty, text: true },
  { ...both, name: `${both.name}, images attached`, box: BOX.images, text: true },
  { ...usual, name: `${usual.name}, empty chat`, box: BOX.empty },
  ...layouts.map(one => ({ ...one, isBare: true })),
]

const line = 'Sample reply text over the scene, to judge how easily it reads against the field and the stands behind it. '

// How solid the veil is, by distance outside the message box's edge. Inside it
// is as solid as the theme asks.
const VEIL = [[172, 0], [143, 0.1], [107, 0.35], [75, 0.65], [45, 0.87], [10, 1]]

function veil(left, column) {
  const color = solid => `color-mix(in srgb, ${tint} ${(solid * opacity * 100).toFixed(1)}%, transparent)`
  const stops = [
    ...VEIL.map(([out, solid]) => `${color(solid)} ${left - out}px`),
    ...VEIL.toReversed().map(([out, solid]) => `${color(solid)} ${left + column + out}px`),
  ]

  return `background:linear-gradient(90deg,${stops.join(',')})`
}

function mock({ name, sidebar, panel, text, bubble, box, isBare }) {
  const chat = WINDOW.width - sidebar - panel
  const column = Math.min(850, chat - 72)
  const left = sidebar + (chat - column) / 2
  const at = (x, y, w, h, more = '') => `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;${more}`
  const words = Array.from({ length: 14 }, (_, i) => `<p>${line}<span class="muted">Muted text looks like this.</span></p>`).join('')

  return `<section><h2>${name}</h2><div class="window">
<div class="scene">${scene?.svg.replace('.snow{display:none}', '') ?? ''}</div>
<div style="${at(0, 0, WINDOW.width, WINDOW.height, veil(left, column))}"></div>
${isBare ? '</div></section>' : `${sidebar ? `<div style="${at(0, 0, sidebar, WINDOW.height, `background:color-mix(in srgb, ${tint} 74%, transparent);backdrop-filter:blur(56px);border-right:1px solid ${EDGE}`)}"><ul><li>New<li>Search<li>Projects<li>Your library<li>Scheduled</ul></div>` : ''}
${text ? `<div class="words" style="${at(left + 22, 49, column - 44, box - tall - 10 - 49)}">${words}</div>` : ''}
${bubble ? `<div style="${at(left + 145, 201, column - 163, 72, `background:${said};border:1px solid #ffffff33;border-radius:14px;box-sizing:border-box;padding:12px 18px`)}">A longer message of yours, which reaches toward the scoreboard on the right side of the chat.</div>` : ''}
<div style="${at(sidebar, 0, chat, 49, 'border-bottom:1px solid #ffffff22')}"></div>
${strip ? `<div class="strip" style="${at(left, box - tall - 10, column, tall, `background:${card};${look === 'bridge' ? 'border:1px solid #262e3b;box-sizing:border-box' : 'backdrop-filter:blur(12px)'};border-radius:14px;display:grid;place-items:center`)}">${strip}</div>` : ''}
<div style="${at(left, box, column, 860 - box, `background:${message};border:1px solid #ffffff33;border-radius:14px;box-sizing:border-box`)}"></div>
${panel ? `<div style="${at(WINDOW.width - panel, 0, panel, WINDOW.height, `background:${colors.inputs.dark['gray-850']};border-left:1px solid ${EDGE}`)}"><p style="padding:16px 20px">Side panel</p></div>` : ''}
</div></section>`}`
}

const only = process.argv[3]
const shown = only === undefined ? setups.filter(one => !one.isBare) : [setups[Number(only)]]
const page = `<!doctype html><meta charset="utf-8"><title>${theme}</title><style>
body{margin:0;background:#1b1b1b;color:#f1efe6;font:15px/22px system-ui}
h2{font:600 22px/56px system-ui;margin:0 0 0 20px;height:56px}
.window{position:relative;width:${WINDOW.width}px;height:${WINDOW.height}px;overflow:hidden;background:${gray(900)};color:${gray(50)}}
.scene,.scene>svg{position:absolute;inset:0;width:100%;height:100%}
.strip svg{display:block;max-width:100%;height:auto}
.words{overflow:hidden}.words p{margin:0 0 16px}.muted{color:${gray(400)}}
ul{list-style:none;margin:56px 0 0;padding:0 24px;line-height:34px}
</style>${shown.map(mock).join('\n')}`
const output = process.argv[4] ?? theme
writeFileSync(new URL(`./${output}.html`, import.meta.url), page)
console.log(`preview/${output}.html`)
