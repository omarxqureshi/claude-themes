import { expect, test } from 'claude-code/testing'

import { backdrop, BAND, BESIDE, engine, motionOf, PLAN, START, TYPED, watch, YOU } from '../../hooks/testing'
import { REACH } from './worlds'
import type { NamedSteps } from '../../hooks/named-steps'
import galaxy, { MOTION_TABLE, SPRITE_SLOTS } from './scene'
import stardust, { FAIL_MS, FINISH_MS, hueOf, TRAVEL_MS } from './strip'

const { answer, fail, run, settle, start } = stardust
const draw = (now: NamedSteps) => stardust.draw(now, { isWorking: false, isResting: false })

/** Three steps by name, with this many done. */
const named = (done: number) =>
  ['Read the loader', 'Fix <byes> & ties', 'Run the tests'].map((content, i) => ({
    content,
    status: i < done ? ('completed' as const) : i === done ? ('in_progress' as const) : ('pending' as const),
  }))
const MOVES = /animation:(?!none)/
/** The middle of each world but a lit one, across. */
const middles = (source: string) => [...source.matchAll(/<circle cx="([\d.]+)" cy="28" r="23"/g)].map(one => Number(one[1]))
/** Where the gold star is, across. */
const starAt = (source: string) => Number(/class="star"(?: opacity="0")?><g transform="translate\(([\d.]+) /.exec(source)?.[1])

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

test('the star moves on once for each step, says which it is, and then has no motion in it', async ($, on) => {
  const { clock } = engine(on, 'galaxy')
  await $.session.start(START)
  const strip = await watch($)
  expect(await strip.alt()).toBe('0 of 6 worlds passed. Ready')
  expect(await strip.source()).not.toMatch(MOVES)

  await $.tool.call({ tool: PLAN, items: named(0) })
  expect(await strip.source()).toMatch(/>Ready<.*Step 1 of 3</)
  expect(await strip.alt()).toMatch(/Read the loader\. Step 1 of 3$/)
  await $.tool.call({ tool: PLAN, advance: true })
  expect(await strip.source()).toMatch(/Step 2 of 3</)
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
  expect(await strip.source()).toMatch(/All done<.*Step 3 of 3</)
  expect(await lit()).toBe(1)
  await clock.advance(FINISH_MS + 200)
  expect(await strip.source()).toMatch(/class="burst"/)
  expect(await strip.source()).not.toMatch(MOVES)
  expect(await lit()).toBe(0)

  await $.turn.start({ text: 'next', turnId: 'b' })
  expect(await strip.alt()).toBe('0 of 6 worlds passed. Ready')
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
  expect(await strip.source()).toMatch(/class="failed".*>Failed<.*Step 2 of 3/)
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
      if (done === count) {
        // It has flown into the last world.
        expect(draw(settle(now))).not.toMatch(/class="star"/)
        expect(starAt(draw(now)) > last).toBe(true)
        continue
      }
      const at = starAt(draw(settle(now)))
      expect(at > last && at < 690).toBe(true)
      last = at
    }
  }
})

test('the star glows only while Claude works on a step and somebody is looking', () => {
  const still = { isWorking: false, isResting: false }
  const working = { isWorking: true, isResting: false }
  const now = settle(run(start, { items: named(1) }))
  expect(stardust.draw(now, working)).toMatch(/\.glow\{animation:glow [\d.]+s steps\(8\)/)
  // Reduce Motion turns it off too.
  expect(stardust.draw(now, working)).toMatch(/prefers-reduced-motion:reduce\)\{\*\{animation:none!important/)
  expect(stardust.draw(now, still)).not.toMatch(MOVES)
  expect(stardust.draw(now, { isWorking: true, isResting: true })).not.toMatch(MOVES)
  for (const other of [start, settle(run(start, { items: named(3) })), settle(fail(now))]) {
    expect(stardust.draw(other, working)).not.toMatch(MOVES)
    expect(stardust.blinks?.(other)).toBe(false)
  }
})

test('the glow stops in the app when the window goes behind another', async ($, on) => {
  engine(on, 'galaxy')
  await $.session.start(START)
  await $.tool.call({ tool: PLAN, items: named(0) })
  const strip = async () => JSON.stringify(await $.ui.render({ ...BAND, props: { ...BAND.props, isWorking: true } }))
  const beside = await $.ui.mount(BESIDE)
  expect(await strip()).toMatch(/animation:glow/)
  await beside.setWindowFocused(false)
  expect(await strip()).not.toMatch(/animation:glow/)
  await beside.setWindowFocused(true)
  expect(await strip()).toMatch(/animation:glow/)
  await beside.unmount()
})

test('each of the six worlds is done with a crown, active, or ahead and still in color', () => {
  const six = (done: number) => ({ items: Array.from({ length: 6 }, (_, i) => ({ content: 'step', status: i < done ? ('completed' as const) : i === done ? ('in_progress' as const) : ('pending' as const) })) })
  const states = (source: string) => [...source.matchAll(/class="world (\w+)"( opacity="([\d.]+)")?/g)].map(one => ({ state: one[1], opacity: Number(one[3] ?? 1) }))
  const crowns = (source: string) => (source.match(/class="crown/g) ?? []).length

  // Before any steps they are all waiting.
  expect(states(draw(start)).map(one => one.state)).toEqual(Array(6).fill('ahead'))
  for (let done = 0; done <= 6; done += 1) {
    const source = draw(settle(run(start, six(done))))
    const seen = states(source)
    expect(seen.map(one => one.state)).toEqual(Array.from({ length: 6 }, (_, i) => (i < done ? 'done' : i === done ? 'active' : 'ahead')))
    expect(seen.every(one => (one.state === 'ahead' ? one.opacity >= 0.6 && one.opacity <= 0.72 : one.opacity === 1))).toBe(true)
    expect(crowns(source)).toBe(done)
  }
})

test('the line is straight, gold only as far as the star, which never stops on a world', () => {
  const worlds = middles(draw(start))
  expect(worlds.length).toBe(6)
  for (const count of [1, 2, 3, 4, 5, 6, 7, 9, 12, 30]) {
    for (let done = 0; done <= count; done += 1) {
      const items = Array.from({ length: count }, (_, i) => ({ content: 'step', status: i < done ? ('completed' as const) : ('pending' as const) }))
      const source = draw(settle(run(start, { items })))
      const at = done === count ? 690 : starAt(source)
      expect(source).toMatch(/class="track" d="M24 28H690"/)
      expect(/class="behind"[^>]*><path d="M24 28H([\d.]+)"/.exec(source)?.[1]).toBe(done === 0 ? undefined : String(at))
      if (done === count) {
        continue
      }
      // Its own points reach 10.
      expect(worlds.every(x => Math.abs(x - at) > 10 + REACH)).toBe(true)
    }
  }
})

test('the start of the line is an unlit socket, which the star lights up as Claude starts', () => {
  const working = { isWorking: true, isResting: false }
  // Nothing to do: only the socket.
  expect(draw(start)).toMatch(/class="socket"/)
  expect(draw(start)).not.toMatch(/class="star"/)
  // Lit as soon as Claude starts, before there are any steps, and while the first one waits.
  for (const source of [stardust.draw(start, working), draw(run(start, { items: named(0) }))]) {
    expect(starAt(source)).toBe(24)
  }
  // It stays behind, the same, however far the star has gone.
  const socket = (source: string) => /<path class="socket"[^>]*>/.exec(source)?.[0]
  for (const done of [1, 2, 3]) {
    const now = run(start, { items: named(done) })
    for (const one of [now, settle(now), fail(now)]) {
      expect(socket(draw(one))).toBe(socket(draw(start)))
    }
  }
})

test('at the finish the last world is the light: no star beside it, and sparkles all around it, clear of the words', () => {
  const now = run(start, { items: named(3) })
  const source = draw(settle(now))
  expect(source).not.toMatch(/class="star"/)
  expect(source).not.toMatch(MOVES)
  expect(source).toMatch(/<g transform="translate\(690 28\) scale\(1\.1\)"><circle class="bloom" r="25\.\d+" fill="url\(#stardust-aura\)" opacity="0\.85"\/>/)
  const sparkles = (/<path class="burst" d="([^"]+)"/.exec(source)?.[1] ?? '').split('M').slice(1).map(one => {
    const spots = [...one.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(spot => [Number(spot[1]), Number(spot[2])] as const)
    const [across, down] = [spots.map(spot => spot[0]), spots.map(spot => spot[1])]

    return { left: Math.min(...across), right: Math.max(...across), top: Math.min(...down), bottom: Math.max(...down) }
  })
  expect(sparkles.length).toBe(5)
  // On both sides of it, whole, and short of "Step 30 of 30", which starts at about 736.
  expect(sparkles.some(one => one.right < 690) && sparkles.some(one => one.left > 690)).toBe(true)
  expect(sparkles.every(one => one.top > 0 && one.bottom < 56 && one.right < 728)).toBe(true)
  // Before that there is no gold light, and the star flies in and fades.
  expect(draw(settle(run(start, { items: named(2) })))).not.toMatch(/stardust-aura/)
  expect(draw(now)).toMatch(/\.star\{animation:travel [^}]*,merge /)
  // The bloom plays once, and moves nothing but its size and how solid it is.
  const bloom = /\.bloom\{animation:([^}]*)\}@keyframes bloom\{((?:[^{}]*\{[^}]*\})+)\}/.exec(draw(now))
  expect(bloom?.[1]).not.toMatch(/infinite/)
  expect((bloom?.[2]?.match(/[\w-]+(?=:)/g) ?? []).every(one => one === 'opacity' || one === 'transform')).toBe(true)
})

test('the line, the worlds and the words share one middle, with even margins', () => {
  const source = draw(settle(run(start, { items: named(1) })))
  const [, width = 0, height = 0] = /viewBox="0 0 (\d+) (\d+)"/.exec(source)?.map(Number) ?? []
  const [, from = 0, line = 0] = /class="track" d="M(\d+) (\d+)H/.exec(source)?.map(Number) ?? []
  expect(line).toBe(height / 2)
  // Capitals are about 0.71 of their size tall, so this is the middle of the two lines of words.
  const [title, note] = [...source.matchAll(/<text x="(\d+)" y="([\d.]+)"[^>]*font-size="(\d+)"/g)].map(one => ({ x: Number(one[1]), y: Number(one[2]), size: Number(one[3]) }))
  expect(Math.abs(((title?.y ?? 0) - (title?.size ?? 0) * 0.71 + (note?.y ?? 0)) / 2 - line) < 1).toBe(true)
  // The socket is on the start of the line, and as far in as the words are. Its outline reaches 0.7 further out.
  const [, middle = 0, down = 0] = /class="socket" transform="translate\((\d+) (\d+)\)"/.exec(source)?.map(Number) ?? []
  expect([middle, down]).toEqual([from, line])
  const socket = /class="socket"[^>]* d="([^"]+)"/.exec(source)?.[1] ?? ''
  const left = middle + Math.min(...[...socket.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(one => Number(one[1]))) - 0.7
  expect(Math.abs(left - (width - (title?.x ?? 0))) < 1).toBe(true)
  const worlds = middles(source)
  expect(new Set(worlds.slice(1).map((x, i) => x - (worlds[i] ?? 0))).size).toBe(1)
  // As much room before the first world as between the last and the words, which are about 62 wide.
  expect(Math.abs((worlds[0] ?? 0) - left - (width - 14 - 62 - (worlds[5] ?? 0))) <= 2).toBe(true)
  expect([...source.matchAll(/class="crown[^>]*><path transform="translate\([\d.]+ ([\d.]+)\)/g)].every(one => Number(one[1]) + 4 < height)).toBe(true)
})

test('your art glows in the color that covers most of it, not the one with most pieces', () => {
  const patch = '<path fill="#a05020" d="M0 0l2 0 0 2-2 0z"/>'
  const [r = 0, g = 0, b = 0] = (hueOf(`<path fill="#30a020" d="M0 0l90 0 0 90-90 0z"/>${patch.repeat(9)}`)?.match(/\w\w/g) ?? []).map(part => parseInt(part, 16))
  expect(g > r && g > b).toBe(true)
  expect(hueOf('<circle r="9"/>')).toBe(undefined)
})

test('every world glows in a color of its own', () => {
  const glows = [...draw(start).matchAll(/id="stardust-halo\d"><stop [^>]*stop-color="(#\w{6})"/g)].map(one => one[1])
  expect(glows.length).toBe(6)
  expect(new Set(glows).size > 3).toBe(true)
})

test('no color of star comes twice in the same margin', () => {
  for (const side of ['left', 'right']) {
    const colors = SPRITE_SLOTS.filter(slot => slot.id.startsWith(side)).map(slot => slot.color)
    expect(new Set(colors).size).toBe(colors.length)
  }
})

test('the words are easy to read on the card, failed or not', () => {
  const light = (color: string) => {
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16) / 255).map(part => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))

    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const now = settle(run(start, { items: named(1) }))
  for (const source of [draw(start), draw(now), draw(settle(fail(now)))]) {
    const words = [...source.matchAll(/<text [^>]*fill="(#\w{6})"/g)].map(one => one[1] ?? '')
    expect(words.length > 0).toBe(true)
    expect(words.every(color => (light(color) + 0.05) / (light(stardust.card?.fill ?? '#ffffff') + 0.05) > 7)).toBe(true)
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
  expect(JSON.stringify(await $.ui.render(BAND))).toMatch(/"backgroundColor":"#0a1022"/)
  await strip.close()
})

test('stars keep their distance, and nothing bright is behind the words or the message box in the usual layout', () => {
  // The words and the message box together, in the scene's units.
  const [left, right] = [476, 1420]
  const stars = [...galaxy.scene.svg.matchAll(/<circle cx="(\d+)" cy="(\d+)" r="([\d.]+)" fill="url\(#halo/g)].map(one => ({ x: Number(one[1]), y: Number(one[2]), radius: Number(one[3]) / 2.5 }))
  expect(stars.length).toBe(16)
  expect(stars.length).toBe(SPRITE_SLOTS.filter(slot => slot.layer === 2).length)
  for (const [i, a] of stars.entries()) {
    expect(a.x + a.radius * 1.1 < left || a.x - a.radius * 1.1 > right).toBe(true)
    for (const b of stars.slice(i + 1)) {
      expect(Math.hypot(a.x - b.x, a.y - b.y) > 120).toBe(true)
    }
  }
  for (const [x, , radius] of MOTION_TABLE.slice(9, 31)) {
    expect(x + radius < left || x - radius > right).toBe(true)
  }
  // Shooting stars stay on one side of the words, and above the comet.
  const paths = MOTION_TABLE.slice(0, 8)
  for (const [fromX, fromY, toX, toY] of paths) {
    expect(Math.max(fromX, toX) < left || Math.min(fromX, toX) > right).toBe(true)
    expect(Math.max(fromY, toY) < 660).toBe(true)
  }
  expect(new Set(paths.map(([a, b, c, d]) => Math.round(Math.atan2(d - b, c - a) * 10))).size > 5).toBe(true)
  // The ones behind the words are few, blurred and dim.
  expect(SPRITE_SLOTS.filter(slot => slot.layer === 1).length).toBe(3)
  expect(galaxy.scene.svg).toMatch(/<g class="far" opacity="0\.2" filter="url\(#haze\)">/)

  // The cameo and the arc under it, beside the message box.
  const [, x, , width] = /<svg id="galaxy-cameo" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"/.exec(galaxy.scene.svg)?.map(Number) ?? []
  expect((x ?? 0) > right && (x ?? 0) + (width ?? 0) < 1600).toBe(true)
  const [middle = 0, , reach = 0] = MOTION_TABLE[8] ?? []
  expect(middle - reach > right && middle + reach < 1600).toBe(true)
})
