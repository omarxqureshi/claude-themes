import type { FsEntry, ThemeColors, ThemeSetArgs } from 'claude-code'

import type { StripLook } from './football'

/** The theme used until one is picked, and the first in the list. */
export const FIRST = 'packers'
export const OFF = 'off'

/** Themes that go by a new name, so a choice saved under the old one still works. */
const RENAMED: Record<string, string> = {
  'game-day': 'packers',
  'game-day-next': 'packers',
  'game-day-classic': 'packers',
}

export const currentId = (id: string): string => RENAMED[id] ?? id

/** What a file in `themes/` holds. Only `colors` is required. */
export type ThemeFile = {
  colors: ThemeColors
  /** The backdrop: one whole SVG, and how clear the panels over it are. */
  scene?: {
    svg: string
    alt: string
    glass: { tint: string; blur: number; opacity: number }
    /** What moves over a still Svg. Without it, the Svg does its own moving. */
    motion?: 'rain' | 'snow'
  }
  /** What to draw above the message box. */
  strip?: StripLook
}

/** The themes there are, by file name alone, so a broken file can't break the list. */
export function listThemes(entries: readonly FsEntry[]): string[] {
  const ids = entries
    .filter(entry => entry.kind === 'file' && /^[a-z0-9-]+\.json$/.test(entry.name))
    .map(entry => entry.name.slice(0, -'.json'.length))
    .filter(id => id !== OFF)
    .sort()

  return ids.includes(FIRST) ? [FIRST, ...ids.filter(id => id !== FIRST)] : ids
}

/** `night-train` as `Night Train`. */
export function title(id: string): string {
  return id
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/** What was typed, as a theme: its number in the list or its name. */
export function pick(typed: string, ids: readonly string[]): string | undefined {
  const id = currentId(typed.trim().toLowerCase().replace(/\s+/g, '-'))

  return ids.find(one => one === id) ?? (/^\d+$/.test(id) ? ids[Number(id) - 1] : undefined)
}

export const MORE = 'More themes'
const CURRENT = ' (current)'

/**
 * What the question box offers. It holds four choices, so past three themes it
 * goes two at a time, with a way on to the rest.
 */
export function choices(ids: readonly string[], active: string | undefined, page: number): string[] {
  const isPaged = ids.length > 3
  const shown = isPaged ? ids.slice((page * 2) % (ids.length + (ids.length % 2))).slice(0, 2) : ids

  return [
    ...shown.map(id => title(id) + (id === active ? CURRENT : '')),
    ...(isPaged ? [MORE] : []),
    `Off${active === undefined ? CURRENT : ''}`,
  ]
}

/** A choice as it would be typed. */
export const typedAs = (choice: string): string => choice.replace(CURRENT, '').trim()

/** The list to type a number from, where the box can't be shown or was closed. */
export function numbered(ids: readonly string[], active: string | undefined): string {
  return [
    ...ids.map((id, i) => `${i + 1}. ${title(id)}${id === active ? CURRENT : ''}`),
    `0. Off, the default look${active === undefined ? CURRENT : ''}`,
  ].join('\n')
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

/** Reads a theme file's text, or throws saying what is wrong with it. */
export function parseTheme(text: string): ThemeFile {
  const file: unknown = JSON.parse(text)

  if (!isRecord(file) || !isRecord(file.colors)) {
    throw new Error('it has no colors')
  }
  if (file.scene !== undefined && !(isRecord(file.scene) && typeof file.scene.svg === 'string' && isRecord(file.scene.glass))) {
    throw new Error('its scene is incomplete')
  }

  return file as ThemeFile
}

/** The theme as the app takes it. The backdrop goes by the theme's own name. */
export function toLook(id: string, file: ThemeFile): ThemeSetArgs {
  return {
    colors: file.colors,
    ...(file.scene && { backdrop: { scene: id, glass: file.scene.glass } }),
  }
}

/**
 * Off: a theme with no colors of its own, so the app shows its own.
 *
 * Not `$.theme.clear()`. The desktop app keeps the last theme's colors for the
 * whole window, and a clear only drops them if this same session set them. After a
 * look at another session, the colors stayed. This drops them whoever set them.
 */
export const NO_THEME: ThemeSetArgs = { colors: { v: 1, label: 'Default', inputs: {} } }
