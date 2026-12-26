// Small things more than one theme draws with.

/** A number for a path, to one decimal. */
export const n = (value: number) => String(Math.round(value * 10) / 10)

/** The same picture every time, from a seed. */
export function random(seed: number): () => number {
  let state = seed

  return () => {
    state = (state * 1103515245 + 12345) % 2147483648

    return state / 2147483648
  }
}

/** One color of a gradient, at a place from 0 to 1. */
export const stop = (at: number, color: string, opacity = 1) =>
  `<stop offset="${at}" stop-color="${color}"${opacity === 1 ? '' : ` stop-opacity="${opacity}"`}/>`

/** Text that can go in an SVG. */
export const safe = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
