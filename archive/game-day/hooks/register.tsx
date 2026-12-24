import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import { describe, drawField, EMPTY, finishTurn, progress, run } from './field'
import type { Play } from './field'
import { LOOK, SCENE_NAME } from './look'
import { SCENE } from './scene'

// The desktop app's own task list, and the only one it shows.
const PLAN_TOOL = 'mcp__ccd_turn__update_plan'

const drive = atom({ plugin: 'game-day', key: 'drive' } as const, EMPTY)
const isOff = atom({ plugin: 'game-day', key: 'isOff' } as const, false)

export const register: Register = on => {
  // Whether the app has asked for the stadium since this mod loaded.
  let hasDrawnScene = false

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'gameday',
      description: 'Turn the Game Day look and field on or off',
      argumentHint: '[off]',
      immediate: true,
    })
    // One theme stands at a time and the last one set wins, so this waits for
    // the mods beneath to set theirs.
    const started = await next(e)

    if (!(await read($, isOff))) {
      await $.theme.set(LOOK)
      // On a reload the other theme mods can start at the same time and set
      // theirs a moment later, which drops the stadium. Set it once more.
      $.clock.after(2000, async () => {
        if (!(await read($, isOff))) {
          await $.theme.set(LOOK)
        }
      })
    }

    return started
  })

  on('command.run', { command: 'gameday' }, async ($, e) => {
    if (e.args.trim().toLowerCase() === 'off') {
      await update($, isOff, () => true)
      await $.theme.clear()

      return { text: 'Game Day is off. Type /gameday to bring it back.' }
    }
    await update($, isOff, () => false)
    const set = await $.theme.set(LOOK)

    if (!set.isDrawn) {
      return { text: `Game Day is on, but the app is not drawing it: ${set.reason}` }
    }

    return { text: `Game Day is on. Stadium ${hasDrawnScene ? 'sent to the app' : 'not asked for by the app yet'}.` }
  })

  // A finished drive goes back to the start with the next turn.
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, drive, now => (progress(now.steps) === 1 ? EMPTY : now))
    }

    return next(e)
  })

  on('tool.call', { tool: PLAN_TOOL }, async ($, e, next) => {
    const ran = await next(e)

    if (e.agentId === undefined && ran.deny === undefined && ran.isError !== true) {
      await update($, drive, now => run(now, e as Play))
    }

    return ran
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined && e.reason === 'answer') {
      await update($, drive, finishTurn)
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.scene !== SCENE_NAME) {
      return next(e)
    }
    hasDrawnScene = true
    const { Svg } = $.ui.resolve(e)

    return <Svg source={SCENE} alt="A stadium at night in light snow" isInteractive />
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop' || e.props.hasSurvey || (await read($, isOff))) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    const now = await read($, drive)

    return <Svg source={drawField(now)} alt={describe(now)} />
  })
}
