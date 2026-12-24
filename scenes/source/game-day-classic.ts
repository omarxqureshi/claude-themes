import { makeColors } from '../hooks/make-colors.js'

// The night stadium behind the conversation. The lit field sits at the foot of
// the picture, below the words. Everything behind the words stays dark and calm:
// only the smallest snow, the dimmest crowd and no camera flashes go there.

const WIDTH = 1600
const HEIGHT = 1000
const LIGHT = '#fff0c8'
const LINE = '#f1efe6'
const GOLD = '#ffb612'
const NIGHT = '#06120d'

/** The column where the words can be, with the sidebar open or closed. */
const WORDS = { left: 400, right: 1300 }

/** Where an open sidebar ends. Its labels are words too. */
const SIDEBAR = 262

/** A small seeded generator, so the scene comes out the same every time. */
function random(seed: number): () => number {
  let state = seed

  return () => {
    state = (state * 16807) % 2147483647

    return state / 2147483647
  }
}

const isBehindWords = (x: number) => x < SIDEBAR || (x > WORDS.left && x < WORDS.right + 60)

/** An edge of the bowl: its height at the sides of the picture and in the middle. */
type Edge = { side: number; middle: number }

const between = (a: Edge, b: Edge, at: number): Edge => ({
  side: a.side + (b.side - a.side) * at,
  middle: a.middle + (b.middle - a.middle) * at,
})

/** How far down an edge is at one point across the picture. */
function heightAt(edge: Edge, x: number): number {
  const t = x / WIDTH

  return edge.side + 4 * t * (1 - t) * (edge.middle - edge.side)
}

const curve = (edge: Edge) => `M0 ${edge.side}Q${WIDTH / 2} ${2 * edge.middle - edge.side} ${WIDTH} ${edge.side}`

const line = (edge: Edge, opacity: number, width = 1.5, color = LINE) =>
  `<path d="${curve(edge)}" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${width}"/>`

/** Everything below an edge, filled. */
const below = (edge: Edge, fill: string) => `<path d="${curve(edge)}V${HEIGHT}H0Z" fill="${fill}"/>`

/** A scatter of round dots, as one path. */
const dots = (d: string, color: string, opacity: number, size: number) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${size}" stroke-linecap="round"/>`

/** One deck of seats: rows, aisles that fan out from the field, and a crowd. */
function deck(top: Edge, bottom: Edge, look: { fill: string; rows: number; aisles: number; seed: number }): string {
  const next = random(look.seed)
  const rows = Array.from({ length: look.rows - 1 }, (_, i) => curve(between(top, bottom, (i + 1) / look.rows))).join('')
  const aisles = Array.from({ length: look.aisles }, (_, i) => {
    const x = ((i + 0.5) * WIDTH) / look.aisles
    const lean = (x - WIDTH / 2) * 0.05

    return `M${(x + lean).toFixed(0)} ${heightAt(top, x + lean).toFixed(0)}L${x.toFixed(0)} ${heightAt(bottom, x).toFixed(0)}`
  }).join('')
  const crowd = { cool: '', warm: '', calm: '' }
  for (let i = 0; i < look.rows * 62; i += 1) {
    const row = between(top, bottom, ((i % look.rows) + 0.55) / look.rows)
    const x = next() * WIDTH
    const isWarm = next() < 0.4
    crowd[isBehindWords(x) ? 'calm' : isWarm ? 'warm' : 'cool'] += `M${x.toFixed(0)} ${heightAt(row, x).toFixed(1)}h.1`
  }

  return [
    below(top, look.fill),
    `<path d="${rows}" fill="none" stroke="${LINE}" stroke-opacity="0.045"/>`,
    dots(crowd.cool, LINE, 0.16, 3),
    dots(crowd.warm, '#ffcf8a', 0.42, 3),
    dots(crowd.calm, '#ffdcae', 0.12, 3),
    `<path d="${aisles}" fill="none" stroke="#040b08" stroke-opacity="0.75" stroke-width="5"/>`,
  ].join('')
}

/** A light tower: a braced mast, a bank of lamps, and the glow around them. */
function tower(x: number): string {
  const lamps = [0, 1, 2, 3]
    .flatMap(row => [0, 1, 2, 3, 4, 5].map(col => `<circle cx="${x - 40 + col * 16}" cy="${88 + row * 15}" r="5.6"/>`))
    .join('')
  const braces = Array.from({ length: 11 }, (_, i) => {
    const side = i % 2 === 0 ? 1 : -1

    return `${i === 0 ? 'M' : 'L'}${x - side * 8} ${150 + i * 42}`
  }).join('')

  return [
    `<circle cx="${x}" cy="110" r="300" fill="url(#glow)"/>`,
    `<path d="M${x - 8} 142V660M${x + 8} 142V660" stroke="#2a4d40" stroke-width="3"/>`,
    `<path d="${braces}" fill="none" stroke="#2a4d40" stroke-width="2"/>`,
    `<rect x="${x - 52}" y="76" width="104" height="69" rx="4" fill="#142a21" stroke="#2f5446" stroke-width="2"/>`,
    `<g fill="${LIGHT}" opacity="0.95">${lamps}</g>`,
    `<ellipse cx="${x}" cy="110" rx="110" ry="80" fill="url(#halo)"/>`,
  ].join('')
}

/**
 * A beam from a tower down to the field: narrow slices side by side, each a
 * little brighter toward the middle, so the edges fade out with no stripes.
 */
function beam(x: number, landing: { left: number; right: number }): string {
  const count = 36
  const at = (edge: number) => ({
    top: (x - 46 + 92 * edge).toFixed(1),
    foot: (landing.left + (landing.right - landing.left) * edge).toFixed(1),
  })
  const slices = Array.from({ length: count }, (_, i) => {
    const from = at(i / count)
    const to = at((i + 1) / count)
    const strength = Math.sin((Math.PI * (i + 0.5)) / count) ** 2

    return `<path d="M${from.top} 146H${to.top}L${to.foot} 905H${from.foot}Z" fill-opacity="${strength.toFixed(3)}"/>`
  }).join('')

  return `<g fill="url(#beam)" shape-rendering="crispEdges">${slices}</g>`
}

const CENTER = 900
const FAR_SIDE = 846
// Seen from high in the stands, so the lines lean gently and the lettering reads.
const FAR_STEP = 110
const NEAR_STEP = 146
/** The goal lines and the end lines, counted out from the 50. */
const GOAL = 4
const END = 5.3

/** A point on the field: `across` counts out from the 50 to the end lines, `near` from 0 to 1. */
function spot(across: number, near: number): string {
  return `${(CENTER + across * (FAR_STEP + near * (NEAR_STEP - FAR_STEP))).toFixed(0)} ${(FAR_SIDE + near * (HEIGHT - FAR_SIDE)).toFixed(0)}`
}

/** The same, to a tenth, for shapes small enough to show the rounding. */
function exact(across: number, near: number): string {
  return `${(CENTER + across * (FAR_STEP + near * (NEAR_STEP - FAR_STEP))).toFixed(1)} ${(FAR_SIDE + near * (HEIGHT - FAR_SIDE)).toFixed(1)}`
}

const patch = (from: number, to: number) => `M${spot(from, 0)}L${spot(to, 0)}L${spot(to, 1)}L${spot(from, 1)}Z`

/**
 * Plain block capitals on a grid 5 wide and 7 tall, each a list of strokes:
 * left, top, right, bottom, or the four corners of a slanted one.
 */
const LETTERS: Record<string, number[][]> = {
  P: [[0, 0, 1.4, 7], [0, 0, 5, 1.3], [3.6, 0, 5, 4.2], [0, 2.9, 5, 4.2]],
  A: [[0, 0, 1.4, 7], [3.6, 0, 5, 7], [0, 0, 5, 1.3], [0, 3.3, 5, 4.6]],
  C: [[0, 0, 1.4, 7], [0, 0, 5, 1.3], [0, 5.7, 5, 7]],
  K: [[0, 0, 1.4, 7], [3.4, 0, 5, 0, 2.6, 3.7, 1.2, 3.7], [1.2, 3.1, 2.6, 3.1, 5, 7, 3.4, 7]],
  E: [[0, 0, 1.4, 7], [0, 0, 5, 1.3], [0, 2.9, 4.4, 4.1], [0, 5.7, 5, 7]],
  R: [[0, 0, 1.4, 7], [0, 0, 5, 1.3], [3.6, 0, 5, 4.1], [0, 2.9, 5, 4.1], [1.8, 3.9, 3.3, 3.9, 5, 7, 3.5, 7]],
  S: [[0, 0, 5, 1.3], [0, 0, 1.4, 4.1], [0, 2.9, 5, 4.1], [3.6, 2.9, 5, 7], [0, 5.7, 5, 7]],
}

/** A word painted on the turf: every corner is set on the field, so it leans and widens as the field does. */
function paint(word: string, box: { from: number; to: number; far: number; near: number }): string {
  const cell = (box.to - box.from) / (word.length * 6 - 1)
  const put = (letter: number, x: number, y: number) =>
    exact(box.from + (letter * 6 + x) * cell, box.far + (y / 7) * (box.near - box.far))
  const strokes = [...word].flatMap((letter, i) =>
    (LETTERS[letter] ?? []).map(stroke => {
      const [a = 0, b = 0, c = 0, d = 0, e, f, g, h] = stroke
      const corners =
        e === undefined || f === undefined || g === undefined || h === undefined
          ? [[a, b], [c, b], [c, d], [a, d]]
          : [[a, b], [c, d], [e, f], [g, h]]

      return `M${corners.map(([x = 0, y = 0]) => put(i, x, y)).join('L')}Z`
    }),
  )

  return strokes.join('')
}

/** Both end zones' lettering, worn thin in places like paint on grass. */
function lettering(): string {
  const next = random(37)
  const far = 0.12
  const near = 0.44
  const starts = [-END + 0.12, GOAL + 0.12]
  const width = END - GOAL - 0.24
  const words = starts.map(from => paint('PACKERS', { from, to: from + width, far, near })).join('')
  const wear = Array.from({ length: 130 }, (_, i) => {
    const from = starts[i % 2] ?? 0

    return `M${exact(from + next() * width, far + next() * (near - far))}h.1`
  }).join('')

  return `<path d="${words}" fill="#f7f1df" fill-opacity="0.78"/>${dots(wear, '#a8760f', 0.45, 1.3)}`
}

/** The lit field, with gold end zones and a dusting of snow around it. */
function field(wall: Edge): string {
  const next = random(83)
  const tens = Array.from({ length: 11 }, (_, i) => -4 + i * 0.8)
  const stripes = tens.filter((_, i) => i % 2 === 0 && i < 10).map(s => patch(s, s + 0.8)).join('')
  const yards = tens.map(s => `M${spot(s, 0)}L${spot(s, 1)}`).join('')
  let dusting = ''
  for (let i = 0; i < 230; i += 1) {
    // Half along the far sideline, half beyond the two end lines.
    const isFar = i % 2 === 0
    const near = isFar ? (next() * next() - 0.12) * 0.32 : next()
    const across = isFar ? next() * (END * 2 + 0.8) - END - 0.4 : (next() < 0.5 ? -1 : 1) * (END - 0.03 + next() * next() * 0.8)
    dusting += `M${spot(across, near)}h.1`
  }

  return [
    below(wall, '#0b2419'),
    `<path d="${patch(-END, END)}" fill="url(#turf)"/>`,
    `<path d="${stripes}" fill="${LINE}" fill-opacity="0.05"/>`,
    `<path d="${patch(-END, -GOAL)}${patch(GOAL, END)}" fill="#b57f10" fill-opacity="0.82"/>`,
    `<path d="${yards}" fill="none" stroke="${LINE}" stroke-opacity="0.42" stroke-width="2"/>`,
    `<path d="${patch(-END, END)}" fill="none" stroke="${LINE}" stroke-opacity="0.6" stroke-width="3"/>`,
    lettering(),
    // Where the two beams land.
    '<ellipse cx="450" cy="900" rx="330" ry="92" fill="url(#pool)"/>',
    '<ellipse cx="1390" cy="900" rx="330" ry="92" fill="url(#pool)"/>',
    dots(dusting, '#f7f6f0', 0.5, 3.4),
  ].join('')
}

/** Snow lying along the top of the wall, in low, uneven drifts. */
function drifts(edge: Edge): string {
  const next = random(61)
  let d = ''
  for (let x = -20; x < WIDTH; ) {
    const end = x + 50 + next() * 130
    const peak = x + (end - x) * (0.3 + next() * 0.4)
    const top = heightAt(edge, peak) - 6 - next() * 9
    d += `M${x.toFixed(0)} ${(heightAt(edge, x) + 2).toFixed(1)}Q${peak.toFixed(0)} ${top.toFixed(1)} ${end.toFixed(0)} ${(heightAt(edge, end) + 2).toFixed(1)}Z`
    x = end - 14 + next() * 26
  }

  return `<path d="${d}" fill="#f7f6f0" fill-opacity="0.3"/>`
}

/** A few cameras in the stands, each going off about once a minute. */
const FLASHES = [
  { x: 292, y: 598, every: 53, after: 7 },
  { x: 1452, y: 566, every: 67, after: 24 },
  { x: 356, y: 736, every: 79, after: 41 },
  { x: 1536, y: 690, every: 97, after: 60 },
]
  .map(one => `<circle class="flash" cx="${one.x}" cy="${one.y}" r="4" style="animation-duration:${one.every}s;animation-delay:${one.after}s"/>`)
  .join('')

/**
 * One depth of snow. The wind carries it `drift` to the right as it falls the
 * height of the picture, and a second copy starts where the first will end, so
 * it loops with no seam.
 */
function snow(layer: {
  seed: number
  count: number
  radius: number
  opacity: number
  drift: number
  name: string
}): string {
  const next = random(layer.seed)
  const { drift } = layer
  const flakes = Array.from({ length: layer.count }, () => {
    const x = next() * (WIDTH + drift)
    const y = next() * HEIGHT
    const r = (layer.radius * (0.8 + next() * 0.4)).toFixed(1)

    return [
      `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r}"/>`,
      `<circle cx="${(x - drift).toFixed(0)}" cy="${(y - HEIGHT).toFixed(0)}" r="${r}"/>`,
    ].join('')
  }).join('')

  return `<g class="${layer.name}" fill="#f7f6f0" opacity="${layer.opacity}">${flakes}</g>`
}

const fall = (name: string, seconds: number, drift: number) =>
  `.${name}{animation:${name} ${seconds}s linear infinite}@keyframes ${name}{from{transform:translate(0,0)}to{transform:translate(${drift}px,${HEIGHT}px)}}`

const RIM: Edge = { side: 490, middle: 635 }
const UPPER_END: Edge = { side: 595, middle: 705 }
const LOWER_START: Edge = { side: 622, middle: 724 }
const LOWER_END: Edge = { side: 732, middle: 808 }
const WALL_END: Edge = { side: 754, middle: 826 }

const stop = (at: number, color: string, opacity = 1) =>
  `<stop offset="${at}" stop-color="${color}" stop-opacity="${opacity}"/>`

export const SCENE = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
  '<style>',
  fall('far', 125, 70),
  fall('mid', 88, 110),
  fall('near', 60, 150),
  '.flash{fill:#fffaf0;opacity:0;animation-name:flash;animation-timing-function:ease-out;animation-iteration-count:infinite}',
  '@keyframes flash{0%{opacity:0}0.3%{opacity:0.9}1%{opacity:0}100%{opacity:0}}',
  '</style>',
  '<defs>',
  `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stop(0, NIGHT)}${stop(0.7, '#091a13')}</linearGradient>`,
  `<radialGradient id="turf" cx="0.5" cy="0.3" r="0.5">${stop(0, '#3a8f5f')}${stop(0.5, '#2a7049')}${stop(1, '#143d2a')}</radialGradient>`,
  `<radialGradient id="pool">${stop(0, LIGHT, 0.36)}${stop(0.5, LIGHT, 0.16)}${stop(1, LIGHT, 0)}</radialGradient>`,
  `<radialGradient id="glow">${stop(0, LIGHT, 0.3)}${stop(0.35, LIGHT, 0.08)}${stop(1, LIGHT, 0)}</radialGradient>`,
  `<radialGradient id="halo">${stop(0, LIGHT, 0.32)}${stop(1, LIGHT, 0)}</radialGradient>`,
  `<linearGradient id="beam" gradientUnits="userSpaceOnUse" x1="0" y1="146" x2="0" y2="905">${stop(0, '#ffe2a6', 0.4)}${stop(0.3, '#ffe2a6', 0.24)}${stop(1, '#ffe2a6', 0.1)}</linearGradient>`,
  `<linearGradient id="calm">${stop(0, NIGHT, 0)}${stop(0.16, NIGHT, 0.5)}${stop(0.84, NIGHT, 0.5)}${stop(1, NIGHT, 0)}</linearGradient>`,
  `<linearGradient id="foot" x1="0" y1="0" x2="0" y2="1">${stop(0, NIGHT, 0)}${stop(0.6, NIGHT, 0.8)}${stop(1, NIGHT, 0.88)}</linearGradient>`,
  `<linearGradient id="gaps" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${WIDTH}" y2="0">${[
    stop(SIDEBAR / WIDTH, '#000'),
    stop((SIDEBAR + 14) / WIDTH, '#fff'),
    stop((WORDS.left - 20) / WIDTH, '#fff'),
    stop((WORDS.left + 20) / WIDTH, '#000'),
    stop(WORDS.right / WIDTH, '#000'),
    stop((WORDS.right + 40) / WIDTH, '#fff'),
  ].join('')}</linearGradient>`,
  `<mask id="beside" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}"><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#gaps)"/></mask>`,
  '</defs>',
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>`,
  // In the gaps beside the conversation, clear of the sidebar and the words.
  tower(370),
  tower(WIDTH - 110),
  deck(RIM, UPPER_END, { fill: '#0d2118', rows: 7, aisles: 17, seed: 7 }),
  line(RIM, 0.22, 2.5),
  // The front of the upper deck, and the shadow it drops on the seats below.
  below(UPPER_END, '#173327'),
  line(between(UPPER_END, LOWER_START, 0.22), 0.55, 2, GOLD),
  below(between(UPPER_END, LOWER_START, 0.55), '#040b08'),
  deck(LOWER_START, LOWER_END, { fill: '#0b1d15', rows: 8, aisles: 15, seed: 19 }),
  below(LOWER_END, '#1a3a2c'),
  field(WALL_END),
  drifts(LOWER_END),
  beam(370, { left: 190, right: 660 }),
  beam(WIDTH - 110, { left: 1170, right: 1610 }),
  FLASHES,
  // The words' own column, darkened, and the line of labels under the message box.
  `<rect x="${WORDS.left - 40}" width="${WORDS.right - WORDS.left + 100}" height="${WALL_END.middle}" fill="url(#calm)"/>`,
  `<rect y="920" width="${WIDTH}" height="80" fill="url(#foot)"/>`,
  snow({ seed: 11, count: 72, radius: 1.4, opacity: 0.42, drift: 70, name: 'far' }),
  // The larger flakes fade out before they reach any words.
  '<g mask="url(#beside)">',
  snow({ seed: 29, count: 90, radius: 2.3, opacity: 0.6, drift: 110, name: 'mid' }),
  snow({ seed: 53, count: 46, radius: 3.5, opacity: 0.8, drift: 150, name: 'near' }),
  '</g>',
  '</svg>',
].join('')

// A night scene suits dark mode alone, so the look is dark whichever mode the
// app is in.
const { theme: colors } = makeColors({
  label: 'Game Day Classic',
  only: 'dark',
  dark: {
    gray: {
      anchors: {
        'surface-0': '#08160f',
        'surface-1': '#0b1b13',
        'surface-2': '#0f2018',
        'surface-3': '#13251c',
        'text-primary': '#f1efe6',
        'text-secondary': '#cfd2c6',
        'text-muted': '#a8b2a7',
      },
    },
    roles: {
      accent: { seed: '#ffb612', fillShade: 400 },
      danger: { seed: '#e5695f', fillShade: 400 },
      success: '#6fb584',
      // More orange than the gold, so a warning never reads as an accent.
      warning: '#e08a3c',
      pro: { seed: '#a99bd6', fillShade: 400 },
    },
  },
})

export default {
  colors,
  scene: {
    svg: SCENE,
    alt: 'A stadium at night in light snow',
    // Panels are clear enough to see the stadium through. The scene itself is
    // dim, which is what keeps words easy to read.
    glass: { tint: '#08160f', blur: 0, opacity: 0.3 },
  },
  strip: 'football',
}
