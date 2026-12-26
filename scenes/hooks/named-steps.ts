import type { Step } from '../types'
import { moveSteps, progress } from './strip'
import type { Play } from './strip'

// What a strip remembers when it shows each step by name and where something
// failed, and how that changes. Rainy City and Galaxy both use it.

/**
 * Each step by its own name, how far along it was before the last change, and how
 * far when something failed, both from 0 to 1. `isMoving` is set while a change is
 * still playing.
 */
export type NamedSteps = {
  steps: { name: string; status: Step }[]
  from: number
  failedAt?: number
  isMoving?: boolean
}

const START: NamedSteps = { steps: [], from: 0 }

const statuses = (now: NamedSteps): Step[] => now.steps.map(step => step.status)
/** How far along it is, from 0 to 1. */
export const partDone = (now: NamedSteps): number => progress(statuses(now))
export const isFinished = (now: NamedSteps): boolean => partDone(now) === 1
/** Whether it is still where something failed. Once it gets further only the mark stays. */
export const isStopped = (now: NamedSteps): boolean => now.failedAt === partDone(now)

/** What stays from one change to the next: the mark of a failure, until your message. */
const mark = ({ failedAt }: NamedSteps): Pick<NamedSteps, 'failedAt'> => (failedAt === undefined ? {} : { failedAt })

/** The steps moved on. A list that says nothing new leaves them, and any change still playing, alone. */
function advance(now: NamedSteps, steps: NamedSteps['steps']): NamedSteps {
  if (JSON.stringify(steps) === JSON.stringify(now.steps)) {
    return now
  }
  const from = partDone(now)
  const at = progress(steps.map(step => step.status))

  return { steps, from, ...mark(now), ...(at !== from && { isMoving: true }) }
}

/** After a call of the app's plan tool, which carries the steps' own names. */
function run(now: NamedSteps, play: Play): NamedSteps {
  const names = play.items ? play.items.map(item => item.content ?? '') : now.steps.map(step => step.name)

  return advance(now, moveSteps(statuses(now), play).map((status, i) => ({ name: names[i] ?? '', status })))
}

/** The app checks off the step in hand when a turn ends well. */
function finish(now: NamedSteps): NamedSteps {
  return now.steps.some(step => step.status === 'in_progress')
    ? advance(now, now.steps.map(step => (step.status === 'in_progress' ? { ...step, status: 'completed' } : step)))
    : now
}

/** Something failed. More failures in the same place add nothing. */
function fail(now: NamedSteps): NamedSteps {
  const at = partDone(now)

  return now.failedAt !== at ? { steps: now.steps, from: at, failedAt: at, isMoving: true } : now
}

/** Your message clears the mark of a failure. */
function answer(now: NamedSteps): NamedSteps {
  return now.failedAt === undefined ? now : { steps: now.steps, from: partDone(now) }
}

/** Once a change has played out, with nothing left to replay. */
function settle(now: NamedSteps): NamedSteps {
  return { steps: now.steps, from: partDone(now), ...mark(now) }
}

/** A finished list is gone with the next turn. */
const restart = (now: NamedSteps): NamedSteps => (isFinished(now) ? { ...START, ...mark(now) } : now)

/** Everything a strip answers with but its drawing, from how long each change plays, in milliseconds. */
export function followSteps(ms: { step: number; finish: number; fail: number }) {
  const movesFor = (now: NamedSteps): number =>
    now.isMoving !== true ? 0 : isStopped(now) ? ms.fail : isFinished(now) ? ms.finish : ms.step

  return {
    start: START,
    run,
    finish,
    fail,
    answer,
    restart,
    settle,
    movesFor,
    isFinishing: (now: NamedSteps) => movesFor(now) === ms.finish,
  }
}

/** As much of a step's name as there is room for. */
const LONGEST = 32
export const short = (name: string) => (name.length <= LONGEST ? name : `${name.slice(0, LONGEST - 1).trimEnd()}…`)

/** The step in hand, or the next one, counted from 1. 0 once all are done. */
function current(now: NamedSteps): number {
  const inHand = now.steps.findIndex(step => step.status === 'in_progress')
  const next = now.steps.findIndex(step => step.status !== 'completed')

  return (inHand === -1 ? next : inHand) + 1
}

/** What the strip says: the step's own name, and how far along it is. */
export function words(now: NamedSteps, isWorking: boolean): [title: string, note: string] {
  const count = now.steps.length
  const hasFailed = isStopped(now)
  const step = current(now)

  if (count === 0) {
    return now.failedAt !== undefined ? ['Something failed', ''] : [isWorking ? 'Working' : 'Ready', '']
  }
  if (step === 0) {
    return hasFailed ? ['Something failed', `${count} of ${count} steps`] : ['All done', `${count} of ${count} steps`]
  }

  return [now.steps[step - 1]?.name || `Step ${step}`, `${hasFailed ? 'Failed at step' : 'Step'} ${step} of ${count}`]
}

/** The same in one line, for a screen reader, after what the picture shows. */
export function sayWords(picture: string, now: NamedSteps, isWorking: boolean): string {
  const [title, note] = words(now, isWorking)

  return `${picture}. ${title}${note === '' ? '' : `. ${note}`}${now.failedAt !== undefined && !isStopped(now) ? '. Something failed earlier' : ''}`
}

const DEMO_STEPS = ['Read the schedule loader', 'Skip byes in the record', 'Add a test for a bye week', 'Run the tests']
/** Four made-up steps for a preview, with this many done. */
export const demoAt = (done: number): NamedSteps =>
  settle(run(START, { items: DEMO_STEPS.map((content, i) => ({ content, status: i < done ? 'completed' : i === done ? 'in_progress' : 'pending' })) }))
