import type { ElementTable, RenderElement } from 'claude-code'

import type { Strip } from '../hooks/strip'
import stardust from './galaxy/strip'
import football from './packers/strip'
import bridge from './rainy-city/strip'

// Every strip and motion there is. The app can't load a theme's code by itself, so
// a new theme adds its lines here. The names are what a theme's `scene.ts` asks for.
// A theme of colors and a still picture alone needs nothing here.

export const STRIPS: Record<string, Strip> = { football, bridge, stardust }

/** What moves over a still scene. */
type Motion = {
  /** Whether it stops when the window isn't in front, or after two minutes of nothing. */
  rests: boolean
  /** `awake` is 1 while it should move. `lit` is 1 while the strip plays its finish. */
  draw(ui: Pick<ElementTable<'desktop'>, 'Shader' | 'Svg'>, still: { source: string; alt: string }, now: { awake: number; lit: number }): RenderElement
}

// The app reads each file name from the element itself, so it has to be written out in full.
export const MOTIONS: Record<string, Motion> = {
  snow: {
    rests: false,
    draw: ({ Shader, Svg }, still) => (
      <Shader module="./packers/motion.ts">
        <Svg {...still} />
      </Shader>
    ),
  },
  rain: {
    rests: true,
    draw: ({ Shader, Svg }, still, now) => (
      <Shader module="./rainy-city/motion.ts" values={now}>
        <Svg {...still} />
      </Shader>
    ),
  },
  twinkle: {
    rests: true,
    draw: ({ Shader, Svg }, still, now) => (
      <Shader module="./galaxy/motion.ts" values={now}>
        <Svg {...still} />
      </Shader>
    ),
  },
}
