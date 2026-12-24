import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { describe, drawField, EMPTY, finishTurn, isFootball, progress, run } from './football'
import type { Play } from './football'
import { FIRST, listThemes, OFF, parseTheme, pick, title, toLook } from './themes'
import type { ThemeFile } from './themes'

// The desktop app's own task list, and the only one it shows.
const PLAN_TOOL = 'mcp__ccd_turn__update_plan'
// Kept in the store, so the choice lasts across sessions.
const KEY = 'theme'

const drive = atom({ plugin: 'scenes', key: 'drive' } as const, EMPTY)
const strip = atom({ plugin: 'scenes', key: 'strip' } as const, '')

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

// The one theme read from disk and in use. The others stay unread.
let active: { id: string; file: ThemeFile } | undefined

async function themes($: EngineInterface): Promise<string[]> {
  return listThemes(await $.fs.list(`${$.plugin.root}/themes`))
}

/** Reads a theme and shows it. If any part fails, the look in use stays. */
async function show($: EngineInterface, id: string): Promise<void> {
  const file = parseTheme(await $.fs.read(`${$.plugin.root}/themes/${id}.json`))
  const before = active
  active = { id, file }
  try {
    await $.theme.set(toLook(id, file))
  } catch (error) {
    active = before
    throw error
  }
  await update($, strip, () => file.strip ?? '')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'scene',
      description: 'List your themes, switch to one, or turn them off',
      argumentHint: '[name | number | off]',
      immediate: true,
    })
    const started = await next(e)
    const chosen = String((await $.store.get(KEY)) ?? FIRST)

    if (chosen === OFF) {
      await update($, strip, () => '')
    } else {
      try {
        await show($, chosen)
      } catch (error) {
        await update($, strip, () => '')
        $.ui.log(`The ${title(chosen)} theme did not load, so the default look is on: ${reasonOf(error)}`)
      }
    }

    return started
  })

  on('command.run', { command: 'scene' }, async ($, e) => {
    const typed = e.args.trim()

    if (typed.toLowerCase() === OFF) {
      active = undefined
      await update($, strip, () => '')
      await $.theme.clear()
      await $.store.set(KEY, OFF)

      return { text: 'Themes are off, and the default look is back. Type /scene and a name to turn one on.' }
    }

    const ids = await themes($)
    const list = [
      ...ids.map((id, i) => `${i + 1}. ${title(id)}${id === active?.id ? ' (on)' : ''}`),
      `off: the default look${active === undefined ? ' (on)' : ''}`,
    ].join('\n')

    if (typed === '') {
      return { text: `Your themes:\n${list}\n\nType /scene with a name or number to switch.` }
    }
    const id = pick(typed, ids)

    if (id === undefined) {
      return { text: `There is no theme called "${typed}". Your themes:\n${list}` }
    }
    try {
      await show($, id)
    } catch (error) {
      return { text: `${title(id)} could not be loaded, so nothing changed: ${reasonOf(error)}` }
    }
    await $.store.set(KEY, id)

    return { text: `${title(id)} is on.` }
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    const scene = active?.file.scene

    if (e.surface !== 'desktop' || scene === undefined || e.props.scene !== active?.id) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return <Svg source={scene.svg} alt={scene.alt} isInteractive />
  })

  // The football strip. Each hook steps aside unless the theme in use has one.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const look = await read($, strip)

    if (e.surface !== 'desktop' || e.props.hasSurvey || !isFootball(look)) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const now = await read($, drive)

    return <Svg source={drawField(now, look)} alt={describe(now)} />
  })

  // A finished drive goes back to the start with the next turn.
  on('turn.start', async ($, e, next) => {
    if (isFootball(active?.file.strip) && e.agentId === undefined) {
      await update($, drive, now => (progress(now.steps) === 1 ? EMPTY : now))
    }

    return next(e)
  })

  on('tool.call', { tool: PLAN_TOOL }, async ($, e, next) => {
    const ran = await next(e)

    if (isFootball(active?.file.strip) && e.agentId === undefined && ran.deny === undefined && ran.isError !== true) {
      await update($, drive, now => run(now, e as Play))
    }

    return ran
  })

  on('turn.complete', async ($, e, next) => {
    if (isFootball(active?.file.strip) && e.agentId === undefined && e.reason === 'answer') {
      await update($, drive, finishTurn)
    }

    return next(e)
  })
}
