import { n, random, stop } from '../../hooks/drawing'
import { makeColors } from '../../hooks/make-colors.js'
import { DROP_INS } from './drop-ins'
import { foldedStar, sparkle } from './star'

// Galaxy: deep space in four layers. From the back: nebula and dust, a few blurred
// stars behind the words, the stars beside them, and a cameo low on the right.
//
// This is the still picture, which the app draws once and keeps. What twinkles, the
// shooting stars and the shimmer under the cameo are drawn over it by `motion.ts`,
// from the same places.
//
// `node tools/contrast.mjs galaxy` measures the text over it.

const WIDTH = 1600
const HEIGHT = 1000

/** Between the sidebar and the words, and between the words and the edge, in the usual layout. */
const CHAT = { left: 478, right: 1422 }

/** A light, a middle and a shade for each color. */
const HUES = {
  yellow: ['#fff8d6', '#ffe47a', '#c79a1e'],
  cyan: ['#e3f7ff', '#7dd8ff', '#2d86b8'],
  pink: ['#ffe4f3', '#ff8ccf', '#b8447f'],
  violet: ['#ece2ff', '#b692ff', '#6b46bd'],
  green: ['#dcffea', '#6be6a4', '#23935a'],
  peach: ['#ffe9d6', '#ffac70', '#b9622a'],
  white: ['#ffffff', '#f4f2ff', '#9a98c4'],
} as const
type Hue = keyof typeof HUES

/**
 * Where your own art goes, under this folder: `cameo`, and `stars/<color>` for the stars.
 * See its README. A slot with no file shows the drawing here.
 */
export const ASSET_BASE = 'assets'

/**
 * Every star, and the one place to move one: how far across and down it is, in
 * percent, its size in points, and the second its breathing starts on. Layer 1 is
 * behind the words, and still. Layer 2 is beside them.
 *
 * After adding or removing one in layer 2, change STARS in `motion.ts` to match.
 */
export const SPRITE_SLOTS: readonly { id: string; xPct: number; yPct: number; sizePx: number; layer: 1 | 2; color: Hue; phaseOffsetSec: number; turn: number }[] = [
  // Left of the words.
  { id: 'left-1', xPct: 20.9, yPct: 19.6, sizePx: 40, layer: 2, color: 'yellow', phaseOffsetSec: 0, turn: -14 },
  { id: 'left-2', xPct: 27.2, yPct: 32.6, sizePx: 28, layer: 2, color: 'cyan', phaseOffsetSec: 0.9, turn: 18 },
  { id: 'left-3', xPct: 21.6, yPct: 45.4, sizePx: 32, layer: 2, color: 'pink', phaseOffsetSec: 1.8, turn: -8 },
  { id: 'left-4', xPct: 27.1, yPct: 58.6, sizePx: 32, layer: 2, color: 'violet', phaseOffsetSec: 2.7, turn: 12 },
  { id: 'left-5', xPct: 20.9, yPct: 71.6, sizePx: 38, layer: 2, color: 'white', phaseOffsetSec: 3.6, turn: -18 },
  { id: 'left-6', xPct: 26.8, yPct: 85, sizePx: 28, layer: 2, color: 'green', phaseOffsetSec: 1.5, turn: 10 },
  // Right of them, above the cameo.
  { id: 'right-1', xPct: 91.7, yPct: 14.8, sizePx: 30, layer: 2, color: 'peach', phaseOffsetSec: 2.9, turn: 14 },
  { id: 'right-2', xPct: 97, yPct: 27.2, sizePx: 40, layer: 2, color: 'green', phaseOffsetSec: 4.4, turn: -12 },
  { id: 'right-3', xPct: 91.5, yPct: 40.4, sizePx: 28, layer: 2, color: 'violet', phaseOffsetSec: 4.4, turn: 16 },
  { id: 'right-4', xPct: 96.9, yPct: 53, sizePx: 34, layer: 2, color: 'yellow', phaseOffsetSec: 6, turn: -10 },
  { id: 'right-5', xPct: 92.1, yPct: 66.6, sizePx: 36, layer: 2, color: 'cyan', phaseOffsetSec: 3, turn: 12 },
  // Under the sidebar, for when it is closed.
  { id: 'side-1', xPct: 6, yPct: 19.6, sizePx: 32, layer: 2, color: 'violet', phaseOffsetSec: 4.9, turn: 12 },
  { id: 'side-2', xPct: 13.4, yPct: 34.6, sizePx: 28, layer: 2, color: 'green', phaseOffsetSec: 7, turn: -16 },
  { id: 'side-3', xPct: 5, yPct: 52, sizePx: 38, layer: 2, color: 'cyan', phaseOffsetSec: 6.2, turn: -10 },
  { id: 'side-4', xPct: 12.6, yPct: 67.6, sizePx: 28, layer: 2, color: 'yellow', phaseOffsetSec: 1.2, turn: 14 },
  { id: 'side-5', xPct: 6, yPct: 85.2, sizePx: 34, layer: 2, color: 'pink', phaseOffsetSec: 0.7, turn: -12 },
  // Behind the words.
  { id: 'far-1', xPct: 58, yPct: 25.4, sizePx: 26, layer: 1, color: 'violet', phaseOffsetSec: 0, turn: 10 },
  { id: 'far-2', xPct: 42.5, yPct: 64, sizePx: 28, layer: 1, color: 'cyan', phaseOffsetSec: 0, turn: -12 },
  { id: 'far-3', xPct: 68, yPct: 69, sizePx: 30, layer: 1, color: 'white', phaseOffsetSec: 0, turn: 14 },
]

/** The cameo's slot: its middle, in percent, and its size in points. Centered over the arc, and 23 from the right of a window 1440 wide. */
const CAMEO_SLOT = { xPct: 94.75, yPct: 81.8, widthPx: 106, heightPx: 116 }
/** The arc of stardust under it: the middle of an ellipse, and how far it reaches across and down. */
const ARC = [1516, 838, 78, 74] as const
/** The sparkles on the arc: how far along it, from the right end at 0 to the left at 1, and how far their points reach. */
const ARC_SPARKLES = [[0.86, 5], [0.64, 7], [0.4, 5], [0.14, 7]].map(([part = 0, reach = 0]) => [Math.round(ARC[0] + ARC[2] * Math.cos(part * Math.PI)), Math.round(ARC[1] + ARC[3] * Math.sin(part * Math.PI)), reach] as const)
/** The cameo's small companion, a star inside the right of the arc, just off its outstretched hand: its middle, and its size in points. */
const COMPANION = { x: 1567, y: 853, sizePx: 24, color: 'peach', turn: -10 } as const

/** How many of the scene's units a point is, in a window of that size. */
const POINT = 1600 / 1440
const placed = (slot: (typeof SPRITE_SLOTS)[number]) => ({ x: Math.round(slot.xPct * 16), y: Math.round(slot.yPct * 10), radius: Math.round((slot.sizePx * POINT) / 2) })

/** Every sparkle: where, how far its points reach, and which of TINTS it is. */
const SPARKLES = [
  [432, 138, 12, 0], [326, 306, 7, 1], [402, 442, 8, 2], [316, 566, 9, 0], [450, 676, 9, 1], [336, 800, 12, 0],
  [462, 916, 8, 2], [322, 926, 8, 1], [1556, 134, 10, 1], [1444, 262, 9, 0], [1530, 442, 11, 0], [1450, 520, 7, 2],
  [1446, 610, 7, 1], [1586, 700, 8, 0], [1452, 948, 8, 1], [40, 150, 9, 0], [176, 170, 7, 2], [150, 330, 8, 1],
  [38, 420, 7, 0], [160, 640, 9, 0], [40, 740, 8, 2], [248, 880, 8, 1],
] as const
/** Where shooting stars go, from and to. They cross only the sky beside the words, and stay above the comet. */
const PATHS = [
  [1590, 72, 1446, 246], [466, 66, 318, 262], [1440, 96, 1578, 372], [306, 268, 456, 420],
  [1592, 330, 1452, 560], [470, 420, 330, 640], [1438, 270, 1588, 452], [310, 84, 462, 236],
] as const
const TINTS = ['#9fdcff', '#ffe0a0', '#dcb8ff'] as const

const glow = (id: string, color: string, core: number) =>
  `<radialGradient id="${id}">${stop(0, color, core)}${stop(0.3, color, core * 0.45)}${stop(0.65, color, core * 0.1)}${stop(1, color, 0)}</radialGradient>`
/** A soft cloud of color. */
const cloud = (x: number, y: number, across: number, down: number, turn: number, fill: string) =>
  `<ellipse rx="${across}" ry="${down}" transform="translate(${x} ${y}) rotate(${turn})" fill="url(#${fill})"/>`

/** A star in its slot: yours, if there is one, or the folded one. */
const star = (slot: (typeof SPRITE_SLOTS)[number]) => {
  const { x, y, radius } = placed(slot)

  return starAt(slot.color, x, y, radius, slot.turn)
}
function starAt(color: Hue, x: number, y: number, radius: number, turn: number): string {
  if (DROP_INS[`stars/${color}`] !== undefined) {
    return `<use href="#own-${color}" x="${x - radius}" y="${y - radius}" width="${radius * 2}" height="${radius * 2}"/>`
  }
  const { outline, shade } = foldedStar(radius * 0.94)

  return [
    `<g transform="translate(${x} ${y}) rotate(${turn})">`,
    `<path d="${outline}" fill="url(#paper-${color})" stroke="url(#paper-${color})" stroke-width="${n(radius * 0.26)}" stroke-linejoin="round"/>`,
    `<path d="${shade}" fill="${HUES[color][2]}" fill-opacity="0.36"/></g>`,
  ].join('')
}
const near = SPRITE_SLOTS.filter(slot => slot.layer === 2)
const stars = near.map(slot => `<circle cx="${placed(slot).x}" cy="${placed(slot).y}" r="${n(placed(slot).radius * 2.6)}" fill="url(#halo-${slot.color})"/>${star(slot)}`).join('')
const far = `<g class="far" opacity="0.2" filter="url(#haze)">${SPRITE_SLOTS.filter(slot => slot.layer === 1).map(star).join('')}</g>`
/** Your own stars, once for each color, however many slots show them. */
const ownStars = Object.keys(HUES)
  .map(color => {
    const own = DROP_INS[`stars/${color}`]

    return own === undefined ? '' : `<symbol id="own-${color}" viewBox="${own.box}">${own.body}</symbol>`
  })
  .join('')

/** Dust: tiny stars all over, fainter behind the words. */
const dust = (() => {
  const next = random(77)
  const looks = [
    { count: 190, size: 1.2, color: '#a9beec', opacity: 0.65 },
    { count: 70, size: 1.7, color: '#cfdcff', opacity: 0.75 },
    { count: 26, size: 2.2, color: '#f0f4ff', opacity: 0.85 },
  ]

  return looks.map(({ count, size, color, opacity }) => {
    let beside = ''
    let behind = ''
    for (let i = 0; i < count; i += 1) {
      const x = Math.round(next() * WIDTH)
      const y = Math.round(next() * HEIGHT)
      const mark = `M${x} ${y}h0`
      if (x < CHAT.left || x > CHAT.right) beside += mark
      else if (next() < 0.5) behind += mark
    }

    return `<g stroke="${color}" stroke-width="${size}" stroke-linecap="round"><path d="${beside}" stroke-opacity="${opacity}"/><path d="${behind}" stroke-opacity="${n(opacity * 0.3)}"/></g>`
  }).join('')
})()

const sparkles = TINTS.map(
  (color, tint) => `<path d="${SPARKLES.filter(one => one[3] === tint).map(([x, y, radius]) => sparkle(x, y, radius)).join('')}" fill="${color}" fill-opacity="0.6"/>`,
).join('')

/** The comet: a bright head with three folds of tail, in a box 88 by 96. */
const COMET = [
  '<circle cx="62" cy="26" r="25" fill="url(#ember)"/>',
  '<path d="M55 15Q26 38 5 88Q45 62 73 37Z" fill="url(#tail)" fill-opacity="0.45"/>',
  '<path d="M56 19Q32 40 14 79Q46 56 70 34Z" fill="url(#tail)" fill-opacity="0.75"/>',
  '<path d="M60 24Q42 40 30 62Q50 48 67 31Z" fill="#ffe3b8" fill-opacity="0.5"/>',
  '<circle cx="62" cy="26" r="10.5" fill="url(#head)"/>',
  `<path d="${sparkle(30, 32, 5)}${sparkle(58, 62, 4)}${sparkle(80, 50, 3)}" fill="#fff0c4" fill-opacity="0.8"/>`,
].join('')

/** The cameo's slot, which holds still, and the arc of stardust under it. */
const CAMEO = (() => {
  const own = DROP_INS.cameo
  const [width, height] = [CAMEO_SLOT.widthPx * POINT, CAMEO_SLOT.heightPx * POINT]
  const [x, y, across, down] = ARC
  const at = (part: number) => [x + across * Math.cos(part * Math.PI), y + down * Math.sin(part * Math.PI)] as const
  const [from, to] = [at(0.98), at(0.03)]
  const small = Math.round((COMPANION.sizePx * POINT) / 2)

  return [
    `<path d="M${n(from[0])} ${n(from[1])}A${across} ${down} 0 0 0 ${n(to[0])} ${n(to[1])}" fill="none" stroke="url(#arc)" stroke-opacity="0.35" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="0.1 5.5 3 6"/>`,
    `<path d="${ARC_SPARKLES.map(one => sparkle(...one)).join('')}" fill="#ffeec2" fill-opacity="0.6"/>`,
    // Before the cameo, so its glow is behind it.
    `<g id="galaxy-companion"><g transform="translate(${COMPANION.x} ${COMPANION.y})"><circle r="${n(small * 2.9)}" fill="url(#warm)"/></g>${starAt(COMPANION.color, COMPANION.x, COMPANION.y, small, COMPANION.turn)}</g>`,
    `<svg id="galaxy-cameo" x="${n(CAMEO_SLOT.xPct * 16 - width / 2)}" y="${n(CAMEO_SLOT.yPct * 10 - height / 2)}" width="${n(width)}" height="${n(height)}" viewBox="${own?.box ?? '0 0 88 96'}">${own?.body ?? COMET}</svg>`,
  ].join('')
})()

const SCENE = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
  '<defs>',
  `<linearGradient id="space" x1="0" y1="0" x2="0.6" y2="1">${stop(0, '#040610')}${stop(0.55, '#050917')}${stop(1, '#070c1c')}</linearGradient>`,
  glow('blue', '#2a62c0', 0.46),
  glow('teal', '#2596c0', 0.5),
  glow('purple', '#6238c0', 0.52),
  glow('ember', '#ff5a4a', 0.75),
  glow('warm', '#ffb070', 1),
  `<radialGradient id="vignette" cx="0.5" cy="0.48" r="0.75">${stop(0.55, '#01030a', 0)}${stop(1, '#01030a', 0.7)}</radialGradient>`,
  `<linearGradient id="hush" x1="0" y1="0" x2="1" y2="0">${stop(0, '#040814', 0)}${stop(0.12, '#040814', 0.62)}${stop(0.88, '#040814', 0.62)}${stop(1, '#040814', 0)}</linearGradient>`,
  `<linearGradient id="tail" gradientUnits="userSpaceOnUse" x1="64" y1="24" x2="10" y2="86">${stop(0, '#ff6a52')}${stop(0.4, '#b45be0', 0.75)}${stop(0.75, '#4a92ff', 0.45)}${stop(1, '#4a92ff', 0)}</linearGradient>`,
  `<linearGradient id="arc" gradientUnits="userSpaceOnUse" x1="${ARC[0] - ARC[2]}" y1="0" x2="${ARC[0] + ARC[2]}" y2="0">${stop(0, '#ffd36a')}${stop(1, '#7dd8ff')}</linearGradient>`,
  '<filter id="haze" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.3"/></filter>',
  `<radialGradient id="head" cx="0.4" cy="0.36" r="0.7">${stop(0, '#fff4dc')}${stop(0.4, '#ff8a6b')}${stop(1, '#d92f3f')}</radialGradient>`,
  ...Object.entries(HUES).map(([hue, [light, main]]) => glow(`halo-${hue}`, main, 0.5) + `<radialGradient id="paper-${hue}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="24">${stop(0, light)}${stop(1, main)}</radialGradient>`),
  ownStars,
  '</defs>',
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#space)"/>`,
  // Along the edges, with small bright ones inside the big ones for depth, and nothing in the middle.
  cloud(1490, 320, 420, 200, -38, 'blue'),
  cloud(1430, 270, 300, 100, -34, 'teal'),
  cloud(1600, 580, 340, 240, -50, 'purple'),
  cloud(320, 760, 380, 220, 28, 'purple'),
  cloud(150, 260, 340, 180, 20, 'blue'),
  cloud(1570, 190, 210, 80, -44, 'teal'),
  cloud(1580, 480, 190, 90, -58, 'blue'),
  cloud(1540, 880, 220, 130, -20, 'purple'),
  cloud(350, 330, 170, 90, 62, 'teal'),
  cloud(370, 880, 200, 90, 16, 'blue'),
  `<rect x="400" width="1100" height="${HEIGHT}" fill="url(#hush)"/>`,
  dust,
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#vignette)"/>`,
  far,
  sparkles,
  stars,
  CAMEO,
  '</svg>',
].join('')

const { theme: colors } = makeColors({
  label: 'Galaxy',
  only: 'dark',
  dark: {
    gray: {
      anchors: {
        'surface-0': '#050a17',
        'surface-1': '#070d1c',
        'surface-2': '#0e162a',
        'surface-3': '#172138',
        'text-primary': '#eef2fc',
        'text-secondary': '#cbd4e8',
        'text-muted': '#a4b0cb',
      },
    },
    roles: {
      accent: { seed: '#7fb2ff', fillShade: 400 },
      danger: { seed: '#f4788a', fillShade: 400 },
      success: '#7ed3a0',
      warning: '#f2c25c',
      pro: { seed: '#b79bf5', fillShade: 400 },
    },
  },
})

export default {
  colors,
  scene: {
    svg: SCENE,
    motion: 'twinkle',
    alt: 'Deep space at night, with folded paper stars in pastel colors down both sides and a small comet over an arc of stardust low on the right',
    glass: { tint: '#040814', blur: 0, opacity: 0.3 },
  },
  strip: 'stardust',
}

/**
 * What `motion.ts` keeps a copy of, as it can't import: the paths, the arc, the
 * sparkles, the stars, then the sparkles on the arc. A star's last number is its color, with the second it
 * starts on in hundredths after the point. The build fills it in there.
 */
export const MOTION_TABLE = [
  ...PATHS,
  ARC,
  ...SPARKLES,
  ...near.map(slot => {
    const { x, y, radius } = placed(slot)

    return [x, y, radius, Number((Object.keys(HUES).indexOf(slot.color) + slot.phaseOffsetSec / 100).toFixed(3))] as const
  }),
  ...ARC_SPARKLES.map(one => [...one, 0]),
]
