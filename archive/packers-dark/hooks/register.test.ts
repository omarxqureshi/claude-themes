import type { On, ThemeSetArgs } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { LOOKS } from './looks'

function engine(on: On, stored: Record<string, unknown> = {}): ThemeSetArgs[] {
  const sets: ThemeSetArgs[] = []
  mock.store(on, stored)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'packers' } }))
  on('theme.set', (_, e) => {
    sets.push(e)
    return { value: { isDrawn: true, requestId: 'theme' } }
  })
  return sets
}

const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
const RUN = {
  command: 'packers',
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 80 },
} as const
const label = (set?: ThemeSetArgs) => set?.colors?.label

test('starts on dark green, for dark mode alone', async ($, on) => {
  const sets = engine(on)
  await $.session.start(START)

  expect(label(sets[0])).toBe('Packers: Dark green')
  expect(sets[0]?.colors?.inputs.light?.['gray-0']).toBe('#ffffff')
  expect(sets[0]?.colors?.inputs.light?.['role-tooltip-bg']).toBe(undefined)
  expect(sets[0]?.overrideColorScheme).toBe(undefined)
})

test('/packers takes a number, steps on without one, and refuses the rest', async ($, on) => {
  const sets = engine(on)
  await $.session.start(START)
  const run = async (args: string) => (await $.command.run({ ...RUN, args })).text

  expect(await run('2')).toBe('Packers look 2: Near-black')
  expect(await run('')).toBe('Packers look 3: Classic green')
  expect(await run('')).toBe('Packers look 1: Dark green')
  expect(await run('9')).toMatch(/no look "9"/)
  expect(sets.map(label)).toEqual([
    'Packers: Dark green',
    'Packers: Near-black',
    'Packers: Classic green',
    'Packers: Dark green',
  ])
})

test('the pick is kept for the next start', async ($, on) => {
  const sets = engine(on, { look: 3 })
  await $.session.start(START)

  expect(label(sets[0])).toBe('Packers: Classic green')
})

test('Desktop will paint every look', () => {
  for (const look of LOOKS) {
    expect(look.problems.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
  }
})
