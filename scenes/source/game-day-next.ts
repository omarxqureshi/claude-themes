import { makeColors } from '../hooks/make-colors.js'

// The Game Day redesign, being built one check-in at a time (see PLAN.md).
// Done: the camera angle (locked), the lights and the lettering. The stands,
// the scoreboard and the fans are still flat stand-ins.
//
// The app lays a 30% veil over the chat, which fades out across the side gaps.
// So the gaps can be bright, and everything behind the words has a ceiling:
// muted text needs 4.5:1. `node preview/contrast.mjs` measures it.

const WIDTH = 1600
const HEIGHT = 1000

/**
 * The camera: a seat behind the near end zone, looking straight down the field.
 * `x` is the middle of the chat with the sidebar open. `endLine` is just above
 * the football strip, and `goalLine` sets how high the seat is.
 */
const CAMERA = { x: 930, horizon: 380, endLine: 820, goalLine: 728, fieldWidth: 1560 }

/** The field, in yards. Depth counts from the near end line. */
const FIELD = { side: 53.3 / 2, endZone: 10, length: 120 }

const SCALE = CAMERA.fieldWidth / (FIELD.side * 2)
/** Yards from the eye to the near end line, which the two lines above fix. */
const BACK = FIELD.endZone / ((CAMERA.endLine - CAMERA.horizon) / (CAMERA.goalLine - CAMERA.horizon) - 1)
/** Yards from the turf up to the eye. */
const EYE = (CAMERA.endLine - CAMERA.horizon) / SCALE

/** A place in the stadium, in yards: across from the middle, away from the near end line, and up. */
type Place = readonly [across: number, depth: number, up?: number]

function project([across, depth, up = 0]: Place): { x: number; y: number } {
  const size = (SCALE * BACK) / (BACK + depth)

  return { x: CAMERA.x + across * size, y: CAMERA.horizon + (EYE - up) * size }
}

function see(place: Place): string {
  const { x, y } = project(place)

  return `${x.toFixed(1)} ${y.toFixed(1)}`
}

const outline = (places: readonly Place[]) => `M${places.map(see).join('L')}Z`
const shape = (places: readonly Place[], fill: string) => `<path d="${outline(places)}" fill="${fill}"/>`
/** The same shape on both sides of the field. */
const both = (places: readonly Place[], fill: string) =>
  `<path d="${outline(places)}${outline(places.map(([across, depth, up]) => [-across, depth, up] as const))}" fill="${fill}"/>`

/** Closest depth drawn. It is off the foot of the picture. */
const NEAR = -20

/**
 * An edge that runs all the way around the bowl: `out` yards from the middle of
 * the field, `end` yards deep at the far side, and `up` yards high.
 */
type Rail = { out: number; end: number; up: number }
const WALL_FOOT: Rail = { out: 34, end: 128, up: 0 }
const WALL_TOP: Rail = { out: 34, end: 128, up: 1.4 }
const LOWER_TOP: Rail = { out: 49, end: 143, up: 11 }
const UPPER_FOOT: Rail = { out: 49, end: 143, up: 13.5 }
const RIM: Rail = { out: 64, end: 158, up: 25 }

/** The band of the bowl between two rails: both sides, and the far end. */
function band(low: Rail, high: Rail, side: string, end: string): string {
  return [
    shape([[-low.out, low.end, low.up], [low.out, low.end, low.up], [high.out, high.end, high.up], [-high.out, high.end, high.up]], end),
    both([[low.out, NEAR, low.up], [low.out, low.end, low.up], [high.out, high.end, high.up], [high.out, NEAR, high.up]], side),
  ].join('')
}

const box = (x: number, y: number, width: number, height: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`

const TURF: readonly Place[] = [
  [-FIELD.side, 0], [FIELD.side, 0], [FIELD.side, FIELD.length], [-FIELD.side, FIELD.length],
]

/** A line across the field at one depth. */
const across = (depth: number) => `M${see([-FIELD.side, depth])}L${see([FIELD.side, depth])}`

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

/** Where the word lies: yards either side of the middle, and the depth of its top and foot. */
const WORD = { text: 'PACKERS', half: 23.5, top: 8.5, foot: 1.5 }

/** Some letters of the word, each corner set on the turf, facing the seats. */
function paint(isPainted: (index: number) => boolean): string {
  const cell = (WORD.half * 2) / (WORD.text.length * 6 - 1)
  const put = (index: number, x: number, y: number) =>
    see([-WORD.half + (index * 6 + x) * cell, WORD.top + (y / 7) * (WORD.foot - WORD.top)])

  return [...WORD.text]
    .flatMap((letter, i) =>
      (isPainted(i) ? (LETTERS[letter] ?? []) : []).map(stroke => {
        const [a = 0, b = 0, c = 0, d = 0, e, f, g, h] = stroke
        const corners =
          e === undefined || f === undefined || g === undefined || h === undefined
            ? [[a, b], [c, b], [c, d], [a, d]]
            : [[a, b], [c, d], [e, f], [g, h]]

        return `M${corners.map(([x = 0, y = 0]) => put(i, x, y)).join('L')}Z`
      }),
    )
    .join('')
}

const GOLD = '#ffb612'
/** As bright as gold can be with muted text over it still at 4.5:1. */
const DIM_GOLD = '#6e4f0b'

/**
 * The first and last letters stand clear of the words, in full gold. The rest
 * are dim, with or without a brighter edge. The edge is drawn under the fill,
 * so only the half outside the letter shows.
 */
function lettering(edge: string | undefined): string {
  const isOuter = (i: number) => i === 0 || i === WORD.text.length - 1
  const inner = paint(i => !isOuter(i))

  return [
    edge === undefined ? '' : `<path d="${inner}" fill="none" stroke="${edge}" stroke-width="4"/>`,
    `<path d="${inner}" fill="${DIM_GOLD}"/>`,
    `<path d="${paint(isOuter)}" fill="${GOLD}"/>`,
  ].join('')
}

const LAMP = '#ffffff'
const GLOW = '#e6f0ff'

/** Round dots, as one path. */
const dots = (d: string, color: string, size: number, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${size.toFixed(1)}" stroke-opacity="${opacity}" stroke-linecap="round"/>`

/** Where both light banks hang, in yards. They run along the sideline, so they lean toward the far end. */
const BANK = { out: 72, near: 88, far: 122, top: 50, foot: 42.5, rows: 4, columns: 8 }

/** A bank of lamps on its mast, on the left (-1) or the right (1). */
function bank(side: -1 | 1): string {
  const at = (along: number, down: number) =>
    project([side * BANK.out, BANK.near + along * (BANK.far - BANK.near), BANK.top + down * (BANK.foot - BANK.top)])
  const point = (along: number, down: number) => {
    const { x, y } = at(along, down)

    return `${x.toFixed(1)} ${y.toFixed(1)}`
  }
  const rail = (down: number) => `M${point(-0.02, down)}L${point(1.02, down)}`
  let halos = ''
  let lamps = ''
  for (let column = 0; column < BANK.columns; column += 1) {
    const along = (column + 0.5) / BANK.columns
    const pitch = (at(along, 1).y - at(along, 0).y) / BANK.rows
    const d = Array.from({ length: BANK.rows }, (_, row) => `M${point(along, (row + 0.5) / BANK.rows)}h.1`).join('')
    halos += dots(d, GLOW, pitch * 1.7, 0.28)
    lamps += dots(d, LAMP, pitch * 0.82)
  }
  const middle = at(0.42, 0.5)
  const mast = at(0.2, 0.5)
  const legs = [mast.x - 8, mast.x + 8]
  const braces = Array.from({ length: 9 }, (_, i) => `${i === 0 ? 'M' : 'L'}${(legs[i % 2] ?? 0).toFixed(1)} ${(mast.y + 20 + i * 22).toFixed(1)}`).join('')
  const lean = (Math.atan2(at(1, 0.5).y - at(0, 0.5).y, at(1, 0.5).x - at(0, 0.5).x) * 180) / Math.PI

  return [
    `<circle cx="${middle.x.toFixed(0)}" cy="${middle.y.toFixed(0)}" r="250" fill="url(#glow)"/>`,
    `<path d="M${legs.map(x => `${x.toFixed(1)} ${mast.y.toFixed(1)}V340`).join('M')}" stroke="#4a6257" stroke-width="3.5"/>`,
    `<path d="${braces}" fill="none" stroke="#3c5348" stroke-width="2"/>`,
    `<path d="M${point(-0.03, -0.06)}L${point(1.03, -0.06)}L${point(1.03, 1.06)}L${point(-0.03, 1.06)}Z" fill="#101c17"/>`,
    `<path d="${[0, 0.25, 0.5, 0.75, 1].map(rail).join('')}" stroke="#55695f" stroke-width="1.5"/>`,
    halos,
    lamps,
    `<ellipse rx="150" ry="74" transform="translate(${middle.x.toFixed(0)} ${middle.y.toFixed(0)}) rotate(${lean.toFixed(1)})" fill="url(#halo)"/>`,
  ].join('')
}

/** Two faint banks beyond the far end. Words run across them, so they only hint at lamps. */
const farLamps = [700, 1160]
  .map(x => dots([0, 1].flatMap(row => [0, 1, 2, 3, 4, 5].map(i => `M${x - 25 + i * 10} ${268 + row * 9}h.1`)).join(''), '#43524b', 5))
  .join('')

const stop = (at: number, color: string, opacity = 1) =>
  `<stop offset="${at}" stop-color="${color}"${opacity === 1 ? '' : ` stop-opacity="${opacity}"`}/>`

/** Lit in the side gaps, dim behind the words, and the same on both sides. */
const lit = (id: string, bright: string, dim: string) => {
  // The words run from 522 to 1274. The dim part starts a little outside them.
  const from = 150
  const to = CAMERA.x * 2 - from
  const at = (x: number) => Number(((x - from) / (to - from)).toFixed(3))

  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${from}" y1="0" x2="${to}" y2="0">${[
    stop(at(400), bright), stop(at(512), dim), stop(at(1348), dim), stop(at(1460), bright),
  ].join('')}</linearGradient>`
}

const DEFS = [
  '<defs>',
  `<radialGradient id="glow">${stop(0, GLOW, 0.42)}${stop(0.3, GLOW, 0.15)}${stop(0.65, GLOW, 0.035)}${stop(1, GLOW, 0)}</radialGradient>`,
  `<radialGradient id="halo">${stop(0, GLOW, 0.42)}${stop(0.5, GLOW, 0.14)}${stop(1, GLOW, 0)}</radialGradient>`,
  `<radialGradient id="pool">${stop(0, '#e9ffe9', 0.4)}${stop(0.5, '#e9ffe9', 0.16)}${stop(1, '#e9ffe9', 0)}</radialGradient>`,
  lit('turf', '#469c68', '#1c4f34'),
  lit('zone', '#2c7149', '#0f3022'),
  lit('chalk', '#f4f6f1', '#3d5d4c'),
  lit('upper', '#27523f', '#16332a'),
  lit('lower', '#1c4032', '#122b20'),
  lit('wall', '#4a7f68', '#1f4032'),
  lit('ground', '#1a3a2b', '#0c1e16'),
  `<clipPath id="field"><path d="${outline(TURF)}"/></clipPath>`,
  '</defs>',
].join('')

/** The whole scene. `edge` colors a thin line around the dim letters. */
export function draw(edge?: string): string {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
    DEFS,
    box(0, 0, WIDTH, HEIGHT, '#07130e'),
    farLamps,
    // The masts first, so the stands hide their feet.
    bank(-1),
    bank(1),
    // The scoreboard, on its own two legs, clear of the mast and below the lamps.
    `<path d="M1388 320V350M1470 320V350" stroke="#33493f" stroke-width="6"/>`,
    band(UPPER_FOOT, RIM, 'url(#upper)', '#16332a'),
    band(LOWER_TOP, UPPER_FOOT, '#0a1a13', '#0a1a13'),
    band(WALL_TOP, LOWER_TOP, 'url(#lower)', '#122b20'),
    band(WALL_FOOT, WALL_TOP, 'url(#wall)', '#1f4032'),
    `<rect x="1364" y="232" width="130" height="86" fill="#0b1511" stroke="#5d7468" stroke-width="3"/>`,
    box(1376, 244, 106, 62, '#2c4a3d'),
    // The ground between the wall and the field.
    shape([[-WALL_FOOT.out, NEAR], [WALL_FOOT.out, NEAR], [WALL_FOOT.out, WALL_FOOT.end], [-WALL_FOOT.out, WALL_FOOT.end]], 'url(#ground)'),
    shape(TURF, 'url(#turf)'),
    shape([[-FIELD.side, 0], [FIELD.side, 0], [FIELD.side, FIELD.endZone], [-FIELD.side, FIELD.endZone]], 'url(#zone)'),
    // Where each bank's light lands, held inside the field.
    '<g clip-path="url(#field)">',
    ...[380, CAMERA.x * 2 - 380].map(x => `<ellipse cx="${x}" cy="715" rx="150" ry="95" fill="url(#pool)"/>`),
    '</g>',
    lettering(edge),
    `<path d="${Array.from({ length: 11 }, (_, i) => across(FIELD.endZone + i * 10)).join('')}" stroke="url(#chalk)" stroke-width="2.5"/>`,
    `<path d="${outline(TURF)}" fill="none" stroke="url(#chalk)" stroke-width="3.5"/>`,
    // Where the fans will stand.
    box(0, 880, WIDTH, 120, '#040a07'),
    '</svg>',
  ].join('')
}

// The same colors as Game Day.
const { theme: colors } = makeColors({
  label: 'Game Day Next',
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
      warning: '#e08a3c',
      pro: { seed: '#a99bd6', fillShade: 400 },
    },
  },
})

/** The theme, with an edge on the dim letters or without. */
export const theme = (label: string, edge?: string) => ({
  colors: { ...colors, label },
  scene: {
    svg: draw(edge),
    alt: 'A football field under the lights at night, seen from the end zone seats',
    glass: { tint: '#08160f', blur: 0, opacity: 0.3 },
  },
  strip: 'football',
})

export default theme('Game Day Next', '#c88d12')
