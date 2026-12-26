import { n, stop } from '../../hooks/drawing'
import { DROP_INS } from './drop-ins'

// The six small worlds on the Galaxy strip, cut from paper like the stars. Each is
// drawn around 0 0, about 30 across, and shown a little bigger. A file in `assets/planets/` that starts with a
// world's number is shown in its place.

const ball = (id: string, light: string, main: string, shade: string) =>
  `<radialGradient id="world-${id}" cx="0.36" cy="0.3" r="0.8">${stop(0, light)}${stop(0.5, main)}${stop(1, shade)}</radialGradient>`

/** The teeth of a cog, as one outline. */
const cog = (teeth: number, outer: number, inner: number) =>
  `M${Array.from({ length: teeth * 4 }, (_, i) => {
    const turn = ((i - 0.5) * Math.PI) / (teeth * 2)
    const reach = i % 4 < 2 ? outer : inner

    return `${n(reach * Math.cos(turn))} ${n(reach * Math.sin(turn))}`
  }).join('L')}Z`

export const WORLDS: readonly { name: string; glow: string; defs: string; body: string }[] = [
  {
    // Dark crust over a hot middle, which shows through the cracks.
    name: 'Ember',
    glow: '#ff7a4a',
    defs: ball('ember', '#ffb07a', '#e2512f', '#7d1f2b'),
    body: [
      '<circle r="13" fill="url(#world-ember)"/>',
      '<path d="M-12 -4L-6 -2L-3 -7L2 -4L5 -10M-6 -2L-5 4L1 6L0 12M2 -4L6 1L12 0M6 1L5 7L9 9" fill="none" stroke="#ffe08a" stroke-width="1.5" stroke-linejoin="round"/>',
      '<path d="M-10 -12l2 -3l1.4 3zM9 -13l1.6 -2.4l1.4 2.6z" fill="#ff9a5c"/>',
    ].join(''),
  },
  {
    // One big crystal and the splinters around it.
    name: 'Frost',
    glow: '#8fdcff',
    defs: '',
    body: [
      '<path d="M0 -15L10 -7L11 5L0 15L-11 5L-10 -7Z" fill="#8fd6fb"/>',
      '<path d="M0 -15L10 -7L3 -4Z" fill="#c9efff"/><path d="M0 -15L3 -4L-6 -2L-10 -7Z" fill="#f2fbff"/>',
      '<path d="M10 -7L11 5L3 -4Z" fill="#6bb9ee"/><path d="M-6 -2L3 -4L0 15L-11 5Z" fill="#a9e2ff"/><path d="M3 -4L11 5L0 15Z" fill="#4a93d6"/>',
      '<path d="M-15 -9l2 -3l1.6 3.4l-1.8 2.6zM14 8l1.6 -2.6l1.4 3l-1.6 2.4z" fill="#d8f4ff"/>',
    ].join(''),
  },
  {
    // Bands of folded violet and cream, with a moon.
    name: 'Stripe',
    glow: '#b692ff',
    defs: `${ball('stripe', '#d9c2ff', '#9166e6', '#472a96')}<clipPath id="world-stripe-edge"><circle r="13"/></clipPath>`,
    body: [
      '<g transform="rotate(-18)"><g clip-path="url(#world-stripe-edge)"><circle r="13" fill="url(#world-stripe)"/>',
      '<path d="M-14 -8L-5 -6.5L4 -8L14 -6.5V-3.5L4 -5L-5 -3.5L-14 -5Z" fill="#ffd9ec"/><path d="M-14 1L-4 2.5L6 1L14 2.5V6.5L6 5L-4 6.5L-14 5Z" fill="#ff9fd0"/><path d="M-14 9.5L0 10.5L14 9.5V11.5L0 12.5L-14 11.5Z" fill="#ffd9ec" fill-opacity="0.7"/>',
      '</g></g><circle cx="14" cy="-10" r="2.6" fill="#ffe9c9"/>',
    ].join(''),
  },
  {
    // A brass cog with a teal glass middle.
    name: 'Clockwork',
    glow: '#ffc864',
    defs: ball('clockwork', '#ffeab0', '#e0a03a', '#8a5418') + ball('glass', '#d5fff6', '#3bb8b0', '#15636e'),
    body: [
      `<path d="${cog(9, 15, 11.8)}" fill="url(#world-clockwork)" stroke="#8a5418" stroke-width="0.6" stroke-linejoin="round"/>`,
      '<circle r="7.6" fill="#7a4a16"/><circle r="6.6" fill="url(#world-glass)"/>',
      '<path d="M0 0V-5M0 0L3.4 2" stroke="#fff6dc" stroke-width="1.3" stroke-linecap="round"/><circle r="1.2" fill="#fff6dc"/>',
    ].join(''),
  },
  {
    // Coral growing all the way around a blue-green middle.
    name: 'Reef',
    glow: '#4fe0cf',
    defs: ball('reef', '#b6fff0', '#2bb5ae', '#0f5c76'),
    body: [
      '<path d="M-7 -8L-10 -14M-8.6 -11L-13 -11M1 -10V-16M1 -13L5 -15M9 -6L14 -9M11.6 -7.4L12 -12" stroke="#ff8f9f" stroke-width="2.3" stroke-linecap="round"/>',
      '<circle r="11.6" fill="url(#world-reef)"/>',
      '<path d="M-9 4L-4 1L-1 5L-4 10M3 -6L8 -4L7 1" fill="none" stroke="#ffb3a6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
      '<circle cx="4" cy="6" r="1.5" fill="#e2fffa"/><circle cx="-3" cy="-5" r="1.1" fill="#e2fffa"/><circle cx="13.6" cy="3" r="1.2" fill="#a5f5ea"/>',
    ].join(''),
  },
  {
    // A paper lantern, lit from inside.
    name: 'Lantern',
    glow: '#ffd966',
    defs: `<radialGradient id="world-lantern">${stop(0, '#fffbe0')}${stop(0.45, '#ffd96a')}${stop(1, '#e8783c')}</radialGradient>`,
    body: [
      '<ellipse cy="-0.5" rx="13.4" ry="11" fill="url(#world-lantern)"/>',
      '<path d="M0 -11.5V10.5M-5 -11Q-10.6 -0.5 -5 10M5 -11Q10.6 -0.5 5 10" fill="none" stroke="#b9502a" stroke-opacity="0.55"/>',
      '<path d="M-5 -13.4H5V-10.6H-5ZM-4 9.6H4V12H-4Z" fill="#8f3350"/><path d="M0 -13.4V-16M0 12V16M-2 12V14.6M2 12V14.6" stroke="#ff9fb4" stroke-width="1.1" stroke-linecap="round"/>',
    ].join(''),
  },
]

/** How much bigger they are shown than drawn, and how far one then reaches from its middle. */
const SCALE = 1.18
export const REACH = 16 * SCALE

/** A world in its place on the strip: your own, if there is one. */
export function world(i: number, x: number, y: number): string {
  const own = DROP_INS[`planets/${i + 1}`]

  return own === undefined
    ? `<g transform="translate(${n(x)} ${n(y)}) scale(${SCALE})">${WORLDS[i]?.body ?? ''}</g>`
    : `<svg x="${n(x - REACH)}" y="${n(y - REACH)}" width="${n(REACH * 2)}" height="${n(REACH * 2)}" viewBox="${own.box}">${own.body}</svg>`
}

export const WORLD_DEFS = WORLDS.map((one, i) => (DROP_INS[`planets/${i + 1}`] === undefined ? one.defs : '')).join('')
