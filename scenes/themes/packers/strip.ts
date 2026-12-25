import { moveSteps, progress } from '../../hooks/strip'
import type { Play, Strip } from '../../hooks/strip'
import type { Step, Wait } from '../../types'

// The Packers strip: a football field. The ball moves down it as steps are done, and
// the last one is a touchdown. A failure drops a penalty flag, and a whistle beside
// the ball means Claude is waiting on you.

/** A penalty flag: how far down the field it lies, and whether the ref is still to be seen throwing it. */
type Flag = { at: number; isFalling: boolean }

/** Where the ball is, where it was before the last play, and what is happening on the field. */
export type Drive = { steps: Step[]; from: number; isTouchdown?: boolean; flag?: Flag; wait?: Wait }

const WIDTH = 760
const HEIGHT = 40
const MIDDLE = HEIGHT / 2
const GOLD = '#ffb612'
const SOFT_GOLD = '#b8830f'
const END_ZONE = 50
const YARDS = WIDTH - END_ZONE * 2

const START: Drive = { steps: [], from: 0 }

/** The drive after a call of the plan tool. */
const run = (drive: Drive, play: Play): Drive => advance(drive, moveSteps(drive.steps, play))

/** The drive with its steps moved on. Finishing the last one is a touchdown. */
function advance(drive: Drive, steps: Step[]): Drive {
  const from = progress(drive.steps)

  return {
    steps,
    from,
    ...(from < 1 && progress(steps) === 1 && { isTouchdown: true }),
    ...marks(drive),
  }
}

/** What stays on the field from one play to the next. */
function marks({ flag, wait }: Drive): Pick<Drive, 'flag' | 'wait'> {
  return { ...(flag && { flag: { ...flag, isFalling: false } }), ...(wait && { wait }) }
}

/** A finished drive goes back to the start with the next turn. */
const restart = (drive: Drive): Drive => (progress(drive.steps) === 1 ? { ...START, ...marks(drive) } : drive)

/** Whether a touchdown or a throw is running. Drawing anything new would start it over. */
const isBusy = (drive: Drive): boolean => drive.isTouchdown === true || drive.flag?.isFalling === true

/** The field once a play is over: everything where it came to rest, with nothing left to replay. */
function settle(drive: Drive): Drive {
  return { steps: drive.steps, from: progress(drive.steps), ...marks(drive) }
}

/** The ref throws a flag at the ball. With one already down, more failures add nothing. */
function fail(drive: Drive): Drive {
  const at = progress(drive.steps)

  return drive.flag === undefined ? { ...settle(drive), flag: { at, isFalling: true } } : drive
}

/** Your message: the flag is picked up, and nothing waits on you. */
function answer(drive: Drive): Drive {
  return drive.flag === undefined && drive.wait === undefined
    ? drive
    : { steps: drive.steps, from: progress(drive.steps) }
}

/** Sets or clears what Claude waits on. A play that is running finishes first. */
function waitFor(drive: Drive, wait: Wait | undefined): Drive {
  if (drive.wait === wait) {
    return drive
  }
  const { wait: _, ...rest } = isBusy(drive) ? drive : settle(drive)

  return { ...rest, ...(wait && { wait }) }
}

/** The app checks off the step in hand when a turn ends well, so the ball does too. */
function finish(drive: Drive): Drive {
  return drive.steps.includes('in_progress')
    ? advance(drive, drive.steps.map(step => (step === 'in_progress' ? 'completed' : step)))
    : drive
}

/** The ball's place: on a yard line, or well inside the end zone once done. */
function ballX(at: number): number {
  return at >= 1 ? WIDTH - END_ZONE / 2 : END_ZONE + at * YARDS
}

function describe(drive: Drive): string {
  const done = drive.steps.filter(step => step === 'completed').length
  const field =
    drive.steps.length === 0
      ? 'Football field, ball at the start'
      : `Football field: ${done} of ${drive.steps.length} steps done`

  return `${field}${drive.isTouchdown === true ? '. Touchdown' : ''}${drive.flag ? '. Flag on the play' : ''}${drive.wait && !isBusy(drive) ? '. Waiting for you' : ''}`
}

/** How long a touchdown runs, in milliseconds. The word is up in full for two seconds of it. */
export const TOUCHDOWN_MS = 3400
/** From the ref popping up to the ref gone. */
export const FLAG_MS = 1300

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

type Mark = { style: string; art: string }

/** Where the turf has room for something small. Both ends stay clear of the end zones. */
const fits = (x: number) => x >= END_ZONE + 12 && x <= WIDTH - END_ZONE - 12
/** The middle of the band above the trail, which reaches 3 either side of the strip's middle. */
const ABOVE = 9

/** The flag lies beside the spot of the foul, or out of the ball's way if the ball has come to rest there. */
function flagX(flag: Flag, ball: number): number {
  const spot = ballX(flag.at)

  return (
    [spot + 28, spot - 28, ball + 28, ball - 28, ball - 38].find(x => fits(x) && Math.abs(x - ball) >= 26) ??
    WIDTH / 2
  )
}

/**
 * A small yellow cloth with a weighted knot, above the ball's trail. While it is
 * being thrown a ref stands past it, facing the ball: up from the foot of the
 * strip, a toss, and down again. With no motion there is only the flag.
 */
function penalty(flag: Flag, ball: number): Mark {
  const x = flagX(flag, ball)
  // Which way the ref stands from the flag: always away from the ball.
  const side = x < ball ? -1 : 1
  const cloth = [
    `<g transform="translate(${x.toFixed(1)} ${ABOVE})"><g class="flag" stroke-linejoin="round">`,
    '<path d="M-8 5L-5 -6Q-1 -8 2 -5T9 -5L7 3Q3 1 0 4T-8 5Z" fill="#ffe23a" stroke="#08160f" stroke-width="1.2"/>',
    '<path d="M-3 -4Q-2 0 -4 3M3 -3Q4 -1 2 2" fill="none" stroke="#b89600" stroke-width="1"/>',
    '<circle cx="-7.5" cy="5" r="2.4" fill="#e8c400" stroke="#08160f" stroke-width="1"/>',
    '</g></g>',
  ].join('')

  if (!flag.isFalling) {
    return { style: '', art: cloth }
  }
  const inHand = `translate(${side * 21}px,-1px) rotate(${side * -40}deg) scale(0.7)`

  return {
    style: [
      `.ref{opacity:0;animation:ref ${FLAG_MS}ms ease-out both}@keyframes ref{0%{opacity:1;transform:translateY(38px)}13%{opacity:1;transform:translateY(-2px)}18%,84%{opacity:1;transform:none}99%{opacity:1;transform:translateY(38px)}100%{opacity:0;transform:translateY(38px)}}`,
      `.arm{animation:arm ${FLAG_MS}ms ease-in-out both}@keyframes arm{0%,26%{transform:none}38%,70%{transform:rotate(-75deg)}84%,100%{transform:rotate(-130deg)}}`,
      `.flag{animation:toss ${FLAG_MS}ms linear both}@keyframes toss{0%,14%{opacity:0;transform:${inHand}}15%,28%{opacity:1;transform:${inHand}}42%{transform:translate(${side * 10}px,-3px) rotate(${side * -200}deg) scale(0.9)}56%{transform:translate(0,1px) rotate(${side * -350}deg)}64%{transform:translate(0,-2px) rotate(${side * -365}deg)}72%,100%{opacity:1;transform:translate(0,0) rotate(${side * -360}deg)}}`,
      '@media (prefers-reduced-motion:reduce){.ref{display:none}.flag{animation:none}}',
    ].join(''),
    art: ref(x + side * 27, side) + cloth,
  }
}

/** A ref in a striped shirt and a black cap, feet at the foot of the strip, throwing toward the ball. */
function ref(x: number, side: number): string {
  return [
    `<g transform="translate(${x.toFixed(1)} ${HEIGHT - 2}) scale(${side} 1)"><g class="ref">`,
    // One pale edge around the whole figure, so the black parts show on the turf.
    '<path d="M-3 -12V-1M3 -12V-1M-5 -21L-8 -13" stroke="#dfe5dc" stroke-width="5.4" stroke-linecap="round"/>',
    '<path d="M-3 -12V-1M3 -12V-1" stroke="#101312" stroke-width="3.8" stroke-linecap="round"/>',
    '<path d="M-5 -21L-8 -13" stroke="#101312" stroke-width="3" stroke-linecap="round"/>',
    '<rect x="-6" y="-24" width="12" height="13" rx="2.5" fill="#fbfaf5"/>',
    '<path d="M-3.6 -23.6V-11M0 -24V-11M3.6 -23.6V-11" stroke="#101312" stroke-width="1.7"/>',
    '<circle cx="0" cy="-28" r="4" fill="#c98f66"/>',
    '<path d="M-7.5 -28.6H4.4Q4.4 -34 0 -34T-4.4 -29.8Z" fill="#101312" stroke="#dfe5dc" stroke-width="0.8" stroke-linejoin="round"/>',
    '<g transform="translate(-5 -21)"><g class="arm"><path d="M0 0L-1 -9" stroke="#fbfaf5" stroke-width="3.4" stroke-linecap="round"/><path d="M0 0L-1 -9" stroke="#101312" stroke-width="3.4" stroke-dasharray="1.6 1.9"/><circle cx="-1" cy="-10" r="1.9" fill="#c98f66"/></g></g>',
    '</g></g>',
  ].join('')
}

/** A silver whistle beside the ball, clear of the flag. It gives one small shake as it appears. */
function whistle(ball: number, flag: Flag | undefined): Mark {
  const taken = flag ? flagX(flag, ball) : -100
  const x = [ball + 30, ball - 30, ball + 56, ball - 56].find(one => fits(one) && Math.abs(one - taken) >= 24) ?? WIDTH / 2

  return {
    style:
      '.whistle{animation:shake 0.7s ease-in-out both}@keyframes shake{0%{opacity:0;transform:translateY(4px)}25%{opacity:1;transform:rotate(-14deg)}45%{transform:rotate(12deg)}65%{transform:rotate(-7deg)}100%{transform:none}}@media (prefers-reduced-motion:reduce){.whistle{animation:none}}',
    art: [
      `<g transform="translate(${x.toFixed(1)} ${ABOVE})"><g class="whistle">`,
      '<path d="M-3 -5.5H9.5V-1H3.6A5.6 5.6 0 1 1 -3 -5.5Z" fill="#e4e9e6" stroke="#08160f" stroke-width="1.2" stroke-linejoin="round"/>',
      '<circle cx="-2" cy="0.4" r="2.1" fill="#4b5a55"/>',
      '<path d="M2.4 -5.4V-2.6" stroke="#08160f" stroke-width="1.6"/>',
      '</g></g>',
    ].join(''),
  }
}

function draw(drive: Drive): string {
  const at = progress(drive.steps)
  const x = ballX(at)
  const none = { style: '', art: '', under: '' }
  const score = drive.isTouchdown === true ? touchdown() : none
  const foul = drive.flag ? penalty(drive.flag, x) : none
  const call = drive.wait && !isBusy(drive) ? whistle(x, drive.flag) : none
  const slide = Math.round(ballX(drive.from) - x)
  // The ground gained, brightest at the ball and gone by the goal line.
  const gained = Math.round(x - END_ZONE)
  const trail = gained > 0 ? `<path d="M${-gained} 0L0 -3V3Z" fill="url(#trail)"/>` : ''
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
  const initials = `<g fill="#0b2016" fill-opacity="0.95" font-family="system-ui,sans-serif" font-size="13" font-weight="800" text-anchor="middle"><text x="20" y="${MIDDLE + 4.7}">GB</text>${at < 1 ? `<text x="${WIDTH - 22}" y="${MIDDLE + 4.7}">GB</text>` : ''}</g>`
  // The line to gain: where the next finished step puts the ball.
  const next = at + 1 / Math.max(1, drive.steps.length)
  const marker =
    drive.steps.length > 0 && next < 0.999
      ? `<path d="M${(END_ZONE + next * YARDS).toFixed(1)} 1V${HEIGHT - 1}" stroke="${GOLD}" stroke-opacity="0.75" stroke-width="2"/>`
      : ''

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">`,
    `<style>.ball{animation:play 0.9s ease-out both}@keyframes play{from{transform:translateX(${slide}px)}to{transform:translateX(0)}}@media (prefers-reduced-motion:reduce){.ball{animation:none}}${score.style}${foul.style}${call.style}</style>`,
    `<clipPath id="turf"><rect width="${WIDTH}" height="${HEIGHT}" rx="6"/></clipPath>`,
    `<linearGradient id="trail" gradientUnits="userSpaceOnUse" x1="${-gained}" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${GOLD}" stop-opacity="0"/><stop offset="1" stop-color="${GOLD}" stop-opacity="0.5"/></linearGradient>`,
    // The two golds of the lettering on the field: bright at the ends, softer toward the middle.
    `<linearGradient id="strip-gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${WIDTH}" y2="0"><stop offset="0" stop-color="${GOLD}"/><stop offset="${END_ZONE / WIDTH}" stop-color="${SOFT_GOLD}"/><stop offset="${1 - END_ZONE / WIDTH}" stop-color="${SOFT_GOLD}"/><stop offset="1" stop-color="${GOLD}"/></linearGradient>`,
    '<g clip-path="url(#turf)">',
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="#173a2b"/>`,
    `<rect width="${END_ZONE}" height="${HEIGHT}" fill="#0f261c"/>`,
    `<rect x="${WIDTH - END_ZONE}" width="${END_ZONE}" height="${HEIGHT}" fill="#0f261c"/>`,
    `<path d="M0 0H${END_ZONE}V${HEIGHT}H0ZM${WIDTH - END_ZONE} 0H${WIDTH}V${HEIGHT}H${WIDTH - END_ZONE}Z" fill="url(#strip-gold)"/>`,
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
    ...(score.art + foul.art + call.art === '' ? [] : [`<g clip-path="url(#turf)">${score.art}${foul.art}${call.art}</g>`]),
    '</svg>',
  ].join('')
}

/** Made-up steps, half of them done. */
const HALFWAY: Drive = { steps: ['completed', 'completed', 'in_progress', 'pending'], from: 0.5 }

const football: Strip<Drive> = {
  start: START,
  run,
  finish,
  fail,
  answer,
  restart,
  settle,
  wait: waitFor,
  movesFor: drive => (drive.isTouchdown === true ? TOUCHDOWN_MS : drive.flag?.isFalling === true ? FLAG_MS : 0),
  isFinishing: drive => drive.isTouchdown === true,
  draw,
  describe,
  height: 74,
  previews: {
    flag: {
      shots: [{ state: fail(HALFWAY), ms: 3500 }],
      text: 'The ref is throwing a flag. This one clears by itself. A real one stays until your next message.',
    },
    whistle: {
      shots: [{ state: { ...HALFWAY, wait: 'box' }, ms: 2500 }],
      text: 'Showing the whistle, which means Claude is waiting on you.',
    },
    touchdown: {
      shots: [{ state: { steps: ['completed', 'completed', 'completed', 'completed'], from: 0.75, isTouchdown: true }, ms: TOUCHDOWN_MS + 100 }],
      text: 'Playing the touchdown on the strip.',
    },
  },
}

export default football
