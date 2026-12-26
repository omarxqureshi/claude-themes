import { abs, buffer, cos, dt, exp, first, floor, fract, max, min, mix, mod, picture, PI, shader, shapes, sin, size, smoothstep, table, values, vec2, vec4 } from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// Everything that moves in Galaxy: sparkles that brighten, dust that flickers, stars whose glow breathes,
// a glint that crosses one or two, a shimmer along the arc under the cameo and its sparkles, shooting
// stars, and now and then a paper pinwheel. Space, the stars and the cameo are the still Svg under this, which the app draws once and keeps.
//
// Each is a small box around what it draws, and is hidden while it has nothing to show.
// Places are in the picture's own units, 1600 by 1000 with y down, so they match `scene.ts`.

/**
 * `awake` is 1 while things move, 0 to hold them where they are. Held, the app stops drawing.
 * `lit` goes to 1 for a moment when Claude finishes, and every sparkle brightens once.
 */
const { awake, lit } = values({ awake: [0, 1], lit: [0, 1] })

/** Changes a second, for all but the shooting stars. The app draws at least 30 times a second, and every other one is the same. */
const MOVES = 15
/** Every wait here fits evenly in this many seconds, so starting over doesn't show. */
const ROUND = 23400
/** Seconds a sparkle takes to brighten and fade. */
const FLASH = 2.4
/** Seconds they all take to, once Claude has finished. */
const SHOW = 4

/** How long things have been moving, which stands still while they do. Then how long the finish has been showing, or 0. */
const clock: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, () => {
  const before = first ? vec4(0, 0, 0, 0) : clock.at(vec2(0, 0))
  const passed = dt * awake
  const shown = lit > 0.5 || before.y > 0 ? min(before.y + passed, SHOW) : 0

  return vec4(mod(before.x + passed, ROUND), shown >= SHOW && lit < 0.5 ? 0 : shown, 0, 1)
})
const seconds = () => floor(clock.at(vec2(0, 0)).x * MOVES) / MOVES

/** The picture fills the window and is cut off at the sides or the top, as the Svg is. */
const zoom = () => max(size.x / 1600, size.y / 1000)
const toTarget = (x: number, y: number) => vec2(((x - 800) * zoom() * 2) / size.x, ((500 - y) * zoom() * 2) / size.y)
/** A corner of the box each shape is drawn in, -1 to 1 both ways. */
const across = (vertex: number) => mod(vertex, 2) * 2 - 1
const down = (vertex: number) => floor(vertex / 2) * 2 - 1

/** Two thin crossed rays over a small round glow, all gone by the edge of the box. */
const cross = (x: number, y: number) => {
  const rays = exp(-26 * abs(y) - 3.4 * abs(x)) + exp(-26 * abs(x) - 3.4 * abs(y))
  const edge = smoothstep(1, 0.6, abs(x)) * smoothstep(1, 0.6, abs(y))

  return min((rays * 0.8 + exp(-14 * (x * x + y * y)) * 0.5) * edge, 1)
}

// The paths of the shooting stars, from and to. The arc under the cameo. The sparkles:
// where, how far each reaches, and its tint. The stars: where, how big, and the number
// of the color, with the second it starts on in hundredths. From MOTION_TABLE in `scene.ts`.
// Filled in by the build.
const PLACES = table([
  [1590, 72, 1446, 246],
  [466, 66, 318, 262],
  [1440, 96, 1578, 372],
  [306, 268, 456, 420],
  [1592, 330, 1452, 560],
  [470, 420, 330, 640],
  [1438, 270, 1588, 452],
  [310, 84, 462, 236],
  [1494, 838, 64, 74],
  [432, 138, 12, 0],
  [326, 306, 7, 1],
  [402, 442, 8, 2],
  [316, 566, 9, 0],
  [450, 676, 9, 1],
  [336, 800, 12, 0],
  [462, 916, 8, 2],
  [322, 926, 8, 1],
  [1556, 134, 10, 1],
  [1444, 262, 9, 0],
  [1530, 442, 11, 0],
  [1450, 520, 7, 2],
  [1446, 610, 7, 1],
  [1586, 700, 8, 0],
  [1452, 948, 8, 1],
  [40, 150, 9, 0],
  [176, 170, 7, 2],
  [150, 330, 8, 1],
  [38, 420, 7, 0],
  [160, 640, 9, 0],
  [40, 740, 8, 2],
  [248, 880, 8, 1],
  [334, 196, 22, 0],
  [435, 326, 16, 1.009],
  [346, 454, 18, 2.018],
  [434, 586, 18, 3.027],
  [334, 716, 21, 6.036],
  [429, 850, 16, 4.015],
  [1467, 148, 17, 5.029],
  [1552, 272, 22, 4.044],
  [1464, 404, 16, 3.044],
  [1550, 530, 19, 0.06],
  [1474, 666, 20, 1.03],
  [96, 196, 18, 3.049],
  [214, 346, 16, 4.07],
  [80, 520, 21, 1.062],
  [202, 676, 16, 0.012],
  [96, 852, 19, 2.007],
  [1436, 870, 5, 0],
  [1467, 905, 7, 0],
  [1514, 908, 5, 0],
  [1552, 870, 7, 0],
])
const PATHS = 8
const ARC = PATHS
const SPARKLES = 22
const FIRST_SPARKLE = ARC + 1
const STARS = 16
const FIRST_STAR = FIRST_SPARKLE + SPARKLES
const FIRST_ARC_SPARKLE = FIRST_STAR + STARS
/** The stars beside the words come first. The rest are under the sidebar. */
const BESIDE = 11
const TINTS = table([[0.72, 0.9, 1], [1, 0.92, 0.72], [0.9, 0.8, 1]])
/** The middle color of each star, in the order of HUES in `scene.ts`. */
const HUES = table([[1, 0.89, 0.48], [0.49, 0.85, 1], [1, 0.55, 0.81], [0.71, 0.57, 1], [0.42, 0.9, 0.64], [1, 0.67, 0.44], [0.96, 0.95, 1]])
/** Seconds from one flash of a sparkle to the next. */
const WAITS = table([18, 24, 20, 30, 25])
/** Seconds a star takes to breathe in and out. No two neighbors share one. */
const BREATHS = table([4.5, 6, 7.8, 5.2, 7.2])

const breathe = shapes(
  { count: 4, instances: STARS, cover: 0.09, draw: 'strip' },
  (vertex, i) => {
    const star = PLACES.at(FIRST_STAR + i)
    // Those that share a time start a third of it apart, so they never all glow together.
    const turn = (seconds() + fract(star.w) * 100) / BREATHS.at(mod(i, 5))
    const reach = star.z * 2.4

    return {
      at: toTarget(star.x + across(vertex) * reach, star.y + down(vertex) * reach),
      a: vec4(across(vertex), down(vertex), 0.5 - 0.5 * cos(fract(turn) * 2 * PI), star.w),
    }
  },
  spot => {
    const from = spot.a.x * spot.a.x + spot.a.y * spot.a.y
    const alpha = exp(-3.6 * from) * smoothstep(1, 0.55, from) * spot.a.z * 0.42
    const hue = HUES.at(floor(spot.a.w + 0.05))

    return vec4(mix(hue.x, 1, 0.25) * alpha, mix(hue.y, 1, 0.25) * alpha, mix(hue.z, 1, 0.25) * alpha, alpha)
  },
)

const twinkle = shapes(
  { count: 4, instances: SPARKLES, cover: 0.02, draw: 'strip' },
  (vertex, i) => {
    const one = PLACES.at(FIRST_SPARKLE + i)
    // Spread out, so only a few are ever bright together.
    const since = mod(seconds() + i * 7.3, WAITS.at(mod(i, 5)))
    const alone = smoothstep(0, FLASH * 0.4, since) * smoothstep(FLASH, FLASH * 0.4, since)
    const late = floor(clock.at(vec2(0, 0)).y * MOVES) / MOVES - mod(i * 0.37, 1.4)
    const together = smoothstep(0, 0.8, late) * smoothstep(2.5, 1, late)
    const bright = max(alone, together)
    const reach = one.z * 2.4

    return {
      at: toTarget(one.x + across(vertex) * reach, one.y + down(vertex) * reach),
      a: vec4(across(vertex), down(vertex), bright, one.w),
      hide: bright < 0.01,
    }
  },
  spot => {
    const alpha = cross(spot.a.x, spot.a.y) * spot.a.z
    const tint = TINTS.at(floor(spot.a.w + 0.5))

    return vec4(tint.x * alpha, tint.y * alpha, tint.z * alpha, alpha)
  },
)

// Some of the dust in the still picture, beside the words: where, and how far the
// light around each reaches. If the dust there moves, these are only a few more stars.
const DUST = table([
  [311, 237, 7], [429, 808, 6], [374, 169, 6], [395, 728, 6], [389, 244, 6], [404, 768, 6], [1440, 506, 7], [1589, 75, 6],
  [1466, 215, 7], [1570, 373, 7], [1550, 565, 6], [1468, 62, 7], [1582, 465, 6], [1511, 119, 7], [1523, 174, 6],
])
const SPECKLED = 15
/** Seconds one takes to brighten and fade. */
const FLICKERS = table([4, 5, 6, 4.5, 6.5])

const flicker = shapes(
  { count: 4, instances: SPECKLED, cover: 0.01, draw: 'strip' },
  (vertex, i) => {
    const one = DUST.at(i)
    // Out of step the same way as the stars.
    const turn = seconds() / FLICKERS.at(mod(i, 5)) + (i * 4) / 15
    const wave = 0.5 - 0.5 * cos(fract(turn) * 2 * PI)

    return {
      at: toTarget(one.x + across(vertex) * one.z, one.y + down(vertex) * one.z),
      a: vec4(across(vertex), down(vertex), wave * wave, 0),
      hide: wave < 0.05,
    }
  },
  spot => {
    const from = spot.a.x * spot.a.x + spot.a.y * spot.a.y
    const alpha = min(exp(-22 * from) + exp(-5 * from) * 0.22, 1) * smoothstep(1, 0.6, from) * spot.a.z

    return vec4(alpha * 0.88, alpha * 0.94, alpha, alpha)
  },
)

/** A glint has its own stretch of this many seconds, and sets off up to SOON into it. So they are 2 to 3.2 apart. */
const GLINT = 2.6
const SOON = 0.6
/** Seconds it takes to cross its star, and how long after it a second one follows on another. */
const CROSSING = 1.2
const SECOND = 0.5

// On another star each time, and every other time on two.
const glint = shapes(
  { count: 4, instances: 2, cover: 0.01, draw: 'strip' },
  (vertex, i) => {
    const now = seconds()
    const turn = floor(now / GLINT)
    const few = mod(turn, 97)
    const way = (now - turn * GLINT - SOON * fract(few * few * 0.618034) - i * SECOND) / CROSSING
    const star = PLACES.at(FIRST_STAR + mod(turn * 5 + 2 + i * 4, BESIDE))
    const reach = star.z * 2.1

    return {
      at: toTarget(star.x + mix(-0.55, 0.55, way) * star.z + across(vertex) * reach, star.y + mix(-0.4, 0.2, way) * star.z + down(vertex) * reach),
      a: vec4(across(vertex), down(vertex), smoothstep(0, 0.45, way) * smoothstep(1, 0.55, way), 0),
      hide: way <= 0 || way >= 1 || (i > 0 && mod(turn, 2) > 0.5),
    }
  },
  spot => {
    const x = abs(spot.a.x)
    const y = abs(spot.a.y)
    // Sharper than a sparkle: four long thin points and a small bright heart.
    const rays = exp(-44 * y - 2.6 * x) + exp(-44 * x - 2.6 * y)
    const heart = exp(-60 * (x * x + y * y))
    const alpha = min((rays * 0.9 + heart) * smoothstep(1, 0.55, x) * smoothstep(1, 0.55, y), 1) * spot.a.z

    return vec4(alpha, alpha, alpha * 0.94, alpha)
  },
)

/** A shooting star has its own stretch of this many seconds, and sets off up to LATE into it. So they are 3 to 6 apart. */
const STRETCH = 4.5
const LATE = 1.5
/** Seconds it takes to cross, and how long its tail grows. */
const FALL = 1
const TAIL = 118

// There is never more than one at a time, so one shape draws them all.
const shooting = shapes(
  { count: 4, instances: 1, cover: 0.01, draw: 'strip' },
  vertex => {
    // Fast enough that it moves on every drawing, unlike the rest.
    const now = clock.at(vec2(0, 0)).x
    const turn = floor(now / STRETCH)
    const few = mod(turn, 97)
    const way = (now - turn * STRETCH - 0.5 - LATE * fract(few * few * 0.618034)) / FALL
    // Every path is used once before any comes again.
    const path = PLACES.at(mod(turn * 3, PATHS))
    // A little higher or lower each time, so the same path doesn't look the same.
    const lift = (fract(few * 0.754878) - 0.5) * 40
    const long = ((path.z - path.x) * (path.z - path.x) + (path.w - path.y) * (path.w - path.y)) ** 0.5
    const x = (path.z - path.x) / long
    const y = (path.w - path.y) / long
    // The tail never reaches back past where it set off.
    const tail = min(TAIL, max(way * long, 1))
    const along = across(vertex) > 0 ? 7 : -tail
    const aside = down(vertex) * 7

    return {
      at: toTarget(mix(path.x, path.z, way) + x * along - y * aside, mix(path.y, path.w, way) + lift + y * along + x * aside),
      a: vec4(along, aside, tail, smoothstep(0, 0.18, way) * smoothstep(1, 0.7, way)),
      hide: way <= 0 || way >= 1,
    }
  },
  spot => {
    const { x, y } = spot.a
    const part = smoothstep(-spot.a.z, 0, x)
    const line = part * part * smoothstep(1.5, 0, x) * exp((-y * y) / (0.35 + 0.9 * part))
    const head = exp(-(x * x + y * y) / 5)
    const alpha = min(line * 0.75 + head, 1) * spot.a.w * 0.9

    return vec4(mix(0.7, 1, part) * alpha, mix(0.84, 1, part) * alpha, alpha, alpha)
  },
)

// Where the paper pinwheels drift, from and to. They bow out sideways on the way, and
// stay beside the words, above the cameo.
const DRIFTS = table([
  [1462, 84, 1560, 384], [452, 120, 336, 390], [1566, 300, 1464, 600], [332, 330, 440, 640],
  [1470, 330, 1562, 626], [330, 96, 446, 372], [1564, 90, 1470, 350],
])
const ROUTES = 7
/** The two sides of the paper, a pair for each: tomato, lagoon, plum, moss, apricot and denim, each with a pale back. */
const PAPERS = table([[0.93, 0.36, 0.3], [0.12, 0.66, 0.68], [0.66, 0.34, 0.72], [0.5, 0.7, 0.3], [0.98, 0.62, 0.36], [0.32, 0.47, 0.86]])
const PAIRS = 6
/** A pinwheel has its own stretch of this many seconds, and sets off up to LINGER into it. So they are 7.5 to 12.5 apart. */
const BREEZE = 10
const LINGER = 2.5
/** Seconds it drifts for, how far its blades reach, and how long the thread behind it is. */
const DRIFT = 4.5
const BLADE = 6.4
const THREAD = 38

// Never more than one at a time, so one shape draws them all.
const pinwheel = shapes(
  { count: 4, instances: 1, cover: 0.01, draw: 'strip' },
  vertex => {
    const now = clock.at(vec2(0, 0)).x
    const turn = floor(now / BREEZE)
    const few = mod(turn, 89)
    const way = (now - turn * BREEZE - 0.5 - LINGER * fract(few * few * 0.618034)) / DRIFT
    const path = DRIFTS.at(mod(turn * 3, ROUTES))
    const wide = path.z - path.x
    const tall = path.w - path.y
    // It bows to one side and back, and points the way it is going.
    const bow = (mod(turn, 2) * 2 - 1) * 0.07
    const x = path.x + wide * way - tall * bow * 4 * way * (1 - way)
    const y = path.y + tall * way + wide * bow * 4 * way * (1 - way)
    const goX = wide - tall * bow * 4 * (1 - 2 * way)
    const goY = tall + wide * bow * 4 * (1 - 2 * way)
    const long = (goX * goX + goY * goY) ** 0.5
    const along = across(vertex) > 0 ? BLADE + 5 : -THREAD
    const aside = down(vertex) * (BLADE + 5)
    // Two thirds of a turn on the way over.
    const spin = way * 4.2

    return {
      at: toTarget(x + (goX * along - goY * aside) / long, y + (goY * along + goX * aside) / long),
      a: vec4(along, aside, cos(spin), sin(spin)),
      b: vec4(mod(turn, PAIRS), smoothstep(0, 0.14, way) * smoothstep(1, 0.86, way), 0, 0),
      hide: way <= 0 || way >= 1,
    }
  },
  spot => {
    const { x, y } = spot.a
    const turnedX = x * spot.a.z + y * spot.a.w
    const turnedY = y * spot.a.z - x * spot.a.w
    // Four blades, a quarter turn apart, so every point is looked up in the first one.
    const isWide = turnedX * turnedY > 0
    const u = isWide ? abs(turnedX) : abs(turnedY)
    const v = isWide ? abs(turnedY) : abs(turnedX)
    // A folded triangle, from the middle to a tip and to the corner of the paper.
    const blade = smoothstep(0, 0.7, v) * smoothstep(-0.2, 0.5, u - v) * smoothstep(-0.2, 0.6, BLADE - u - v * 0.7)
    // The fold turns up the pale back.
    const back = smoothstep(-0.25, 0.25, v - u * 0.5)
    const from = x * x + y * y
    const pin = smoothstep(1.5, 0.8, from)
    const glow = exp(-from / 26) * 0.2
    // Stitches, thinner and fainter further back.
    const part = smoothstep(-THREAD, -BLADE, x)
    const stitch = smoothstep(0.32, 0.42, abs(fract(x / 6) - 0.5)) * part * part * smoothstep(-BLADE + 1, -BLADE - 1, x) * exp((-y * y) / (0.2 + 0.5 * part)) * 0.6
    const paper = PAPERS.at(floor(spot.b.x + 0.5))
    const solid = max(blade, pin)
    const pale = max(back * 0.72, pin)
    const alpha = min(solid + (1 - solid) * (glow + stitch), 1) * spot.b.y
    const light = max(pale * solid, (1 - solid) * 0.45)

    return vec4(mix(paper.x, 1, light) * alpha, mix(paper.y, 0.97, light) * alpha, mix(paper.z, 0.9, light) * alpha, alpha)
  },
)

/** Specks of light along the arc, and how many seconds a wave of brightness takes to pass over them. */
const SPECKS = 11
const WAVE = 10

const shimmer = shapes(
  { count: 4, instances: SPECKS, cover: 0.01, draw: 'strip' },
  (vertex, i) => {
    const arc = PLACES.at(ARC)
    const turn = (0.96 - (i / (SPECKS - 1)) * 0.91) * PI
    const wave = 0.5 + 0.5 * cos(fract(seconds() / WAVE - i / SPECKS) * 2 * PI)

    return {
      at: toTarget(arc.x + arc.z * cos(turn) + across(vertex) * 7, arc.y + arc.w * sin(turn) + down(vertex) * 7),
      a: vec4(across(vertex), down(vertex), wave * wave * 0.55, i / (SPECKS - 1)),
    }
  },
  spot => {
    const from = spot.a.x * spot.a.x + spot.a.y * spot.a.y
    const alpha = exp(-5 * from) * smoothstep(1, 0.6, from) * spot.a.z

    // Gold on the left, cyan on the right.
    return vec4(mix(1, 0.6, spot.a.w) * alpha, mix(0.85, 0.88, spot.a.w) * alpha, mix(0.5, 1, spot.a.w) * alpha, alpha)
  },
)

/** Seconds each sparkle on the arc takes to brighten and fade. */
const SLOW = table([5.2, 7.8, 6.5, 6])

// Gentle, as it goes on all the time right beside the cameo.
const gleam = shapes(
  { count: 4, instances: 4, cover: 0.01, draw: 'strip' },
  (vertex, i) => {
    const one = PLACES.at(FIRST_ARC_SPARKLE + i)
    const wave = 0.5 - 0.5 * cos(fract(seconds() / SLOW.at(i) + i * 0.29) * 2 * PI)
    const reach = one.z * 2

    return {
      at: toTarget(one.x + across(vertex) * reach, one.y + down(vertex) * reach),
      a: vec4(across(vertex), down(vertex), wave * wave * 0.5, 0),
      hide: wave < 0.1,
    }
  },
  spot => {
    const alpha = cross(spot.a.x, spot.a.y) * spot.a.z

    return vec4(alpha, alpha * 0.93, alpha * 0.76, alpha)
  },
)

const clear = picture(() => vec4(0, 0, 0, 0))

export default shader({ fps: 30, passes: [clock, clear, flicker, breathe, twinkle, glint, shimmer, gleam, pinwheel, shooting] })
