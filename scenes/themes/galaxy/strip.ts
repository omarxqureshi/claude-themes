import { n, random, safe, stop } from '../../hooks/drawing'
import { demoAt, followSteps, isFinished, isStopped, partDone, short, sayWords, words } from '../../hooks/named-steps'
import type { NamedSteps } from '../../hooks/named-steps'
import type { Strip } from '../../hooks/strip'
import { foldedStar, sparkle } from './star'

// The Galaxy strip: a constellation on a ribbon of nebula, with a sparkle for each
// step. A gold star travels along it as the steps are finished, and leaves stardust
// behind.
//
// It moves only while something has just changed, and then a drawing with no motion
// in it takes over. While Claude works on a step the star also glows a little
// brighter and back, in a few small changes a second, and stops when nobody is looking.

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
const COLORS = ['#ffd45e', '#5fd0ff', '#ff8ad6', '#b79bff', '#6fe39a', '#ffbe94'] as const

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

/** The ribbon: a soft curve through the same corners. */
function curveOn(line: readonly Point[]): string {
  return line
    .map(([x, y], i) => {
      const before = line[i - 1]
      if (before === undefined) return `M${n(x)} ${n(y)}`
      const middle = n((before[0] + x) / 2)

      return `C${middle} ${n(before[1])} ${middle} ${n(y)} ${n(x)} ${n(y)}`
    })
    .join('')
}

/** Dust along the part already done, in two sizes, thicker toward the star. The same each time. */
function dustOn(line: readonly Point[], at: number): string {
  const next = random(23)
  const some = (count: number, spread: number, lean: number) =>
    Array.from({ length: Math.round(count * at) }, () => {
      const [x, y] = placeOn(line, at * next() ** lean)

      return `M${n(x)} ${n(y + (next() + next() - 1) * spread)}h0`
    }).join('')

  return [
    `<path d="${some(230, 14, 0.8)}" stroke="#cfdcff" stroke-opacity="0.55" stroke-width="1.1"/>`,
    `<path d="${some(46, 11, 0.55)}" stroke="#ffe9b0" stroke-opacity="0.85" stroke-width="1.8"/>`,
  ].join('')
}

/** One soft band from a few see-through ones, so there is no blur to draw. */
const band = (d: string, opacity: number) =>
  [27, 24, 21, 18, 15, 12, 9, 6].map(width => `<path d="${d}" stroke="url(#stardust-nebula)" stroke-opacity="${opacity}" stroke-width="${width}"/>`).join('')

const { outline, shade } = foldedStar(11)

/** Whether there is a step in hand, which the star glows for. */
const hasStep = (now: NamedSteps) => !isStopped(now) && now.steps.some(step => step.status === 'in_progress')

function draw(now: NamedSteps, { isWorking, isResting }: { isWorking: boolean; isResting: boolean }): string {
  const { failedAt } = now
  const isMoving = now.isMoving === true
  const isDim = isStopped(now)
  const isDone = isFinished(now) && !isDim
  const at = partDone(now)
  const line = corners(now.steps.length)
  const curve = curveOn(line)
  const path = `M${line.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`
  const [x, y] = placeOn(line, at)
  const isTravelling = isMoving && !isDim && now.from !== at
  const isGlowing = isWorking && !isResting && !isMoving && hasStep(now)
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
    // In steps, so it is drawn again only a few times a second.
    isGlowing
      ? '.glow{animation:glow 1.6s steps(8) infinite alternate}@keyframes glow{from{opacity:0.6}to{opacity:1}}.paper{animation:paper 1.6s steps(8) infinite alternate}@keyframes paper{to{transform:scale(1.08)}}'
      : '',
  ].join('')

  const nodes = line.slice(1).map(([a, b], i) => ({ x: a, y: b, i: i % COLORS.length }))
  // A soft halo, the sparkle in its color, and a pale heart.
  const lit = nodes
    .map(node => `<circle cx="${n(node.x)}" cy="${n(node.y)}" r="17" fill="url(#stardust-halo${node.i})"/><path d="${sparkle(node.x, node.y, 10.5)}" fill="${COLORS[node.i]}"/><path d="${sparkle(node.x, node.y, 5)}" fill="#fff"/>`)
    .join('')
  const ahead = nodes.map(node => `<path d="${sparkle(node.x, node.y, 7.5)}" fill="${COLORS[node.i]}"/>`).join('')
  // The tail points back the way the star came.
  const [backX, backY] = placeOn(line, at - 0.04)
  const lean = at === 0 ? 0 : (Math.atan2(y - backY, x - backX) * 180) / Math.PI
  const [failX, failY] = placeOn(line, failedAt ?? 0)

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">`,
    style === '' ? '' : `<style>${style}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>`,
    '<defs>',
    // Named after the strip, as every theme's ids need to differ.
    `<linearGradient id="stardust-edge" gradientUnits="userSpaceOnUse" x1="${n(x - 10)}" y1="0" x2="${n(x + 6)}" y2="0">${stop(0, '#fff')}${stop(1, '#fff', 0)}</linearGradient>`,
    `<mask id="stardust-behind" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDTH}" height="${HEIGHT}"><rect class="behind" x="${-WIDTH * 2}" width="${WIDTH * 5}" height="${HEIGHT}" fill="url(#stardust-edge)"/></mask>`,
    `<radialGradient id="stardust-gold">${stop(0, '#ffdc7a', 0.85)}${stop(0.35, '#ffb53c', 0.4)}${stop(0.7, '#ff9340', 0.1)}${stop(1, '#ff9340', 0)}</radialGradient>`,
    `<linearGradient id="stardust-nebula" gradientUnits="userSpaceOnUse" x1="${START}" y1="0" x2="${END}" y2="0">${stop(0, '#4a7dff')}${stop(0.3, '#8a5cf0')}${stop(0.6, '#e060b8')}${stop(0.85, '#ff9a5c')}${stop(1, '#ffc93c')}</linearGradient>`,
    `<linearGradient id="stardust-tail" gradientUnits="userSpaceOnUse" x1="-44" y1="0" x2="0" y2="0">${stop(0, '#ffb53c', 0)}${stop(0.6, '#ffc93c', 0.4)}${stop(1, '#fff0c4', 0.9)}</linearGradient>`,
    ...COLORS.map((color, i) => `<radialGradient id="stardust-halo${i}">${stop(0, color, 0.6)}${stop(0.45, color, 0.18)}${stop(1, color, 0)}</radialGradient>`),
    `<radialGradient id="stardust-paper" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="12">${stop(0, '#fff6cc')}${stop(1, '#ffc93c')}</radialGradient>`,
    '</defs>',
    // What is still to come: the same ribbon and sparkles, unlit.
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round">',
    `${band(curve, 0.022)}<path d="${path}" stroke="#a9bbe6" stroke-opacity="0.34" stroke-width="1.2"/></g>`,
    `<g class="ahead" opacity="0.42">${ahead}</g>`,
    `<g class="lights"${isDim ? ` opacity="${DIM}"` : ''}>`,
    at === 0 && !isTravelling
      ? ''
      : `<g mask="url(#stardust-behind)"><g fill="none" stroke-linecap="round" stroke-linejoin="round">${band(curve, 0.085)}${dustOn(line, Math.max(at, now.from))}<path d="${path}" stroke="#eaf0ff" stroke-opacity="0.9" stroke-width="1.3"/></g>${lit}</g>`,
    isDone
      ? `<g class="burst"><ellipse cx="${n(x)}" cy="${n(y)}" rx="58" ry="26" fill="url(#stardust-gold)"/><path d="${sparkle(x - 26, y - 13, 6)}${sparkle(x + 25, y - 12, 5)}${sparkle(x + 28, y + 13, 6)}${sparkle(x - 24, y + 14, 4)}" fill="#fff0c4"/></g>`
      : '',
    `<g class="star"><g transform="translate(${n(x)} ${n(y)})">`,
    at === 0 ? '' : `<path class="tail" transform="rotate(${n(lean)})" d="M-44 0Q-14 -2.5 0 -6.5V6.5Q-14 2.5 -44 0Z" fill="url(#stardust-tail)"/>`,
    `<circle class="glow" r="22" fill="url(#stardust-gold)"${isDim || at === 1 || isGlowing ? '' : ' opacity="0.8"'}/>`,
    `<g class="paper"><path d="${outline}" fill="url(#stardust-paper)" stroke="url(#stardust-paper)" stroke-width="2.2" stroke-linejoin="round"/><path d="${shade}" fill="#c98512" fill-opacity="0.42"/></g></g></g>`,
    '</g>',
    // Where something failed: a red ring, still, until your next message.
    failedAt === undefined ? '' : `<g class="failed" fill="none" stroke="#ff6b7b"><circle cx="${n(failX)}" cy="${n(failY)}" r="16" stroke-width="2"/><circle cx="${n(failX)}" cy="${n(failY)}" r="18" stroke-opacity="0.25" stroke-width="5"/></g>`,
    '<g font-family="system-ui,sans-serif" text-anchor="end">',
    `<text x="${WIDTH - 16}" y="${note === '' ? 32.5 : 26}" fill="#f7f9ff" font-size="13" font-weight="600">${safe(short(title))}</text>`,
    note === '' ? '' : `<text x="${WIDTH - 16}" y="42" fill="${isDim ? '#ffb0bb' : '#b9c4dd'}" font-size="11">${note}</text>`,
    '</g></svg>',
  ].join('')
}

const stardust: Strip<NamedSteps> = {
  ...follow,
  // The glow of the star, so that it stops when the window isn't in front.
  blinks: hasStep,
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
