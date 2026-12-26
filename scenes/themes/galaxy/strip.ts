import { n, safe, stop } from '../../hooks/drawing'
import { demoAt, followSteps, isFinished, isStopped, partDone, sayWords } from '../../hooks/named-steps'
import type { NamedSteps } from '../../hooks/named-steps'
import type { Strip } from '../../hooks/strip'
import { foldedStar, sparkle } from './star'
import { DROP_INS } from './drop-ins'
import { WORLD_DEFS, WORLDS, world } from './worlds'

// The Galaxy strip: six small paper worlds on a straight golden line. A gold star
// travels along it as the steps are finished, and each world it passes gets a crown.
// At the end it flies into the last world, which lights up gold. The socket it
// started from stays behind, unlit, to hold the other end of the line.
//
// It moves only while something has just changed, and then a drawing with no motion
// in it takes over. While Claude works on a step the star also glows a little
// brighter and back and the gems twinkle, in a few small changes a second. That
// stops when nobody is looking.

const WIDTH = 826
const HEIGHT = 56
/** The line runs along the middle, from the socket the star starts in to the last world. */
const LINE = HEIGHT / 2
/** How far in the socket is on the left, and the words on the right. */
const EDGE = 14
/** Where the first world is, and how far apart they are. There is as much room before the first as between the last and the words. */
const FIRST = 75
const APART = 123
const middleOf = (i: number) => FIRST + i * APART
const END = middleOf(WORLDS.length - 1)
/** The middle of the socket, where the star waits before any step is done. */
const REST = EDGE + 10
/** How far the star can go from the middle of a gap before the next world is in the way. */
const ROOM = 16
/** How far the glow behind a world reaches. Any further and the top of the strip would cut it off flat. */
const HALO = 23
/** How much bigger the last world is at the end, and how far its light reaches. */
const GRAND = 1.1
const AURA = HEIGHT / 2
/** How bright it stays where something failed, and how bright a world is before its turn. */
const DIM = 0.45
const AHEAD = 0.68
const CARD = '#0a1022'
/** The gems in the gaps, one to each: a light side and a dark one. */
const GEMS = [['#8cc4ff', '#3f78e0'], ['#ff9a9a', '#d8405a'], ['#92f0ae', '#2fa862'], ['#ffe08a', '#dc9a28'], ['#d4b0ff', '#8a55d8']] as const

/** Roughly how much room a shape takes up, if it is drawn in straight lines from one point to the next, as traced art is. */
function roomOf(path: string): number {
  return path.split('M').slice(1).reduce((all, part) => {
    const [x = 0, y = 0, ...steps] = (part.match(/-?[\d.]+/g) ?? []).map(Number)
    let [atX, atY, sum] = [x, y, 0]
    for (let i = 0; i + 1 < steps.length; i += 2) {
      const [toX, toY] = [atX + (steps[i] ?? 0), atY + (steps[i + 1] ?? 0)]
      sum += atX * toY - toX * atY
      atX = toX
      atY = toY
    }

    return all + Math.abs(sum + atX * y - x * atY) / 2
  }, 0)
}

/** The main hue of your own art, as a light color to glow in. Nothing if it has no plain colors to go by. */
export function hueOf(body: string): string | undefined {
  const around = Array.from({ length: 12 }, () => 0)
  for (const [shape, color = ''] of body.matchAll(/<path fill="#(\w{6})"[^>]*>/g)) {
    const [r = 0, g = 0, b = 0] = [0, 2, 4].map(at => parseInt(color.slice(at, at + 2), 16))
    const [most, span] = [Math.max(r, g, b), Math.max(r, g, b) - Math.min(r, g, b)]
    if (span > 0) {
      const hue = (most === r ? (g - b) / span + 6 : most === g ? (b - r) / span + 2 : (r - g) / span + 4) % 6
      const at = Math.floor(hue * 2)
      around[at] = (around[at] ?? 0) + span * (/ d="[^a-km-yA-LN-Z]*"/.test(shape) ? roomOf(/ d="([^"]*)"/.exec(shape)?.[1] ?? '') : 1)
    }
  }
  // Two hues side by side count as one, so shades of green aren't outvoted by a patch of brown. The glow is between them.
  const pairs = around.map((one, i) => one + (around[(i + 1) % 12] ?? 0))
  const best = pairs.indexOf(Math.max(...pairs))
  const [here = 0, both = 0] = [around[best], pairs[best]]
  const hue = (best + 0.5 + (both === 0 ? 0 : 1 - here / both)) / 2
  // Full strength at the top, and pale enough to be light and not paint.
  const part = (shift: number) => Math.round(255 - 165 * Math.min(1, Math.max(0, 2 - Math.abs(((hue + shift) % 6) - 3))))

  return both === 0 ? undefined : `#${[part(0), part(4), part(2)].map(value => value.toString(16).padStart(2, '0')).join('')}`
}
/** What each world glows in: its own color, or that of your art in its place. */
const GLOWS = WORLDS.map((one, i) => hueOf(DROP_INS[`planets/${i + 1}`]?.body ?? '') ?? one.glow)

/** How long each change moves for, in milliseconds. */
export const TRAVEL_MS = 1000
export const FINISH_MS = 2800
export const FAIL_MS = 700

const follow = followSteps({ step: TRAVEL_MS, finish: FINISH_MS, fail: FAIL_MS })

/** How many worlds are behind this part of the way, from 0 to 1. The little extra is for thirds, which don't add up exactly. */
const passed = (part: number) => Math.floor(part * WORLDS.length + 1e-6)

/**
 * Where the star is. However many steps there are, it stops in the gaps and never
 * on top of a world, and each step still moves it on. The end is inside the last one.
 */
function starX(part: number): number {
  const count = passed(part)

  return count === WORLDS.length ? END : (count === 0 ? REST : middleOf(count - 0.5)) + Math.max(0, part * WORLDS.length - count) * ROOM
}

/** Whether there is a step in hand, which the star glows for. */
const hasStep = (now: NamedSteps) => !isStopped(now) && now.steps.some(step => step.status === 'in_progress')

/** How it is going in a word, and which step that is. The step's own name is in `describe`. */
function label(now: NamedSteps, isWorking: boolean): [title: string, note: string] {
  const count = now.steps.length
  const inHand = now.steps.findIndex(step => step.status === 'in_progress')
  const next = now.steps.findIndex(step => step.status !== 'completed')
  const step = (inHand === -1 ? next : inHand) + 1 || count
  const title = isStopped(now) ? 'Failed' : isFinished(now) ? 'All done' : isWorking ? 'Working' : 'Ready'

  return [title, count === 0 ? '' : `Step ${step} of ${count}`]
}

const { outline, shade } = foldedStar(9)
/** The sparkles around the last world at the end: how far across and down from its middle, and how far their points reach. */
const RAYS = [[-18, -17, 4.2], [20, -19, 3.4], [27, 1, 3], [19, 17, 4.2], [-20, 16, 3.2]] as const
const CROWN = 'M-5.6 3.6L-6 -2.4L-2.8 0.2L0 -4L2.8 0.2L6 -2.4L5.6 3.6Z'

function draw(now: NamedSteps, { isWorking, isResting }: { isWorking: boolean; isResting: boolean }): string {
  const { failedAt } = now
  const isMoving = now.isMoving === true
  const isDim = isStopped(now)
  const isDone = isFinished(now) && !isDim
  const at = partDone(now)
  const x = starX(at)
  const before = starX(now.from)
  const done = passed(at)
  // The last world is lit, and the star is in it.
  const isGrand = done === WORLDS.length
  // With nothing to do yet the socket is empty. The star lights up in it as Claude starts.
  const isUnlit = now.steps.length === 0 && !isWorking && failedAt === undefined && !isDim
  const isTravelling = isMoving && !isDim && now.from !== at
  const isGlowing = isWorking && !isResting && !isMoving && hasStep(now)
  const [title, note] = label(now, isWorking)

  const style = [
    isTravelling ? `.star{animation:travel ${TRAVEL_MS}ms ease-in-out both${isGrand ? `,merge ${TRAVEL_MS}ms linear both` : ''}}@keyframes travel{from{transform:translateX(${n(before - x)}px)}}` : '',
    isTravelling && isGrand ? '@keyframes merge{0%,84%{opacity:1}to{opacity:0}}' : '',
    // The line grows with the star, from its own left end.
    isTravelling && at > 0
      ? `.behind{transform-origin:${REST}px 0;animation:grow ${TRAVEL_MS}ms ease-in-out both}@keyframes grow{from{transform:scaleX(${((before - REST) / (x - REST)).toFixed(3)})}}.new{animation:land ${TRAVEL_MS}ms ease-out both}@keyframes land{0%,55%{opacity:0}}`
      : '',
    isMoving && isDim ? `.lights{animation:dim ${FAIL_MS}ms ease-out both}@keyframes dim{from{opacity:1}}` : '',
    // Past a failure, the lights come back up as the star moves on.
    isTravelling && now.from === failedAt ? `.lights{animation:rise ${TRAVEL_MS}ms ease-out both}@keyframes rise{from{opacity:${DIM}}}` : '',
    // Once the star arrives, light blooms out of the last world, which swells a little, and both settle to where they stay.
    isMoving && isDone
      ? `.burst{animation:burst ${FINISH_MS}ms ease-in-out both}@keyframes burst{0%,32%{opacity:0}48%{opacity:1}}.bloom{animation:bloom ${FINISH_MS}ms ease-out both}@keyframes bloom{0%,32%{opacity:0;transform:scale(0.4)}44%,60%{opacity:1;transform:none}}.grand{animation:grand ${FINISH_MS}ms ease-in-out both}@keyframes grand{0%,32%{transform:scale(${n(1 / GRAND)})}46%{transform:scale(1.08)}60%{transform:scale(1)}}`
      : '',
    // In steps, so it is drawn again only a few times a second.
    isGlowing
      ? '.glow{animation:glow 1.6s steps(8) infinite alternate}@keyframes glow{from{opacity:0.55}to{opacity:1}}.paper{animation:paper 1.6s steps(8) infinite alternate}@keyframes paper{to{transform:scale(1.1)}}.gem{animation:gem 1.6s steps(4) infinite alternate}.late{animation-delay:-1.6s}@keyframes gem{to{opacity:0.45}}'
      : '',
  ].join('')

  const worlds = WORLDS.map((one, i) => {
    const middle = middleOf(i)
    const state = i < done ? 'done' : i === done && now.steps.length > 0 ? 'active' : 'ahead'
    const isLit = isGrand && i === WORLDS.length - 1

    return [
      `<g class="world ${state}"${state === 'ahead' ? ` opacity="${AHEAD}"` : ''}>`,
      isLit
        ? `<g transform="translate(${n(middle)} ${LINE}) scale(${GRAND})"><circle class="bloom" r="${n(AURA / GRAND)}" fill="url(#stardust-aura)" opacity="0.85"/><g class="grand">${world(i, 0, 0)}</g></g><path class="burst" d="${RAYS.map(([dx, dy, radius]) => sparkle(middle + dx, LINE + dy, radius)).join('')}" fill="#fff0b8"/></g>`
        : `<circle cx="${n(middle)}" cy="${LINE}" r="${HALO}" fill="url(#stardust-halo${i})"/>${world(i, middle, LINE)}</g>`,
    ].join('')
  }).join('')
  // The crown of a world the star is only now passing waits for it.
  const crowns = WORLDS.slice(0, done)
    .map((_, i) => `<g class="crown${isTravelling && i >= passed(now.from) ? ' new' : ''}"><path transform="translate(${n(middleOf(i))} ${LINE + 23.6})" d="${CROWN}"/></g>`)
    .join('')
  const gems = GEMS.map(([light, dark], i) => {
    const middle = middleOf(i + 0.5)

    // The star takes the place of the one in its gap.
    return i + 1 === done
      ? ''
      : `<g class="gem${i % 2 === 0 ? '' : ' late'}"><path d="M${middle} ${LINE - 4.4}L${middle + 3.4} ${LINE}L${middle} ${LINE + 4.4}L${middle - 3.4} ${LINE}Z" fill="${light}"/><path d="M${middle} ${LINE - 4.4}L${middle + 3.4} ${LINE}L${middle} ${LINE + 4.4}Z" fill="${dark}"/></g>`
  }).join('')
  const failX = starX(failedAt ?? 0)
  // Around the star, or around the whole of the last world.
  const ring = passed(failedAt ?? 0) === WORLDS.length ? 22 : 14

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">`,
    style === '' ? '' : `<style>${style}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`,
    '<defs>',
    // Named after the strip, as every theme's ids need to differ.
    `<radialGradient id="stardust-gold">${stop(0, '#ffdc7a', 0.9)}${stop(0.35, '#ffb53c', 0.42)}${stop(0.7, '#ff9340', 0.1)}${stop(1, '#ff9340', 0)}</radialGradient>`,
    isGrand ? `<radialGradient id="stardust-aura">${stop(0, '#ffe9a0', 0.95)}${stop(0.45, '#ffc93f', 0.6)}${stop(0.74, '#ffa52e', 0.2)}${stop(1, '#ff9a2e', 0)}</radialGradient>` : '',
    `<radialGradient id="stardust-paper" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="10">${stop(0, '#fff6cc')}${stop(1, '#ffc93c')}</radialGradient>`,
    `<linearGradient id="stardust-tail" gradientUnits="userSpaceOnUse" x1="-24" y1="0" x2="0" y2="0">${stop(0, '#ffc93c', 0)}${stop(1, '#fff0c4', 0.9)}</linearGradient>`,
    // The last one has a light of its own at the end.
    ...WORLDS.slice(0, isGrand ? -1 : undefined).map((_, i) => `<radialGradient id="stardust-halo${i}">${stop(0.3, GLOWS[i] ?? '', 0.4)}${stop(0.7, GLOWS[i] ?? '', 0.15)}${stop(1, GLOWS[i] ?? '', 0)}</radialGradient>`),
    WORLD_DEFS,
    '</defs>',
    `<path class="track" d="M${REST} ${LINE}H${END}" stroke="#94afd2" stroke-opacity="0.22" stroke-width="2.4" stroke-linecap="round"/>`,
    `<g class="lights"${isDim ? ` opacity="${DIM}"` : ''}>`,
    at === 0
      ? ''
      : `<g class="behind" stroke="#f5cb5c" stroke-linecap="round">${[[9, 0.1], [5.5, 0.2], [2.2, 1]].map(([width, opacity]) => `<path d="M${REST} ${LINE}H${n(x)}" stroke-opacity="${opacity}" stroke-width="${width}"/>`).join('')}</g>`,
    // Solid, so that the line starts at its edge.
    `<path class="socket" transform="translate(${REST} ${LINE})" d="${outline}" fill="#1b2440" stroke="#a08a55" stroke-width="1.4" stroke-linejoin="round"/>`,
    gems,
    worlds,
    done === 0 ? '' : `<g fill="#ffd45e" stroke="#a86a12" stroke-width="0.7" stroke-linejoin="round">${crowns}</g>`,
    // Once it is in the last world there is no star to see, and while it flies there it fades at the end.
    ...(isUnlit || (isGrand && !isTravelling)
      ? []
      : [
          `<g class="star"${isGrand ? ' opacity="0"' : ''}><g transform="translate(${n(x)} ${LINE})">`,
          at === 0 ? '' : `<path class="tail" d="M-24 0Q-10 -1.6 0 -4.5V4.5Q-10 1.6 -24 0Z" fill="url(#stardust-tail)"/>${isGrand ? '' : `<path d="${sparkle(-15, -6, 2.6)}${sparkle(-19, 4.5, 2)}" fill="#ffe9a8"/>`}`,
          `<circle class="glow" r="19" fill="url(#stardust-gold)"${isGlowing ? '' : ' opacity="0.85"'}/>`,
          `<g class="paper"><path d="${outline}" fill="url(#stardust-paper)" stroke="url(#stardust-paper)" stroke-width="2" stroke-linejoin="round"/><path d="${shade}" fill="#c98512" fill-opacity="0.42"/></g></g></g>`,
        ]),
    '</g>',
    // Where something failed: a red ring, still, until your next message.
    failedAt === undefined ? '' : `<g class="failed" fill="none" stroke="#ff6b7b"><circle cx="${n(failX)}" cy="${LINE}" r="${ring}" stroke-width="2"/><circle cx="${n(failX)}" cy="${LINE}" r="${ring + 2}" stroke-opacity="0.25" stroke-width="5"/></g>`,
    '<g font-family="system-ui,sans-serif" text-anchor="end">',
    `<text x="${WIDTH - EDGE}" y="${note === '' ? 33 : 25}" fill="#f7f9ff" font-size="15" font-weight="600">${safe(title)}</text>`,
    note === '' ? '' : `<text x="${WIDTH - EDGE}" y="42" fill="${isDim ? '#ffb0bb' : '#b9c4dd'}" font-size="12">${note}</text>`,
    '</g></svg>',
  ].join('')
}

const stardust: Strip<NamedSteps> = {
  ...follow,
  // The glow of the star, so that it stops when the window isn't in front.
  blinks: hasStep,
  draw,
  describe: (now, isWorking) => sayWords(`${passed(partDone(now))} of ${WORLDS.length} worlds passed`, now, isWorking),
  card: { fill: CARD, edge: '#2b3b55' },
  height: 84,
  previews: {
    working: {
      shots: [
        { state: demoAt(0), ms: 1200 },
        ...[0, 1, 2].map(done => ({ state: follow.run(demoAt(done), { advance: true }), ms: 2200 })),
      ],
      text: 'Playing four made-up steps, with the star moving along and a crown for each world it passes.',
    },
    finished: {
      shots: [{ state: follow.run(demoAt(3), { advance: true }), ms: 5000 }],
      text: 'Playing the finish: the star flies into the last world, which lights up gold, and the sparkles outside brighten once.',
    },
    failed: {
      shots: [{ state: follow.fail(demoAt(2)), ms: 6000 }],
      text: 'Showing a failure. This one clears by itself. A real one stays until your next message.',
    },
  },
}

export default stardust
