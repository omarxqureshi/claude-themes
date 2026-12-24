import type { Drive, Step } from '../types'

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

  return { steps, from: progress(drive.steps) }
}

/** The app checks off the step in hand when a turn ends well, so the ball does too. */
export function finishTurn(drive: Drive): Drive {
  return {
    steps: drive.steps.map(step => (step === 'in_progress' ? 'completed' : step)),
    from: progress(drive.steps),
  }
}

/** The ball's place: on a yard line, or well inside the end zone once done. */
function ballX(at: number): number {
  return at >= 1 ? WIDTH - END_ZONE / 2 : END_ZONE + at * YARDS
}

export function describe(drive: Drive): string {
  const done = drive.steps.filter(step => step === 'completed').length

  return drive.steps.length === 0
    ? 'Football field, ball at the start'
    : `Football field: ${done} of ${drive.steps.length} steps done`
}

export function drawField(drive: Drive, strip: StripLook = 'football'): string {
  const look = LOOKS[strip]
  const at = progress(drive.steps)
  const x = ballX(at)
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
    `<style>.ball{animation:play 0.9s ease-out both}@keyframes play{from{transform:translateX(${slide}px)}to{transform:translateX(0)}}@media (prefers-reduced-motion:reduce){.ball{animation:none}}</style>`,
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
    '</g>',
    `<g class="ball"><g transform="translate(${x.toFixed(1)} ${MIDDLE})">`,
    trail,
    '<path d="M-16 0Q0 -19 16 0Q0 19 -16 0Z" fill="#9a5a32" stroke="#08160f" stroke-width="1.5"/>',
    '<path d="M-6 0H6M-4 -2.5V2.5M0 -2.5V2.5M4 -2.5V2.5" stroke="#f7f3e8" stroke-width="1.2" stroke-linecap="round"/>',
    '</g></g>',
    '</svg>',
  ].join('')
}
