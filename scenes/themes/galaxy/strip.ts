import { n, safe, stop } from '../../hooks/drawing'
import { demoAt, followSteps, isFinished, isStopped, partDone, sayWords } from '../../hooks/named-steps'
import type { NamedSteps } from '../../hooks/named-steps'
import type { Strip } from '../../hooks/strip'
import { foldedStar, sparkle } from './star'
import { WORLD_DEFS, WORLDS, world } from './worlds'

// The Galaxy strip: six small paper worlds on a straight golden line. A gold star
// travels along it as the steps are finished, and each world it passes gets a crown.
//
// It moves only while something has just changed, and then a drawing with no motion
// in it takes over. While Claude works on a step the star also glows a little
// brighter and back and the gems twinkle, in a few small changes a second. That
// stops when nobody is looking.

const WIDTH = 826
const HEIGHT = 56
/** The line: how far down it is, where it starts, and how far apart the worlds are. The words are to its right. */
const LINE = 23
const START = 22
const APART = 115
/** The last stop: far enough past the last world for the star to have a space of its own, and clear of the words. */
const END = START + APART * (WORLDS.length - 0.5) + 51.5
/** How far the star can go from the middle of a gap before the next world is in the way. */
const ROOM = 16
/** How far the glow behind a world reaches. Any further and the top of the strip would cut it off flat. */
const HALO = 23
/** How bright it stays where something failed, and how bright a world is before its turn. */
const DIM = 0.45
const AHEAD = 0.68
const CARD = '#0a1022'
/** The gems in the gaps, one to each: a light side and a dark one. */
const GEMS = [['#8cc4ff', '#3f78e0'], ['#ff9a9a', '#d8405a'], ['#92f0ae', '#2fa862'], ['#ffe08a', '#dc9a28'], ['#d4b0ff', '#8a55d8']] as const

/** How long each change moves for, in milliseconds. */
export const TRAVEL_MS = 1000
export const FINISH_MS = 2800
export const FAIL_MS = 700

const follow = followSteps({ step: TRAVEL_MS, finish: FINISH_MS, fail: FAIL_MS })

/** How many worlds are behind this part of the way, from 0 to 1. The little extra is for thirds, which don't add up exactly. */
const passed = (part: number) => Math.floor(part * WORLDS.length + 1e-6)

/**
 * Where the star is. However many steps there are, it stops in the gaps and never
 * on top of a world, and each step still moves it on.
 */
function starX(part: number): number {
  const count = passed(part)

  return count === WORLDS.length ? END : START + count * APART + Math.max(0, part * WORLDS.length - count) * ROOM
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
  const isTravelling = isMoving && !isDim && now.from !== at
  const isGlowing = isWorking && !isResting && !isMoving && hasStep(now)
  const [title, note] = label(now, isWorking)

  const style = [
    isTravelling ? `.star{animation:travel ${TRAVEL_MS}ms ease-in-out both}@keyframes travel{from{transform:translateX(${n(before - x)}px)}}` : '',
    // The line grows with the star, from its own left end.
    isTravelling && at > 0
      ? `.behind{transform-origin:${START}px 0;animation:grow ${TRAVEL_MS}ms ease-in-out both}@keyframes grow{from{transform:scaleX(${((before - START) / (x - START)).toFixed(3)})}}.new{animation:land ${TRAVEL_MS}ms ease-out both}@keyframes land{0%,55%{opacity:0}}`
      : '',
    isMoving && isDim ? `.lights{animation:dim ${FAIL_MS}ms ease-out both}@keyframes dim{from{opacity:1}}` : '',
    // Past a failure, the lights come back up as the star moves on.
    isTravelling && now.from === failedAt ? `.lights{animation:rise ${TRAVEL_MS}ms ease-out both}@keyframes rise{from{opacity:${DIM}}}` : '',
    // Once the star arrives, one burst of light, which eases back to where it stays.
    isMoving && isDone ? `.burst{animation:burst ${FINISH_MS}ms ease-in-out both}@keyframes burst{0%,34%{opacity:0}52%,64%{opacity:1}}` : '',
    // In steps, so it is drawn again only a few times a second.
    isGlowing
      ? '.glow{animation:glow 1.6s steps(8) infinite alternate}@keyframes glow{from{opacity:0.55}to{opacity:1}}.paper{animation:paper 1.6s steps(8) infinite alternate}@keyframes paper{to{transform:scale(1.1)}}.gem{animation:gem 1.6s steps(4) infinite alternate}.late{animation-delay:-1.6s}@keyframes gem{to{opacity:0.45}}'
      : '',
  ].join('')

  const worlds = WORLDS.map((one, i) => {
    const middle = START + (i + 0.5) * APART
    const state = i < done ? 'done' : i === done && now.steps.length > 0 ? 'active' : 'ahead'
    // The crown of a world the star is only now passing waits for it.
    const isNew = isTravelling && i >= passed(now.from)

    return [
      `<g class="world ${state}"${state === 'ahead' ? ` opacity="${AHEAD}"` : ''}>`,
      `<circle cx="${n(middle)}" cy="${LINE}" r="${HALO}" fill="url(#stardust-halo${i})"/>${world(i, middle, LINE)}</g>`,
      state === 'done' ? `<g class="crown${isNew ? ' new' : ''}"><path transform="translate(${n(middle)} 48.6)" d="${CROWN}" fill="#ffd45e" stroke="#a86a12" stroke-width="0.7" stroke-linejoin="round"/></g>` : '',
    ].join('')
  }).join('')
  const gems = GEMS.map(([light, dark], i) => {
    const middle = START + (i + 1) * APART

    // The star takes the place of the one in its gap.
    return i + 1 === done
      ? ''
      : `<g class="gem${i % 2 === 0 ? '' : ' late'}"><path d="M${middle} ${LINE - 4.4}L${middle + 3.4} ${LINE}L${middle} ${LINE + 4.4}L${middle - 3.4} ${LINE}Z" fill="${light}"/><path d="M${middle} ${LINE - 4.4}L${middle + 3.4} ${LINE}L${middle} ${LINE + 4.4}Z" fill="${dark}"/></g>`
  }).join('')
  const failX = starX(failedAt ?? 0)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">`,
    style === '' ? '' : `<style>${style}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`,
    '<defs>',
    // Named after the strip, as every theme's ids need to differ.
    `<radialGradient id="stardust-gold">${stop(0, '#ffdc7a', 0.9)}${stop(0.35, '#ffb53c', 0.42)}${stop(0.7, '#ff9340', 0.1)}${stop(1, '#ff9340', 0)}</radialGradient>`,
    `<radialGradient id="stardust-paper" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="10">${stop(0, '#fff6cc')}${stop(1, '#ffc93c')}</radialGradient>`,
    `<linearGradient id="stardust-tail" gradientUnits="userSpaceOnUse" x1="-24" y1="0" x2="0" y2="0">${stop(0, '#ffc93c', 0)}${stop(1, '#fff0c4', 0.9)}</linearGradient>`,
    ...WORLDS.map((one, i) => `<radialGradient id="stardust-halo${i}">${stop(0.3, one.glow, 0.32)}${stop(0.62, one.glow, 0.14)}${stop(0.84, one.glow, 0.03)}${stop(1, one.glow, 0)}</radialGradient>`),
    WORLD_DEFS,
    '</defs>',
    `<path class="track" d="M${START} ${LINE}H${END}" stroke="#94afd2" stroke-opacity="0.22" stroke-width="2.4" stroke-linecap="round"/>`,
    `<g class="lights"${isDim ? ` opacity="${DIM}"` : ''}>`,
    at === 0
      ? ''
      : `<g class="behind" stroke="#f5cb5c" stroke-linecap="round">${[[9, 0.1], [5.5, 0.2], [2.2, 1]].map(([width, opacity]) => `<path d="M${START} ${LINE}H${n(x)}" stroke-opacity="${opacity}" stroke-width="${width}"/>`).join('')}</g>`,
    gems,
    worlds,
    isDone
      ? `<g class="burst"><circle cx="${n(x)}" cy="${LINE}" r="22" fill="url(#stardust-gold)"/><path d="${sparkle(x - 9, LINE - 13, 2.6)}${sparkle(x + 11, LINE - 12, 4)}${sparkle(x + 13, LINE + 10, 3)}" fill="#fff0c4"/></g>`
      : '',
    `<g class="star"><g transform="translate(${n(x)} ${LINE})">`,
    // At the end it has no tail, which would reach back over the last world.
    at === 0 || isDone ? '' : `<path class="tail" d="M-24 0Q-10 -1.6 0 -4.5V4.5Q-10 1.6 -24 0Z" fill="url(#stardust-tail)"/><path d="${sparkle(-15, -6, 2.6)}${sparkle(-19, 4.5, 2)}" fill="#ffe9a8"/>`,
    `<circle class="glow" r="19" fill="url(#stardust-gold)"${isGlowing ? '' : ' opacity="0.85"'}/>`,
    `<g class="paper"><path d="${outline}" fill="url(#stardust-paper)" stroke="url(#stardust-paper)" stroke-width="2" stroke-linejoin="round"/><path d="${shade}" fill="#c98512" fill-opacity="0.42"/></g></g></g>`,
    '</g>',
    // Where something failed: a red ring, still, until your next message.
    failedAt === undefined ? '' : `<g class="failed" fill="none" stroke="#ff6b7b"><circle cx="${n(failX)}" cy="${LINE}" r="14" stroke-width="2"/><circle cx="${n(failX)}" cy="${LINE}" r="16" stroke-opacity="0.25" stroke-width="5"/></g>`,
    '<g font-family="system-ui,sans-serif" text-anchor="end">',
    `<text x="${WIDTH - 14}" y="${note === '' ? 32.5 : 25}" fill="#f7f9ff" font-size="15" font-weight="600">${safe(title)}</text>`,
    note === '' ? '' : `<text x="${WIDTH - 14}" y="42" fill="${isDim ? '#ffb0bb' : '#b9c4dd'}" font-size="12">${note}</text>`,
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
      text: 'Playing the finish: the star arrives past the last world in a burst of light, and the sparkles outside brighten once.',
    },
    failed: {
      shots: [{ state: follow.fail(demoAt(2)), ms: 6000 }],
      text: 'Showing a failure. This one clears by itself. A real one stays until your next message.',
    },
  },
}

export default stardust
