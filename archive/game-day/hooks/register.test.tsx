import type { On, ThemeSetArgs } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { drawField, finishTurn, progress, run } from './field'
import { checkColors } from './make-colors.js'
import { SCENE } from './scene'

const PLAN = 'mcp__ccd_turn__update_plan'
const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
const BAND = {
  plugin: 'game-day',
  component: 'AbovePrompt',
  requestId: 'band',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 20,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

function engine(on: On, isError = false): string[] {
  const log: string[] = []
  mock.store(on)
  on('command.register', () => ({ value: { command: 'gameday' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', () => (isError ? { result: {}, isError: true } : { result: {} }))
  on('theme.set', (_, e: ThemeSetArgs) => {
    log.push(`set ${e.colors?.label}`)
    expect(checkColors(e.colors).filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('theme.clear', () => {
    log.push('clear')
    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  return log
}

const items = (...status: ('pending' | 'in_progress' | 'completed')[]) =>
  status.map(one => ({ content: 'step', status: one }))

test('the plan moves the ball as the app counts it', () => {
  let drive = run({ steps: [], from: 0 }, { items: items('in_progress', 'pending', 'pending', 'pending') })
  expect(progress(drive.steps)).toBe(0)
  drive = run(drive, { advance: true })
  expect(progress(drive.steps)).toBe(0.25)
  drive = run(drive, { done: [2], start: 4 })
  expect(drive).toEqual({ steps: ['completed', 'completed', 'pending', 'in_progress'], from: 0.25 })
  drive = finishTurn(run(drive, { done: [3] }))
  expect(progress(drive.steps)).toBe(1)
})

test('the field follows the plan tool, then resets with the next turn', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const alt = async () => (await ui.find({ type: 'Svg' }))?.props.alt

  expect(await alt()).toBe('Football field, ball at the start')
  await $.tool.call({ tool: PLAN, items: items('in_progress', 'pending') })
  expect(await alt()).toBe('Football field: 0 of 2 steps done')
  await $.tool.call({ tool: PLAN, advance: true })
  expect(await alt()).toBe('Football field: 1 of 2 steps done')
  await $.tool.call({ tool: 'Bash', command: 'ls' })
  expect(await alt()).toBe('Football field: 1 of 2 steps done')

  const end = { answer: '', durationMs: 1, turnId: 'a' }
  await $.turn.complete({ ...end, isAborted: true, reason: 'aborted' })
  expect(await alt()).toBe('Football field: 1 of 2 steps done')
  await $.turn.complete({ ...end, isAborted: false, reason: 'answer' })
  expect(await alt()).toBe('Football field: 2 of 2 steps done')
  await $.turn.start({ text: 'next', turnId: 'b' })
  expect(await alt()).toBe('Football field, ball at the start')
  await ui.unmount()
})

test('a refused plan call moves nothing', async ($, on) => {
  engine(on, true)
  await $.session.start(START)
  await $.tool.call({ tool: PLAN, items: items('completed', 'pending') })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  expect((await ui.find({ type: 'Svg' }))?.props.alt).toBe('Football field, ball at the start')
  await ui.unmount()
})

test('the backdrop draws, and /gameday off takes it all away', async ($, on) => {
  const log = engine(on)
  const clock = mock.clock(on)
  await $.session.start(START)
  const scene = await $.ui.mount({
    plugin: 'game-day',
    component: 'Backdrop',
    requestId: 'backdrop',
    surface: 'desktop',
    props: { scene: 'night-game', plugin: 'game-day', glass: false },
  })
  expect((await scene.find({ type: 'Svg' }))?.props.source).toBe(SCENE)
  await scene.unmount()

  const typed = { command: 'gameday', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const
  await $.command.run({ ...typed, args: 'off' })
  await clock.advance(2000)
  expect(log).toEqual(['set Game Day', 'clear'])
  expect((await $.command.run({ ...typed, args: '' })).text).toBe('Game Day is on. Stadium sent to the app.')
  expect(log).toEqual(['set Game Day', 'clear', 'set Game Day'])
})

test('sets its look again once the other mods have started', async ($, on) => {
  const log = engine(on)
  const clock = mock.clock(on)
  await $.session.start(START)
  await clock.advance(2000)
  expect(log).toEqual(['set Game Day', 'set Game Day'])
})

test('the ball sits mid-strip and trails gold only once it has moved', () => {
  const start = drawField({ steps: ['in_progress', 'pending'], from: 0 })
  const moved = drawField({ steps: ['completed', 'in_progress'], from: 0 })

  expect(start).toMatch(/viewBox="0 0 760 40"/)
  expect(start).toMatch(/translate\(50\.0 20\)/)
  expect(start.includes('url(#trail)')).toBe(false)
  expect(moved).toMatch(/translate\(380\.0 20\)/)
  expect(moved.includes('url(#trail)')).toBe(true)
})

test('the scene stays well inside what the app will draw', () => {
  expect(SCENE.length < 55_000).toBe(true)
  expect(SCENE.includes('NaN')).toBe(false)
})
