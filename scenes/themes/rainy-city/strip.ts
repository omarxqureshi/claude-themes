import { moveSteps, progress } from '../../hooks/strip'
import type { Play, Strip } from '../../hooks/strip'
import type { Step } from '../../types'

// The Rainy City strip: a stone-towered bridge in front of the skyline, over dark
// water. The bulbs on its cables and the windows behind it come on together, from
// left to right, as the steps are finished.
//
// It moves only while something has just changed, and then a drawing with no
// motion in it takes over. The one thing that goes on is the red bulb.

/**
 * Each step by its own name, how far along it was before the last change, and how
 * far when something failed, both from 0 to 1. `isMoving` is set while a change is
 * still playing.
 */
export type Bridge = {
  steps: { name: string; status: Step }[]
  from: number
  failedAt?: number
  isMoving?: boolean
}

const WIDTH = 826
const HEIGHT = 56
/** Where the road runs, where the city meets the water, and where the bridge is gone into the dark. */
const DECK = 36
const SHORE = 42
const END = 640
const TOWERS = [186, 464] as const
const TOWER_TOP = 8
const MIDDLE = (TOWERS[0] + TOWERS[1]) / 2
/** Half the width of the soft edge of the sweep. */
const EDGE = 34
/** How bright the lights stay where something failed. */
const DIM = 0.45
/** What the right side fades into, behind the words: the same navy as the card and the message box. */
const NAVY = '#080f1c'

const START: Bridge = { steps: [], from: 0 }

/** How long each change moves for, in milliseconds. */
export const SWEEP_MS = 1000
export const FINISH_MS = 3200
export const FAIL_MS = 700

const statuses = (bridge: Bridge): Step[] => bridge.steps.map(step => step.status)
const isFinished = (bridge: Bridge): boolean => progress(statuses(bridge)) === 1
/** Whether it is still where something failed. Once it gets further the lights come back, and only the bulb stays. */
const isStopped = (bridge: Bridge): boolean => bridge.failedAt === progress(statuses(bridge))

/** How long the drawing moves for before it can be swapped for a still one. */
function movesFor(bridge: Bridge): number {
  return bridge.isMoving !== true ? 0 : isStopped(bridge) ? FAIL_MS : isFinished(bridge) ? FINISH_MS : SWEEP_MS
}

/** What stays from one change to the next: the red bulb, until your message. */
const mark = ({ failedAt }: Bridge): Pick<Bridge, 'failedAt'> => (failedAt === undefined ? {} : { failedAt })

/** The bridge with its steps moved on. A list that says nothing new leaves it, and any sweep, alone. */
function advance(bridge: Bridge, steps: Bridge['steps']): Bridge {
  if (JSON.stringify(steps) === JSON.stringify(bridge.steps)) {
    return bridge
  }
  const from = progress(statuses(bridge))
  const at = progress(steps.map(step => step.status))

  return { steps, from, ...mark(bridge), ...(at !== from && { isMoving: true }) }
}

/** After a call of the app's plan tool, which carries the steps' own names. */
function run(bridge: Bridge, play: Play): Bridge {
  const names = play.items ? play.items.map(item => item.content ?? '') : bridge.steps.map(step => step.name)

  return advance(bridge, moveSteps(statuses(bridge), play).map((status, i) => ({ name: names[i] ?? '', status })))
}

/** The app checks off the step in hand when a turn ends well. */
function finish(bridge: Bridge): Bridge {
  return bridge.steps.some(step => step.status === 'in_progress')
    ? advance(bridge, bridge.steps.map(step => (step.status === 'in_progress' ? { ...step, status: 'completed' } : step)))
    : bridge
}

/** Something failed: the lights dim where they are. More failures in the same place add nothing. */
function fail(bridge: Bridge): Bridge {
  const at = progress(statuses(bridge))

  return bridge.failedAt !== at ? { steps: bridge.steps, from: at, failedAt: at, isMoving: true } : bridge
}

/** Your message puts out the red bulb and brings the lights back up. */
function answer(bridge: Bridge): Bridge {
  return bridge.failedAt === undefined ? bridge : { steps: bridge.steps, from: progress(statuses(bridge)) }
}

/** The bridge once a change has played out, with nothing left to replay. */
function settle(bridge: Bridge): Bridge {
  return { steps: bridge.steps, from: progress(statuses(bridge)), ...mark(bridge) }
}

/** A finished list is gone with the next turn. */
const restart = (bridge: Bridge): Bridge => (isFinished(bridge) ? { ...START, ...mark(bridge) } : bridge)

// The drawing.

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
    return DECK - 2.5 - (DECK - 2.5 - top) * Math.max(0, (x + 70) / (left + 70)) ** 1.8
  }
  if (x > right) {
    return DECK - 2.5 - (DECK - 2.5 - top) * Math.max(0, (END + 10 - x) / (END + 10 - right)) ** 1.8
  }

  return 31 - (31 - top) * ((x - MIDDLE) / (right - MIDDLE)) ** 2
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

const isClear = (x: number, room: number) => TOWERS.every(one => Math.abs(one - x) > room)
const hangers = Array.from({ length: Math.floor(END / 8) }, (_, i) => 3 + i * 8)
  .filter(x => isClear(x, 11) && DECK - cable(x) > 3)
  .map(x => `M${x} ${n(cable(x))}V${DECK}`)
  .join('')
const BULBS = Array.from({ length: Math.floor(END / 15.5) }, (_, i) => Math.round(11 + i * 15.5)).filter(x => isClear(x, 9))
const bulbs = BULBS.map(x => `M${x} ${n(cable(x))}h0`).join('')

/** The tall building between the towers, which glows at the end. */
const m = (dx: number) => n(MIDDLE + dx)
const HALL = `M${m(-14)} ${SHORE}V13H${m(14)}V${SHORE}Z`
const CROWN = `M${m(-8.5)} 13V9.5H${m(-4.5)}V6H${m(4.5)}V9.5H${m(8.5)}V13Z`

/** Wide dark buildings, a paler row behind them, and their windows. The water under each lit column shines. */
const { far, near, windows, shine, ripples } = (() => {
  const next = random(41)
  let far = ''
  let near = ''
  let windows = ''
  let shine = ''
  let ripples = ''
  const town = (x: number) => Math.exp(-(((x - MIDDLE) / 210) ** 2))
  const light = (left: number, right: number, top: number, awake: number) => {
    for (let x = left + 3; x < right - 3.5; x += 5) {
      for (let y = top + 3.6; y < SHORE - 1.5; y += 4.6) {
        // The road crosses here.
        if (next() < awake && Math.abs(y - DECK - 0.6) > 2) {
          windows += `M${n(x)} ${n(y)}h2.4`
        }
      }
    }
  }
  for (let x = -8; x < 720; x += 30 + next() * 26) {
    far += `M${n(x)} ${SHORE}V${n(SHORE - 9 - 17 * town(x) * (0.45 + next() * 0.65))}h${n(24 + next() * 16)}V${SHORE}Z`
  }
  for (let x = 4; x < 720; ) {
    const width = 20 + Math.round(next() * 18)
    const top = SHORE - 9 - 15 * town(x) * (0.3 + next() * 0.9) - next() * 6
    if (x + width < MIDDLE - 19 || x > MIDDLE + 19) {
      near += `M${n(x)} ${SHORE}V${n(top)}h${width}V${SHORE}Z`
      light(x, x + width, top, 0.52)
    }
    x += width + 1 + next() * 9
  }
  light(MIDDLE - 14, MIDDLE + 14, 13, 0.62)
  for (let x = 6; x < 700; x += 7 + next() * 8) {
    shine += `M${n(x)} ${n(SHORE + 2.5 + next() * 1.5)}v${n(3.5 + next() * 6)}`
  }
  for (let i = 0; i < 26; i += 1) {
    ripples += `M${n(next() * 690)} ${n(SHORE + 2 + next() * 11)}h${n(14 + next() * 26)}`
  }

  return { far, near, windows, shine, ripples }
})()

/** A few windows somebody left on, so the city never looks switched off. */
const faint = (windows.match(/M[^M]+/g) ?? [])
  .filter(one => Number(/ ([\d.]+)h/.exec(one)?.[1]) < DECK - 2 && isClear(Number(/^M([\d.]+)/.exec(one)?.[1]) + 1, 12))
  .filter((_, i) => (i * 7) % 9 === 3)
  .join('')

/** A stone tower with two pointed arches, down to its foot in the water. */
const stone = (x: number) => [
  `M${x - 10} ${TOWER_TOP}H${x + 10}V${TOWER_TOP + 3}H${x + 9}V50H${x - 9}V${TOWER_TOP + 3}H${x - 10}Z`,
  ...[-6.4, 1.4].map(dx => `M${n(x + dx)} 33V19Q${n(x + dx)} 15.5 ${n(x + dx + 2.5)} 12.8Q${n(x + dx + 5)} 15.5 ${n(x + dx + 5)} 19V33Z`),
].join('')

/** The towers in one pair of colors, with the shade down their right side and their reflection. */
const towers = (xs: readonly number[], face: string, shade: string) => [
  `<path d="${xs.map(x => `M${x} 50V${HEIGHT}`).join('')}" stroke="${face}" stroke-opacity="0.2" stroke-width="15"/>`,
  `<path fill-rule="evenodd" d="${xs.map(stone).join('')}" fill="${face}"/>`,
  `<path d="${xs.map(x => `M${x + 7.7} ${TOWER_TOP + 3}V50`).join('')}" stroke="${shade}" stroke-opacity="0.5" stroke-width="2.6"/>`,
].join('')

/** When, from 0 to 1, a sweep that eases in and out has covered this part of its way. */
function timeAt(part: number): number {
  let [low, high] = [0, 1]
  for (let i = 0; i < 20; i += 1) {
    // The curve of CSS's own ease-in-out.
    const middle = (low + high) / 2
    const s = (() => {
      let [a, b] = [0, 1]
      for (let j = 0; j < 20; j += 1) {
        const u = (a + b) / 2
        if (3 * (1 - u) ** 2 * u * 0.42 + 3 * (1 - u) * u ** 2 * 0.58 + u ** 3 < middle) a = u
        else b = u
      }
      return a
    })()
    if (3 * (1 - s) * s ** 2 + s ** 3 < part) low = middle
    else high = middle
  }

  return low
}

const stop = (at: number, color: string, opacity = 1) => `<stop offset="${n(at * 100)}%" stop-color="${color}"${opacity === 1 ? '' : ` stop-opacity="${opacity}"`}/>`
const downward = (id: string, stops: string) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient>`
const safe = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
/** As much of a step's name as there is room for. */
const LONGEST = 32
const short = (name: string) => (name.length <= LONGEST ? name : `${name.slice(0, LONGEST - 1).trimEnd()}…`)

/** The step in hand, or the next one, counted from 1. */
function current(bridge: Bridge): number {
  const now = bridge.steps.findIndex(step => step.status === 'in_progress')
  const next = bridge.steps.findIndex(step => step.status !== 'completed')

  return (now === -1 ? next : now) + 1
}

/** What the strip says: the step's own name, and how far along it is. */
function words(bridge: Bridge, isWorking: boolean): [title: string, note: string] {
  const count = bridge.steps.length
  const hasFailed = isStopped(bridge)
  const step = current(bridge)

  if (count === 0) {
    return bridge.failedAt !== undefined ? ['Something failed', ''] : [isWorking ? 'Working' : 'Ready', '']
  }
  if (step === 0) {
    return hasFailed ? ['Something failed', `${count} of ${count} steps`] : ['All done', `${count} of ${count} steps`]
  }

  return [bridge.steps[step - 1]?.name || `Step ${step}`, `${hasFailed ? 'Failed at step' : 'Step'} ${step} of ${count}`]
}

function describe(bridge: Bridge, isWorking: boolean): string {
  const [title, note] = words(bridge, isWorking)

  return `Bridge at night. ${title}${note === '' ? '' : `. ${note}`}${bridge.failedAt !== undefined && !isStopped(bridge) ? '. Something failed earlier' : ''}`
}

/**
 * `isResting` holds the red bulb lit without blinking, for when nobody is looking.
 */
function draw(bridge: Bridge, { isWorking, isResting }: { isWorking: boolean; isResting: boolean }): string {
  const { failedAt } = bridge
  const hasFailed = failedAt !== undefined
  const isMoving = bridge.isMoving === true
  const isDim = isStopped(bridge)
  const isDone = isFinished(bridge) && !isDim
  const at = progress(statuses(bridge))
  // Dark at the start, and lit past the end when done, soft edge and all.
  const place = (part: number) => (part === 0 ? -EDGE : part === 1 ? WIDTH + EDGE : part * END)
  const front = place(at)
  const sweep = isMoving && !isDim ? place(bridge.from) - front : 0
  // A tower is gray until the light gets to it, and then gold all at once.
  const gold = TOWERS.filter(x => front >= x)
  const turning = sweep === 0 ? [] : TOWERS.filter(x => front >= x !== front + sweep >= x)
  const [title, note] = words(bridge, isWorking)
  // The bulb nearest to where the light stopped is the one that turns red.
  const spot = BULBS.filter(x => x < 560).reduce((best, x) => (Math.abs(x - (failedAt ?? 0) * END) < Math.abs(best - (failedAt ?? 0) * END) ? x : best))
  const style = [
    sweep !== 0 ? `.front{animation:front ${SWEEP_MS}ms ease-in-out both}@keyframes front{from{transform:translateX(${n(sweep)}px)}}` : '',
    ...turning.map(x => {
      const reached = timeAt((front + sweep - x) / sweep) * 100
      const [before, after] = front >= x ? [0, 1] : [1, 0]

      return `.gold${x}{animation:gold${x} ${SWEEP_MS}ms linear both}@keyframes gold${x}{0%,${n(Math.max(0, reached - 7))}%{opacity:${before}}${n(Math.min(100, reached + 7))}%,100%{opacity:${after}}}`
    }),
    isMoving && isDim ? `.lights{animation:dim ${FAIL_MS}ms ease-out both}@keyframes dim{from{opacity:1}}` : '',
    // Past a failure, the lights come back up as they move on.
    isMoving && !isDim && bridge.from === failedAt ? `.lights{animation:rise ${SWEEP_MS}ms ease-out both}@keyframes rise{from{opacity:${DIM}}}` : '',
    // The glow comes up as the light passes, then eases back to where it stays.
    isMoving && isDone
      ? `.crown{animation:crown ${FINISH_MS}ms ease-in-out both}@keyframes crown{0%,14%{opacity:0}42%,58%{opacity:1}}.bay{animation:bay ${FINISH_MS}ms ease-in-out both}@keyframes bay{0%,18%{opacity:0}46%,58%{opacity:1}100%{opacity:0}}.cap{animation:cap ${FINISH_MS}ms ease-in-out both}@keyframes cap{0%,14%{opacity:0}38%{opacity:1}}`
      : '',
    // Two changes a blink, and nothing in between to draw.
    hasFailed && !isResting ? '.alarm{animation:alarm 1.8s step-end infinite}@keyframes alarm{0%{opacity:1}60%{opacity:0.12}}' : '',
  ].join('')
  const lights = `class="lights"${isDim ? ` opacity="${DIM}"` : ''}`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">`,
    style === '' ? '' : `<style>${style}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`,
    '<defs>',
    `<clipPath id="card"><rect width="${WIDTH}" height="${HEIGHT}" rx="9"/></clipPath>`,
    downward('dusk', stop(0, '#14294a') + stop(0.45, '#1f3f66') + stop(0.75, '#2a4a72')),
    downward('water', stop(0, '#1d3557') + stop(1, '#101f38')),
    `<linearGradient id="close" gradientUnits="userSpaceOnUse" x1="470" y1="0" x2="${END + 30}" y2="0">${stop(0, NAVY, 0)}${stop(0.45, NAVY, 0.4)}${stop(0.8, NAVY, 0.9)}${stop(1, NAVY)}</linearGradient>`,
    `<linearGradient id="edge" gradientUnits="userSpaceOnUse" x1="${n(front - EDGE)}" y1="0" x2="${n(front + EDGE)}" y2="0">${stop(0, '#fff')}${stop(1, '#fff', 0)}</linearGradient>`,
    `<mask id="lit" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}"><rect class="front" x="${-WIDTH * 2}" width="${WIDTH * 5}" height="${HEIGHT}" fill="url(#edge)"/></mask>`,
    `<radialGradient id="glow">${stop(0, '#ffe3a0', 0.72)}${stop(0.35, '#ffcf7a', 0.32)}${stop(1, '#ffcf7a', 0)}</radialGradient>`,
    hasFailed ? `<radialGradient id="red">${stop(0, '#ff4f62', 0.85)}${stop(0.35, '#ff4f62', 0.34)}${stop(1, '#ff4f62', 0)}</radialGradient>` : '',
    '</defs>',
    '<g clip-path="url(#card)">',
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="${NAVY}"/><rect width="${END + 40}" height="${HEIGHT}" fill="url(#dusk)"/>`,
    `<path d="${far}" fill="#2b4a70"/>`,
    `<rect y="${SHORE}" width="${END + 40}" height="${HEIGHT - SHORE}" fill="url(#water)"/>`,
    isDone ? `<rect class="bay" y="${SHORE}" width="${END + 40}" height="${HEIGHT - SHORE}" fill="#4d78ab" fill-opacity="0.5" opacity="0"/>` : '',
    isDone ? `<ellipse class="crown" cx="${MIDDLE}" cy="10" rx="74" ry="32" fill="url(#glow)" opacity="0.72"/>` : '',
    `<path d="${near}${HALL}${CROWN}" fill="#0f1d35"/>`,
    `<path d="${ripples}" stroke="#6f93c0" stroke-opacity="0.2"/>`,
    // Windows you can just make out before they are lit, and the few left on.
    `<path d="${windows}" stroke="#2b4163" stroke-width="2.4"/><path d="${faint}" stroke="#ffd07c" stroke-opacity="0.42" stroke-width="2.4"/>`,
    `<g mask="url(#lit)"><g ${lights}><path d="${windows}" stroke="#ffd07c" stroke-width="2.4"/><path d="${shine}" stroke="#f0b566" stroke-opacity="0.22" stroke-width="3.4" stroke-linecap="round"/><path d="${shine}" stroke="#f0b566" stroke-opacity="0.5" stroke-width="1.5"/></g></g>`,
    isDone ? `<path class="cap" d="${CROWN}" fill="#ffeab8"/>` : '',
    // The bridge, in front of the city and lighter than it.
    `<path d="${hangers}" stroke="#a9c0e2" stroke-opacity="0.32" stroke-width="0.8"/>`,
    `<path d="M0 ${DECK + 0.8}H${END + 40}" stroke="#a9c2e6" stroke-width="2"/><path d="M0 ${DECK + 2.8}H${END + 40}" stroke="#0c182c" stroke-width="2"/>`,
    `<path d="${curve}" fill="none" stroke="#a9c2e6" stroke-width="1.5"/>`,
    towers(TOWERS, '#7f8c9e', '#3f4b5d'),
    ...TOWERS.filter(x => gold.includes(x) || turning.includes(x)).map(x => `<g class="gold${x}"${gold.includes(x) ? '' : ' opacity="0"'}>${towers([x], '#c99d6a', '#7d5f43')}</g>`),
    `<path d="${bulbs}" stroke="#7f95ba" stroke-width="2.4" stroke-linecap="round"/>`,
    `<g mask="url(#lit)"><g ${lights} stroke="#ffd685" stroke-linecap="round"><path d="${bulbs}" stroke-opacity="0.16" stroke-width="11"/><path d="${bulbs}" stroke-opacity="0.26" stroke-width="7"/><path d="${bulbs}" stroke="#fff1c9" stroke-width="3.6"/></g></g>`,
    `<rect x="470" width="${WIDTH - 470}" height="${HEIGHT}" fill="url(#close)"/>`,
    hasFailed ? `<circle cx="${spot}" cy="${n(cable(spot))}" r="2.4" fill="#6b2733"/><g class="alarm"><circle cx="${spot}" cy="${n(cable(spot))}" r="15" fill="url(#red)"/><circle cx="${spot}" cy="${n(cable(spot))}" r="3.2" fill="#ff6b7b"/></g>` : '',
    '<g font-family="system-ui,sans-serif" text-anchor="end">',
    `<text x="${WIDTH - 16}" y="${note === '' ? 32.5 : 26}" fill="#eef3fb" font-size="13" font-weight="600">${safe(short(title))}</text>`,
    note === '' ? '' : `<text x="${WIDTH - 16}" y="42" fill="${isDim ? '#f5a3ae' : '#a9b8d0'}" font-size="11">${note}</text>`,
    '</g></g></svg>',
  ].join('')
}

const DEMO_STEPS = ['Read the schedule loader', 'Skip byes in the record', 'Add a test for a bye week', 'Run the tests']
/** The made-up steps with this many done. */
const demoAt = (done: number): Bridge =>
  settle(run(START, { items: DEMO_STEPS.map((content, i) => ({ content, status: i < done ? 'completed' : i === done ? 'in_progress' : 'pending' })) }))

const bridge: Strip<Bridge> = {
  start: START,
  run,
  finish,
  fail,
  answer,
  restart,
  settle,
  movesFor,
  isFinishing: now => movesFor(now) === FINISH_MS,
  // The red bulb.
  blinks: now => now.failedAt !== undefined,
  draw,
  describe,
  card: { fill: NAVY, edge: '#262e3b' },
  height: 84,
  previews: {
    working: {
      shots: [
        { state: demoAt(0), ms: 1200 },
        ...[0, 1, 2].map(done => ({ state: run(demoAt(done), { advance: true }), ms: 2200 })),
      ],
      text: 'Playing four made-up steps, with the light moving along as each one is done.',
    },
    finished: {
      shots: [{ state: run(demoAt(3), { advance: true }), ms: 5500 }],
      text: 'Playing the finish: everything lit, the middle tower glows, and windows light up across the city outside, then settle.',
    },
    failed: {
      shots: [{ state: fail(demoAt(2)), ms: 7500 }],
      text: 'Showing a failure. This one clears by itself. A real one stays until your next message.',
    },
  },
}

export default bridge
