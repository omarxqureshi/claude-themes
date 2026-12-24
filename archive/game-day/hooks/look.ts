import type { ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

export const SCENE_NAME = 'night-game'

// A night scene suits dark mode alone, so the look is dark whichever mode the
// app is in.
export const { theme: COLORS } = makeColors({
  label: 'Game Day',
  only: 'dark',
  dark: {
    gray: {
      anchors: {
        'surface-0': '#08160f',
        'surface-1': '#0b1b13',
        'surface-2': '#0f2018',
        'surface-3': '#13251c',
        'text-primary': '#f1efe6',
        'text-secondary': '#cfd2c6',
        'text-muted': '#a8b2a7',
      },
    },
    roles: {
      accent: { seed: '#ffb612', fillShade: 400 },
      danger: { seed: '#e5695f', fillShade: 400 },
      success: '#6fb584',
      // More orange than the gold, so a warning never reads as an accent.
      warning: '#e08a3c',
      pro: { seed: '#a99bd6', fillShade: 400 },
    },
  },
})

export const LOOK: ThemeSetArgs = {
  colors: COLORS,
  // Panels are clear enough to see the stadium through. The scene itself is dim,
  // which is what keeps words easy to read.
  backdrop: { scene: SCENE_NAME, glass: { tint: '#08160f', blur: 0, opacity: 0.3 } },
}
