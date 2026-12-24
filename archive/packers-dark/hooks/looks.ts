import type { ThemeColors } from 'claude-code'

import { makeColors } from './make-colors.js'

type Dark = NonNullable<Parameters<typeof makeColors>[0]['dark']>
type Anchors = NonNullable<NonNullable<Dark['gray']>['anchors']>

export type Look = { name: string; colors: ThemeColors; problems: string[] }

const ROLES: Dark['roles'] = {
  accent: { seed: '#ffb612', fillShade: 400 },
  danger: { seed: '#e5695f', fillShade: 400 },
  success: '#6fb584',
  // More orange than the gold, so a warning never reads as an accent.
  warning: '#e08a3c',
  pro: { seed: '#a99bd6', fillShade: 400 },
}

// Only the dark half is defined, so light mode keeps the app's own colors.
function look(name: string, anchors: Anchors, git?: Dark['git']): Look {
  const { theme, problems } = makeColors({
    label: `Packers: ${name}`,
    dark: { gray: { anchors }, roles: ROLES, ...(git && { git }) },
  })
  // makeColors takes the tooltip from the dark half for both modes. Without
  // these two, light mode keeps the app's own tooltip as well.
  const { 'role-tooltip-bg': _bg, 'role-tooltip-fg': _fg, ...light } = theme.inputs.light ?? {}

  return { name, colors: { ...theme, inputs: { ...theme.inputs, light } }, problems }
}

export const LOOKS: readonly Look[] = [
  look('Dark green', {
    'surface-0': '#0b1a14',
    'surface-1': '#0f1f18',
    'surface-2': '#13251d',
    'surface-3': '#162920',
    'text-primary': '#f1efe6',
    'text-secondary': '#cfd2c6',
    'text-muted': '#a3ada2',
  }),
  look('Near-black', {
    'surface-0': '#0c0f0d',
    'surface-1': '#111512',
    'surface-2': '#161b18',
    'surface-3': '#1a201c',
    'text-primary': '#f0efe9',
    'text-secondary': '#cdcfc8',
    'text-muted': '#a1a7a1',
  }),
  look(
    'Classic green',
    {
      'surface-0': '#142a22',
      'surface-1': '#172e26',
      'surface-2': '#1a3329',
      'surface-3': '#1d372d',
      'text-primary': '#f7f0dc',
      'text-secondary': '#dbd9c6',
      'text-muted': '#b9c1b1',
    },
    // The lighter green needs brighter git labels to stay readable.
    {
      added: '#5fe072',
      removed: '#ff7d95',
      merged: '#c9b1ff',
      closed: '#ff8f88',
      conflicting: '#ffa05c',
      draft: '#bdbdbd',
    },
  ),
]
