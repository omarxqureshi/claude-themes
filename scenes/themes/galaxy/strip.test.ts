import { expect, test } from 'claude-code/testing'

import { backdrop, BAND, BESIDE, engine, motionOf, PLAN, START, TYPED, watch, YOU } from '../../hooks/testing'
import type { NamedSteps } from '../../hooks/named-steps'
import galaxy, { MOTION_TABLE } from './scene'
import stardust, { FAIL_MS, FINISH_MS, TRAVEL_MS } from './strip'

const { answer, fail, run, settle, start } = stardust
const draw = (now: NamedSteps) => stardust.draw(now, { isWorking: false, isResting: false })

/** Three steps by name, with this many done. */
const named = (done: number) =>
  ['Read the loader', 'Fix <byes> & ties', 'Run the tests'].map((content, i) => ({
    content,
    status: i < done ? ('completed' as const) : i === done ? ('in_progress' as const) : ('pending' as const),
  }))
const MOVES = /animation:(?!none)/
/** Where the gold star is, across. */
const starAt = (source: string) => Number(/class="star"><g transform="translate\(([\d.]+) /.exec(source)?.[1])

test('Galaxy holds still behind another window and after two idle minutes, but not while Claude works', async ($, on) => {
  const { clock } = engine(on, 'galaxy')
  await $.session.start(START)
  const now = async () => motionOf(await $.ui.render(backdrop('galaxy')))
  const beside = await $.ui.mount(BESIDE)
  await beside.setWindowFocused(false)
  expect(await now()).toBe('held')
  await beside.setWindowFocused(true)
  expect(await now()).toBe('moving')
  await beside.unmount()

  await clock.advance(121_000)
  expect(await now()).toBe('held')
  await $.session.state({ status: 'busy' })
  await clock.advance(600_000)
  expect(await now()).toBe('moving')
})

test('the star moves on once for each step, names it, and then has no motion in it', async ($, on) => {
  const { clock } = engine(on, 'galaxy')
  await $.session.start(START)
  const strip = await watch($)
  expect(await strip.alt()).toBe('Constellation. Ready')
  expect(await strip.source()).not.toMatch(MOVES)

  await $.tool.call({ tool: PLAN, items: named(0) })
  expect(await strip.source()).toMatch(/Read the loader<.*Step 1 of 3</)
  await $.tool.call({ tool: PLAN, advance: true })
  expect(await strip.source()).toMatch(/Fix &lt;byes&gt; &amp; ties<.*Step 2 of 3</)
  expect(await strip.source()).toMatch(/\.star\{animation:travel/)
  // The same list again says nothing new, so it is not started over.
  const during = await strip.source()
  await $.tool.call({ tool: PLAN, items: named(1) })
  expect(await strip.source()).toBe(during)
  await clock.advance(TRAVEL_MS + 200)
  expect(await strip.source()).not.toMatch(MOVES)
  await strip.close()
})

test('a finish bursts once, brightens the sky with it, settles, and starts over with the next turn', async ($, on) => {
  const { clock } = engine(on, 'galaxy')
  await $.session.start(START)
  const strip = await watch($)
  const lit = async () => ((await $.ui.render(backdrop('galaxy'))) as { props?: { values?: { lit?: number } } }).props?.values?.lit
  await $.tool.call({ tool: PLAN, items: named(2) })
  await clock.advance(TRAVEL_MS + 200)
  expect(await lit()).toBe(0)
  await $.turn.complete({ answer: 'Done.', durationMs: 1, turnId: 'a', isAborted: false, reason: 'answer' })
  expect(await strip.source()).toMatch(/\.burst\{animation/)
  expect(await strip.source()).toMatch(/All done<.*3 of 3 steps</)
  expect(await lit()).toBe(1)
  await clock.advance(FINISH_MS + 200)
  expect(await strip.source()).toMatch(/class="burst"/)
  expect(await strip.source()).not.toMatch(MOVES)
  expect(await lit()).toBe(0)

  await $.turn.start({ text: 'next', turnId: 'b' })
  expect(await strip.alt()).toBe('Constellation. Ready')
  await strip.close()
})

test('a failure dims it and leaves a still red ring until your next message', async ($, on) => {
  const { clock } = engine(on, 'galaxy')
  await $.session.start(START)
  const strip = await watch($)
  await $.tool.call({ tool: PLAN, items: named(1) })
  await clock.advance(TRAVEL_MS + 200)
  const before = await strip.source()
  await $.tool.call({ tool: 'Bash', command: 'exit 1' })
  expect(await strip.source()).toMatch(/\.lights\{animation:dim/)
  await clock.advance(FAIL_MS + 200)
  expect(await strip.source()).toMatch(/class="failed".*Failed at step 2 of 3/)
  expect(await strip.source()).not.toMatch(MOVES)
  await $.prompt.submit(YOU)
  expect(await strip.source()).toBe(before)
  await strip.close()
})

test('past a failure the lights come back, and the ring stays where it was', () => {
  const failed = fail(settle(run(start, { items: named(1) })))
  const past = run(settle(failed), { advance: true })
  expect(draw(past)).toMatch(/\.lights\{animation:rise/)
  expect(draw(settle(past))).toMatch(/class="failed"/)
  expect(draw(settle(past))).not.toMatch(/opacity="0.45"/)
  expect(fail(failed)).toBe(failed)
  expect(draw(answer(past))).not.toMatch(/class="failed"/)
})

test('it draws clean for any number of steps, and the star only ever moves forward, clear of the words', () => {
  for (const count of [1, 2, 3, 7, 12, 30]) {
    let last = 0
    for (let done = 0; done <= count; done += 1) {
      const items = Array.from({ length: count }, (_, i) => ({ content: `Step with quite a long name, number ${i}`, status: i < done ? ('completed' as const) : ('pending' as const) }))
      const now = run(start, { items })
      for (const one of [now, settle(now), fail(now)]) {
        expect(draw(one)).not.toMatch(/NaN|undefined|Infinity/)
        expect(draw(one).length < 30_000).toBe(true)
      }
      const at = starAt(draw(settle(now)))
      expect(at > last && at <= 560).toBe(true)
      last = at
    }
  }
})

test('the preview plays and gives the real one back', async ($, on) => {
  const { clock } = engine(on, 'galaxy')
  await $.session.start(START)
  const strip = await watch($)
  const before = await strip.source()
  await $.command.run({ ...TYPED, args: 'preview failed' })
  expect(await strip.alt()).toMatch(/Failed at step 3 of 4/)
  await clock.advance(6_100)
  expect(await strip.source()).toBe(before)
  expect(JSON.stringify(await $.ui.render(BAND))).toMatch(/"backgroundColor":"#0a1122"/)
  await strip.close()
})

test('stars keep their distance, and nothing bright is behind the words or the message box in the usual layout', () => {
  // The words and the message box together, in the scene's units.
  const [left, right] = [476, 1420]
  const stars = [...galaxy.scene.svg.matchAll(/<circle cx="(\d+)" cy="(\d+)" r="([\d.]+)" fill="url\(#halo/g)].map(one => ({ x: Number(one[1]), y: Number(one[2]), radius: Number(one[3]) / 2.5 }))
  expect(stars.length).toBe(15)
  for (const [i, a] of stars.entries()) {
    expect(a.x + a.radius * 1.1 < left || a.x - a.radius * 1.1 > right).toBe(true)
    for (const b of stars.slice(i + 1)) {
      expect(Math.hypot(a.x - b.x, a.y - b.y) > 110).toBe(true)
    }
  }
  for (const [x, , radius] of MOTION_TABLE) {
    expect(x + radius < left || x - radius > right).toBe(true)
  }

  const cameo = /<g id="galaxy-cameo">(.*?)<\/g>/.exec(galaxy.scene.svg)?.[1] ?? ''
  const places = [...cameo.matchAll(/[MLQ ](\d{3,4}(?:\.\d)?) (\d{3}(?:\.\d)?)/g)].map(one => Number(one[1])).filter(x => x > 1000)
  expect(places.length > 40).toBe(true)
  expect(Math.min(...places) > right && Math.max(...places) < 1600).toBe(true)
})
