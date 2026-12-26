import { n, random, safe, stop } from '../../hooks/drawing'
import { demoAt, followSteps, isFinished, isStopped, partDone, short, sayWords, words } from '../../hooks/named-steps'
import type { NamedSteps } from '../../hooks/named-steps'
import type { Strip } from '../../hooks/strip'
import { foldedStar, sparkle } from './star'

// The Galaxy strip: a constellation with a sparkle for each step. A gold star
// travels along it as the steps are finished, and leaves stardust behind.
//
// It moves only while something has just changed, and then a drawing with no
// motion in it takes over.

const WIDTH = 826
const HEIGHT = 56
/** Where the constellation starts and ends. The words are to its right. */
const START = 26
const END = 560
const MIDDLE = 28
/** How far its corners are above and below the middle. */
const SWAY = 9
/** Past this many steps, the sparkles stand for more than one. */
const MOST = 12
/** How many show before there are any steps. */
const NONE = 6
/** How bright it stays where something failed. */
const DIM = 0.45
const CARD = '#0a1122'
const COLORS = ['#5fd0ff', '#ff8ad6', '#ffc566', '#6fe39a', '#b79bff'] as const

/** How long each change moves for, in milliseconds. */
export const TRAVEL_MS = 1000
export const FINISH_MS = 2800
export const FAIL_MS = 700

const follow = followSteps({ step: TRAVEL_MS, finish: FINISH_MS, fail: FAIL_MS })

type Point = readonly [x: number, y: number]

/** The corners of the constellation: where it starts, and one for each step. */
function corners(count: number): Point[] {
  const parts = count === 0 ? NONE : Math.min(count, MOST)

  return Array.from({ length: parts + 1 }, (_, i) => [
    START + ((END - START) * i) / parts,
    i === 0 || i === parts ? MIDDLE : MIDDLE + (i % 2 === 0 ? -SWAY : SWAY),
  ])
}

/** Where a part of the way along is, from 0 to 1. */
function placeOn(line: readonly Point[], part: number): Point {
  const at = Math.min(1, Math.max(0, part)) * (line.length - 1)
  const i = Math.min(Math.floor(at), line.length - 2)
  const [a, b] = [line[i] ?? [START, MIDDLE], line[i + 1] ?? [END, MIDDLE]]

  return [a[0] + (b[0] - a[0]) * (at - i), a[1] + (b[1] - a[1]) * (at - i)]
}

/** Dust close along the line, the same each time. */
function dustOn(line: readonly Point[]): string {
  const next = random(23)

  return Array.from({ length: 150 }, () => {
    const [x, y] = placeOn(line, next())

    return `M${n(x)} ${n(y + (next() + next() - 1) * 11)}h0`
  }).join('')
}

const { outline, shade } = foldedStar(11)

function draw(now: NamedSteps, { isWorking }: { isWorking: boolean; isResting: boolean }): string {
  const { failedAt } = now
  const isMoving = now.isMoving === true
  const isDim = isStopped(now)
  const isDone = isFinished(now) && !isDim
  const at = partDone(now)
  const line = corners(now.steps.length)
  const path = `M${line.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`
  const [x, y] = placeOn(line, at)
  const isTravelling = isMoving && !isDim && now.from !== at
  const [title, note] = words(now, isWorking)

  // Every corner on the way, so the star keeps to the line. Backward too, for a new list.
  const way = Array.from({ length: 9 }, (_, i) => placeOn(line, now.from + ((at - now.from) * i) / 8))
  const travel = way.map(([a, b], i) => `${n(i * 12.5)}%{transform:translate(${n(a - x)}px,${n(b - y)}px)}`).join('')
  const reveal = way.map(([a], i) => `${n(i * 12.5)}%{transform:translateX(${n(a - x)}px)}`).join('')
  const style = [
    isTravelling
      ? `.star{animation:travel ${TRAVEL_MS}ms linear both}@keyframes travel{${travel}}.behind{animation:reveal ${TRAVEL_MS}ms linear both}@keyframes reveal{${reveal}}`
      : '',
    isMoving && isDim ? `.lights{animation:dim ${FAIL_MS}ms ease-out both}@keyframes dim{from{opacity:1}}` : '',
    // Past a failure, the lights come back up as the star moves on.
    isTravelling && now.from === failedAt ? `.lights{animation:rise ${TRAVEL_MS}ms ease-out both}@keyframes rise{from{opacity:${DIM}}}` : '',
    // Once the star arrives, one burst of light, which eases back to where it stays.
    isMoving && isDone ? `.burst{animation:burst ${FINISH_MS}ms ease-in-out both}@keyframes burst{0%,34%{opacity:0}52%,64%{opacity:1}}` : '',
  ].join('')

  const lit = line.slice(1).map(([a, b], i) => `<path d="${sparkle(a, b, 8)}" fill="${COLORS[i % COLORS.length]}"/>`).join('')
  const halos = line.slice(1).map(([a, b], i) => `<circle cx="${n(a)}" cy="${n(b)}" r="9" fill="${COLORS[i % COLORS.length]}" fill-opacity="0.14"/>`).join('')
  const [failX, failY] = placeOn(line, failedAt ?? 0)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">`,
    style === '' ? '' : `<style>${style}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`,
    '<defs>',
    // Named after the strip, as every theme's ids need to differ.
    `<linearGradient id="stardust-edge" gradientUnits="userSpaceOnUse" x1="${n(x - 10)}" y1="0" x2="${n(x + 6)}" y2="0">${stop(0, '#fff')}${stop(1, '#fff', 0)}</linearGradient>`,
    `<mask id="stardust-behind" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}"><rect class="behind" x="${-WIDTH * 2}" width="${WIDTH * 5}" height="${HEIGHT}" fill="url(#stardust-edge)"/></mask>`,
    `<radialGradient id="stardust-gold">${stop(0, '#ffd75e', 0.6)}${stop(0.4, '#ffc93c', 0.22)}${stop(1, '#ffc93c', 0)}</radialGradient>`,
    `<radialGradient id="stardust-paper" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="12">${stop(0, '#fff6cc')}${stop(1, '#ffc93c')}</radialGradient>`,
    '</defs>',
    // What is still to come: a faint track with a small mark for each step.
    `<path d="${path}" fill="none" stroke="#8fa3cf" stroke-opacity="0.24" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`,
    `<path d="${line.slice(1).map(([a, b]) => sparkle(a, b, 5)).join('')}" fill="#7f90b8"/>`,
    `<g class="lights"${isDim ? ` opacity="${DIM}"` : ''}>`,
    at === 0 && !isTravelling
      ? ''
      : `<g mask="url(#stardust-behind)"><path d="${dustOn(line)}" stroke="#dbe6ff" stroke-opacity="0.6" stroke-width="1.3" stroke-linecap="round"/><path d="${path}" fill="none" stroke="#cfdcff" stroke-opacity="0.75" stroke-width="1.4" stroke-linejoin="round"/>${halos}${lit}</g>`,
    isDone
      ? `<g class="burst"><ellipse cx="${n(x)}" cy="${n(y)}" rx="58" ry="26" fill="url(#stardust-gold)"/><path d="${sparkle(x - 26, y - 13, 6)}${sparkle(x + 25, y - 12, 5)}${sparkle(x + 28, y + 13, 6)}${sparkle(x - 24, y + 14, 4)}" fill="#fff0c4"/></g>`
      : '',
    `<g class="star"><g transform="translate(${n(x)} ${n(y)})"><circle r="19" fill="url(#stardust-gold)"/><path d="${outline}" fill="url(#stardust-paper)" stroke="url(#stardust-paper)" stroke-width="2.2" stroke-linejoin="round"/><path d="${shade}" fill="#c98512" fill-opacity="0.42"/></g></g>`,
    '</g>',
    // Where something failed: a red ring, still, until your next message.
    failedAt === undefined ? '' : `<g class="failed" fill="none" stroke="#ff6b7b"><circle cx="${n(failX)}" cy="${n(failY)}" r="16" stroke-width="2"/><circle cx="${n(failX)}" cy="${n(failY)}" r="18" stroke-opacity="0.25" stroke-width="5"/></g>`,
    '<g font-family="system-ui,sans-serif" text-anchor="end">',
    `<text x="${WIDTH - 16}" y="${note === '' ? 32.5 : 26}" fill="#eef2fc" font-size="13" font-weight="600">${safe(short(title))}</text>`,
    note === '' ? '' : `<text x="${WIDTH - 16}" y="42" fill="${isDim ? '#f5a3ae' : '#a4b0cb'}" font-size="11">${note}</text>`,
    '</g></svg>',
  ].join('')
}

const stardust: Strip<NamedSteps> = {
  ...follow,
  draw,
  describe: (now, isWorking) => sayWords('Constellation', now, isWorking),
  card: { fill: CARD, edge: '#242d42' },
  height: 84,
  previews: {
    working: {
      shots: [
        { state: demoAt(0), ms: 1200 },
        ...[0, 1, 2].map(done => ({ state: follow.run(demoAt(done), { advance: true }), ms: 2200 })),
      ],
      text: 'Playing four made-up steps, with the star moving along as each one is done.',
    },
    finished: {
      shots: [{ state: follow.run(demoAt(3), { advance: true }), ms: 5000 }],
      text: 'Playing the finish: the star arrives in a burst of light, and the sparkles outside brighten once.',
    },
    failed: {
      shots: [{ state: follow.fail(demoAt(2)), ms: 6000 }],
      text: 'Showing a failure. This one clears by itself. A real one stays until your next message.',
    },
  },
}

export default stardust
