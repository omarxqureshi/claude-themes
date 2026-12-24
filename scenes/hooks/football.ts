import type { Drive, Flag, Step } from '../types'

const WIDTH = 760
const HEIGHT = 40
const MIDDLE = HEIGHT / 2
const GOLD = '#ffb612'
const SOFT_GOLD = '#b8830f'
const END_ZONE = 50
const YARDS = WIDTH - END_ZONE * 2

/** How a theme draws the strip. */
export type StripLook = 'football' | 'football-gold'

/** The end zones, their letters and the ball's trail in each look. */
const LOOKS = {
  football: { zone: '#80590f', letters: '#f1efe6', solid: 0.8, trail: 5, glow: 0.75 },
  // The two golds of the lettering on the field: bright at the ends, softer toward the middle.
  'football-gold': { zone: 'url(#strip-gold)', letters: '#0b2016', solid: 0.95, trail: 3, glow: 0.5 },
} as const

export function isFootball(strip: string | undefined): strip is StripLook {
  return strip === 'football' || strip === 'football-gold'
}

export const EMPTY: Drive = { steps: [], from: 0 }

/** How far the ball is down the field, from 0 to 1. */
export function progress(steps: readonly Step[]): number {
  return steps.length === 0 ? 0 : steps.filter(step => step === 'completed').length / steps.length
}

/** What a call of the app's plan tool carries. */
export type Play = {
  items?: readonly { status: Step }[]
  advance?: boolean
  done?: readonly number[]
  start?: number
}

/** The drive after a call of the plan tool: a new list, or a move along it. */
export function run(drive: Drive, play: Play): Drive {
  let steps = play.items ? play.items.map(item => item.status) : [...drive.steps]
  const finish = (step: Step): Step => (step === 'in_progress' ? 'completed' : step)

  if (play.advance === true) {
    steps = steps.map(finish)
    const following = steps.indexOf('pending')
    if (following !== -1) {
      steps[following] = 'in_progress'
    }
  }
  for (const number of play.done ?? []) {
    if (steps[number - 1] !== undefined) {
      steps[number - 1] = 'completed'
    }
  }
  if (play.start !== undefined && steps[play.start - 1] !== undefined) {
    steps[play.start - 1] = 'in_progress'
  }

  return advance(drive, steps)
}

/** The drive with its steps moved on. Finishing the last one is a touchdown. */
function advance(drive: Drive, steps: Step[]): Drive {
  const from = progress(drive.steps)

  return {
    steps,
    from,
    ...(from < 1 && progress(steps) === 1 && { isTouchdown: true }),
    ...(drive.flag && { flag: { ...drive.flag, isFalling: false } }),
  }
}

/** The field once a play is over: everything where it came to rest, with nothing left to replay. */
export function settle(drive: Drive): Drive {
  return {
    steps: drive.steps,
    from: progress(drive.steps),
    ...(drive.flag && { flag: { ...drive.flag, isFalling: false } }),
  }
}

/** Drops a flag at the ball. One already lying there is enough. */
export function throwFlag(drive: Drive): Drive {
  const at = progress(drive.steps)

  return drive.flag?.at === at ? drive : { ...drive, from: at, flag: { at, isFalling: true } }
}

export function pickUpFlag(drive: Drive): Drive {
  return drive.flag === undefined ? drive : { steps: drive.steps, from: progress(drive.steps) }
}

/** The app checks off the step in hand when a turn ends well, so the ball does too. */
export function finishTurn(drive: Drive): Drive {
  return drive.steps.includes('in_progress')
    ? advance(drive, drive.steps.map(step => (step === 'in_progress' ? 'completed' : step)))
    : drive
}

/** The ball's place: on a yard line, or well inside the end zone once done. */
function ballX(at: number): number {
  return at >= 1 ? WIDTH - END_ZONE / 2 : END_ZONE + at * YARDS
}

export function describe(drive: Drive, strip: StripLook = 'football'): string {
  const done = drive.steps.filter(step => step === 'completed').length
  const field =
    drive.steps.length === 0
      ? 'Football field, ball at the start'
      : `Football field: ${done} of ${drive.steps.length} steps done`

  return strip === 'football-gold'
    ? `${field}${drive.isTouchdown === true ? '. Touchdown' : ''}${drive.flag ? '. Flag on the play' : ''}`
    : field
}

/** How long a touchdown runs, in milliseconds. The word is up in full for two seconds of it. */
export const TOUCHDOWN_MS = 3400
export const FLAG_MS = 600

/**
 * The end zone glows, its light spills onto the turf, and the word stands over
 * the yard lines. All of it is inside the strip. With no motion it simply shows
 * until the play is over.
 */
function touchdown(): { style: string; art: string; under: string } {
  const goal = WIDTH - END_ZONE
  const spill = 190

  return {
    style: [
      `.word{animation:word ${TOUCHDOWN_MS}ms linear both}@keyframes word{0%,22%{opacity:0}29%,88%{opacity:1}100%{opacity:0}}`,
      `.glow{animation:glow ${TOUCHDOWN_MS}ms ease-in-out both}@keyframes glow{0%,18%{opacity:0}36%{opacity:1}88%{opacity:0.7}100%{opacity:0}}`,
      '@media (prefers-reduced-motion:reduce){.word,.glow{animation:none}}',
    ].join(''),
    // Under the ball, so it stays clear.
    under: `<path class="glow" d="M${goal} 0H${WIDTH}V${HEIGHT}H${goal}Z" fill="#ffe28a" fill-opacity="0.8"/>`,
    art: [
      `<linearGradient id="spill" gradientUnits="userSpaceOnUse" x1="${goal - spill}" y1="0" x2="${goal}" y2="0"><stop offset="0" stop-color="${GOLD}" stop-opacity="0"/><stop offset="1" stop-color="${GOLD}" stop-opacity="0.6"/></linearGradient>`,
      `<path class="word" d="M${END_ZONE + 1} 0H${goal - 1}V${HEIGHT}H${END_ZONE + 1}Z" fill="#14342a" fill-opacity="0.92"/>`,
      `<path class="glow" d="M${goal - spill} 0H${goal}V${HEIGHT}H${goal - spill}Z" fill="url(#spill)"/>`,
      `<text class="word" x="${WIDTH / 2 + 4}" y="${MIDDLE + 8}" fill="${GOLD}" font-family="system-ui,sans-serif" font-size="23" font-weight="800" letter-spacing="8" text-anchor="middle">TOUCHDOWN</text>`,
    ].join(''),
  }
}

/** A small yellow cloth with a weighted knot, on the turf just ahead of the ball. */
function penalty(flag: Flag): { style: string; art: string } {
  const spot = ballX(flag.at)
  const room = WIDTH - END_ZONE - 12
  const x = spot + 28 <= room ? spot + 28 : Math.min(spot - 30, room - 6)

  return {
    style: flag.isFalling
      ? `.flag{animation:drop ${FLAG_MS}ms ease-in both}@keyframes drop{from{transform:translateY(-34px) rotate(-80deg)}65%{transform:translateY(0) rotate(9deg)}82%{transform:translateY(-4px) rotate(3deg)}to{transform:none}}@media (prefers-reduced-motion:reduce){.flag{animation:none}}`
      : '',
    art: [
      `<g transform="translate(${x.toFixed(1)} ${MIDDLE - 1})"><g class="flag" stroke-linejoin="round">`,
      '<path d="M-8 5L-5 -6Q-1 -8 2 -5T9 -5L7 3Q3 1 0 4T-8 5Z" fill="#ffe23a" stroke="#08160f" stroke-width="1.2"/>',
      '<path d="M-3 -4Q-2 0 -4 3M3 -3Q4 -1 2 2" fill="none" stroke="#b89600" stroke-width="1"/>',
      '<circle cx="-7.5" cy="5" r="2.4" fill="#e8c400" stroke="#08160f" stroke-width="1"/>',
      '</g></g>',
    ].join(''),
  }
}

export function drawField(drive: Drive, strip: StripLook = 'football'): string {
  const look = LOOKS[strip]
  const at = progress(drive.steps)
  const x = ballX(at)
  // Only the redesign has these. Classic stays as it was.
  const none = { style: '', art: '', under: '' }
  const score = strip === 'football-gold' && drive.isTouchdown === true ? touchdown() : none
  const foul = strip === 'football-gold' && drive.flag ? penalty(drive.flag) : none
  const slide = Math.round(ballX(drive.from) - x)
  // The ground gained, brightest at the ball and gone by the goal line.
  const gained = Math.round(x - END_ZONE)
  const trail = gained > 0 ? `<path d="M${-gained} 0L0 -${look.trail}V${look.trail}Z" fill="url(#trail)"/>` : ''
  const lines = Array.from({ length: 19 }, (_, i) => {
    const lineX = END_ZONE + ((i + 1) * YARDS) / 20
    const isTen = i % 2 === 1

    return `<path d="M${lineX} 1V${HEIGHT - 1}" stroke="#f1efe6" stroke-opacity="${isTen ? 0.32 : 0.13}"/>`
  }).join('')
  const numbers = [10, 20, 30, 40, 50, 40, 30, 20, 10]
    .map((yard, i) => {
      const textX = END_ZONE + ((i + 1) * YARDS) / 10

      return `<text x="${textX - 3}" y="${HEIGHT - 3}" text-anchor="end">${String(yard)[0]}</text><text x="${textX + 3}" y="${HEIGHT - 3}">0</text>`
    })
    .join('')
  // Plain letters. The far pair gives way to the ball once it gets there.
  const initials = `<g fill="${look.letters}" fill-opacity="${look.solid}" font-family="system-ui,sans-serif" font-size="13" font-weight="800" text-anchor="middle"><text x="20" y="${MIDDLE + 4.7}">GB</text>${at < 1 ? `<text x="${WIDTH - 22}" y="${MIDDLE + 4.7}">GB</text>` : ''}</g>`
  // The line to gain: where the next finished step puts the ball.
  const next = at + 1 / Math.max(1, drive.steps.length)
  const marker =
    drive.steps.length > 0 && next < 0.999
      ? `<path d="M${(END_ZONE + next * YARDS).toFixed(1)} 1V${HEIGHT - 1}" stroke="${GOLD}" stroke-opacity="0.75" stroke-width="2"/>`
      : ''

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">`,
    `<style>.ball{animation:play 0.9s ease-out both}@keyframes play{from{transform:translateX(${slide}px)}to{transform:translateX(0)}}@media (prefers-reduced-motion:reduce){.ball{animation:none}}${score.style}${foul.style}</style>`,
    `<clipPath id="turf"><rect width="${WIDTH}" height="${HEIGHT}" rx="6"/></clipPath>`,
    `<linearGradient id="trail" gradientUnits="userSpaceOnUse" x1="${-gained}" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${GOLD}" stop-opacity="0"/><stop offset="1" stop-color="${GOLD}" stop-opacity="${look.glow}"/></linearGradient>`,
    strip === 'football-gold'
      ? `<linearGradient id="strip-gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${WIDTH}" y2="0"><stop offset="0" stop-color="${GOLD}"/><stop offset="${END_ZONE / WIDTH}" stop-color="${SOFT_GOLD}"/><stop offset="${1 - END_ZONE / WIDTH}" stop-color="${SOFT_GOLD}"/><stop offset="1" stop-color="${GOLD}"/></linearGradient>`
      : '',
    '<g clip-path="url(#turf)">',
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="#173a2b"/>`,
    `<rect width="${END_ZONE}" height="${HEIGHT}" fill="#0f261c"/>`,
    `<rect x="${WIDTH - END_ZONE}" width="${END_ZONE}" height="${HEIGHT}" fill="#0f261c"/>`,
    `<path d="M0 0H${END_ZONE}V${HEIGHT}H0ZM${WIDTH - END_ZONE} 0H${WIDTH}V${HEIGHT}H${WIDTH - END_ZONE}Z" fill="${look.zone}"/>`,
    initials,
    lines,
    `<path d="M${END_ZONE} 0V${HEIGHT}M${WIDTH - END_ZONE} 0V${HEIGHT}" stroke="#f1efe6" stroke-opacity="0.6" stroke-width="2"/>`,
    `<g fill="#f1efe6" fill-opacity="0.5" font-family="system-ui,sans-serif" font-size="9" font-weight="600">${numbers}</g>`,
    marker,
    score.under,
    '</g>',
    `<g class="ball"><g transform="translate(${x.toFixed(1)} ${MIDDLE})">`,
    trail,
    '<path d="M-16 0Q0 -19 16 0Q0 19 -16 0Z" fill="#9a5a32" stroke="#08160f" stroke-width="1.5"/>',
    '<path d="M-6 0H6M-4 -2.5V2.5M0 -2.5V2.5M4 -2.5V2.5" stroke="#f7f3e8" stroke-width="1.2" stroke-linecap="round"/>',
    '</g></g>',
    ...(score.art + foul.art === '' ? [] : [`<g clip-path="url(#turf)">${score.art}${foul.art}</g>`]),
    '</svg>',
  ].join('')
}
