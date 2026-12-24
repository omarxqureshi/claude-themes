import { makeColors } from '../hooks/make-colors.js'

// The Game Day redesign, being built one check-in at a time (see PLAN.md).
// Check-in 1: the camera angle alone, in flat shapes. The colors of the scene
// are stand-ins, to be settled with the lights in check-in 2.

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

function see([across, depth, up = 0]: Place): string {
  const size = (SCALE * BACK) / (BACK + depth)

  return `${(CAMERA.x + across * size).toFixed(1)} ${(CAMERA.horizon + (EYE - up) * size).toFixed(1)}`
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

/** Seven blocks where the letters of PACKERS will be painted. */
function letterBlocks(): string {
  const half = 23.5
  const cell = (half * 2) / 41

  return Array.from({ length: 7 }, (_, i) => {
    const left = -half + i * 6 * cell
    const right = left + 5 * cell

    return outline([[left, 1.5], [right, 1.5], [right, 8.5], [left, 8.5]])
  }).join('')
}

export const SCENE = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
  box(0, 0, WIDTH, HEIGHT, '#07130e'),
  // Masts and the scoreboard's posts first, so the stands hide their feet.
  box(376, 130, 8, 220, '#2a4d40'),
  box(1476, 130, 8, 220, '#2a4d40'),
  band(UPPER_FOOT, RIM, '#17352a', '#1b3d30'),
  band(LOWER_TOP, UPPER_FOOT, '#0a1a13', '#0c1f17'),
  band(WALL_TOP, LOWER_TOP, '#132c22', '#173529'),
  band(WALL_FOOT, WALL_TOP, '#2b5242', '#2b5242'),
  // The ground between the wall and the field.
  shape([[-WALL_FOOT.out, NEAR], [WALL_FOOT.out, NEAR], [WALL_FOOT.out, WALL_FOOT.end], [-WALL_FOOT.out, WALL_FOOT.end]], '#0e2219'),
  shape(TURF, '#24603f'),
  shape([[-FIELD.side, 0], [FIELD.side, 0], [FIELD.side, FIELD.endZone], [-FIELD.side, FIELD.endZone]], '#0f3022'),
  `<path d="${letterBlocks()}" fill="#6e4f0b"/>`,
  `<path d="${Array.from({ length: 11 }, (_, i) => across(FIELD.endZone + i * 10)).join('')}" stroke="#7f9688" stroke-width="2"/>`,
  `<path d="${outline(TURF)}" fill="none" stroke="#7f9688" stroke-width="3"/>`,
  // Light banks: one in each side gap, and two smaller ones beyond the far end.
  box(300, 80, 160, 62, '#b9c4be'),
  box(1400, 80, 160, 62, '#b9c4be'),
  box(690, 232, 70, 26, '#7f8b85'),
  box(1100, 232, 70, 26, '#7f8b85'),
  // The scoreboard, on the rim in the right gap.
  box(1384, 176, 196, 104, '#3a5a4c'),
  // Where the fans will stand.
  box(0, 880, WIDTH, 120, '#040a07'),
  '</svg>',
].join('')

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

export default {
  colors,
  scene: {
    svg: SCENE,
    alt: 'A football field at night, seen from the end zone seats',
    glass: { tint: '#08160f', blur: 0, opacity: 0.3 },
  },
  strip: 'football',
}
