import type { On, ThemeSetArgs } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { checkColors } from './make-colors.js'

function engine(on: On): (string | undefined)[] {
  const log: (string | undefined)[] = []
  on('command.register', () => ({ value: { command: 'sharp' } }))
  on('session.start', (_, e) => {
    log.push('beneath')
    return { cwd: e.cwd }
  })
  on('theme.set', (_, e) => {
    log.push(e.colors?.label)
    seen = e
    return { value: { isDrawn: true, requestId: 'theme' } }
  })
  return log
}

let seen: ThemeSetArgs | undefined
const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const

test('sets its look, for dark mode alone', async ($, on) => {
  const log = engine(on)
  await $.session.start(START)

  expect(log).toEqual(['Sharp dark', 'beneath'])
  expect(seen?.colors?.inputs.dark?.['gray-900']).toBe('#0a0b0d')
  expect(seen?.colors?.inputs.dark?.['role-accent-fill']).toBe('#2c5ee8')
  expect(seen?.colors?.inputs.dark?.['role-accent-on']).toBe('#ffffff')
  expect(seen?.colors?.inputs.light?.['gray-0']).toBe('#ffffff')
  expect(seen?.overrideColorScheme).toBe(undefined)
  expect(seen?.backdrop).toBe(undefined)
  expect(checkColors(seen?.colors).filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
})

test('/sharp brings the look back', async ($, on) => {
  const log = engine(on)
  const ran = await $.command.run({
    command: 'sharp',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })

  expect(ran.text).toBe('Sharp dark look on.')
  expect(log).toEqual(['Sharp dark'])
})
