import type { FsEntry, On, ThemeSetArgs } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import packers from '../source/packers'
import rainyCity from '../source/rainy-city'
import {
  drawField,
  endsWithQuestion,
  finishTurn,
  FLAG_MS,
  progress,
  run,
  settle,
  throwFlag,
  TOUCHDOWN_MS,
  waitFor,
} from './football'
import { answeredBridge, describeBridge, drawBridge, failBridge, FAIL_MS, FINISH_MS, NO_BRIDGE, runBridge, settleBridge, SWEEP_MS } from './bridge'
import { checkColors } from './make-colors.js'
import { choices, currentId, listThemes, MORE, NO_THEME, pick } from './themes'

const PLAN = 'mcp__ccd_turn__update_plan'
const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
const TYPED = { command: 'scene', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const
const BAND = {
  plugin: 'scenes',
  component: 'AbovePrompt',
  requestId: 'band',
  surface: 'desktop',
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
const backdrop = (scene: string) =>
  ({
    plugin: 'scenes',
    component: 'Backdrop',
    requestId: 'backdrop',
    surface: 'desktop',
    props: { scene, plugin: 'scenes', glass: false },
  }) as const

// The two themes as built, one plain theme, and three broken files.
const FILES: Record<string, string> = {
  'packers.json': JSON.stringify(packers),
  'rainy-city.json': JSON.stringify(rainyCity),
  'plain.json': JSON.stringify({ colors: { ...packers.colors, label: 'Plain' } }),
  'cut-short.json': '{ "colors": {',
  'empty.json': '{}',
  'refused.json': JSON.stringify({ colors: { ...packers.colors, label: 'Refused' } }),
}
const entry = (name: string): FsEntry => ({ name, kind: 'file', size: 1, mtimeMs: 0, isLink: false })

function engine(on: On, saved?: string) {
  const clock = mock.clock(on)
  const log: string[] = []
  const reads: string[] = []
  // What the question box was given, and the answers to give back. With none left, it is closed.
  const asked: string[][] = []
  const answers: string[] = []
  const box = { onShown: async () => {} }
  // The store as one file that every session shares, so a test can write to it as another session would.
  const store: Record<string, unknown> = saved === undefined ? {} : { theme: saved }
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.set', (_, e) => {
    store[e.key] = e.value
    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'scene' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', { tool: 'AskUserQuestion' }, async (_, e) => {
    const [question] = e.questions
    await box.onShown()
    asked.push(question?.options.map(option => option.label) ?? [])
    const answer = answers.shift()

    return answer === undefined || question === undefined
      ? { isError: true, result: undefined, text: 'The question was closed.' }
      : { result: { questions: e.questions, answers: { [question.question]: answer } } }
  })
  on('tool.call', (_, e) =>
    e.tool === 'Bash' ? { isError: true, result: undefined, text: String(e.command) } : { result: {} },
  )
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.state', (_, e) => ({ status: e.status }))
  on('ui.log', () => ({ value: undefined }))
  on('fs.list', () => ({ value: Object.keys(FILES).map(entry) }))
  on('fs.read', (_, e) => {
    const name = e.path.split('/').pop() ?? ''
    reads.push(name)
    const text = FILES[name]
    if (text === undefined) {
      throw new Error('ENOENT')
    }
    return { value: text }
  })
  on('theme.set', (_, e: ThemeSetArgs) => {
    if (e.colors?.label === 'Refused') {
      throw new Error('bad colors')
    }
    log.push(`set ${e.colors?.label}`)
    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('theme.clear', () => {
    log.push('clear')
    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  return { log, reads, clock, asked, answers, box, store }
}

const items = (...status: ('pending' | 'in_progress' | 'completed')[]) =>
  status.map(one => ({ content: 'step', status: one }))

test('Packers comes first, and a theme goes by its name or number', () => {
  const ids = listThemes(['zebra.json', 'packers.json', 'alps.json', 'notes.txt', 'off.json'].map(entry))
  expect(ids).toEqual(['packers', 'alps', 'zebra'])
  expect(pick('Packers', ids)).toBe('packers')
  expect(pick('3', ids)).toBe('zebra')
  expect(pick('4', ids)).toBe(undefined)
})

test('starts on Packers and reads no other theme, even to list them', async ($, on) => {
  const { log, reads } = engine(on)
  await $.session.start(START)
  const { text } = await $.command.run({ ...TYPED, args: '' })

  expect(log).toEqual(['set Packers'])
  expect(reads).toEqual(['packers.json'])
  expect(text).toMatch(/1\. Packers \(current\)\n/)
  expect(text).toMatch(/\d\. Plain\n/)
  expect(text).toMatch(/0\. Off, the default look$/)
})

test('switching swaps the look, the backdrop and the strip', async ($, on) => {
  const { log } = engine(on)
  await $.session.start(START)
  const field = await $.ui.mount(BAND)
  const scene = await $.ui.mount(backdrop('packers'))
  expect((await scene.find({ type: 'Svg' }))?.props.source).toBe(packers.scene.svg)
  expect((await field.find({ type: 'Svg' })) !== undefined).toBe(true)

  expect((await $.command.run({ ...TYPED, args: 'plain' })).text).toBe('Plain is on.')
  expect(await field.find({ type: 'Svg' })).toBe(undefined)
  await scene.unmount()
  const after = await $.ui.mount(backdrop('packers'))
  expect(await after.find({ type: 'Svg' })).toBe(undefined)
  await after.unmount()

  await $.command.run({ ...TYPED, args: 'packers' })
  expect((await field.find({ type: 'Svg' })) !== undefined).toBe(true)
  expect(log).toEqual(['set Packers', 'set Plain', 'set Packers'])
  await field.unmount()
})

test('off restores the default look and is remembered', async ($, on) => {
  const { log } = engine(on)
  await $.session.start(START)
  await $.command.run({ ...TYPED, args: 'off' })
  const field = await $.ui.mount(BAND)
  expect(await field.find({ type: 'Svg' })).toBe(undefined)
  await field.unmount()

  // The next session reads the same store.
  await $.session.start(START)
  // Set, not cleared, both times: a clear leaves colors that another session set.
  expect(log).toEqual(['set Packers', 'set Default', 'set Default'])
  expect((await $.command.run({ ...TYPED, args: '' })).text).toMatch(/0\. Off, the default look \(current\)/)
})

test('off has no colors, backdrop or anything else of its own', () => {
  expect(NO_THEME).toEqual({ colors: { v: 1, label: 'Default', inputs: {} } })
})

test('on, off and between themes, over and over, always ends on the last pick', async ($, on) => {
  const { log } = engine(on)
  await $.session.start(START)
  const field = await $.ui.mount(BAND)
  const isField = async () => (await field.find({ type: 'Svg' })) !== undefined

  for (let round = 0; round < 5; round += 1) {
    await $.command.run({ ...TYPED, args: 'off' })
    expect(await isField()).toBe(false)
    await $.command.run({ ...TYPED, args: 'packers' })
    expect(await isField()).toBe(true)
    await $.command.run({ ...TYPED, args: 'plain' })
    expect(await isField()).toBe(false)
  }
  // All at once, without waiting for any of them.
  const sent = ['packers', 'off', 'plain', 'packers', 'off', 'packers'].map(args => $.command.run({ ...TYPED, args }))
  await Promise.all(sent)
  expect(log.slice(-6)).toEqual(['set Packers', 'set Default', 'set Plain', 'set Packers', 'set Default', 'set Packers'])
  expect(await isField()).toBe(true)
  expect((await $.command.run({ ...TYPED, args: '' })).text).toMatch(/1\. Packers \(current\)/)
  await field.unmount()
})

test('a choice made in another session is followed within a few seconds, once', async ($, on) => {
  const { log, clock, store } = engine(on)
  await $.session.start(START)
  await clock.advance(10_000)
  expect(log).toEqual(['set Packers'])

  store.theme = 'off'
  await clock.advance(10_000)
  expect(log).toEqual(['set Packers', 'set Default'])
  store.theme = 'plain'
  await clock.advance(10_000)
  // One that is broken is tried once, and the look in use stays.
  store.theme = 'cut-short'
  await clock.advance(10_000)
  expect(log).toEqual(['set Packers', 'set Default', 'set Plain'])
  expect((await $.command.run({ ...TYPED, args: '' })).text).toMatch(/Plain \(current\)/)
})

test('the last choice is there in the next session', async ($, on) => {
  const { log, reads } = engine(on, 'plain')
  await $.session.start(START)
  expect(log).toEqual(['set Plain'])
  expect(reads).toEqual(['plain.json'])
})

test('a broken theme changes nothing and is not remembered', async ($, on) => {
  const { log } = engine(on)
  await $.session.start(START)

  for (const bad of ['cut-short', 'empty', 'refused']) {
    expect((await $.command.run({ ...TYPED, args: bad })).text).toMatch(/could not be loaded, so nothing changed/)
  }
  expect((await $.command.run({ ...TYPED, args: 'nope' })).text).toMatch(/no theme called "nope"/)
  expect(log).toEqual(['set Packers'])
  const scene = await $.ui.mount(backdrop('packers'))
  expect((await scene.find({ type: 'Svg' }))?.props.source).toBe(packers.scene.svg)
  await scene.unmount()

  // The next session still opens on Packers.
  await $.session.start(START)
  expect(log).toEqual(['set Packers', 'set Packers'])
})

test('a saved theme that broke since leaves the default look, and the others still work', async ($, on) => {
  const { log } = engine(on, 'cut-short')
  await $.session.start(START)
  expect(log).toEqual([])
  expect((await $.command.run({ ...TYPED, args: '1' })).text).toBe('Packers is on.')
})

test('the field follows the plan tool, then resets with the next turn', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  const alt = async () => (await ui.find({ type: 'Svg' }))?.props.alt

  expect(await alt()).toBe('Football field, ball at the start')
  await $.tool.call({ tool: PLAN, items: items('in_progress', 'pending') })
  await $.tool.call({ tool: PLAN, advance: true })
  expect(await alt()).toBe('Football field: 1 of 2 steps done')
  const end = { answer: '', durationMs: 1, turnId: 'a' }
  await $.turn.complete({ ...end, isAborted: true, reason: 'aborted' })
  expect(await alt()).toBe('Football field: 1 of 2 steps done')
  await $.turn.complete({ ...end, isAborted: false, reason: 'answer' })
  expect(await alt()).toBe('Football field: 2 of 2 steps done. Touchdown')
  await $.turn.start({ text: 'next', turnId: 'b' })
  expect(await alt()).toBe('Football field, ball at the start')
  await ui.unmount()
})

test('the plan moves the ball as the app counts it', () => {
  let drive = run({ steps: [], from: 0 }, { items: items('in_progress', 'pending', 'pending', 'pending') })
  drive = run(drive, { advance: true })
  expect(progress(drive.steps)).toBe(0.25)
  drive = run(drive, { done: [2], start: 4 })
  expect(drive).toEqual({ steps: ['completed', 'completed', 'pending', 'in_progress'], from: 0.25 })
  drive = finishTurn(run(drive, { done: [3] }))
  expect(progress(drive.steps)).toBe(1)
})

test('the strip has GB in both end zones until the ball takes the far one', () => {
  const count = (source: string) => source.split('>GB<').length - 1
  expect(count(drawField({ steps: ['pending'], from: 0 }))).toBe(2)
  expect(count(drawField({ steps: ['completed'], from: 0 }))).toBe(1)
})

test('every theme is something the app will draw', () => {
  for (const theme of [packers]) {
    expect(checkColors(theme.colors).filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
    expect(theme.scene.svg.length < 55_000).toBe(true)
    expect(theme.scene.svg.includes('NaN')).toBe(false)
  }
})

/** The strip in use: what it says, and what it draws. */
async function watch($: Parameters<TestBody>[0]) {
  const ui = await $.ui.mount(BAND)
  const svg = async () => (await ui.find({ type: 'Svg' }))?.props

  return {
    alt: async () => String((await svg())?.alt),
    source: async () => String((await svg())?.source),
    close: () => ui.unmount(),
  }
}
const FAIL = { tool: 'Bash', command: 'exit 1' } as const
const YOU = { text: 'go on', wait: false, origin: { kind: 'composer' } } as const

test('a touchdown plays once when the last step is done, then leaves the ball at rest', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  const strip = await watch($)
  await $.tool.call({ tool: PLAN, items: items('completed', 'in_progress') })
  expect((await strip.source()).includes('TOUCHDOWN')).toBe(false)
  await $.tool.call({ tool: PLAN, advance: true })
  expect((await strip.source()).includes('TOUCHDOWN')).toBe(true)

  // The end of the turn has nothing left to finish, so the play runs on.
  await $.turn.complete({ answer: '', durationMs: 1, turnId: 'a', isAborted: false, reason: 'answer' })
  await clock.advance(TOUCHDOWN_MS - 100)
  expect((await strip.source()).includes('TOUCHDOWN')).toBe(true)
  await clock.advance(300)
  expect((await strip.source()).includes('TOUCHDOWN')).toBe(false)
  expect(await strip.alt()).toBe('Football field: 2 of 2 steps done')
  await strip.close()
})

test('a failure drops one flag, which stays where it fell until your next message', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  const strip = await watch($)
  const isDown = async () => (await strip.source()).includes('class="flag"')
  await $.tool.call({ tool: PLAN, items: items('in_progress', 'pending', 'pending') })
  expect(await isDown()).toBe(false)
  await $.tool.call(FAIL)
  expect(await strip.alt()).toBe('Football field: 0 of 3 steps done. Flag on the play')
  expect((await strip.source()).includes('class="ref"')).toBe(true)
  // More failures, during the throw and after it, change nothing.
  const thrown = await strip.source()
  await $.tool.call(FAIL)
  expect(await strip.source()).toBe(thrown)
  await clock.advance(FLAG_MS + 200)
  const landed = await strip.source()
  expect(landed.includes('class="ref"')).toBe(false)
  await $.tool.call(FAIL)
  expect(await strip.source()).toBe(landed)
  const lying = /<g transform="([^"]+)"><g class="flag"/.exec(await strip.source())?.[1]

  // The ball moves on, and the flag does not, even with a failure there too. A notice does not pick it up.
  await $.tool.call({ tool: PLAN, advance: true })
  await $.tool.call(FAIL)
  expect((await strip.source()).split('class="flag"').length).toBe(2)
  expect(/<g transform="([^"]+)"><g class="flag"/.exec(await strip.source())?.[1]).toBe(lying)
  await $.prompt.submit({ ...YOU, origin: { kind: 'task-notification' } })
  expect(await isDown()).toBe(true)
  await $.prompt.submit(YOU)
  expect(await isDown()).toBe(false)
  await strip.close()
})

test('stopping a tool yourself is not a failure', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const strip = await watch($)
  await $.tool.call({ ...FAIL, command: "The user doesn't want to proceed with this tool use." })
  expect((await strip.source()).includes('class="flag"')).toBe(false)
  await strip.close()
})

test('the preview plays all three and gives the real drive back', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  const strip = await watch($)
  await $.tool.call({ tool: PLAN, items: items('completed', 'in_progress', 'pending') })
  const before = await strip.alt()
  await $.command.run({ ...TYPED, args: 'preview' })
  expect((await strip.source()).includes('class="flag"')).toBe(true)
  await clock.advance(3600)
  expect((await strip.source()).includes('class="whistle"')).toBe(true)
  await clock.advance(2600)
  expect((await strip.source()).includes('TOUCHDOWN')).toBe(true)
  await clock.advance(TOUCHDOWN_MS + 200)
  expect(await strip.alt()).toBe(before)

  await $.command.run({ ...TYPED, args: 'plain' })
  expect((await $.command.run({ ...TYPED, args: 'preview flag' })).text).toMatch(/needs a theme with a strip/)
  await strip.close()
})

test('the flag and whistle stay on the turf, above the trail, and clear of the ball and each other', () => {
  const place = (source: string, name: string) => {
    const found = new RegExp(`translate\\(([\\d.]+) (\\d+)\\)"><g class="${name}"`).exec(source)

    return { x: Number(found?.[1]), y: Number(found?.[2]) }
  }
  const field = (count: number, done: number) => ({
    steps: Array.from({ length: count }, (_, i) => (i < done ? ('completed' as const) : ('pending' as const))),
    from: 0,
  })
  for (const count of [1, 3, 7, 12, 20]) {
    for (let foul = 0; foul <= count; foul += 1) {
      for (let done = foul; done <= count; done += 1) {
        const flag = { at: foul / count, isFalling: false }
        const source = drawField(waitFor({ ...field(count, done), flag }, 'box'))
        const ball = done === count ? 735 : 50 + (done / count) * 660
        const [cloth, whistle] = [place(source, 'flag'), place(source, 'whistle')]
        for (const { x, y } of [cloth, whistle]) {
          expect(x >= 62 && x <= 698).toBe(true)
          expect(Math.abs(x - ball) >= 26).toBe(true)
          // The trail's top is at 17, and both reach 7 below their middle.
          expect(y + 7 < 17).toBe(true)
        }
        expect(Math.abs(cloth.x - whistle.x) >= 24).toBe(true)
      }
    }
  }
})

test('the whistle shows while an approval or question is open, and goes when it is answered', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const strip = await watch($)
  const isUp = async () => (await strip.source()).includes('class="whistle"')
  await $.session.state({ status: 'busy' })
  expect(await isUp()).toBe(false)
  for (const waitingFor of ['permission prompt', 'input needed'] as const) {
    await $.session.state({ status: 'waiting', waitingFor })
    expect(await isUp()).toBe(true)
    expect(await strip.alt()).toBe('Football field, ball at the start. Waiting for you')
    await $.session.state({ status: 'busy' })
    expect(await isUp()).toBe(false)
  }
  await strip.close()
})

test('a reply that ends in a question keeps the whistle up until your next message', async ($, on) => {
  engine(on)
  await $.session.start(START)
  const strip = await watch($)
  const isUp = async () => (await strip.source()).includes('class="whistle"')
  const end = { durationMs: 1, turnId: 'a', isAborted: false, reason: 'answer' } as const
  await $.turn.complete({ ...end, answer: 'Done.' })
  expect(await isUp()).toBe(false)
  await $.turn.complete({ ...end, answer: 'Done.\n\nWant me to commit it?' })
  await $.session.state({ status: 'idle' })
  expect(await isUp()).toBe(true)
  await $.prompt.submit(YOU)
  expect(await isUp()).toBe(false)
  await strip.close()

  expect(['Go?', '**Go?**\n', 'Shall I (or not?)'].every(endsWithQuestion)).toBe(true)
  expect(['Why? Because.', 'Done.', ''].some(endsWithQuestion)).toBe(false)
})

test('the whistle waits for a play to finish instead of starting it over', async ($, on) => {
  const { clock } = engine(on)
  await $.session.start(START)
  const strip = await watch($)
  await $.tool.call({ tool: PLAN, items: items('in_progress') })
  await $.turn.complete({ answer: 'Ship it?', durationMs: 1, turnId: 'a', isAborted: false, reason: 'answer' })
  const playing = await strip.source()
  expect(playing.includes('TOUCHDOWN')).toBe(true)
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' })
  expect(await strip.source()).toBe(playing)
  await clock.advance(TOUCHDOWN_MS + 200)
  expect((await strip.source()).includes('class="whistle"')).toBe(true)
  await strip.close()
})

test('picking a theme gets no whistle', async ($, on) => {
  const { answers, asked, box } = engine(on)
  await $.session.start(START)
  const strip = await watch($)
  let isUp = true
  box.onShown = async () => {
    await $.session.state({ status: 'waiting', waitingFor: 'input needed' })
    isUp = (await strip.source()).includes('class="whistle"')
  }
  answers.push('Packers')
  await $.command.run({ ...TYPED, args: '' })
  expect(asked.length).toBe(1)
  expect(isUp).toBe(false)
  await strip.close()
})

test('typing the command alone asks, marks the current theme and does what is picked', async ($, on) => {
  const { log, asked, answers } = engine(on)
  await $.session.start(START)
  // Five themes here, so they come two at a time.
  answers.push(MORE, MORE, 'Plain')
  expect((await $.command.run({ ...TYPED, args: '' })).text).toBe('Plain is on.')
  expect(asked).toEqual([
    ['Packers (current)', 'Cut Short', MORE, 'Off'],
    ['Empty', 'Plain', MORE, 'Off'],
    ['Rainy City', 'Refused', MORE, 'Off'],
  ])
  answers.push('Off')
  expect((await $.command.run({ ...TYPED, args: '' })).text).toMatch(/default Claude Code look is back/)
  answers.push('Packers')
  expect((await $.command.run({ ...TYPED, args: '' })).text).toBe('Packers is on.')
  expect(asked[4]?.at(-1)).toBe('Off (current)')
  expect(log).toEqual(['set Packers', 'set Plain', 'set Default', 'set Packers'])
})

test('closing the question changes nothing, drops no flag, and leaves numbers to type', async ($, on) => {
  const { log } = engine(on)
  await $.session.start(START)
  const strip = await watch($)
  expect((await $.command.run({ ...TYPED, args: '' })).text).toMatch(/^Nothing changed.*\n1\. Packers \(current\)/)
  expect((await strip.source()).includes('class="flag"')).toBe(false)
  await strip.close()
  expect((await $.command.run({ ...TYPED, args: '0' })).text).toMatch(/default Claude Code look is back/)
  expect((await $.command.run({ ...TYPED, args: '1' })).text).toBe('Packers is on.')
  expect(log).toEqual(['set Packers', 'set Default', 'set Packers'])
})

test('up to three themes fit in one question, and every one can be reached past that', () => {
  expect(choices(['packers'], 'packers', 0)).toEqual(['Packers (current)', 'Off'])
  expect(choices(['a', 'b', 'c'], undefined, 0)).toEqual(['A', 'B', 'C', 'Off (current)'])
  for (const count of [4, 5, 8, 9]) {
    const ids = Array.from({ length: count }, (_, i) => `t${i}`)
    const pages = Array.from({ length: Math.ceil(count / 2) }, (_, page) => choices(ids, 't0', page))
    expect(pages.every(page => page.length <= 4)).toBe(true)
    expect(pages.flat().filter(one => one.startsWith('T')).length).toBe(count)
    expect(choices(ids, 't0', pages.length)).toEqual(pages[0])
  }
})

test('a choice saved under an old name opens Packers', async ($, on) => {
  for (const old of ['game-day', 'game-day-next', 'game-day-classic']) {
    expect(currentId(old)).toBe('packers')
  }
  const { log } = engine(on, 'game-day')
  await $.session.start(START)
  expect(log).toEqual(['set Packers'])
})

const BESIDE = {
  plugin: 'scenes',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'desktop',
  props: { maxColumns: 0, floatRows: 0, floatColumns: 0, isWorking: false, view: {} },
} as const

/** Whether the backdrop is a moving shader, a held one, one that never rests, by its file, or just a picture. */
const motionOf = (drawn: unknown) => {
  const { type, props } = drawn as { type?: string; props?: { module?: string; values?: { awake?: number } } }

  return type !== 'Shader' ? type : props?.values === undefined ? props?.module : props.values.awake === 1 ? 'moving' : 'held'
}

test('Rainy City and Packers each lay a shader over one still picture', async ($, on) => {
  engine(on, 'rainy-city')
  await $.session.start(START)
  const city = await $.ui.render(backdrop('rainy-city'))
  expect(motionOf(city)).toBe('moving')
  expect(rainyCity.scene.svg).not.toMatch(/animation|<animate/)

  await $.command.run({ ...TYPED, args: 'packers' })
  const field = await $.ui.render(backdrop('packers'))
  expect(motionOf(field)).toBe('hooks/snow.ts')
  // The app draws a picture with any of these in it again on every frame.
  expect(packers.scene.svg).not.toMatch(/animation|transition|@keyframes|<animate|<set/i)
})

test('Rainy City holds still while the window is behind another, and Packers has no watcher', async ($, on) => {
  engine(on, 'rainy-city')
  await $.session.start(START)
  const beside = await $.ui.mount(BESIDE)
  await beside.setWindowFocused(false)
  expect(motionOf(await $.ui.render(backdrop('rainy-city')))).toBe('held')
  await beside.setWindowFocused(true)
  expect(motionOf(await $.ui.render(backdrop('rainy-city')))).toBe('moving')
  await beside.unmount()

  await $.command.run({ ...TYPED, args: 'packers' })
  expect(JSON.stringify(await $.ui.render(BESIDE))).not.toMatch(/watch/)
})

test('Rainy City holds still two minutes after the last thing happened, but never while Claude works', async ($, on) => {
  const { clock } = engine(on, 'rainy-city')
  await $.session.start(START)
  const now = async () => motionOf(await $.ui.render(backdrop('rainy-city')))
  await clock.advance(119_000)
  expect(await now()).toBe('moving')
  await clock.advance(2_000)
  expect(await now()).toBe('held')

  await $.session.state({ status: 'busy' })
  expect(await now()).toBe('moving')
  await clock.advance(600_000)
  expect(await now()).toBe('moving')

  await $.session.state({ status: 'idle' })
  await clock.advance(119_000)
  expect(await now()).toBe('moving')
  await clock.advance(2_000)
  expect(await now()).toBe('held')
})

/** Three steps by name, with this many done. */
const named = (done: number) =>
  ['Read the loader', 'Fix <byes> & ties', 'Run the tests'].map((content, i) => ({
    content,
    status: i < done ? ('completed' as const) : i === done ? ('in_progress' as const) : ('pending' as const),
  }))
const MOVES = /animation:(?!none)/

test('the city outside lights up once when Claude finishes, or in the preview, and not for a step or a failure', async ($, on) => {
  const { clock } = engine(on, 'rainy-city')
  await $.session.start(START)
  const lit = async () => ((await $.ui.render(backdrop('rainy-city'))) as { props?: { values?: { lit?: number } } }).props?.values?.lit
  await $.tool.call({ tool: PLAN, items: named(1) })
  expect(await lit()).toBe(0)
  await $.tool.call({ tool: 'Bash', command: 'exit 1' })
  expect(await lit()).toBe(0)

  await $.tool.call({ tool: PLAN, items: named(3) })
  expect(await lit()).toBe(1)
  await clock.advance(FINISH_MS + 200)
  expect(await lit()).toBe(0)
  // All of it is done already, so the end of the turn doesn't light it again.
  await $.tool.call({ tool: PLAN, items: named(3) })
  expect(await lit()).toBe(0)

  await $.command.run({ ...TYPED, args: 'preview working' })
  await clock.advance(1_000)
  expect(await lit()).toBe(0)
  await $.command.run({ ...TYPED, args: 'preview finished' })
  expect(await lit()).toBe(1)
  await clock.advance(FINISH_MS + 200)
  expect(await lit()).toBe(0)
})

test('the bridge shows the steps by name, sweeps once when one is done, and then has no motion in it', async ($, on) => {
  const { clock } = engine(on, 'rainy-city')
  await $.session.start(START)
  const strip = await watch($)
  expect(await strip.alt()).toBe('Bridge at night. Ready')
  expect(await strip.source()).not.toMatch(MOVES)

  await $.tool.call({ tool: PLAN, items: named(0) })
  expect(await strip.source()).toMatch(/Read the loader<.*Step 1 of 3</)
  expect(await strip.source()).not.toMatch(MOVES)

  await $.tool.call({ tool: PLAN, advance: true })
  expect(await strip.source()).toMatch(/Fix &lt;byes&gt; &amp; ties<.*Step 2 of 3</)
  expect(await strip.source()).toMatch(/\.front\{animation/)
  // The same list again says nothing new, so the sweep is not started over.
  const during = await strip.source()
  await $.tool.call({ tool: PLAN, items: named(1) })
  expect(await strip.source()).toBe(during)
  await clock.advance(SWEEP_MS + 200)
  const rested = await strip.source()
  expect(rested).not.toMatch(MOVES)

  // Nothing but progress redraws it: not work starting and stopping, not the scene coming to rest.
  await $.session.state({ status: 'busy' })
  await $.session.state({ status: 'idle' })
  await clock.advance(200_000)
  expect(await strip.source()).toBe(rested)
  await strip.close()
})

test('a finished bridge lights up whole, glows, settles, and starts over with the next turn', async ($, on) => {
  const { clock } = engine(on, 'rainy-city')
  await $.session.start(START)
  const strip = await watch($)
  await $.tool.call({ tool: PLAN, items: named(2) })
  await clock.advance(SWEEP_MS + 200)
  await $.turn.complete({ answer: 'Done.', durationMs: 1, turnId: 'a', isAborted: false, reason: 'answer' })
  expect(await strip.source()).toMatch(/\.crown\{animation/)
  expect(await strip.source()).toMatch(/All done<.*3 of 3 steps</)
  await clock.advance(FINISH_MS + 200)
  expect(await strip.source()).toMatch(/class="crown"/)
  expect(await strip.source()).not.toMatch(MOVES)

  await $.turn.start({ text: 'next', turnId: 'b' })
  expect(await strip.alt()).toBe('Bridge at night. Ready')
  await strip.close()
})

test('a failure dims the bridge and blinks a red bulb until your next message', async ($, on) => {
  const { clock } = engine(on, 'rainy-city')
  await $.session.start(START)
  const strip = await watch($)
  await $.tool.call({ tool: PLAN, items: named(1) })
  await clock.advance(SWEEP_MS + 200)
  const before = await strip.source()
  await $.tool.call({ tool: 'Bash', command: 'exit 1' })
  expect(await strip.source()).toMatch(/\.lights\{animation:dim/)
  await clock.advance(FAIL_MS + 200)
  const failed = await strip.source()
  expect(failed).toMatch(/opacity="0.45"/)
  expect(failed).toMatch(/Failed at step 2 of 3/)
  expect(failed).toMatch(/\.alarm\{animation/)
  expect(failed).not.toMatch(/\.lights\{animation/)

  // Two minutes with nothing happening: the bulb stays lit, and still.
  await clock.advance(121_000)
  expect(await strip.source()).toMatch(/class="alarm"/)
  expect(await strip.source()).not.toMatch(MOVES)

  // A command is not a message.
  await $.command.run({ ...TYPED, args: 'nothing like it' })
  expect(await strip.source()).toMatch(/class="alarm"/)
  await $.prompt.submit(YOU)
  expect(await strip.source()).toBe(before)
  await strip.close()
})

test('past a failure the lights come back, and the red bulb stays where it was', () => {
  const failed = failBridge(settleBridge(runBridge(NO_BRIDGE, { items: named(1) })))
  const past = settleBridge(runBridge(settleBridge(failed), { advance: true }))
  expect(past.failedAt).toBe(1 / 3)
  expect(drawBridge(past)).toMatch(/class="alarm"/)
  expect(drawBridge(past)).not.toMatch(/opacity="0.45"/)
  expect(describeBridge(past, true)).toMatch(/Step 3 of 3\. Something failed earlier$/)
  // Failing again further on moves the bulb there. Failing twice in one place changes nothing.
  expect(failBridge(past).failedAt).toBe(2 / 3)
  expect(failBridge(failed)).toBe(failed)
  expect(drawBridge(answeredBridge(past))).not.toMatch(/alarm/)
})

test('the bridge previews working, finished and failed, and gives the real one back', async ($, on) => {
  const { clock } = engine(on, 'rainy-city')
  await $.session.start(START)
  const strip = await watch($)
  await $.tool.call({ tool: PLAN, items: named(1) })
  await clock.advance(SWEEP_MS + 200)
  const before = await strip.source()

  await $.command.run({ ...TYPED, args: 'preview working' })
  expect(await strip.alt()).toMatch(/Step 1 of 4/)
  await clock.advance(1300)
  expect(await strip.alt()).toMatch(/Step 2 of 4/)
  await $.command.run({ ...TYPED, args: 'preview finished' })
  expect(await strip.alt()).toMatch(/All done/)
  await clock.advance(5600)
  expect(await strip.source()).toBe(before)
  await $.command.run({ ...TYPED, args: 'preview failed' })
  expect(await strip.alt()).toMatch(/Failed at step 3 of 4/)
  await clock.advance(7600)
  expect(await strip.source()).toBe(before)

  expect((await $.command.run({ ...TYPED, args: 'preview flag' })).text).toMatch(/Rainy City has no preview called "flag"/)
  await $.command.run({ ...TYPED, args: 'packers' })
  expect((await $.command.run({ ...TYPED, args: 'preview failed' })).text).toMatch(/Packers has no preview called "failed"/)
  expect((await strip.source()).includes('class="ball"')).toBe(true)
  await strip.close()
})

test('every bridge draws clean, whatever the number of steps, and fits the size of a small picture', () => {
  for (const count of [1, 2, 3, 7, 12]) {
    for (let done = 0; done <= count; done += 1) {
      const items = Array.from({ length: count }, (_, i) => ({ content: `Step with quite a long name, number ${i}`, status: i < done ? ('completed' as const) : ('pending' as const) }))
      const bridge = runBridge(NO_BRIDGE, { items })
      for (const one of [bridge, settleBridge(bridge), failBridge(bridge)]) {
        const source = drawBridge(one)
        expect(source).not.toMatch(/NaN|undefined|Infinity/)
        expect(source.length < 30_000).toBe(true)
      }
    }
  }
})

test('the towers are gray until the light reaches them, then gold, and a few windows are faintly on at Ready', () => {
  const at = (done: number) => runBridge(NO_BRIDGE, { items: named(done) })
  const golds = (source: string) => (source.match(/<g class="gold\d+">/g) ?? []).length
  const ready = drawBridge(NO_BRIDGE)
  expect(golds(ready)).toBe(0)
  expect(ready).not.toMatch(/#c99d6a/)
  expect(ready).toMatch(/stroke="#ffd07c" stroke-opacity="0.42"/)
  expect(ready).not.toMatch(MOVES)
  // The towers stand 29% and 73% of the way along, so of three steps the first passes one and the last the other.
  expect([0, 1, 2, 3].map(done => golds(drawBridge(settleBridge(at(done)))))).toEqual([0, 1, 1, 2])
  // While it plays, only the tower being passed changes, and nothing is left moving after.
  const passing = runBridge(settleBridge(at(0)), { advance: true })
  expect(drawBridge(passing).match(/\.gold\d+\{animation/g)?.length).toBe(1)
  expect(drawBridge(settleBridge(passing))).not.toMatch(MOVES)
  // A failure doesn't turn a tower back.
  expect(golds(drawBridge(settleBridge(failBridge(settleBridge(at(1))))))).toBe(1)
})

test('the bridge has a navy card behind the picture, and the football field has none', async ($, on) => {
  engine(on, 'rainy-city')
  await $.session.start(START)
  const city = JSON.stringify(await $.ui.render(BAND))
  expect(city).toMatch(/"backgroundColor":"#080f1c"/)
  expect(city.indexOf('#080f1c') < city.indexOf('Bridge at night')).toBe(true)
  await $.command.run({ ...TYPED, args: 'packers' })
  expect(JSON.stringify(await $.ui.render(BAND))).not.toMatch(/backgroundColor/)
})
