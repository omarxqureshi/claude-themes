import {
  abs,
  buffer,
  dt,
  exp,
  first,
  floor,
  fract,
  int,
  max,
  min,
  mix,
  mod,
  picture,
  PI,
  range,
  scene,
  shader,
  shapes,
  sin,
  size,
  smoothstep,
  step,
  table,
  unsigned,
  values,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// Everything that moves in Rainy City: rain, drops running down the glass, steam,
// the cat's tail, and a wave of extra lit windows that drifts over the city. The room itself is the still Svg under this, which the app
// draws once and keeps.
//
// Places are in the picture's own units, 1600 by 1000 with y down, so they match
// `source/rainy-city.ts`.

/**
 * `awake` is 1 while things move, 0 to hold them where they are. Held, the app stops drawing.
 * `lit` goes to 1 for a moment when Claude finishes, and the city lights up once.
 */
const { awake, lit } = values({ awake: [0, 1], lit: [0, 1] })

/** Changes a second. The app draws at least 30 times a second, and every other one is the same. */
const MOVES = 15
/** Every loop but the rain's fits evenly in this many seconds, so starting over doesn't show. */
const HOUR = 3600

const TOP = 92
const SILL = 797

/** Seconds the whole city takes to light up and settle, once Claude has finished. */
const SHOW = 6

/** How long things have been moving, which stands still while they do. Then how long the city has been lighting up, or 0. */
const clock: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, () => {
  const before = first ? vec4(0, 0, 0, 0) : clock.at(vec2(0, 0))
  const passed = dt * awake
  const shown = lit > 0.5 || before.y > 0 ? min(before.y + passed, SHOW) : 0

  return vec4(mod(before.x + passed, HOUR), shown >= SHOW && lit < 0.5 ? 0 : shown, 0, 1)
})
const ticks = () => floor(clock.at(vec2(0, 0)).x * MOVES)

/** The picture fills the window and is cut off at the sides or the top, as the Svg is. */
const zoom = () => max(size.x / 1600, size.y / 1000)
const toView = (point: number) => {
  const from = vec2((point - size / 2) / zoom())

  return vec2(800 + from.x, 500 - from.y)
}
const toTarget = (x: number, y: number) => vec2(((x - 800) * zoom() * 2) / size.x, ((500 - y) * zoom() * 2) / size.y)

const random = (a: number, b: number) => {
  const mixed = int(int(int(a) * 374761393) + int(int(b) * 668265263))
  const stirred = int(int(mixed ^ (mixed >>> 13)) * 1274126177)

  return unsigned(int(stirred ^ (stirred >>> 16))) / 4294967296
}

// The lamp and the cat, which the rain passes behind.
const LAMP = table([[337, 797], [338, 740], [342, 705], [350, 680], [362, 671], [375, 674], [388, 690], [400, 706], [452, 768], [452, 797]])
const CAT = table([[1466, 797], [1465, 710], [1450, 692], [1474, 646], [1490, 664], [1503, 645], [1512, 672], [1514, 703], [1533, 726], [1546, 756], [1552, 797]])

/** Where the rain shows: the glass, less the lamp and the cat. Worked out once for each window size. */
const outside = buffer({ scale: 1, once: true }, p => {
  const at = toView(p.point)
  const isBetween = (left: number, right: number) => step(left, at.x) * step(at.x, right)
  const glass = isBetween(36, 284) + isBetween(306, 452) + isBetween(474, 1425) + isBetween(1446, 1577)
  let isLamp = 0
  for (const i of range(0, 10)) {
    const a = LAMP.at(i)
    const b = LAMP.at(mod(i + 1, 10))
    if (a.y > at.y !== b.y > at.y && at.x < a.x + ((b.x - a.x) * (at.y - a.y)) / (b.y - a.y)) {
      isLamp = 1 - isLamp
    }
  }
  let isCat = 0
  for (const i of range(0, 11)) {
    const a = CAT.at(i)
    const b = CAT.at(mod(i + 1, 11))
    if (a.y > at.y !== b.y > at.y && at.x < a.x + ((b.x - a.x) * (at.y - a.y)) / (b.y - a.y)) {
      isCat = 1 - isCat
    }
  }

  return vec4(glass * step(TOP, at.y) * step(at.y, SILL) * (1 - isLamp) * (1 - isCat), 0, 0, 1)
})

/** A corner of the box each shape is drawn in, 0 to 1 both ways. */
const corner = (vertex: number) => vec2(mod(vertex, 2), floor(vertex / 2))

// Every building with windows, from the back to the front: its edges, its top and its
// first window. Copied from BUILDINGS in `source/rainy-city.ts`, and the build checks it.
const BUILDINGS = table([
  [716, 768, 456, 725], [1070, 1100, 505, 1076], [20, 96, 609, 29], [37, 76, 598, 46], [97, 155, 595, 106], [162, 213, 602, 168],
  [217, 261, 631, 224], [227, 249, 623, 236], [275, 331, 626, 283], [346, 403, 614, 355], [417, 458, 586, 427], [471, 554, 620, 479],
  [578, 643, 586, 586], [664, 720, 599, 672], [737, 781, 564, 744], [794, 875, 566, 801], [880, 961, 568, 887], [963, 1020, 552, 972],
  [975, 1005, 533, 984], [1037, 1105, 618, 1047], [1052, 1087, 607, 1059], [1124, 1205, 591, 1131], [1142, 1184, 577, 1148], [1211, 1275, 583, 1219],
  [1294, 1366, 628, 1301], [1382, 1420, 577, 1390], [1390, 1410, 561, 1398], [1429, 1510, 629, 1436], [1447, 1489, 620, 1453], [1530, 1606, 624, 1539],
  [1546, 1586, 615, 1555], [20, 97, 642, 26], [107, 197, 649, 115], [199, 271, 646, 208], [278, 366, 643, 285], [370, 441, 654, 378],
  [386, 423, 649, 392], [445, 516, 638, 453], [526, 595, 655, 533], [596, 675, 643, 603], [688, 767, 651, 695], [768, 822, 632, 778],
  [780, 808, 624, 787], [823, 910, 610, 829], [911, 971, 605, 919], [976, 1029, 622, 985], [988, 1015, 612, 994], [1031, 1090, 639, 1038],
  [1098, 1194, 619, 1104], [1205, 1288, 626, 1214], [1297, 1378, 623, 1305], [1315, 1357, 614, 1324], [1382, 1478, 643, 1388], [1403, 1453, 636, 1411],
  [1493, 1565, 633, 1502], [1509, 1546, 625, 1515], [1571, 1626, 641, 1581], [1452, 1572, 566, 1458], [1463, 1560, 462, 1470], [1473, 1550, 398, 1482],
  [1485, 1538, 352, 1494], [300, 408, 158, 312],
])
// How far apart the windows of each layer are, across and down, and how big.
const GRIDS = table([[8, 10, 3, 4], [9, 11, 4, 5], [10, 12, 5, 5], [8, 11, 4, 6], [15, 18, 9, 7]])
const SHORE = 690

/** How strongly anything new may show here: far less behind the words. */
const besideWords = (x: number) => 1 - smoothstep(444, 474, x) * smoothstep(1455, 1425, x)

/**
 * The city with more of its windows lit, on the same grid as the ones in the still
 * picture: warm ones, cool ones, and the light they lay on the water. Painted once
 * for each window size and kept. The wave only uncovers it.
 */
const awakeCity = buffer({ scale: 1, once: true }, p => {
  const at = toView(p.point)
  let warm = 0
  let cool = 0
  let isBuilding = 0
  let front = -1
  for (let i = 0; i < 62; i += 1) {
    const block = BUILDINGS.at(i)
    const layer = i < 2 ? 0 : i < 31 ? 1 : i < 57 ? 2 : i < 61 ? 3 : 4
    // A tier of the tall one ends where the wider one below it begins.
    const foot = i > 57 && i < 61 ? BUILDINGS.at(i - 1).z : SHORE
    // Windows it half covers fade out toward it, or they would show as bright slivers.
    if (layer > front) {
      const gap = max(max(block.x - at.x, at.x - block.y), block.z - at.y)
      warm = warm * smoothstep(0, 4, gap)
      cool = cool * smoothstep(0, 4, gap)
    }
    if (at.x > block.x && at.x < block.y && at.y > block.z && at.y < (layer > 3 ? 760 : foot)) {
      // Whatever is behind this building doesn't show.
      if (layer > front) {
        warm = 0
        cool = 0
        front = layer
      }
      isBuilding = 1
      const grid = GRIDS.at(layer)
      const column = floor((at.x - block.w + (grid.x - grid.z) / 2) / grid.x)
      const row = floor((at.y - block.z) / grid.y + 0.5)
      const line = block.z + row * grid.y
      const chance = random(i * 64 + column, row)
      if (column >= 0 && column < floor((block.y - block.x - 6) / grid.x) && row > 0 && line < foot - 4 && chance < 0.44) {
        const aside = abs(at.x - block.w - column * grid.x - grid.z / 2) - grid.z / 2
        const above = abs(at.y - line) - grid.w / 2
        // As soft at the edge as the still ones, with a little light around it.
        const pane = smoothstep(1, -0.8, aside) * smoothstep(1, -0.8, above)
        const halo = smoothstep((grid.x - grid.z) / 2, 0, aside) * smoothstep((grid.y - grid.w) / 2, 0, above)
        const light = (pane * 0.85 + halo * 0.15) * mix(0.55, 1, random(row, i * 64 + column))
        if (chance < 0.36) {
          warm = max(warm, light)
        } else {
          cool = max(cool, light)
        }
      }
    }
  }
  // Light on the water breaks into short level glints.
  const ripple = floor(at.y / 5)
  const along = at.x / 34 + random(ripple, 5) * 9
  const glint = smoothstep(0.5, 0.15, abs(fract(along) - 0.5)) * smoothstep(0.5, 0.2, abs(fract(at.y / 5) - 0.5)) * step(0.45, random(floor(along), ripple))
  const water = (1 - isBuilding) * smoothstep(SHORE - 1, SHORE + 8, at.y) * smoothstep(SILL, SHORE + 16, at.y) * mix(0.35, 1, glint)
  const shown = mix(0.3, 0.95, besideWords(at.x)) * outside.sample(p.uv).x

  return vec4(vec3(warm, cool, water) * shown, 1)
})

/** Seconds from one wave to the next, how many it takes to cross, and half the width of its soft band. */
const EVERY = 25
const CROSSING = 9
const HALF = 230
/** The first one comes this long after the scene starts. */
const FIRST = 5

/** Where the middle of the wave is. Between waves it waits past the right edge. */
const waveAt = () => {
  const since = mod(ticks() / MOVES + EVERY - FIRST, EVERY)

  return since < CROSSING ? mix(-HALF, 1600 + HALF, since / CROSSING) : 9999
}
/** Seconds since Claude finished, in the same steps as the rest, or 0. */
const finishedFor = () => floor(clock.at(vec2(0, 0)).y * MOVES) / MOVES

// The skyline with its water, then the tops of the near tower and the tall one, which stand higher.
const PARTS = table([[20, 1580, 440, 797], [300, 408, 158, 440], [1452, 1572, 326, 440]])

const wave = shapes(
  { count: 4, instances: 3, cover: 0.4, draw: 'strip' },
  (vertex, i) => {
    const part = PARTS.at(i)
    const middle = waveAt()
    const isAll = finishedFor() > 0
    // Only what the band is over is drawn, and between waves nothing is.
    const left = isAll ? part.x : max(part.x, middle - HALF)
    const right = isAll ? part.y : min(part.y, middle + HALF)
    const at = corner(vertex)
    const x = mix(left, right, at.x)

    return { at: toTarget(x, mix(part.z, part.w, at.y)), a: vec4(x, 0, 0, 0), hide: left >= right }
  },
  spot => {
    const x = spot.a.x
    const band = smoothstep(HALF, 0, abs(x - waveAt()))
    const since = finishedFor()
    // Finishing sweeps in from the left like the strip does, stays a moment and settles.
    const all = smoothstep(0, 0.3, (since / 1.6) * 1.3 - x / 1600) * smoothstep(SHOW, 2.6, since)
    const amount = max(band, all)
    const light = awakeCity.sample(spot.uv)
    const warm = light.x * amount
    const cool = light.y * amount
    const water = light.z * amount * 0.22

    return vec4(vec3(1, 0.79, 0.44) * warm + vec3(0.62, 0.77, 0.96) * cool + vec3(1, 0.72, 0.42) * water, warm + cool + water)
  },
)

// How many there are, where, how long, how wide and how bright. Behind the words
// both depths are fainter. The sides are three panes, taken as one strip of 525.
const DEPTHS = table([
  [9, 46, 1.1, 0.42],
  [9, 78, 1.7, 0.62],
  [15, 46, 1, 0.24],
  [10, 78, 1.5, 0.31],
])
const STREAKS = 43

const rain = shapes(
  { count: 4, instances: STREAKS, cover: 0.08, draw: 'strip' },
  (vertex, i) => {
    const depth = i < 9 ? 0 : i < 18 ? 1 : i < 33 ? 2 : 3
    const slot = i - (i < 9 ? 0 : i < 18 ? 9 : i < 33 ? 18 : 33)
    const look = DEPTHS.at(depth)
    const long = look.y * (0.8 + 0.4 * random(i, 1))
    // It falls less than its own length at each change, so it reads as falling and not as jumping.
    const fallen = ticks() * long * 0.7 + random(i, 2) * 2000
    const trip = SILL - TOP + long
    const y = TOP - long + mod(fallen, trip)
    // A new place each time down, one to a slot so they never bunch up.
    const across = (slot + random(i, 3 + floor(fallen / trip))) / look.x
    const side = across * 525
    const x = depth > 1 ? 474 + across * 951 : side < 248 ? 36 + side : side < 394 ? 58 + side : 1052 + side
    const at = corner(vertex)
    const half = look.z / 2 + 1.2

    return {
      at: toTarget(x + (0.5 - at.y) * long * 0.1 + (at.x * 2 - 1) * half, y + at.y * long),
      a: vec4((at.x * 2 - 1) * half, at.y, look.z / 2, look.w),
    }
  },
  spot => {
    const line = smoothstep(spot.a.z + 0.6, spot.a.z - 0.4, abs(spot.a.x))
    const ends = smoothstep(0, 0.36, spot.a.y) * smoothstep(1, 0.64, spot.a.y)
    const alpha = line * ends * spot.a.w * outside.sample(spot.uv).x

    return vec4(vec4(0.77, 0.86, 0.97, 1) * alpha)
  },
)

// Where each drop starts, how far it runs, how many seconds it takes and how bright it is.
const DROPS = table([
  [421, 150, 400, 30],
  [327, 290, 330, 24],
  [1561, 120, 430, 36],
  [1457, 330, 300, 25],
  [640, 330, 380, 40],
  [1180, 210, 420, 45],
])

const drops = shapes(
  { count: 4, instances: 6, cover: 0.04, draw: 'strip' },
  (vertex, i) => {
    const drop = DROPS.at(i)
    const way = fract(ticks() / MOVES / drop.w + random(i, 7))
    // It hangs, then slips, the way drops do.
    const run = way + 0.035 * sin(way * 6 * PI)
    const head = drop.y + run * drop.z
    const at = corner(vertex)
    const shown = smoothstep(0, 0.1, way) * smoothstep(1, 0.88, way)

    return {
      at: toTarget(drop.x + (at.x * 2 - 1) * 9, head - 120 + at.y * 128),
      a: vec4((at.x * 2 - 1) * 9, at.y * 128 - 120, head, shown * (i < 4 ? 1 : 0.4)),
      b: vec4(run * drop.z, 0, 0, 0),
    }
  },
  spot => {
    // The trail wanders a little, and stays where the drop left it.
    const y = spot.a.y
    const bend = 1.6 * sin((y + spot.a.z) * 0.045) - 1.6 * sin(spot.a.z * 0.045)
    const x = spot.a.x - bend * smoothstep(0, -20, y)
    const trail = smoothstep(1.4, 0.3, abs(x)) * smoothstep(-120, -30, y) * step(y, 0) * smoothstep(-spot.b.x, 12 - spot.b.x, y) * 0.26
    const bead = smoothstep(3.6, 2.5, length2(x, (y - 1) * 0.72))
    const glint = smoothstep(1.7, 0.6, length2(x + 0.7, (y + 0.8) * 0.8))
    const shown = spot.a.w * outside.sample(spot.uv).x
    const wet = vec4(vec4(0.66, 0.78, 0.92, 1) * trail)
    const dark = vec4(wet * (1 - bead) + vec4(0.04, 0.08, 0.16, 1) * bead)

    return vec4((dark * (1 - glint * 0.85) + vec4(0.84, 0.9, 0.98, 1) * glint * 0.85) * shown)
  },
)

function length2(x: number, y: number): number {
  return (x * x + y * y) ** 0.5
}

/** Seconds a puff takes to rise and be gone. */
const RISE = 7.2
const PUFFS = 4

// Soft by its own falloff, so nothing is blurred.
const steam = shapes(
  { count: 4, instances: PUFFS, cover: 0.02, draw: 'strip' },
  (vertex, i) => {
    const seconds = ticks() / MOVES
    const way = fract(seconds / RISE + i / PUFFS)
    const at = corner(vertex)
    const x = 1508 + 6 * sin(way * 5 + i * 1.7) * way
    const y = 852 - way * 88
    const wide = 10 + way * 13
    const tall = 18 + way * 15

    return {
      at: toTarget(x + (at.x * 2 - 1) * wide, y + (at.y * 2 - 1) * tall),
      a: vec4(at.x * 2 - 1, at.y * 2 - 1, smoothstep(0, 0.22, way) * smoothstep(1, 0.35, way) * mix(0.34, 0.2, way), 0),
    }
  },
  spot => {
    const from = spot.a.x * spot.a.x + spot.a.y * spot.a.y
    const alpha = spot.a.z * exp(-3.2 * from) * smoothstep(1, 0.6, from)

    return vec4(vec4(0.87, 0.91, 0.96, 1) * alpha)
  },
)

/** Seconds the tail takes to swing there and back. */
const SWING = 7.5

// The tail is in the still picture. This slides the picture sideways around it, more
// toward the tip. The desk behind it looks the same all the way along, so only the tail moves.
const tail = shapes(
  { count: 4, cover: 0.02, draw: 'strip' },
  vertex => {
    const at = corner(vertex)

    return { at: toTarget(1540 + at.x * 62, 800 + at.y * 64) }
  },
  spot => {
    const at = toView(spot.point)
    const down = smoothstep(800, 862, at.y)
    const turn = (ticks() / MOVES / SWING) * 2 * PI
    // The tip follows a little behind the rest.
    const slide = 6.5 * down * sin(turn - down * 0.9)
    // It fades out before the mug, which is just below and to the left.
    const near = smoothstep(1541, 1553, at.x) * smoothstep(1602, 1583, at.x) * smoothstep(864, 860, at.y)
    const from = scene.sample(vec2(spot.uv.x - (slide * near * zoom()) / size.x, spot.uv.y))

    return vec4(from.rgb, 1)
  },
)

const clear = picture(() => vec4(0, 0, 0, 0))

export default shader({ fps: 30, passes: [clock, outside, awakeCity, clear, wave, tail, rain, drops, steam] })
