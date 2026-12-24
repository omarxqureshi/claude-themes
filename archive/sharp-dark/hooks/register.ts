import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// Only the dark half is defined, so light mode keeps the app's own colors.
const { theme } = makeColors({
  label: 'Sharp dark',
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a0b0d',
        'surface-1': '#0e1013',
        'surface-2': '#14161a',
        'surface-3': '#191c21',
        'text-primary': '#f8f9fb',
        'text-secondary': '#cbcfd6',
        'text-muted': '#a0a6b0',
      },
    },
    roles: {
      // The fill is as deep as it goes while still standing out on the page and
      // carrying white text.
      accent: { seed: '#1f4fd8', fillShade: 450, stops: { 450: '#2c5ee8' } },
      danger: { seed: '#e5605c', fillShade: 400 },
      success: '#4fae74',
      warning: '#d9962f',
      // The app's purple, turned slate so blue stays the one accent.
      pro: { seed: '#8795b5', fillShade: 400 },
    },
  },
})

// makeColors takes the tooltip from the dark half for both modes. Without these
// two, light mode keeps the app's own tooltip as well.
const { 'role-tooltip-bg': _bg, 'role-tooltip-fg': _fg, ...light } = theme.inputs.light ?? {}

const LOOK: ThemeSetArgs = {
  colors: { ...theme, inputs: { ...theme.inputs, light } },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'sharp',
      description: 'Switch to the sharp near-black and blue look',
      immediate: true,
    })
    await $.theme.set(LOOK)

    return next(e)
  })

  on('command.run', { command: 'sharp' }, async $ => {
    await $.theme.set(LOOK)

    return { text: 'Sharp dark look on.' }
  })
}
