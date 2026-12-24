import type { FsEntry, ThemeColors, ThemeSetArgs } from 'claude-code'

import type { StripLook } from './football'

/** The theme used until one is picked, and the first in the list. */
export const FIRST = 'game-day'
export const OFF = 'off'

/** Themes that go by a new name, so a choice saved under the old one still works. */
const RENAMED: Record<string, string> = { 'game-day-next': 'game-day' }

export const currentId = (id: string): string => RENAMED[id] ?? id

/** What a file in `themes/` holds. Only `colors` is required. */
export type ThemeFile = {
  colors: ThemeColors
  /** The backdrop: one whole SVG, and how clear the panels over it are. */
  scene?: { svg: string; alt: string; glass: { tint: string; blur: number; opacity: number } }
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

/** `game-day` as `Game Day`. */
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
