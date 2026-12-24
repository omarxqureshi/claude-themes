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
  vec4,
} from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// Everything that moves in Rainy City: rain, drops running down the glass, steam
// and the cat's tail. The room itself is the still Svg under this, which the app
// draws once and keeps.
//
// Places are in the picture's own units, 1600 by 1000 with y down, so they match
// `source/rainy-city.ts`.

/** 1 while things move, 0 to hold them where they are. Held, the app stops drawing. */
const { awake } = values({ awake: [0, 1] })

/** Changes a second. The app draws at least 30 times a second, and every other one is the same. */
const MOVES = 15
/** Every loop but the rain's fits evenly in this many seconds, so starting over doesn't show. */
const HOUR = 3600

const TOP = 92
const SILL = 797

/** How long things have been moving, which stands still while they do. */
const clock: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, () => {
  const before = first ? 0 : clock.at(vec2(0, 0)).x

  return vec4(mod(before + dt * awake, HOUR), 0, 0, 1)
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

export default shader({ fps: 30, passes: [clock, outside, clear, tail, rain, drops, steam] })
