import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import {
  answered,
  describe,
  drawField,
  EMPTY,
  endsWithQuestion,
  finishTurn,
  FLAG_MS,
  isFootball,
  progress,
  restart,
  run,
  settle,
  throwFlag,
  TOUCHDOWN_MS,
  waitFor,
} from './football'
import type { Play } from './football'
import type { Drive } from '../types'
import {
  choices,
  currentId,
  FIRST,
  listThemes,
  MORE,
  NO_THEME,
  numbered,
  OFF,
  parseTheme,
  pick,
  title,
  toLook,
  typedAs,
} from './themes'
import type { ThemeFile } from './themes'

// The desktop app's own task list, and the only one it shows.
const PLAN_TOOL = 'mcp__ccd_turn__update_plan'
// Kept in the store, so the choice lasts across sessions.
const KEY = 'theme'
/** How often an open session checks for a choice made in another one. */
const FOLLOW_MS = 3000

const drive = atom({ plugin: 'scenes', key: 'drive' } as const, EMPTY)
const strip = atom({ plugin: 'scenes', key: 'strip' } as const, '')
const demo = atom({ plugin: 'scenes', key: 'demo' } as const, null as Drive | null)
// For a scene that a shader moves. Only the rain rests: the snow of Packers doesn't use these yet.
const motion = atom({ plugin: 'scenes', key: 'motion' } as const, '')
const isFront = atom({ plugin: 'scenes', key: 'isFront' } as const, true)
const isIdle = atom({ plugin: 'scenes', key: 'isIdle' } as const, false)

/** With no message and no work for this long, the scene holds still. */
const IDLE_MS = 120_000

// Where a message of yours can come from. Notices and other sessions are not you.
const YOURS: readonly string[] = ['composer', 'bridge', 'sdk', 'unclassified']
/** What the app reports when you stop a tool or turn it down, which is no failure. */
const STOPPED = /doesn't want to (proceed|take this action)|interrupted by user/i

const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

// The one theme read from disk and in use. The others stay unread.
let active: { id: string; file: ThemeFile } | undefined

async function themes($: EngineInterface): Promise<string[]> {
  return listThemes(await $.fs.list(`${$.plugin.root}/themes`))
}

let isBusy = false
let resting: { cancel: () => void } | undefined

/** Something happened: the scene moves, and the wait for it to rest starts over. */
async function stir($: EngineInterface): Promise<void> {
  resting?.cancel()
  resting = undefined
  if (active?.file.scene?.motion !== 'rain') {
    return
  }
  await update($, isIdle, () => false)
  if (!isBusy) {
    resting = $.clock.after(IDLE_MS, () => void update($, isIdle, () => true))
  }
}

// One switch at a time, in the order asked for, so the last pick is the one that stays.
let queue: Promise<unknown> = Promise.resolve()

function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = queue.then(work)
  queue = mine.catch(() => {})

  return mine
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
  await update($, motion, () => file.scene?.motion ?? '')
  await stir($)
}

async function hide($: EngineInterface): Promise<void> {
  await $.theme.set(NO_THEME)
  active = undefined
  await update($, strip, () => '')
  await update($, motion, () => '')
  await stir($)
}

// The saved choice this session last acted on.
let seen: string | undefined

/** Remembers a choice made here. The other open sessions pick it up from the store. */
async function save($: EngineInterface, id: string): Promise<void> {
  seen = id
  await $.store.set(KEY, id)
}

/** Takes over a choice made in another session, so they all look the same. */
async function follow($: EngineInterface): Promise<void> {
  const saved = await $.store.get(KEY)
  const id = saved === undefined ? seen : currentId(String(saved))

  if (id === undefined || id === seen) {
    return
  }
  // Noted first, so a theme that won't load is tried once and not every few seconds.
  seen = id
  await (id === OFF ? hide($) : show($, id))
}

let following: { cancel: () => void } | undefined

// The theme question is yours, so it gets no whistle.
let isPicking = false

/** Asks which theme to use, in the app's own question box. Undefined if it was closed or can't be shown. */
async function ask($: EngineInterface, ids: readonly string[]): Promise<string | undefined> {
  isPicking = true
  try {
    for (let page = 0; ; page += 1) {
      const answer = await $.ui.ask('Which theme do you want?', {
        header: 'Theme',
        options: choices(ids, active?.id, page),
      })
      if (answer !== MORE) {
        return typedAs(answer)
      }
    }
  } catch {
    return undefined
  } finally {
    isPicking = false
  }
}

async function turnOff($: EngineInterface): Promise<string> {
  try {
    await hide($)
  } catch (error) {
    return `The theme could not be turned off: ${reasonOf(error)}`
  }
  await save($, OFF)

  return 'Themes are off, and the default Claude Code look is back. Type /scene to turn one on.'
}

/** Does what was typed or picked, and says what happened. */
async function choose($: EngineInterface, typed: string, ids: readonly string[]): Promise<string> {
  if (typed.toLowerCase() === OFF || typed === '0') {
    return turnOff($)
  }
  const id = pick(typed, ids)

  if (id === undefined) {
    return `There is no theme called "${typed}". Type /scene and a number:\n${numbered(ids, active?.id)}`
  }
  try {
    await show($, id)
  } catch (error) {
    return `${title(id)} could not be loaded, so nothing changed: ${reasonOf(error)}`
  }
  await save($, id)

  return `${title(id)} is on.`
}

// Only the last play's timer counts, so an old one can't end a new play early.
let plays = 0
let demos = 0

/** Changes the drive. A touchdown or a falling flag is over by itself soon after. */
async function play($: EngineInterface, change: (now: Drive) => Drive): Promise<void> {
  let after: Drive = EMPTY
  let isNew = false
  await update($, drive, now => {
    after = change(now)
    isNew = after !== now

    return after
  })
  if (isNew && (after.isTouchdown === true || after.flag?.isFalling === true)) {
    plays += 1
    const mine = plays
    $.clock.after((after.isTouchdown === true ? TOUCHDOWN_MS : FLAG_MS) + 100, () => {
      if (mine === plays) {
        void update($, drive, settle)
      }
    })
  }
}

const DEMOS: Record<string, { drive: Drive; ms: number; text: string }> = {
  flag: {
    drive: throwFlag({ steps: ['completed', 'completed', 'in_progress', 'pending'], from: 0.5 }),
    ms: 3500,
    text: 'The ref is throwing a flag. This one clears by itself. A real one stays until your next message.',
  },
  whistle: {
    drive: { steps: ['completed', 'completed', 'in_progress', 'pending'], from: 0.5, wait: 'box' },
    ms: 2500,
    text: 'Showing the whistle, which means Claude is waiting on you.',
  },
  touchdown: {
    drive: { steps: ['completed', 'completed', 'completed', 'completed'], from: 0.75, isTouchdown: true },
    ms: TOUCHDOWN_MS + 100,
    text: 'Playing the touchdown on the strip.',
  },
}

/** Shows one of the demos, or all of them in turn, and then the real drive again. */
async function showDemo($: EngineInterface, name: string | undefined): Promise<string> {
  const one = name === undefined ? undefined : DEMOS[name]
  const scenes = one ? [one] : Object.values(DEMOS)
  demos += 1
  const mine = demos
  const next = async (): Promise<void> => {
    if (mine !== demos) {
      return
    }
    const scene = scenes.shift()
    if (scene === undefined) {
      // At rest, so the real ball doesn't run its last play again.
      await update($, drive, settle)
    }
    await update($, demo, () => scene?.drive ?? null)
    if (scene !== undefined) {
      $.clock.after(scene.ms, () => void next())
    }
  }
  await next()

  return one?.text ?? 'Playing the flag, the whistle and the touchdown on the strip.'
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'scene',
      description: 'Pick a theme, or turn themes off',
      argumentHint: '[name | number | off | preview]',
      immediate: true,
    })
    const started = await next(e)
    const saved = String((await $.store.get(KEY)) ?? FIRST)
    const chosen = currentId(saved)
    if (chosen !== saved) {
      await $.store.set(KEY, chosen)
    }
    // A preview cut off by a restart would otherwise stay.
    await update($, demo, () => null)
    // So would a whistle for a box that is gone.
    await update($, drive, now => (now.wait === 'box' ? waitFor(now, undefined) : now))

    seen = chosen
    await inTurn(async () => {
      try {
        // Off is set too, or colors left over from another session would stay.
        await (chosen === OFF ? hide($) : show($, chosen))
      } catch (error) {
        await update($, strip, () => '')
        $.ui.log(`The ${title(chosen)} theme did not load, so the default look is on: ${reasonOf(error)}`)
      }
    })
    following?.cancel()
    following = $.clock.every(FOLLOW_MS, () => {
      void inTurn(() => follow($)).catch(error => $.ui.log(`Could not follow the theme picked elsewhere: ${reasonOf(error)}`))
    })

    return started
  })

  on('command.run', { command: 'scene' }, async ($, e) => {
    const typed = e.args.trim()
    const asked = /^preview(?:\s+(touchdown|flag|whistle))?$/i.exec(typed)

    if (asked !== null) {
      return {
        text:
          isFootball(active?.file.strip)
            ? await showDemo($, asked[1]?.toLowerCase())
            : 'The preview needs a theme with a football strip, such as Packers. Turn it on, then type /scene preview.',
      }
    }

    const ids = await themes($)
    const wanted = typed === '' ? await ask($, ids) : typed

    return {
      text:
        wanted === undefined || wanted === ''
          ? `Nothing changed. To switch, type /scene and a number:\n${numbered(ids, active?.id)}`
          : await inTurn(() => choose($, wanted, ids)),
    }
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    const scene = active?.file.scene

    if (e.surface !== 'desktop' || scene === undefined || e.props.scene !== active?.id) {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)

    if (scene.motion === 'rain') {
      const isFrontNow = await read($, isFront)
      const isIdleNow = await read($, isIdle)

      return (
        <Shader module="./rain.ts" values={{ awake: isFrontNow && !isIdleNow ? 1 : 0 }}>
          <Svg source={scene.svg} alt={scene.alt} />
        </Shader>
      )
    }

    if (scene.motion === 'snow') {
      return (
        <Shader module="./snow.ts">
          <Svg source={scene.svg} alt={scene.alt} />
        </Shader>
      )
    }

    return <Svg source={scene.svg} alt={scene.alt} isInteractive />
  })

  // Nothing to see here: it tells the scene when the window leaves the front.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const moves = await read($, motion)

    if (e.surface !== 'desktop' || moves !== 'rain') {
      return next(e)
    }
    const { Client } = $.ui.resolve(e)

    return <Client key="watch" module="./watch.tsx" props={null} width={0} height={0} />
  })

  on('ui.message', async ($, e, next) => {
    if (e.element !== 'watch') {
      return next(e)
    }
    const now = (e.data as { isFront?: unknown } | null)?.isFront !== false
    await update($, isFront, () => now)
    if (now) {
      await stir($)
    }

    return {}
  })

  // The football strip. Each hook steps aside unless the theme in use has one.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const look = await read($, strip)

    if (e.surface !== 'desktop' || e.props.hasSurvey || !isFootball(look)) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    // Both are read each time, so the strip follows either one.
    const real = await read($, drive)
    const now = (await read($, demo)) ?? real

    return <Svg source={drawField(now)} alt={describe(now)} />
  })

  // A finished drive goes back to the start with the next turn.
  on('turn.start', async ($, e, next) => {
    if (isFootball(active?.file.strip) && e.agentId === undefined) {
      await update($, drive, now => (progress(now.steps) === 1 ? restart(now) : now))
    }

    return next(e)
  })

  on('tool.call', { tool: PLAN_TOOL }, async ($, e, next) => {
    const ran = await next(e)

    if (isFootball(active?.file.strip) && e.agentId === undefined && ran.deny === undefined && ran.isError !== true) {
      await play($, now => run(now, e as Play))
    }

    return ran
  })

  // A flag for any call of the main conversation that fails. A question you close is no failure.
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)

    if (isFootball(active?.file.strip) && e.agentId === undefined && ran.isError === true && e.tool !== 'AskUserQuestion' && !STOPPED.test(ran.text ?? '')) {
      await play($, throwFlag)
    }

    return ran
  })

  on('session.state', async ($, e, next) => {
    // Work keeps a scene moving. Once it stops, the wait to rest begins.
    isBusy = e.status === 'busy'
    await stir($)
    // The whistle: the app is showing an approval or a question of Claude's.
    if (isFootball(active?.file.strip) && !isPicking) {
      const isWaiting = e.status === 'waiting'
      await update($, drive, now => (isWaiting ? waitFor(now, 'box') : now.wait === 'box' ? waitFor(now, undefined) : now))
    }

    return next(e)
  })

  // Your next message picks it up. A command such as /scene is not a message.
  on('prompt.submit', async ($, e, next) => {
    await stir($)
    if (e.isMeta !== true && e.command === undefined && YOURS.includes(e.origin.kind)) {
      await update($, drive, answered)
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (isFootball(active?.file.strip) && e.agentId === undefined) {
      if (e.reason === 'answer') {
        await play($, finishTurn)
        // A reply that ends by asking you something waits on you too.
        await update($, drive, now => waitFor(now, endsWithQuestion(e.answer) ? 'question' : undefined))
      } else if (e.reason === 'error') {
        await play($, throwFlag)
      }
    }

    return next(e)
  })
}
