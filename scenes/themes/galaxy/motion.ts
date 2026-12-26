import { abs, buffer, dt, exp, first, floor, max, min, mod, picture, shader, shapes, size, smoothstep, table, values, vec2, vec4 } from 'claude-code/shader'
import type { Buffer } from 'claude-code/shader'

// The few sparkles of Galaxy that brighten and fade, and nothing else. Space, the
// stars and the comet are the still Svg under this, which the app draws once and keeps.
//
// Places are in the picture's own units, 1600 by 1000 with y down, so they match `scene.ts`.

/**
 * `awake` is 1 while things move, 0 to hold them where they are. Held, the app stops drawing.
 * `lit` goes to 1 for a moment when Claude finishes, and every sparkle brightens once.
 */
const { awake, lit } = values({ awake: [0, 1], lit: [0, 1] })

/** Changes a second. The app draws at least 30 times a second, and every other one is the same. */
const MOVES = 15
/** Every sparkle's wait fits evenly in this many seconds, so starting over doesn't show. */
const HOUR = 3600
/** Seconds one takes to brighten and fade. */
const FLASH = 2.4
/** Seconds they all take to, once Claude has finished. */
const SHOW = 4

/** How long things have been moving, which stands still while they do. Then how long the finish has been showing, or 0. */
const clock: Buffer = buffer({ size: [1, 1], float: 32, filter: 'nearest' }, () => {
  const before = first ? vec4(0, 0, 0, 0) : clock.at(vec2(0, 0))
  const passed = dt * awake
  const shown = lit > 0.5 || before.y > 0 ? min(before.y + passed, SHOW) : 0

  return vec4(mod(before.x + passed, HOUR), shown >= SHOW && lit < 0.5 ? 0 : shown, 0, 1)
})

/** The picture fills the window and is cut off at the sides or the top, as the Svg is. */
const zoom = () => max(size.x / 1600, size.y / 1000)
const toTarget = (x: number, y: number) => vec2(((x - 800) * zoom() * 2) / size.x, ((500 - y) * zoom() * 2) / size.y)

// Where each sparkle is, how far it reaches and its tint. Copied from SPARKLES in
// `scene.ts`, and the build checks it.
const SPARKLES = table([
  [432, 138, 12, 0], [326, 306, 7, 1], [402, 442, 8, 2], [316, 566, 9, 0], [450, 676, 9, 1], [336, 800, 12, 0],
  [462, 916, 8, 2], [322, 926, 8, 1], [1556, 134, 10, 1], [1444, 262, 9, 0], [1530, 442, 11, 0], [1450, 520, 7, 2],
  [1580, 548, 7, 1], [1444, 800, 9, 0], [1490, 930, 8, 1], [40, 150, 9, 0], [176, 170, 7, 2], [150, 330, 8, 1],
  [38, 420, 7, 0], [160, 640, 9, 0], [40, 740, 8, 2], [248, 880, 8, 1],
])
const COUNT = 22
const TINTS = table([[0.72, 0.9, 1], [1, 0.92, 0.72], [0.9, 0.8, 1]])
/** Seconds from one flash to the next. */
const WAITS = table([18, 24, 20, 30, 25])

const twinkle = shapes(
  { count: 4, instances: COUNT, cover: 0.02, draw: 'strip' },
  (vertex, i) => {
    const one = SPARKLES.at(i)
    const now = clock.at(vec2(0, 0))
    const wait = WAITS.at(mod(i, 5))
    // Spread out, so only a few are ever bright together.
    const since = mod(floor(now.x * MOVES) / MOVES + i * 7.3, wait)
    const alone = smoothstep(0, FLASH * 0.4, since) * smoothstep(FLASH, FLASH * 0.4, since)
    const late = floor(now.y * MOVES) / MOVES - mod(i * 0.37, 1.4)
    const together = smoothstep(0, 0.8, late) * smoothstep(2.5, 1, late)
    const bright = max(alone, together)
    const reach = one.z * 2.4
    const across = mod(vertex, 2) * 2 - 1
    const down = floor(vertex / 2) * 2 - 1

    return {
      at: toTarget(one.x + across * reach, one.y + down * reach),
      a: vec4(across, down, bright, one.w),
      hide: bright < 0.01,
    }
  },
  spot => {
    const x = abs(spot.a.x)
    const y = abs(spot.a.y)
    // Two thin crossed rays over a small round glow, all gone by the edge of the box.
    const rays = exp(-26 * y - 3.4 * x) + exp(-26 * x - 3.4 * y)
    const round = exp(-14 * (x * x + y * y))
    const edge = smoothstep(1, 0.6, x) * smoothstep(1, 0.6, y)
    const alpha = min((rays * 0.8 + round * 0.5) * edge, 1) * spot.a.z
    const tint = TINTS.at(floor(spot.a.w + 0.5))

    return vec4(vec4(tint.x, tint.y, tint.z, 1) * alpha)
  },
)

const clear = picture(() => vec4(0, 0, 0, 0))

export default shader({ fps: 30, passes: [clock, clear, twinkle] })
