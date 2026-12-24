/**
 * The Rainy City strip: a lit bridge in front of the skyline at dusk. The bulbs on
 * its cables and the windows behind it come on together, from left to right, as
 * the steps are finished.
 *
 * Only the still drawing so far. Nothing here is used by the switcher yet.
 */

const WIDTH = 816
export const BRIDGE_HEIGHT = 52
const HEIGHT = BRIDGE_HEIGHT
/** Where the city stands, where the road runs, and where the bridge ends. */
const GROUND = 38
const DECK = 33
const END = 640
/** The two towers of the bridge, and the tall building between them. */
const TOWERS = [178, 462] as const
const TOWER_TOP = 8
const MIDDLE = (TOWERS[0] + TOWERS[1]) / 2
/** Half the width of the soft edge of the sweep. */
const EDGE = 26

export type BridgeStep = { name: string; status: 'pending' | 'in_progress' | 'completed' }
/** `failedAt` is how far along the bridge it was, from 0 to 1, when something failed. */
export type Bridge = { steps: readonly BridgeStep[]; failedAt?: number }

const n = (value: number) => String(Math.round(value * 10) / 10)

function random(seed: number): () => number {
  let state = seed

  return () => {
    state = (state * 1103515245 + 12345) % 2147483648

    return state / 2147483648
  }
}

/** The height of the cable over a place on the bridge. */
function cable(x: number): number {
  const [left, right] = TOWERS
  const top = TOWER_TOP + 2
  if (x < left) {
    return DECK - 2 - (DECK - 2 - top) * Math.max(0, (x + 40) / (left + 40)) ** 2
  }
  if (x > right) {
    return DECK - 2 - (DECK - 2 - top) * Math.max(0, (END - x) / (END - right)) ** 2
  }

  return 28 - (28 - top) * ((x - MIDDLE) / (right - MIDDLE)) ** 2
}

const curve = (() => {
  let d = `M0 ${n(cable(0))}`
  for (let x = 8; x <= END; x += 8) {
    const near = TOWERS.find(one => one > x - 8 && one <= x)
    d += near === undefined ? '' : `L${near} ${n(cable(near))}`
    d += `L${x} ${n(cable(x))}`
  }

  return d
})()

const hangers = Array.from({ length: Math.floor(END / 8) }, (_, i) => 4 + i * 8)
  .filter(x => TOWERS.every(one => Math.abs(one - x) > 8) && DECK - cable(x) > 2)
  .map(x => `M${x} ${n(cable(x))}V${DECK}`)
  .join('')

const bulbs = Array.from({ length: Math.floor(END / 14) }, (_, i) => 7 + i * 14)
  .filter(x => TOWERS.every(one => Math.abs(one - x) > 6))
  .map(x => `M${x} ${n(cable(x))}h0`)
  .join('')

/** The city: lower at the ends, with the tall building in the middle. Its windows are sorted out here too. */
const { far, near, windows, shine } = (() => {
  const next = random(29)
  let far = ''
  let near = ''
  let windows = ''
  let shine = ''
  const town = (x: number) => Math.exp(-(((x - MIDDLE) / 190) ** 2))
  for (let x = -6; x < 700; x += 17 + next() * 12) {
    far += `M${n(x)} ${GROUND}V${n(GROUND - 7 - 15 * town(x) * (0.5 + next() * 0.7))}h${n(18 + next() * 10)}V${GROUND}Z`
  }
  for (let x = 2; x < 690; ) {
    const width = 15 + Math.round(next() * 15)
    const top = GROUND - 6 - 13 * town(x) * (0.4 + next() * 0.8) - next() * 5
    if (Math.abs(x + width / 2 - MIDDLE) > 26) {
      near += `M${n(x)} ${GROUND}V${n(top)}h${width}V${GROUND}Z`
      for (let y = top + 3; y < GROUND - 1.5; y += 3.6) {
        for (let at = x + 3; at < x + width - 2; at += 3.7) {
          if (next() < 0.42) {
            windows += `M${n(at)} ${n(y)}h1.7`
          }
        }
      }
    }
    x += width + next() * 5
  }
  for (let x = 5; x < 690; x += 6 + next() * 9) {
    shine += `M${n(x)} ${n(GROUND + 2.5 + next())}v${n(2 + next() * 6)}`
  }

  return { far, near, windows, shine }
})()

const m = (dx: number) => n(MIDDLE + dx)
/** The art deco tower: three steps, a crown and a mast. */
const DECO = `M${m(-17)} ${GROUND}V22H${m(-13)}V14H${m(-8)}V9H${m(-4)}V6H${m(4)}V9H${m(8)}V14H${m(13)}V22H${m(17)}V${GROUND}Z`
const DECO_WINDOWS = [17, 20.6, 25, 28.6, 32.2].map((y, row) =>
  (row < 2 ? [-9.6, -5, -0.8, 3.4, 8] : [-13.6, -9.4, -5, -0.8, 3.4, 7.8, 12]).filter((_, i) => (i * 3 + row * 2) % 5 !== 1).map(dx => `M${m(dx)} ${y}h1.7`).join('')).join('')

/** A stone tower with two pointed arches, down to its foot in the water. */
const stone = (x: number) => [
  `<path fill-rule="evenodd" d="M${x - 9} ${TOWER_TOP}H${x + 9}V${TOWER_TOP + 3}H${x + 8}V46H${x - 8}V${TOWER_TOP + 3}H${x - 9}Z`,
  ...[-5.6, 1].map(dx => `M${n(x + dx)} 30.500V17.500Q${n(x + dx)} 14.500 ${n(x + dx + 2.3)} 12.500Q${n(x + dx + 4.6)} 14.500 ${n(x + dx + 4.6)} 17.500V30.500Z`),
  '"/>',
].join('').replace(/\.500/g, '.5')

const stop = (at: number, color: string, opacity = 1) => `<stop offset="${n(at * 100)}%" stop-color="${color}"${opacity === 1 ? '' : ` stop-opacity="${opacity}"`}/>`
const safe = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
/** As much of a step's name as there is room for. */
const LONGEST = 30
const short = (name: string) => (name.length <= LONGEST ? name : `${name.slice(0, LONGEST - 1).trimEnd()}…`)

export function drawBridge({ steps, failedAt }: Bridge): string {
  const done = steps.filter(step => step.status === 'completed').length
  const isDone = steps.length > 0 && done === steps.length
  const hasFailed = failedAt !== undefined
  const at = steps.length === 0 ? 0 : done / steps.length
  // Dark at the start and lit past the end when done, soft edge and all.
  const front = isDone ? WIDTH + EDGE : at * END
  const now = steps.findIndex(step => step.status === 'in_progress')
  const current = steps[now === -1 ? Math.min(done, steps.length - 1) : now]
  const words = current === undefined
    ? ''
    : [
        '<g font-family="system-ui,sans-serif" text-anchor="end">',
        `<text x="${WIDTH - 14}" y="24" fill="#eef3fb" font-size="12.500" font-weight="600">${safe(short(current.name))}</text>`,
        `<text x="${WIDTH - 14}" y="39" fill="#a9b8d0" font-size="10.500">${hasFailed ? 'Something failed' : isDone ? `All ${steps.length} steps done` : `Step ${steps.indexOf(current) + 1} of ${steps.length}`}</text>`,
        '</g>',
      ].join('').replace(/\.500/g, '.5')
  // The red bulb sits on the cable where the light stopped.
  const spot = hasFailed ? Math.min(END - 10, Math.max(8, failedAt * END)) : 0

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">`,
    '<defs>',
    `<clipPath id="card"><rect width="${WIDTH}" height="${HEIGHT}" rx="9"/></clipPath>`,
    `<linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">${stop(0, '#13233f')}${stop(0.5, '#29456e')}${stop(0.73, '#4a5380')}</linearGradient>`,
    `<linearGradient id="bay" x1="0" y1="0" x2="0" y2="1">${stop(0, isDone ? '#3d5480' : '#2b3f66')}${stop(1, isDone ? '#1c2f52' : '#13203a')}</linearGradient>`,
    `<linearGradient id="close" gradientUnits="userSpaceOnUse" x1="500" y1="0" x2="${END + 10}" y2="0">${stop(0, '#0a1323', 0)}${stop(0.6, '#0a1323', 0.72)}${stop(1, '#0a1323')}</linearGradient>`,
    `<linearGradient id="front" gradientUnits="userSpaceOnUse" x1="${n(front - EDGE)}" y1="0" x2="${n(front + EDGE)}" y2="0">${stop(0, '#fff')}${stop(1, '#fff', 0)}</linearGradient>`,
    `<mask id="lit" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}"><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#front)"/></mask>`,
    `<radialGradient id="crown">${stop(0, '#ffdf94', 0.75)}${stop(0.4, '#ffc766', 0.26)}${stop(1, '#ffc766', 0)}</radialGradient>`,
    `<radialGradient id="alarm">${stop(0, '#ff4f62', 0.9)}${stop(0.35, '#ff4f62', 0.35)}${stop(1, '#ff4f62', 0)}</radialGradient>`,
    '</defs>',
    '<g clip-path="url(#card)">',
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#dusk)"/>`,
    `<path d="${far}" fill="#2c4167"/><path d="${near}" fill="#111d36"/>`,
    `<rect y="${GROUND}" width="${WIDTH}" height="${HEIGHT - GROUND}" fill="url(#bay)"/>`,
    isDone ? `<ellipse cx="${MIDDLE}" cy="9" rx="70" ry="26" fill="url(#crown)"/>` : '',
    `<path d="${DECO}M${m(-0.8)} 6V1H${m(0.8)}V6Z" fill="#0f1a31"/>`,
    // Asleep: windows and bulbs you can just make out.
    `<path d="${windows}${DECO_WINDOWS}" stroke="#3a4d74" stroke-width="1.7"/>`,
    // Awake, as far as the sweep has come. A failure turns it down to half.
    `<g mask="url(#lit)"${hasFailed ? ' opacity="0.5"' : ''}><path d="${windows}${DECO_WINDOWS}" stroke="#ffcb70" stroke-width="1.8"/><path d="${shine}" stroke="#ffcf80" stroke-opacity="${isDone ? 0.75 : 0.5}" stroke-width="1.6"/></g>`,
    isDone ? `<path d="M${m(-8)} 14V9H${m(-4)}V6H${m(4)}V9H${m(8)}V14Z" fill="#ffe3a0"/>` : '',
    // The bridge, in front and lighter than the city.
    `<path d="${hangers}" stroke="#a9c0e2" stroke-opacity="0.42" stroke-width="0.8"/>`,
    `<path d="M0 ${DECK + 0.5}H${END + 30}" stroke="#c3d4ee" stroke-width="2"/><path d="M0 ${DECK + 2.6}H${END + 30}" stroke="#5f7aa6" stroke-width="1.2"/>`,
    `<path d="${curve}" fill="none" stroke="#c3d4ee" stroke-width="1.5"/>`,
    `<g fill="#c79c69">${TOWERS.map(stone).join('')}</g>`,
    `<path d="${TOWERS.map(x => `M${x + 6.5} ${TOWER_TOP + 3}V46`).join('')}" stroke="#7d5f43" stroke-opacity="0.6" stroke-width="3"/>`,
    `<path d="${bulbs}" stroke="#7f93b8" stroke-width="2.2" stroke-linecap="round"/>`,
    `<g mask="url(#lit)" stroke-linecap="round"${hasFailed ? ' opacity="0.5"' : ''}><path d="${bulbs}" stroke="#ffd685" stroke-opacity="0.28" stroke-width="7"/><path d="${bulbs}" stroke="#fff0c4" stroke-width="3"/></g>`,
    `<rect x="500" width="${WIDTH - 500}" height="${HEIGHT}" fill="url(#close)"/>`,
    hasFailed ? `<circle cx="${n(spot)}" cy="${n(cable(spot))}" r="13" fill="url(#alarm)"/><circle cx="${n(spot)}" cy="${n(cable(spot))}" r="3" fill="#ff6b7b"/>` : '',
    words,
    '</g></svg>',
  ].join('')
}
