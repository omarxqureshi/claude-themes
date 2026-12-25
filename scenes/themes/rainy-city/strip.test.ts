import { expect, test } from 'claude-code/testing'

import { backdrop, BAND, BESIDE, engine, items, motionOf, PLAN, START, TYPED, watch, YOU } from '../../hooks/testing'
import bridge, { FAIL_MS, FINISH_MS, SWEEP_MS } from './strip'
import type { Bridge } from './strip'

const { answer, describe, fail, run, settle, start } = bridge
const draw = (now: Bridge) => bridge.draw(now, { isWorking: false, isResting: false })

/** Three steps by name, with this many done. */
const named = (done: number) =>
  ['Read the loader', 'Fix <byes> & ties', 'Run the tests'].map((content, i) => ({
    content,
    status: i < done ? ('completed' as const) : i === done ? ('in_progress' as const) : ('pending' as const),
  }))
const MOVES = /animation:(?!none)/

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
  const failed = fail(settle(run(start, { items: named(1) })))
  const past = settle(run(settle(failed), { advance: true }))
  expect(past.failedAt).toBe(1 / 3)
  expect(draw(past)).toMatch(/class="alarm"/)
  expect(draw(past)).not.toMatch(/opacity="0.45"/)
  expect(describe(past, true)).toMatch(/Step 3 of 3\. Something failed earlier$/)
  // Failing again further on moves the bulb there. Failing twice in one place changes nothing.
  expect(fail(past).failedAt).toBe(2 / 3)
  expect(fail(failed)).toBe(failed)
  expect(draw(answer(past))).not.toMatch(/alarm/)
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
      const now = run(start, { items })
      for (const one of [now, settle(now), fail(now)]) {
        const source = draw(one)
        expect(source).not.toMatch(/NaN|undefined|Infinity/)
        expect(source.length < 30_000).toBe(true)
      }
    }
  }
})

test('the towers are gray until the light reaches them, then gold, and a few windows are faintly on at Ready', () => {
  const at = (done: number) => run(start, { items: named(done) })
  const golds = (source: string) => (source.match(/<g class="gold\d+">/g) ?? []).length
  const ready = draw(start)
  expect(golds(ready)).toBe(0)
  expect(ready).not.toMatch(/#c99d6a/)
  expect(ready).toMatch(/stroke="#ffd07c" stroke-opacity="0.42"/)
  expect(ready).not.toMatch(MOVES)
  // The towers stand 29% and 73% of the way along, so of three steps the first passes one and the last the other.
  expect([0, 1, 2, 3].map(done => golds(draw(settle(at(done)))))).toEqual([0, 1, 1, 2])
  // While it plays, only the tower being passed changes, and nothing is left moving after.
  const passing = run(settle(at(0)), { advance: true })
  expect(draw(passing).match(/\.gold\d+\{animation/g)?.length).toBe(1)
  expect(draw(settle(passing))).not.toMatch(MOVES)
  // A failure doesn't turn a tower back.
  expect(golds(draw(settle(fail(settle(at(1))))))).toBe(1)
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
