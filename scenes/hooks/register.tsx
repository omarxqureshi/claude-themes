import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import {
  answeredBridge,
  describeBridge,
  drawBridge,
  failBridge,
  FINISH_MS,
  finishBridge,
  isBridge,
  movesFor,
  NAVY,
  NO_BRIDGE,
  restartBridge,
  runBridge,
  settleBridge,
} from './bridge'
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
import type { Bridge, Drive } from '../types'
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
const bridge = atom({ plugin: 'scenes', key: 'bridge' } as const, NO_BRIDGE)
const bridgeDemo = atom({ plugin: 'scenes', key: 'bridgeDemo' } as const, null as Bridge | null)
const isCityLit = atom({ plugin: 'scenes', key: 'isCityLit' } as const, false)
// For a scene that a shader moves. Only the rain rests: the snow of Packers doesn't use these yet.
const motion = atom({ plugin: 'scenes', key: 'motion' } as const, '')
const isFront = atom({ plugin: 'scenes', key: 'isFront' } as const, true)
const isIdle = atom({ plugin: 'scenes', key: 'isIdle' } as const, false)

/** Around the navy card of the bridge, as around the message box. */
const HAIRLINE = '#262e3b'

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
let sweeps = 0
let finishes = 0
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

/** Lights up the city outside along with the strip's finish. The shader plays it once and lets it settle. */
async function lightCity($: EngineInterface, shown: Bridge): Promise<void> {
  if (movesFor(shown) !== FINISH_MS) {
    return
  }
  finishes += 1
  const mine = finishes
  await update($, isCityLit, () => true)
  $.clock.after(FINISH_MS, () => {
    if (mine === finishes) {
      void update($, isCityLit, () => false)
    }
  })
}

/** Changes the bridge. Once the change has played out, a drawing with no motion in it takes over. */
async function light($: EngineInterface, change: (now: Bridge) => Bridge): Promise<void> {
  let after = NO_BRIDGE
  let isNew = false
  await update($, bridge, now => {
    after = change(now)
    isNew = after !== now

    return after
  })
  if (isNew && after.isMoving === true) {
    await lightCity($, after)
    sweeps += 1
    const mine = sweeps
    $.clock.after(movesFor(after) + 100, () => {
      if (mine === sweeps) {
        void update($, bridge, settleBridge)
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

const DEMO_STEPS = ['Read the schedule loader', 'Skip byes in the record', 'Add a test for a bye week', 'Run the tests']
/** The made-up steps with this many done. */
const demoAt = (done: number): Bridge =>
  settleBridge(runBridge(NO_BRIDGE, { items: DEMO_STEPS.map((content, i) => ({ content, status: i < done ? 'completed' : i === done ? 'in_progress' : 'pending' })) }))

type BridgeShot = { bridge: Bridge; ms: number }
const BRIDGE_DEMOS: Record<string, { shots: BridgeShot[]; text: string }> = {
  working: {
    shots: [
      { bridge: demoAt(0), ms: 1200 },
      ...[0, 1, 2].map(done => ({ bridge: runBridge(demoAt(done), { advance: true }), ms: 2200 })),
    ],
    text: 'Playing four made-up steps, with the light moving along as each one is done.',
  },
  finished: {
    shots: [{ bridge: runBridge(demoAt(3), { advance: true }), ms: 5500 }],
    text: 'Playing the finish: everything lit, the middle tower glows, and windows light up across the city outside, then settle.',
  },
  failed: {
    shots: [{ bridge: failBridge(demoAt(2)), ms: 7500 }],
    text: 'Showing a failure. This one clears by itself. A real one stays until your next message.',
  },
}

/** Shows one of the bridge's demos, or all of them in turn, and then the real bridge again. */
async function showBridgeDemo($: EngineInterface, name: string | undefined): Promise<string> {
  const one = name === undefined ? undefined : BRIDGE_DEMOS[name]
  const shots = one ? [...one.shots] : Object.values(BRIDGE_DEMOS).flatMap(each => each.shots)
  demos += 1
  const mine = demos
  const next = async (): Promise<void> => {
    if (mine !== demos) {
      return
    }
    const shot = shots.shift()
    if (shot === undefined) {
      // At rest, so the real one doesn't play its last change again.
      await update($, bridge, settleBridge)
    }
    await update($, bridgeDemo, () => shot?.bridge ?? null)
    if (shot !== undefined) {
      await lightCity($, shot.bridge)
      $.clock.after(shot.ms, () => void next())
    }
  }
  // A scene at rest would hold still through it.
  await stir($)
  // Clears a preview still on the strip, so the same one can play from its start.
  await update($, bridgeDemo, () => null)
  await next()

  return one?.text ?? 'Playing working, finished and failed on the strip, one after the other.'
}

/** Plays a preview on the strip in use, if it has the one asked for. */
async function preview($: EngineInterface, name: string | undefined): Promise<string> {
  const look = active?.file.strip
  if (isFootball(look) && (name === undefined || name in DEMOS)) {
    return showDemo($, name)
  }
  if (isBridge(look) && (name === undefined || name in BRIDGE_DEMOS)) {
    return showBridgeDemo($, name)
  }
  const names = isFootball(look) ? Object.keys(DEMOS) : isBridge(look) ? Object.keys(BRIDGE_DEMOS) : []

  return names.length === 0
    ? 'The preview needs a theme with a strip, such as Packers or Rainy City. Turn one on, then type /scene preview.'
    : `${title(active?.id ?? '')} has no preview called "${name}". Type /scene preview and one of these: ${names.join(', ')}.`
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
    await update($, bridgeDemo, () => null)
    await update($, isCityLit, () => false)
    await update($, bridge, settleBridge)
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
    const asked = /^preview(?:\s+(touchdown|flag|whistle|working|finished|failed))?$/i.exec(typed)

    if (asked !== null) {
      return { text: await preview($, asked[1]?.toLowerCase()) }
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
      const lit = (await read($, isCityLit)) ? 1 : 0

      return (
        <Shader module="./rain.ts" values={{ awake: isFrontNow && !isIdleNow ? 1 : 0, lit }}>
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

  // The strip. Each hook steps aside unless the theme in use has one.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const look = await read($, strip)

    if (e.surface !== 'desktop' || e.props.hasSurvey || !(isFootball(look) || isBridge(look))) {
      return next(e)
    }
    const { Box, Svg } = $.ui.resolve(e)

    if (isBridge(look)) {
      const mine = await read($, bridge)
      const shown = (await read($, bridgeDemo)) ?? mine
      const isWorking = e.props.isWorking
      // The red bulb rests with the rain. Asked for only while there is one, so nothing else redraws the strip.
      const isResting = shown.failedAt !== undefined && (!(await read($, isFront)) || (await read($, isIdle)))

      // The app paints its card a faint white, and no theme color reaches only that. So the strip lays its own
      // navy over it: out through the card's 14 by 12 pixels of padding, in lines of 20 and characters of 8.4,
      // and two pixels short, as going past the edge at a larger text size would make the card scroll.
      return (
        <Box flexDirection="column">
          <Box position="absolute" top={-0.59} bottom={-0.59} left={-1.2} right={-1.2} backgroundColor={NAVY} borderStyle="round" borderColor={HAIRLINE} />
          <Box flexDirection="column">
            {/* Takes no room. Holding a placed Box is what puts this one, and so the picture, in front of the navy. */}
            <Box position="absolute" top={0} left={0} width={0} height={0} />
            <Svg source={drawBridge(shown, { isWorking, isResting })} alt={describeBridge(shown, isWorking)} />
          </Box>
        </Box>
      )
    }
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
    if (isBridge(active?.file.strip) && e.agentId === undefined) {
      await update($, bridge, restartBridge)
    }

    return next(e)
  })

  on('tool.call', { tool: PLAN_TOOL }, async ($, e, next) => {
    const ran = await next(e)

    if (e.agentId === undefined && ran.deny === undefined && ran.isError !== true) {
      if (isFootball(active?.file.strip)) {
        await play($, now => run(now, e as Play))
      } else if (isBridge(active?.file.strip)) {
        await light($, now => runBridge(now, e as Play))
      }
    }

    return ran
  })

  // Any call of the main conversation that fails drops a flag, or lights the red bulb. A question you close is no failure.
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)

    if (e.agentId === undefined && ran.isError === true && e.tool !== 'AskUserQuestion' && !STOPPED.test(ran.text ?? '')) {
      if (isFootball(active?.file.strip)) {
        await play($, throwFlag)
      } else if (isBridge(active?.file.strip)) {
        await light($, failBridge)
      }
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

  // Your next message picks it up, or puts the bulb out. A command such as /scene is not a message.
  on('prompt.submit', async ($, e, next) => {
    await stir($)
    if (e.isMeta !== true && e.command === undefined && YOURS.includes(e.origin.kind)) {
      await update($, drive, answered)
      await update($, bridge, answeredBridge)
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
    if (isBridge(active?.file.strip) && e.agentId === undefined) {
      if (e.reason === 'answer') {
        await light($, finishBridge)
      } else if (e.reason === 'error') {
        await light($, failBridge)
      }
    }

    return next(e)
  })
}
