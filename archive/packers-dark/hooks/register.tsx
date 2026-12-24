import type { Register } from 'claude-code'

import { LOOKS } from './looks'

// Kept in the store, so the pick lasts across reloads and sessions.
const KEY = 'look'

/** A stored or typed look number as an index, or undefined if there is none. */
function toIndex(value: unknown): number | undefined {
  const index = Number(value) - 1

  return LOOKS[index] === undefined ? undefined : index
}

const MENU = LOOKS.map((look, i) => `${i + 1} ${look.name}`).join(', ')

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const look = LOOKS[toIndex(await $.store.get(KEY)) ?? 0]

    if (look !== undefined) {
      await $.theme.set({ colors: look.colors })
    }
    await $.command.register({
      name: 'packers',
      description: `Switch the Packers look: ${MENU}`,
      argumentHint: '[1-3]',
      immediate: true,
    })

    return next(e)
  })

  // With a number, that look. With nothing, the next one.
  on('command.run', { command: 'packers' }, async ($, e) => {
    const typed = e.args.trim()
    const current = toIndex(await $.store.get(KEY)) ?? 0
    const index = typed === '' ? (current + 1) % LOOKS.length : toIndex(typed)
    const look = index === undefined ? undefined : LOOKS[index]

    if (index === undefined || look === undefined) {
      return { text: `There is no look "${typed}". Pick one: ${MENU}.` }
    }
    await $.theme.set({ colors: look.colors })
    await $.store.set(KEY, index + 1)

    return { text: `Packers look ${index + 1}: ${look.name}` }
  })
}
