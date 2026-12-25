import { expect, test } from 'claude-code/testing'

import { endsWithQuestion, progress } from '../../hooks/strip'
import { BAND, engine, FAIL, items, PLAN, START, TYPED, watch, YOU } from '../../hooks/testing'
import football, { FLAG_MS, TOUCHDOWN_MS } from './strip'
import type { Drive } from './strip'

const draw = (drive: Drive) => football.draw(drive, { isWorking: false, isResting: false })
const waiting = (drive: Drive) => football.wait?.(drive, 'box') ?? drive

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
  let drive = football.run({ steps: [], from: 0 }, { items: items('in_progress', 'pending', 'pending', 'pending') })
  drive = football.run(drive, { advance: true })
  expect(progress(drive.steps)).toBe(0.25)
  drive = football.run(drive, { done: [2], start: 4 })
  expect(drive).toEqual({ steps: ['completed', 'completed', 'pending', 'in_progress'], from: 0.25 })
  drive = football.finish(football.run(drive, { done: [3] }))
  expect(progress(drive.steps)).toBe(1)
})

test('the strip has GB in both end zones until the ball takes the far one', () => {
  const count = (source: string) => source.split('>GB<').length - 1
  expect(count(draw({ steps: ['pending'], from: 0 }))).toBe(2)
  expect(count(draw({ steps: ['completed'], from: 0 }))).toBe(1)
})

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
        const source = draw(waiting({ ...field(count, done), flag }))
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
