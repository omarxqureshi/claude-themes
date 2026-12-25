import type { Step, StripState, Wait } from '../types'

// What every strip has in common. A strip is the picture above the message box
// that follows Claude's task list. Each theme draws its own, in
// `themes/<name>/strip.ts`, and answers the same moments, so the switcher never
// needs to know which one is showing.

/**
 * One strip. Each of the first group takes what the strip remembers and gives back
 * what it should remember next, or the same object when nothing has changed.
 */
export interface Strip<S extends StripState = StripState> {
  /** Before any steps. */
  start: S
  /** Claude's task list changed. */
  run(now: S, play: Play): S
  /** The turn ended well, which checks off the step in hand. */
  finish(now: S): S
  /** Something failed. */
  fail(now: S): S
  /** You sent a message, which clears whatever a failure or a wait left. */
  answer(now: S): S
  /** The next turn began. */
  restart(now: S): S
  /** A change has played out, so nothing is left to replay. */
  settle(now: S): S
  /** Claude started or stopped waiting on you. Leave it out if the strip doesn't show that. */
  wait?(now: S, on: Wait | undefined): S

  /** How long the last change plays for, in milliseconds. 0 once it is still. */
  movesFor(now: S): number
  /** Whether that change is the finish, so the scene can join in. */
  isFinishing(now: S): boolean
  /** Whether something keeps moving until your next message. It then rests with the scene. */
  blinks?(now: S): boolean

  /** The picture, as one SVG. */
  draw(now: S, how: { isWorking: boolean; isResting: boolean }): string
  /** The same in words, for a screen reader. */
  describe(now: S, isWorking: boolean): string
  /** Colors for the card around it. Without them the app's own shows. */
  card?: { fill: string; edge: string }
  /** How tall that card is in the app, in points. Only the preview tools use it. */
  height: number

  /** What `/scene preview` can play, by name. */
  previews: Record<string, Preview<S>>
}

/** A few made-up states, each held for a while, and what to say about them. */
export type Preview<S extends StripState = StripState> = { shots: { state: S; ms: number }[]; text: string }

/** What a call of the app's plan tool carries. */
export type Play = {
  items?: readonly { status: Step; content?: string }[]
  advance?: boolean
  done?: readonly number[]
  start?: number
}

/** How far along the steps are, from 0 to 1. */
export function progress(steps: readonly Step[]): number {
  return steps.length === 0 ? 0 : steps.filter(step => step === 'completed').length / steps.length
}

/** The steps after a call of the plan tool: a new list, or a move along it. */
export function moveSteps(before: readonly Step[], play: Play): Step[] {
  let steps = play.items ? play.items.map(item => item.status) : [...before]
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

  return steps
}

/** Whether a reply ends by asking you something. */
export function endsWithQuestion(answer: string): boolean {
  return /\?["'”’)*_\s]*$/.test(answer)
}
