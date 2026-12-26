import { n, random, stop } from '../../hooks/drawing'
import { makeColors } from '../../hooks/make-colors.js'
import { foldedStar, sparkle } from './star'

// Galaxy: deep space, with folded paper stars down both sides and a comet low on
// the right.
//
// This is the still picture, which the app draws once and keeps. What
// twinkles, and the shooting stars, are drawn over it by `motion.ts`, from the same lists.
//
// Behind the words there is only dust, and a few far stars dim enough to read over. `node tools/contrast.mjs galaxy` measures it.

const WIDTH = 1600
const HEIGHT = 1000

/** Between the sidebar and the words, and between the words and the edge, in the usual layout. */
const CHAT = { left: 478, right: 1422 }

const HUES = {
  yellow: ['#fff3b8', '#ffc93c', '#c98512'],
  cyan: ['#c9f6ff', '#3cbcf0', '#1673ad'],
  magenta: ['#ffd6f3', '#f06cc4', '#a83587'],
  violet: ['#e2d3ff', '#9a6cf2', '#5b36b0'],
  emerald: ['#cdffdc', '#3fd07c', '#178a4d'],
  peach: ['#ffeeda', '#f7bd92', '#bb7b54'],
  orange: ['#ffdcb8', '#fb8440', '#b44a1a'],
} as const
type Hue = keyof typeof HUES

/** A folded star: where, how big, how far it is turned, and its color. */
type Star = readonly [x: number, y: number, radius: number, turn: number, hue: Hue]

/** The near stars, the biggest toward the outer edges. `motion.ts` makes each one breathe. */
const STARS: readonly Star[] = [
  // Left of the words, then right of them, above and below the comet.
  [334, 196, 28, -14, 'yellow'],
  [438, 322, 14, 18, 'cyan'],
  [350, 448, 17, -8, 'magenta'],
  [434, 582, 21, 12, 'violet'],
  [332, 714, 25, -18, 'peach'],
  [430, 850, 14, 10, 'emerald'],
  [1466, 148, 16, 14, 'magenta'],
  [1554, 268, 28, -12, 'emerald'],
  [1462, 404, 14, 16, 'orange'],
  [1550, 530, 19, -10, 'cyan'],
  [1540, 866, 25, 12, 'orange'],
  // Under the sidebar, for when it is closed.
  [96, 196, 21, 12, 'violet'],
  [214, 346, 14, -16, 'emerald'],
  [80, 520, 26, -10, 'cyan'],
  [204, 676, 16, 14, 'yellow'],
  [96, 852, 20, -12, 'magenta'],
]

/** Far ones, small and dim enough to read over. These hold still. */
const FAR: readonly Star[] = [
  [568, 236, 9, 20, 'violet'],
  [930, 128, 8, -12, 'cyan'],
  [1312, 268, 9, 10, 'peach'],
  [1160, 470, 7, -18, 'violet'],
  [640, 520, 7, 8, 'cyan'],
  [566, 760, 9, -14, 'orange'],
  [1310, 716, 9, 16, 'magenta'],
]

/** Every sparkle: where, how far its points reach, and which of TINTS it is. */
const SPARKLES = [
  [432, 138, 12, 0], [326, 306, 7, 1], [402, 442, 8, 2], [316, 566, 9, 0], [450, 676, 9, 1], [336, 800, 12, 0],
  [462, 916, 8, 2], [322, 926, 8, 1], [1556, 134, 10, 1], [1444, 262, 9, 0], [1530, 442, 11, 0], [1450, 520, 7, 2],
  [1446, 610, 7, 1], [1444, 800, 9, 0], [1490, 930, 8, 1], [40, 150, 9, 0], [176, 170, 7, 2], [150, 330, 8, 1],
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

const folded = ([x, y, radius, turn, hue]: Star) => {
  const { outline, shade } = foldedStar(radius)

  return [
    `<g transform="translate(${x} ${y}) rotate(${turn})">`,
    `<path d="${outline}" fill="url(#paper-${hue})" stroke="url(#paper-${hue})" stroke-width="${n(radius * 0.2)}" stroke-linejoin="round"/>`,
    `<path d="${shade}" fill="${HUES[hue][2]}" fill-opacity="0.42"/></g>`,
  ].join('')
}
const stars = STARS.map(one => `<circle cx="${one[0]}" cy="${one[1]}" r="${n(one[2] * 2.6)}" fill="url(#halo-${one[4]})"/>${folded(one)}`).join('')
const far = `<g class="far" opacity="0.26">${FAR.map(folded).join('')}</g>`

/** Far stars: many at the sides, few and faint behind the words. */
const dust = (() => {
  const next = random(77)
  const looks = [
    { count: 330, size: 1.3, color: '#9db4e6', opacity: 0.5 },
    { count: 120, size: 2, color: '#c9d8ff', opacity: 0.62 },
    { count: 34, size: 3, color: '#e9efff', opacity: 0.75 },
  ]

  return looks.map(({ count, size, color, opacity }) => {
    let beside = ''
    let behind = ''
    for (let i = 0; i < count; i += 1) {
      const x = Math.round(next() * WIDTH)
      const y = Math.round(next() * HEIGHT)
      const mark = `M${x} ${y}h0`
      if (x < CHAT.left || x > CHAT.right) beside += mark
      else if (size < 3 && next() < 0.45) behind += mark
    }

    return `<g stroke="${color}" stroke-width="${size}" stroke-linecap="round"><path d="${beside}" stroke-opacity="${opacity}"/><path d="${behind}" stroke-opacity="${n(opacity * 0.5)}"/></g>`
  }).join('')
})()

const sparkles = TINTS.map(
  (color, tint) => `<path d="${SPARKLES.filter(one => one[3] === tint).map(([x, y, radius]) => sparkle(x, y, radius)).join('')}" fill="${color}" fill-opacity="0.6"/>`,
).join('')

/**
 * The comet, in a group of its own so another drawing can take its place. All of it
 * is between 1430 and 1596 across and 575 and 765 down, clear of the words and the
 * message box in the usual layout.
 */
const CAMEO = (() => {
  const next = random(12)
  // Its path is part of a circle, which its dust falls behind along.
  const along = (part: number, off = 0) => {
    const turn = 0.15 + part * 2.35
    const reach = 72 + off

    return [1500 + reach * Math.cos(turn), 668 + reach * Math.sin(turn)] as const
  }
  const dustAt = Array.from({ length: 46 }, () => {
    const part = next() ** 1.3
    const [x, y] = along(part, (next() - 0.5) * (6 + part * 16))

    return `M${n(x)} ${n(y)}h0`
  }).join('')
  const twinkles = [0.34, 0.62, 0.9].map((part, i) => sparkle(...along(part, i % 2 === 0 ? 7 : -7), 7 - i)).join('')
  const [x, y] = along(0)
  // The tail narrows to nothing along the same path.
  const tail = (wide: number, long: number) => {
    const side = (sign: number) =>
      Array.from({ length: 13 }, (_, i) => {
        const part = (sign > 0 ? i : 12 - i) / 12

        return `${n(along(part * long, sign * wide * (1 - part))[0])} ${n(along(part * long, sign * wide * (1 - part))[1])}`
      }).join('L')

    return `M${side(1)}L${side(-1)}Z`
  }

  return [
    '<g id="galaxy-cameo">',
    `<path d="${tail(12, 1)}" fill="url(#tail)" fill-opacity="0.4"/><path d="${tail(7, 0.72)}" fill="url(#tail)"/>`,
    `<path d="${dustAt}" stroke="#ffe6b0" stroke-opacity="0.8" stroke-width="1.8" stroke-linecap="round"/><path d="${twinkles}" fill="#fff0c4"/>`,
    `<circle cx="${n(x)}" cy="${n(y)}" r="34" fill="url(#ember)"/>`,
    `<circle cx="${n(x)}" cy="${n(y)}" r="12" fill="url(#head)"/>`,
    '</g>',
  ].join('')
})()

const SCENE = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
  '<defs>',
  `<linearGradient id="space" x1="0" y1="0" x2="1" y2="1">${stop(0, '#040814')}${stop(0.5, '#050a18')}${stop(1, '#090a20')}</linearGradient>`,
  glow('blue', '#1f5f9e', 0.42),
  glow('teal', '#1c7f9c', 0.3),
  glow('purple', '#5a35a8', 0.42),
  glow('ember', '#ff5a4a', 0.75),
  `<radialGradient id="vignette" cx="0.5" cy="0.48" r="0.75">${stop(0.55, '#01030a', 0)}${stop(1, '#01030a', 0.7)}</radialGradient>`,
  `<linearGradient id="hush" x1="0" y1="0" x2="1" y2="0">${stop(0, '#040814', 0)}${stop(0.12, '#040814', 0.62)}${stop(0.88, '#040814', 0.62)}${stop(1, '#040814', 0)}</linearGradient>`,
  `<linearGradient id="tail" gradientUnits="userSpaceOnUse" x1="1575" y1="680" x2="1440" y2="725">${stop(0, '#ff5a4a', 0.95)}${stop(0.35, '#a55be0', 0.6)}${stop(0.7, '#3f8dff', 0.45)}${stop(1, '#3f8dff', 0)}</linearGradient>`,
  `<radialGradient id="head" cx="0.4" cy="0.36" r="0.7">${stop(0, '#fff4dc')}${stop(0.4, '#ff8a6b')}${stop(1, '#d92f3f')}</radialGradient>`,
  ...Object.entries(HUES).map(([hue, [light, main]]) => glow(`halo-${hue}`, main, 0.5) + `<radialGradient id="paper-${hue}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="24">${stop(0, light)}${stop(1, main)}</radialGradient>`),
  '</defs>',
  `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#space)"/>`,
  cloud(1480, 330, 420, 210, -38, 'blue'),
  cloud(1390, 250, 260, 90, -30, 'teal'),
  cloud(1600, 560, 330, 240, -50, 'purple'),
  cloud(330, 760, 380, 230, 28, 'purple'),
  cloud(620, 900, 420, 150, -12, 'blue'),
  cloud(120, 260, 330, 190, 20, 'blue'),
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
    alt: 'Deep space at night, with folded paper stars down both sides and a small red and blue comet low on the right',
    glass: { tint: '#040814', blur: 0, opacity: 0.3 },
  },
  strip: 'stardust',
}

/**
 * What `motion.ts` keeps a copy of, as it can't import: the sparkles, then the near
 * stars with the number of their color, then the paths. The build stops if the two differ.
 */
export const MOTION_TABLE = [
  ...SPARKLES,
  ...STARS.map(([x, y, radius, , hue]) => [x, y, radius, Object.keys(HUES).indexOf(hue)] as const),
  ...PATHS,
]
