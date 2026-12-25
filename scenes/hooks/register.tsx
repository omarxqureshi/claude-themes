import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { MOTIONS, STRIPS } from '../themes'
import type { StripState } from '../types'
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
} from './picker'
import type { ThemeFile } from './picker'
import { endsWithQuestion } from './strip'
import type { Play, Preview, Strip } from './strip'

// The desktop app's own task list, and the only one it shows.
const PLAN_TOOL = 'mcp__ccd_turn__update_plan'
// Kept in the store, so the choice lasts across sessions.
const KEY = 'theme'
/** How often an open session checks for a choice made in another one. */
const FOLLOW_MS = 3000

const strip = atom({ plugin: 'scenes', key: 'strip' } as const, '')
const motion = atom({ plugin: 'scenes', key: 'motion' } as const, '')
const isFinishing = atom({ plugin: 'scenes', key: 'isFinishing' } as const, false)
const isFront = atom({ plugin: 'scenes', key: 'isFront' } as const, true)
const isIdle = atom({ plugin: 'scenes', key: 'isIdle' } as const, false)
// Kept for each strip by name, so switching themes never hands one strip another's progress.
const PROGRESS = { plugin: 'scenes', key: 'progress' } as const
const PREVIEW = { plugin: 'scenes', key: 'preview' } as const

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
  if (MOTIONS[active?.file.scene?.motion ?? '']?.rests !== true) {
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
  const file = parseTheme(await $.fs.read(`${$.plugin.root}/themes/${id}/theme.json`))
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

// The theme question is yours, so the strip doesn't show Claude waiting.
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

/** The strip of the theme in use, by name. */
function stripInUse(): { id: string; look: Strip } | undefined {
  const id = active?.file.strip ?? ''
  const look = STRIPS[id]

  return look && { id, look }
}

/** Changes what a strip remembers. Says what it is now, if that is new. */
async function remember($: EngineInterface, id: string, change: (look: Strip, now: StripState) => StripState): Promise<StripState | undefined> {
  const look = STRIPS[id]
  let changed: StripState | undefined
  if (look !== undefined) {
    await update($, { ...PROGRESS, id }, (now = look.start) => {
      const after = change(look, now)
      changed = after === now ? undefined : after

      return after
    })
  }

  return changed
}

// Only the last change's timer counts, so an old one can't end a new one early.
const changes: Record<string, number> = {}
let finishes = 0
let previews = 0

/** Changes the strip in use. Once the change has played out, a drawing with nothing left to replay takes over. */
async function play($: EngineInterface, change: (look: Strip, now: StripState) => StripState): Promise<void> {
  const shown = stripInUse()
  if (shown === undefined) {
    return
  }
  const { id, look } = shown
  const after = await remember($, id, change)
  const ms = after === undefined ? 0 : look.movesFor(after)
  if (after === undefined || ms === 0) {
    return
  }
  await joinIn($, look, after)
  const mine = (changes[id] ?? 0) + 1
  changes[id] = mine
  $.clock.after(ms + 100, () => {
    if (mine === changes[id]) {
      void remember($, id, (_, now) => look.settle(now))
    }
  })
}

/** Stops waiting on a box the app was showing. A question that ended a reply still waits. */
const clearBox = (look: Strip, now: StripState): StripState => ('wait' in now && now.wait === 'box' ? (look.wait?.(now, undefined) ?? now) : now)

/** Lets the scene join in a strip's finish: windows light up across Rainy City. */
async function joinIn($: EngineInterface, look: Strip, shown: StripState): Promise<void> {
  if (!look.isFinishing(shown)) {
    return
  }
  finishes += 1
  const mine = finishes
  await update($, isFinishing, () => true)
  $.clock.after(look.movesFor(shown), () => {
    if (mine === finishes) {
      void update($, isFinishing, () => false)
    }
  })
}

const listed = (names: readonly string[]) => names.join(', ').replace(/, ([^,]*)$/, ' and $1')

/** Plays one of the strip's previews, or all of them in turn, and then the real thing again. */
async function preview($: EngineInterface, name: string | undefined): Promise<string> {
  const shown = stripInUse()
  if (shown === undefined) {
    return 'The preview needs a theme with a strip, such as Packers or Rainy City. Turn one on, then type /scene preview.'
  }
  const { id, look } = shown
  const names = Object.keys(look.previews)
  if (name !== undefined && !names.includes(name)) {
    return `${title(active?.id ?? '')} has no preview called "${name}". Type /scene preview and one of these: ${names.join(', ')}.`
  }
  const picked: Preview[] = Object.entries(look.previews).flatMap(([one, each]) => (name === undefined || one === name ? [each] : []))
  const shots = picked.flatMap(each => each.shots)
  previews += 1
  const mine = previews
  const next = async (): Promise<void> => {
    if (mine !== previews) {
      return
    }
    const shot = shots.shift()
    if (shot === undefined) {
      // At rest, so the real one doesn't play its last change again.
      await remember($, id, (_, now) => look.settle(now))
    }
    await update($, { ...PREVIEW, id }, () => shot?.state ?? null)
    if (shot !== undefined) {
      await joinIn($, look, shot.state)
      $.clock.after(shot.ms, () => void next())
    }
  }
  // A scene at rest would hold still through it.
  await stir($)
  // Clears a preview still on the strip, so the same one can play from its start.
  await update($, { ...PREVIEW, id }, () => null)
  await next()

  return name === undefined ? `Playing ${listed(names)} on the strip, one after the other.` : (picked[0]?.text ?? '')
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
    // Anything cut off by a restart would otherwise stay: a preview, a change half played, or a wait for a box that is gone.
    await update($, isFinishing, () => false)
    for (const id of Object.keys(STRIPS)) {
      await update($, { ...PREVIEW, id }, () => null)
      await remember($, id, (look, now) => clearBox(look, look.settle(now)))
    }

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
    const asked = /^preview(?:\s+(\S+))?$/i.exec(typed)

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
    const still = { source: scene.svg, alt: scene.alt }
    const moves = MOTIONS[scene.motion ?? '']

    if (moves === undefined) {
      return <Svg {...still} isInteractive />
    }
    // Read only for a scene that uses them, so nothing else redraws one that doesn't.
    const isAwake = !moves.rests || ((await read($, isFront)) && !(await read($, isIdle)))
    const isLit = moves.rests && (await read($, isFinishing))

    return moves.draw({ Shader, Svg }, still, { awake: isAwake ? 1 : 0, lit: isLit ? 1 : 0 })
  })

  // Nothing to see here: it tells the scene when the window leaves the front.
  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const moves = await read($, motion)

    if (e.surface !== 'desktop' || MOTIONS[moves]?.rests !== true) {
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

  // The strip. Every hook from here on steps aside unless the theme in use has one.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const id = await read($, strip)
    const look = STRIPS[id]

    if (e.surface !== 'desktop' || e.props.hasSurvey || look === undefined) {
      return next(e)
    }
    const { Box, Svg } = $.ui.resolve(e)
    // Both are read each time, so the strip follows either one.
    const real = (await read($, { ...PROGRESS, id })) ?? look.start
    const now = (await read($, { ...PREVIEW, id })) ?? real
    const isWorking = e.props.isWorking
    // Asked for only while something blinks, so nothing else redraws the strip.
    const isResting = look.blinks?.(now) === true && (!(await read($, isFront)) || (await read($, isIdle)))
    const picture = <Svg source={look.draw(now, { isWorking, isResting })} alt={look.describe(now, isWorking)} />

    if (look.card === undefined) {
      return picture
    }

    // The app paints its card a faint white, and no theme color reaches only that. So the strip lays its own
    // color over it: out through the card's 14 by 12 pixels of padding, in lines of 20 and characters of 8.4,
    // and two pixels short, as going past the edge at a larger text size would make the card scroll.
    return (
      <Box flexDirection="column">
        <Box position="absolute" top={-0.59} bottom={-0.59} left={-1.2} right={-1.2} backgroundColor={look.card.fill} borderStyle="round" borderColor={look.card.edge} />
        <Box flexDirection="column">
          {/* Takes no room. Holding a placed Box is what puts this one, and so the picture, in front of the color. */}
          <Box position="absolute" top={0} left={0} width={0} height={0} />
          {picture}
        </Box>
      </Box>
    )
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await remember($, stripInUse()?.id ?? '', (look, now) => look.restart(now))
    }

    return next(e)
  })

  on('tool.call', { tool: PLAN_TOOL }, async ($, e, next) => {
    const ran = await next(e)

    if (e.agentId === undefined && ran.deny === undefined && ran.isError !== true) {
      await play($, (look, now) => look.run(now, e as Play))
    }

    return ran
  })

  // Any call of the main conversation that fails shows on the strip. A question you close is no failure.
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)

    if (e.agentId === undefined && ran.isError === true && e.tool !== 'AskUserQuestion' && !STOPPED.test(ran.text ?? '')) {
      await play($, (look, now) => look.fail(now))
    }

    return ran
  })

  on('session.state', async ($, e, next) => {
    // Work keeps a scene moving. Once it stops, the wait to rest begins.
    isBusy = e.status === 'busy'
    await stir($)
    // The app is showing an approval or a question of Claude's, or has just closed it.
    if (!isPicking) {
      const isWaiting = e.status === 'waiting'
      await remember($, stripInUse()?.id ?? '', (look, now) => (isWaiting ? (look.wait?.(now, 'box') ?? now) : clearBox(look, now)))
    }

    return next(e)
  })

  // Your next message clears whatever a failure or a wait left. A command such as /scene is not a message.
  on('prompt.submit', async ($, e, next) => {
    await stir($)
    if (e.isMeta !== true && e.command === undefined && YOURS.includes(e.origin.kind)) {
      for (const id of Object.keys(STRIPS)) {
        await remember($, id, (look, now) => look.answer(now))
      }
    }

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined && e.reason === 'answer') {
      await play($, (look, now) => look.finish(now))
      // A reply that ends by asking you something waits on you too.
      const wait = endsWithQuestion(e.answer) ? 'question' : undefined
      await remember($, stripInUse()?.id ?? '', (look, now) => look.wait?.(now, wait) ?? now)
    } else if (e.agentId === undefined && e.reason === 'error') {
      await play($, (look, now) => look.fail(now))
    }

    return next(e)
  })
}
