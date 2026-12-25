import { makeColors } from '../../hooks/make-colors.js'

// Packers: a snowy night game, seen from the end zone seats.
// Only the three layers of snow move. Everything else is still, which keeps the
// app from holding the scene still for being too heavy.
//
// The app lays a 30% veil over the chat, which fades out across the side gaps.
// So the gaps can be bright, and everything behind the words has a ceiling:
// muted text needs 4.5:1. `node tools/contrast.mjs packers` measures it.

const WIDTH = 1600
const HEIGHT = 1000

/**
 * The camera: a seat behind the near end zone, looking straight down the field.
 * `x` is the middle of the chat with the sidebar open. `endLine` is just above
 * the football strip with two lines typed in the message box, and `goalLine` sets
 * how high the seat is.
 */
const CAMERA = { x: 930, horizon: 380, endLine: 743, goalLine: 665, fieldWidth: 1340 }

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

/** A closed shape, written short: a level edge needs only its new x. */
function outline(places: readonly Place[]): string {
  let level = ''

  return `${places
    .map((place, i) => {
      const { x, y } = project(place)
      const right = String(Number(x.toFixed(1)))
      const down = String(Number(y.toFixed(1)))
      const isLevel = down === level
      level = down

      return i === 0 ? `M${right} ${down}` : isLevel ? `H${right}` : `L${right} ${down}`
    })
    .join('')}Z`
}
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
  0: [[0, 0, 1.4, 7], [3.6, 0, 5, 7], [0, 0, 5, 1.3], [0, 5.7, 5, 7]],
  1: [[1.8, 0, 3.2, 7], [0.7, 0, 3.2, 1.3], [0.5, 5.7, 4.5, 7]],
  2: [[0, 0, 5, 1.3], [3.6, 0, 5, 4.1], [0, 2.9, 5, 4.1], [0, 2.9, 1.4, 7], [0, 5.7, 5, 7]],
  3: [[0, 0, 5, 1.3], [3.6, 0, 5, 7], [0.9, 2.9, 5, 4.1], [0, 5.7, 5, 7]],
  4: [[0, 0, 1.4, 4.1], [0, 2.9, 5, 4.1], [3.6, 0, 5, 7]],
  5: [[0, 0, 5, 1.3], [0, 0, 1.4, 4.1], [0, 2.9, 5, 4.1], [3.6, 2.9, 5, 7], [0, 5.7, 5, 7]],
}

/** Where the word lies: yards either side of the middle, and the depth of its top and foot. */
const WORD = { text: 'PACKERS', half: 23.5, top: 8.5, foot: 1.5 }

/** Text painted on the turf, facing the seats, with every corner set on the field. */
function paint(text: string, lie: { left: number; right: number; top: number; foot: number }): string {
  const cell = (lie.right - lie.left) / (text.length * 6 - 1)
  const put = (index: number, x: number, y: number): Place =>
    [lie.left + (index * 6 + x) * cell, lie.top + (y / 7) * (lie.foot - lie.top)]

  return [...text]
    .flatMap((letter, i) =>
      (LETTERS[letter] ?? []).map(stroke => {
        const [a = 0, b = 0, c = 0, d = 0, e, f, g, h] = stroke
        const corners =
          e === undefined || f === undefined || g === undefined || h === undefined
            ? [[a, b], [c, b], [c, d], [a, d]]
            : [[a, b], [c, d], [e, f], [g, h]]

        return outline(corners.map(([x = 0, y = 0]) => put(i, x, y)))
      }),
    )
    .join('')
}

const GOLD = '#ffb612'
/**
 * The gold in the middle of the word, where text can cross it. It is the end
 * gold, a little deeper. Text is harder to read over it, which was agreed.
 */
const SOFT_GOLD = '#e4a211'

/** One coat of gold across the whole word, which softens from the ends to the middle. */
const lettering = `<path d="${paint(WORD.text, { left: -WORD.half, right: WORD.half, top: WORD.top, foot: WORD.foot })}" fill="url(#gold)"/>`

/** Faint numbers by both sidelines, just past their lines. Beyond the 50 they would be specks. */
const yardNumbers = `<path d="${[10, 20, 30, 40, 50]
  .flatMap(yard =>
    [-20.5, 20.5].map(middle => {
      const line = FIELD.endZone + yard

      return paint(String(yard), { left: middle - 3, right: middle + 3, top: line + 5.4, foot: line + 1.2 })
    }),
  )
  .join('')}" fill="url(#chalk)" fill-opacity="0.8"/>`

const LAMP = '#ffffff'
const GLOW = '#e6f0ff'

/** Round dots, as one path. */
const dots = (d: string, color: string, size: number, opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${Number(size.toFixed(1))}"${opacity === 1 ? '' : ` stroke-opacity="${opacity}"`} stroke-linecap="round"/>`

/** Where both light banks hang, in yards. They run along the sideline, so they lean toward the far end. */
const BANK = { out: 85, near: 88.5, far: 101.5, top: 56.5, foot: 43.6, rows: 7, columns: 5 }
/** How bright each column of lamps is. The inner ones are softer, as text can cross them. */
const SOFTEN = [1, 1, 0.9, 0.65, 0.4]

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
    halos += dots(d, GLOW, pitch * 1.4, 0.2)
    lamps += dots(d, LAMP, pitch * 0.76, SOFTEN[column])
  }
  const middle = at(0.42, 0.5)
  const mast = at(0.2, 0.5)
  const legs = [mast.x - 8, mast.x + 8]
  const braces = Array.from({ length: 9 }, (_, i) => `${i === 0 ? 'M' : 'L'}${(legs[i % 2] ?? 0).toFixed(1)} ${(mast.y + 20 + i * 22).toFixed(1)}`).join('')
  const lean = (Math.atan2(at(1, 0.5).y - at(0, 0.5).y, at(1, 0.5).x - at(0, 0.5).x) * 180) / Math.PI

  return [
    `<circle cx="${middle.x.toFixed(0)}" cy="${middle.y.toFixed(0)}" r="215" fill="url(#glow)"/>`,
    `<path d="M${legs.map(x => `${x.toFixed(1)} ${mast.y.toFixed(1)}V340`).join('M')}" stroke="#4a6257" stroke-width="3.5"/>`,
    `<path d="${braces}" fill="none" stroke="#3c5348" stroke-width="2"/>`,
    `<path d="M${point(-0.03, -0.06)}L${point(1.03, -0.06)}L${point(1.03, 1.06)}L${point(-0.03, 1.06)}Z" fill="#101c17"/>`,
    `<path d="${[0, 0.25, 0.5, 0.75, 1].map(rail).join('')}" stroke="#55695f" stroke-width="1.5"/>`,
    halos,
    lamps,
    `<ellipse rx="88" ry="74" transform="translate(${middle.x.toFixed(0)} ${middle.y.toFixed(0)}) rotate(${lean.toFixed(1)})" fill="url(#halo)"/>`,
  ].join('')
}

/** A small seeded generator, so the scene comes out the same every time. */
function random(seed: number): () => number {
  let state = seed

  return () => {
    state = (state * 16807) % 2147483647

    return state / 2147483647
  }
}

/** A fade with no visible start or end. */
const ease = (t: number) => t * t * (3 - 2 * t)

/** How far from the middle the light is full, and where it has died away behind the words. */
const LIGHT = { full: 640, gone: 418 }

/** How brightly the scene is lit across the picture: 1 in the side gaps, 0 behind the words. */
function litAt(x: number): number {
  return ease(Math.min(1, Math.max(0, (Math.abs(x - CAMERA.x) - LIGHT.gone) / (LIGHT.full - LIGHT.gone))))
}

/** Gold, then three coats, from the nearest and brightest seats to the farthest. */
const CROWD = [
  ['#f0b11f', '#9db1a6', '#5f7a6d', '#0c1a14'],
  ['#c98f18', '#768e82', '#4b6659', '#0c1a14'],
  ['#96690f', '#54695f', '#375044', '#0c1a14'],
  ['#5f4309', '#2f493b', '#284034', '#0e1f17'],
] as const

const between = (low: Rail, high: Rail, at: number): Rail => ({
  out: low.out + (high.out - low.out) * at,
  end: low.end + (high.end - low.end) * at,
  up: low.up + (high.up - low.up) * at,
})

/** Yards between aisles, and how wide one is. */
const AISLE = { every: 15, width: 1.5 }
const NEAREST_SEAT = -9
/** Beyond this the far crowd's pattern takes over. */
const FAR_SEAT = 105

/**
 * Everyone in both decks. Each color and size is one path, with relative moves,
 * which keeps the scene short.
 */
const crowd = new Map<string, { d: string; x: number; y: number }>()

/** The crowd, once both decks have been filled. */
function seated(): string {
  const paths = [...crowd].map(([key, { d }]) => {
    const [color = '', size = ''] = key.split(' ')

    return `<path d="${d}" stroke="${color}" stroke-width="${size}"/>`
  })

  return `<g fill="none" stroke-linecap="round">${paths.join('')}</g>`
}

/** The sizes a head is drawn at. */
const SIZES = [1.8, 2.6, 3.5, 4.6]

/**
 * A deck of seats: rows, aisles and a crowd, about a quarter of it in gold. The
 * nearest are large, bright and full. They shrink, dim and thin with distance.
 */
function deck(low: Rail, high: Rail, look: { rows: number; seat: number; seed: number }): string {
  const next = random(look.seed)
  const add = (color: string, size: number, x: number, y: number) => {
    const key = `${color} ${size}`
    const path = crowd.get(key) ?? { d: 'M0 0', x: 0, y: 0 }
    const right = Math.round(x - path.x)
    const down = Math.round(y - path.y)
    path.d += `m${right}${down < 0 ? '' : ' '}${down}h0`
    path.x += right
    path.y += down
    crowd.set(key, path)
  }
  const sit = (place: Place) => {
    const { x, y } = project(place)
    const light = litAt(x)
    const isKept = next() < 0.3 + 0.64 * light
    if (!isKept || x < 0 || x > WIDTH || y < 0) {
      return
    }
    // No two heads quite alike: each is a little nearer or farther than its seat.
    const yard = ((SCALE * BACK) / (BACK + place[1])) * (0.78 + next() * 0.44)
    const size = SIZES.find(one => yard * look.seat * 0.4 <= one) ?? 5.6
    const glow = light * Math.min(1, yard / 13) + (next() - 0.5) * 0.3 * light
    const tier = glow > 0.66 ? 0 : glow > 0.38 ? 1 : glow > 0.12 ? 2 : 3
    const pick = next()
    const coat = pick < 0.25 ? 0 : pick < 0.5 ? 1 : pick < 0.8 ? 2 : 3
    add(CROWD[tier][coat], size, x, y)
  }
  let lines = ''
  for (let row = 0; row < look.rows; row += 1) {
    const rail = between(low, high, (row + 0.6) / look.rows)
    const step = between(low, high, row / look.rows)
    if (row > 0) {
      lines += `M${see([-step.out, NEAREST_SEAT, step.up])}L${see([-step.out, step.end, step.up])}L${see([step.out, step.end, step.up])}L${see([step.out, NEAREST_SEAT, step.up])}`
    }
  }
  // One side at a time, so a path never has to cross the picture between seats.
  for (const side of [-1, 1]) {
    for (let row = 0; row < look.rows; row += 1) {
      const rail = between(low, high, (row + 0.6) / look.rows)
      for (let depth = NEAREST_SEAT + next() * look.seat; depth < FAR_SEAT; depth += look.seat * (0.85 + next() * 0.3)) {
        if ((depth + AISLE.every) % AISLE.every > AISLE.width) {
          sit([side * rail.out, depth, rail.up + next() * 0.25])
        }
      }
    }
  }
  let aisles = ''
  for (const across of [-37, -13, 13, 37]) {
    aisles += outline([
      [across, low.end, low.up], [across + 0.9, low.end, low.up],
      [across * 1.2 + 0.9, high.end, high.up], [across * 1.2, high.end, high.up],
    ])
  }
  for (let depth = 0; depth < low.end; depth += AISLE.every) {
    for (const side of [-1, 1]) {
      aisles += outline([
        [side * low.out, depth, low.up], [side * low.out, depth + AISLE.width, low.up],
        [side * high.out, depth + AISLE.width, high.up], [side * high.out, depth, high.up],
      ])
    }
  }

  return [
    `<path d="${lines}" fill="none" stroke="#06100c" stroke-opacity="0.35" stroke-width="1.5"/>`,
    `<path d="${aisles}" fill="#0a1712"/>`,
  ].join('')
}

/**
 * The packed crowd at the far end: three tiles of small, dim heads laid over each
 * other. Each is scattered along uneven rows, and no two share a width or a
 * height, so together they do not repeat across the stand.
 */
const FAR_CROWD = [
  { id: 'far-a', width: 149, rows: 9, pitch: 4.3, step: 4.6, size: 2.3, seed: 31, coats: ['#344f42', '#425d4f', '#273d32'] },
  { id: 'far-b', width: 107, rows: 7, pitch: 4.7, step: 9, size: 1.9, seed: 43, coats: ['#4a6255', '#0c1a14'] },
  { id: 'far-c', width: 191, rows: 6, pitch: 5.3, step: 14, size: 2.2, seed: 59, coats: ['#735209'] },
] as const

const farTiles = FAR_CROWD.map(tile => {
  const next = random(tile.seed)
  const height = tile.rows * tile.pitch
  const paths = tile.coats.map(() => ({ d: 'M0 0', x: 0, y: 0 }))
  for (let row = 0; row < tile.rows; row += 1) {
    for (let x = next() * tile.step; x < tile.width - 1; x += tile.step * (0.55 + next() * 0.9)) {
      const path = paths[Math.floor(next() * paths.length)]
      if (path === undefined) {
        continue
      }
      // Kept off the tile's edges, where a head would be cut in half.
      const across = Math.max(1.2, x)
      const down = Math.min(height - 1.2, Math.max(1.2, (row + 0.5) * tile.pitch + (next() - 0.5) * 2.4))
      const right = Math.round(across * 2 - path.x)
      const drop = Math.round(down * 2 - path.y)
      path.d += `m${right}${drop < 0 ? '' : ' '}${drop}h0`
      path.x += right
      path.y += drop
    }
  }

  return [
    // Drawn at twice the size, so whole numbers are fine enough.
    `<pattern id="${tile.id}" width="${tile.width * 2}" height="${Math.round(height * 2)}" patternUnits="userSpaceOnUse" patternTransform="scale(.5)">`,
    `<g fill="none" stroke-linecap="round" stroke-width="${tile.size * 2}">${paths.map(({ d }, i) => `<path d="${d}" stroke="${tile.coats[i]}"/>`).join('')}</g>`,
    '</pattern>',
  ].join('')
}).join('')

/** That crowd on one deck: full at the far end, and fading along the sides so the corners show no seam. */
function farCrowd(name: string, low: Rail, high: Rail): string {
  const end = outline([[-low.out, low.end, low.up], [low.out, low.end, low.up], [high.out, high.end, high.up], [-high.out, high.end, high.up]])
  // From each depth to the far end, laid over each other, so they add up.
  const sides = (from: number) =>
    [-1, 1].map(side =>
      outline([[side * low.out, from, low.up], [side * low.out, low.end, low.up], [side * high.out, high.end, high.up], [side * high.out, from, high.up]]),
    ).join('')

  return [
    `<defs><path id="${name}" d="${end}${sides(78)}"/><path id="${name}-side" d="${sides(48)}"/></defs>`,
    ...FAR_CROWD.map(({ id }) =>
      `<use href="#${name}" fill="url(#${id})"/><use href="#${name}-side" fill="url(#${id})" fill-opacity="0.45"/>`,
    ),
  ].join('')
}

/** The scoreboard, with a made-up score and nothing else on it. */
const scoreboard = (() => {
  const words = (x: number, y: number, size: number, fill: string, text: string) =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}">${text}</text>`

  return [
    // Its own two legs, clear of the light mast, and right of your longest messages.
    '<path d="M1432 296V336M1490 296V336" stroke="#33493f" stroke-width="5"/>',
    '<rect x="1406" y="220" width="110" height="78" rx="3" fill="#060d0a" stroke="#6f877b" stroke-width="3"/>',
    '<path d="M1461 227V270M1412 274H1510" stroke="#33493f" stroke-width="1.5"/>',
    '<g font-family="system-ui,sans-serif" font-weight="700" text-anchor="middle">',
    words(1434, 236, 10, '#dfe7e1', 'HOME'),
    words(1488, 236, 10, '#dfe7e1', 'AWAY'),
    words(1434, 266, 30, '#ffc53d', '24'),
    words(1488, 266, 30, '#ffc53d', '17'),
    words(1461, 290, 13, '#ffffff', '4TH  2:00'),
    '</g>',
  ].join('')
})()

/** The far goalposts. Words run across them, so they are as dim as the middle letters. */
const uprights = (() => {
  const depth = FIELD.length + 1
  const half = 3.1
  const bar = 3.4
  const tip = 14

  return `<path d="M${see([0, depth])}L${see([0, depth, bar])}M${see([-half, depth, tip])}L${see([-half, depth, bar])}L${see([half, depth, bar])}L${see([half, depth, tip])}" fill="none" stroke="#735209" stroke-width="3.5"/>`
})()

/** Someone in the stands in front of you, seen from behind. `x` and `y` are the middle of the head. */
type Fan = readonly [x: number, y: number, size: number, isGold?: boolean]

/** One row of fans, drawn a color at a time to keep the tags few. */
function fans(row: readonly Fan[], look: { coat: string; edge: string }): string {
  const n = (value: number) => value.toFixed(0)
  const each = (some: readonly Fan[], draw: (x: number, y: number, r: number) => string) =>
    some.map(([x, y, r]) => draw(x, y, r)).join('')
  // Shoulders that slope up into a collar, which hides most of the neck.
  const coats = each(row, (x, y, r) =>
    [
      `M${n(x - r * 2)} ${HEIGHT}V${n(y + r * 2.1)}`,
      `Q${n(x - r * 1.9)} ${n(y + r * 1.35)} ${n(x - r * 0.8)} ${n(y + r * 1.1)}`,
      `Q${n(x)} ${n(y + r * 0.62)} ${n(x + r * 0.8)} ${n(y + r * 1.1)}`,
      `Q${n(x + r * 1.9)} ${n(y + r * 1.35)} ${n(x + r * 2)} ${n(y + r * 2.1)}V${HEIGHT}Z`,
    ].join(''))
  const heads = each(row, (x, y, r) => `M${n(x - r * 0.86)} ${n(y)}Q${n(x - r * 0.8)} ${n(y + r * 1.15)} ${n(x)} ${n(y + r * 1.15)}T${n(x + r * 0.86)} ${n(y)}Z`)
  const hats = (isGold: boolean, wool: string, cuff: string) => {
    const some = row.filter(one => (one[3] === true) === isGold)
    const size = some[0]?.[2] ?? 1
    const wools = each(some, (x, y, r) => `M${n(x - r * 0.96)} ${n(y)}C${n(x - r)} ${n(y - r * 1.5)} ${n(x + r)} ${n(y - r * 1.5)} ${n(x + r * 0.96)} ${n(y)}Z`)
    // The fold sags a little, as it goes around the back of the head.
    const folds = each(some, (x, y, r) => `M${n(x - r * 0.88)} ${n(y)}Q${n(x)} ${n(y + r * 0.26)} ${n(x + r * 0.88)} ${n(y)}`)
    const ribs = each(some, (x, y, r) => `M${n(x)} ${n(y - r * 1.05)}V${n(y)}M${n(x - r * 0.3)} ${n(y - r)}Q${n(x - r * 0.52)} ${n(y - r * 0.5)} ${n(x - r * 0.5)} ${n(y)}M${n(x + r * 0.3)} ${n(y - r)}Q${n(x + r * 0.52)} ${n(y - r * 0.5)} ${n(x + r * 0.5)} ${n(y)}`)

    return some.length === 0
      ? ''
      : [
          dots(each(some, (x, y, r) => `M${n(x)} ${n(y - r * 1.2)}h.1`), cuff, size * 0.5),
          `<path d="${wools}" fill="${wool}"/>`,
          `<path d="${ribs}" fill="none" stroke="#000" stroke-opacity="0.22" stroke-width="1.5"/>`,
          `<path d="${folds}" fill="none" stroke="${cuff}" stroke-width="${n(size * 0.36)}" stroke-linecap="round"/>`,
        ].join('')
  }

  return [
    `<path d="${heads}" fill="#020504"/>`,
    `<path d="${coats}" fill="${look.coat}" stroke="${look.edge}"/>`,
    hats(false, '#12291f', '#1d4334'),
    hats(true, '#c98d10', '#e8a91c'),
  ].join('')
}

// None stands higher than the end line. The strip and the message box cover the
// middle, so nobody is drawn there. The app blurs what is behind the strip, which
// smears bright shapes, so the gold hats stay above it or to either side.
const BACK_ROW: Fan[] = [
  [52, 802, 23], [122, 797, 23, true], [194, 803, 23], [262, 798, 23],
  [330, 797, 23, true], [397, 801, 23], [462, 798, 23],
  [1282, 800, 22], [1346, 797, 22],
  [1412, 801, 22], [1476, 797, 22, true], [1538, 802, 22], [1600, 798, 22],
]
const FRONT_ROW: Fan[] = [
  [40, 890, 39, true], [142, 893, 39], [243, 888, 40], [344, 886, 41], [448, 890, 39],
  [1300, 893, 38],
  [1404, 890, 38], [1504, 886, 39, true], [1602, 892, 38],
]

const stop = (at: number, color: string, opacity = 1) =>
  `<stop offset="${at}" stop-color="${color}"${opacity === 1 ? '' : ` stop-opacity="${opacity}"`}/>`

/** Two colors, mixed. */
function mix(from: string, to: string, at: number): string {
  const part = (color: string, i: number) => parseInt(color.slice(1 + i * 2, 3 + i * 2), 16)

  return `#${[0, 1, 2].map(i => Math.round(part(from, i) + (part(to, i) - part(from, i)) * at).toString(16).padStart(2, '0')).join('')}`
}

/** A color that runs across the picture, the same on both sides of the middle. */
function sweep(id: string, reach: number, color: (fromMiddle: number) => string): string {
  const steps = [-1, -0.9, -0.8, -0.7, -0.6, -0.5, 0.5, 0.6, 0.7, 0.8, 0.9, 1]

  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${CAMERA.x - reach}" y1="0" x2="${CAMERA.x + reach}" y2="0">${steps
    .map(at => stop(Number(((at + 1) / 2).toFixed(2)), color(Math.abs(at) * reach)))
    .join('')}</linearGradient>`
}

/** Lit in the side gaps, and dim behind the words. */
const lit = (id: string, bright: string, dim: string) =>
  sweep(id, LIGHT.full, fromMiddle => mix(dim, bright, litAt(CAMERA.x + fromMiddle)))

type Lane = readonly [left: number, right: number]

/** Either side of the chat in the usual layout, clear of its words, cards and messages. */
const GAPS: readonly Lane[] = [[-90, 474], [1424, WIDTH + 90]]

/**
 * One depth of snow. The wind carries it `drift` to the right as it falls the
 * height of the picture, in `seconds`. A flake stays in its lane all the way down,
 * so no mask is needed. `motion.ts` has these numbers too.
 */
type Snow = {
  name: string
  seed: number
  sizes: readonly number[]
  /** Flakes of each size, for every 100 across. */
  thick: number
  /** The least room between two of them, so none pair up into a blob. */
  apart: number
  opacity: number
  drift: number
  seconds: number
  lanes: readonly Lane[]
}

const SNOW: readonly Snow[] = [
  { name: 'far', seed: 11, sizes: [2, 2.7], thick: 3.4, apart: 18, opacity: 0.4, drift: 60, seconds: 120, lanes: [[-60, WIDTH + 60]] },
  { name: 'mid', seed: 29, sizes: [3.8, 4.8], thick: 4.6, apart: 40, opacity: 0.66, drift: 75, seconds: 78, lanes: GAPS },
  { name: 'near', seed: 53, sizes: [6.6, 8.4], thick: 2.1, apart: 70, opacity: 0.88, drift: 90, seconds: 50, lanes: GAPS },
]

/** Where each flake of a layer rests, one list for each size. */
function scatter(layer: Snow): [x: number, y: number][][] {
  const next = random(layer.seed)
  const placed: [x: number, y: number][] = []
  /** Whether a flake keeps its distance from the rest of its layer, copies included. */
  const isClear = (x: number, y: number) =>
    placed.every(([otherX, otherY]) =>
      [-1, 0, 1].every(copy => Math.hypot(x - otherX - copy * layer.drift, y - otherY - copy * HEIGHT) > layer.apart),
    )

  return layer.sizes.map(() => {
    const flakes: [x: number, y: number][] = []
    for (const [left, right] of layer.lanes) {
      const room = right - left - layer.drift
      for (let i = 0; i < (layer.thick * (right - left)) / 100; i += 1) {
        // Where it would be at the top of the picture, then moved along its fall.
        let x = 0
        let y = 0
        for (let attempt = 0; attempt < 30; attempt += 1) {
          y = next() * HEIGHT
          x = left + next() * room + (layer.drift * y) / HEIGHT
          if (isClear(x, y)) {
            break
          }
        }
        placed.push([x, y])
        flakes.push([Math.round(x), Math.round(y)])
      }
    }

    return flakes
  })
}

const SNOWFALL = SNOW.map(layer => ({ ...layer, flakes: scatter(layer) }))

/** Every flake in the order it is drawn. `motion.ts` holds the same list, and the build checks that it does. */
const FLAKES = SNOWFALL.flatMap(({ flakes }) => flakes.flat())

// The falling snow is drawn over this picture by `motion.ts`, so the app can
// draw the stadium once and keep it. With Reduce Motion on nothing is drawn over
// it, so the flakes show here instead, at rest. An animation in this file would
// make the app draw all of it again on every frame.
const REST = '<style>.snow{display:none}@media (prefers-reduced-motion:reduce){.snow{display:inline}}</style>'

const resting = SNOWFALL.map(
  ({ sizes, opacity, flakes }) =>
    `<g class="snow" fill="none" stroke="#f7f9fb" stroke-opacity="${opacity}" stroke-linecap="round">${sizes
      .map((size, i) => `<path d="${flakes[i]?.map(([x, y]) => `M${x} ${y}h0`).join('')}" stroke-width="${size}"/>`)
      .join('')}</g>`,
)

const SHADE = '#040a07'

const DEFS = [
  '<defs>',
  `<radialGradient id="glow">${stop(0, GLOW, 0.42)}${stop(0.3, GLOW, 0.15)}${stop(0.65, GLOW, 0.035)}${stop(1, GLOW, 0)}</radialGradient>`,
  `<radialGradient id="halo">${stop(0, GLOW, 0.42)}${stop(0.5, GLOW, 0.14)}${stop(1, GLOW, 0)}</radialGradient>`,
  `<radialGradient id="pool">${stop(0, '#e9ffe9', 0.4)}${stop(0.5, '#e9ffe9', 0.16)}${stop(1, '#e9ffe9', 0)}</radialGradient>`,
  lit('turf', '#4ba56f', '#1c4f34'),
  lit('zone', '#2f784e', '#0f3022'),
  lit('chalk', '#f4f6f1', '#3d5d4c'),
  lit('upper', '#27523f', '#16332a'),
  lit('lower', '#1c4032', '#122b20'),
  lit('wall', '#4a7f68', '#1f4032'),
  lit('ground', '#1a3a2b', '#0c1e16'),
  sweep('gold', 600, fromMiddle => mix(SOFT_GOLD, GOLD, ease(Math.min(1, Math.max(0, fromMiddle - 445) / 95)))),
  // The crowd in front sinks into the dark, downward and toward the message box.
  `<linearGradient id="foot" x1="0" y1="0" x2="0" y2="1">${stop(0, '#040a07', 0)}${stop(0.2, '#040a07', 0.6)}${stop(0.4, '#040a07')}</linearGradient>`,
  `<linearGradient id="hush" gradientUnits="userSpaceOnUse" x1="400" y1="0" x2="1390" y2="0">${stop(0, '#040a07', 0)}${stop(0.05, '#040a07', 0.35)}${stop(0.125, '#040a07')}${stop(0.835, '#040a07')}${stop(0.93, '#040a07', 0.35)}${stop(1, '#040a07', 0)}</linearGradient>`,
  farTiles,
  // Behind the sidebar, which the app always leaves a quarter see-through.
  `<linearGradient id="shade" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="330" y2="0">${stop(0, SHADE, 0.32)}${stop(0.6, SHADE, 0.25)}${stop(0.9, SHADE, 0)}</linearGradient>`,
  `<clipPath id="field"><path d="${outline(TURF)}"/></clipPath>`,
  '</defs>',
].join('')

export const SCENE = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="xMidYMid slice">`,
  REST,
  DEFS,
  box(0, 0, WIDTH, HEIGHT, '#07130e'),
  // The masts first, so the stands hide their feet.
  bank(-1),
  bank(1),
  band(UPPER_FOOT, RIM, 'url(#upper)', '#16332a'),
  farCrowd('high', UPPER_FOOT, RIM),
  deck(UPPER_FOOT, RIM, { rows: 12, seat: 1.5, seed: 7 }),
  band(LOWER_TOP, UPPER_FOOT, '#0a1a13', '#0a1a13'),
  band(WALL_TOP, LOWER_TOP, 'url(#lower)', '#122b20'),
  farCrowd('low', WALL_TOP, LOWER_TOP),
  deck(WALL_TOP, LOWER_TOP, { rows: 16, seat: 1.22, seed: 19 }),
  seated(),
  band(WALL_FOOT, WALL_TOP, 'url(#wall)', '#1f4032'),
  scoreboard,
  // The ground between the wall and the field.
  shape([[-WALL_FOOT.out, NEAR], [WALL_FOOT.out, NEAR], [WALL_FOOT.out, WALL_FOOT.end], [-WALL_FOOT.out, WALL_FOOT.end]], 'url(#ground)'),
  shape(TURF, 'url(#turf)'),
  shape([[-FIELD.side, 0], [FIELD.side, 0], [FIELD.side, FIELD.endZone], [-FIELD.side, FIELD.endZone]], 'url(#zone)'),
  // Where each bank's light lands, held inside the field.
  '<g clip-path="url(#field)">',
  ...[400, CAMERA.x * 2 - 400].map(x => `<ellipse cx="${x}" cy="653" rx="165" ry="88" fill="url(#pool)"/>`),
  '</g>',
  lettering,
  yardNumbers,
  `<path d="${Array.from({ length: 11 }, (_, i) => across(FIELD.endZone + i * 10)).join('')}" stroke="url(#chalk)" stroke-width="2.5"/>`,
  `<path d="${outline(TURF)}" fill="none" stroke="url(#chalk)" stroke-width="3.5"/>`,
  uprights,
  box(0, 752, WIDTH, 248, 'url(#foot)'),
  fans(BACK_ROW, { coat: '#07130e', edge: '#152b21' }),
  fans(FRONT_ROW, { coat: '#040a07', edge: '#12251c' }),
  // Fades the last coats out under the message box, so no edge shows beside it.
  box(400, 850, 990, 150, 'url(#hush)'),
  box(0, 0, 300, HEIGHT, 'url(#shade)'),
  ...resting,
  '</svg>',
].join('')

// The right panel is `surface-1`,
// and the glass tint below brings the sidebar to the same color.
const { theme: colors } = makeColors({
  label: 'Packers',
  only: 'dark',
  dark: {
    gray: {
      anchors: {
        'surface-0': '#06110b',
        'surface-1': '#08150e',
        'surface-2': '#0d1c14',
        'surface-3': '#12231a',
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
    alt: 'A football field under the lights on a snowy night, seen from the end zone seats',
    glass: { tint: '#060f0a', blur: 0, opacity: 0.3 },
    motion: 'snow',
  },
  strip: 'football',
}

/** What `motion.ts` keeps a copy of, as it can't import. The build stops if the two differ. */
export const MOTION_TABLE = FLAKES
