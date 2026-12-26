import { expect, test } from 'claude-code/testing'

import { MOTIONS, STRIPS } from '../themes'
import galaxy from '../themes/galaxy/scene'
import packers from '../themes/packers/scene'
import rainyCity from '../themes/rainy-city/scene'
import { checkColors } from './make-colors.js'
import { choices, currentId, listThemes, MORE, NO_THEME, pick } from './picker'
import { backdrop, BAND, engine, entry, motionOf, START, TYPED, watch } from './testing'

test('Packers comes first, and a theme goes by its name or number', () => {
  const ids = listThemes([...['zebra', 'packers', 'alps', 'off'].map(entry), { ...entry('index.tsx'), kind: 'file' as const }])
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
  expect(reads).toEqual(['packers'])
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
  expect(reads).toEqual(['plain'])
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

test('every theme is something the app will draw', () => {
  for (const theme of [packers, rainyCity, galaxy]) {
    expect(checkColors(theme.colors).filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
    expect(theme.scene.svg.length < 55_000).toBe(true)
    expect(theme.scene.svg.includes('NaN')).toBe(false)
    // What it asks for by name is there.
    expect(theme.strip in STRIPS).toBe(true)
    expect(theme.scene.motion in MOTIONS).toBe(true)
  }
})

test('typing the command alone asks, marks the current theme and does what is picked', async ($, on) => {
  const { log, asked, answers } = engine(on)
  await $.session.start(START)
  // Seven themes here, so they come two at a time.
  answers.push(MORE, MORE, 'Plain')
  expect((await $.command.run({ ...TYPED, args: '' })).text).toBe('Plain is on.')
  expect(asked).toEqual([
    ['Packers (current)', 'Cut Short', MORE, 'Off'],
    ['Empty', 'Galaxy', MORE, 'Off'],
    ['Plain', 'Rainy City', MORE, 'Off'],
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

test('every theme lays a shader over one still picture', async ($, on) => {
  engine(on, 'rainy-city')
  await $.session.start(START)
  const city = await $.ui.render(backdrop('rainy-city'))
  expect(motionOf(city)).toBe('moving')
  expect(rainyCity.scene.svg).not.toMatch(/animation|<animate/)

  await $.command.run({ ...TYPED, args: 'galaxy' })
  expect(motionOf(await $.ui.render(backdrop('galaxy')))).toBe('moving')
  expect(galaxy.scene.svg).not.toMatch(/animation|transition|@keyframes|<animate|<set/i)

  await $.command.run({ ...TYPED, args: 'packers' })
  const field = await $.ui.render(backdrop('packers'))
  expect(motionOf(field)).toBe('themes/packers/motion.ts')
  // The app draws a picture with any of these in it again on every frame.
  expect(packers.scene.svg).not.toMatch(/animation|transition|@keyframes|<animate|<set/i)
})
