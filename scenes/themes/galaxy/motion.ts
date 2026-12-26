import { abs, buffer, cos, dt, exp, first, floor, fract, max, min, mix, mod, picture, PI, shader, shapes, sin, size, smoothstep, table, values, vec2, vec4 } from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// Everything that moves in Galaxy: sparkles that brighten, stars whose glow breathes,
// a glint that crosses one or two, a shimmer along the arc under the cameo, and now and
// then a shooting star. Space, the stars and the cameo are the still Svg under this, which the app draws once and keeps.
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
  [1516, 838, 78, 74],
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
  [1467, 148, 17, 2.029],
  [1552, 272, 22, 4.044],
  [1464, 404, 16, 5.044],
  [1550, 530, 19, 1.06],
  [1474, 666, 20, 5.03],
  [96, 196, 18, 3.049],
  [214, 346, 16, 4.07],
  [80, 520, 21, 1.062],
  [202, 676, 16, 0.012],
  [96, 852, 19, 2.007],
])
const PATHS = 8
const ARC = PATHS
const SPARKLES = 22
const FIRST_SPARKLE = ARC + 1
const STARS = 16
const FIRST_STAR = FIRST_SPARKLE + SPARKLES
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

/** Seconds from one glint to the next, and how long it takes to cross its star. */
const GLINT = 4
const CROSSING = 1.3

// On another star each time, and every third time on two.
const glint = shapes(
  { count: 4, instances: 2, cover: 0.01, draw: 'strip' },
  (vertex, i) => {
    const now = seconds()
    const turn = floor(now / GLINT)
    const way = (now - turn * GLINT) / CROSSING
    const star = PLACES.at(FIRST_STAR + mod(turn * 5 + 2 + i * 4, BESIDE))
    const reach = star.z * 1.7

    return {
      at: toTarget(star.x + mix(-0.55, 0.55, way) * star.z + across(vertex) * reach, star.y + mix(-0.4, 0.2, way) * star.z + down(vertex) * reach),
      a: vec4(across(vertex), down(vertex), smoothstep(0, 0.45, way) * smoothstep(1, 0.55, way), 0),
      hide: way >= 1 || (i > 0 && mod(turn, 3) > 0.5),
    }
  },
  spot => {
    const alpha = cross(spot.a.x, spot.a.y) * spot.a.z

    return vec4(alpha, alpha, alpha * 0.94, alpha)
  },
)

/** A shooting star has its own stretch of this many seconds, and sets off up to LATE into it. So they are 8 to 18 apart. */
const STRETCH = 13
const LATE = 5
/** Seconds it takes to cross, and how long its tail grows. */
const FALL = 1.1
const TAIL = 118

const shooting = shapes(
  { count: 4, instances: 1, cover: 0.01, draw: 'strip' },
  vertex => {
    // Fast enough that it moves on every drawing, unlike the rest.
    const now = clock.at(vec2(0, 0)).x
    const turn = floor(now / STRETCH)
    const few = mod(turn, 97)
    const way = (now - turn * STRETCH - 2 - LATE * fract(few * few * 0.618034)) / FALL
    // Every path is used once before any comes again.
    const path = PLACES.at(mod(turn * 3, PATHS))
    const long = ((path.z - path.x) * (path.z - path.x) + (path.w - path.y) * (path.w - path.y)) ** 0.5
    const x = (path.z - path.x) / long
    const y = (path.w - path.y) / long
    // The tail never reaches back past where it set off.
    const tail = min(TAIL, max(way * long, 1))
    const along = across(vertex) > 0 ? 7 : -tail
    const aside = down(vertex) * 7

    return {
      at: toTarget(mix(path.x, path.z, way) + x * along - y * aside, mix(path.y, path.w, way) + y * along + x * aside),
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

const clear = picture(() => vec4(0, 0, 0, 0))

export default shader({ fps: 30, passes: [clock, clear, breathe, twinkle, glint, shimmer, shooting] })
