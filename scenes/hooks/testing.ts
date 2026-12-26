import type { FsEntry, On, ThemeSetArgs } from 'claude-code'
import { mock } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

import galaxy from '../themes/galaxy/scene'
import packers from '../themes/packers/scene'
import rainyCity from '../themes/rainy-city/scene'

// What the tests share: a stand-in for the app, and ways to see what the mod draws.

export const PLAN = 'mcp__ccd_turn__update_plan'
export const START = { cwd: '/', surface: 'desktop', isInteractive: true } as const
export const TYPED = { command: 'scene', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const
export const BAND = {
  plugin: 'scenes',
  component: 'AbovePrompt',
  requestId: 'band',
  surface: 'desktop',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 20,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const
export const backdrop = (scene: string) =>
  ({
    plugin: 'scenes',
    component: 'Backdrop',
    requestId: 'backdrop',
    surface: 'desktop',
    props: { scene, plugin: 'scenes', glass: false },
  }) as const

// The three themes as built, one plain theme, and three broken ones, each by its folder.
const FILES: Record<string, string> = {
  packers: JSON.stringify(packers),
  'rainy-city': JSON.stringify(rainyCity),
  galaxy: JSON.stringify(galaxy),
  plain: JSON.stringify({ colors: { ...packers.colors, label: 'Plain' } }),
  'cut-short': '{ "colors": {',
  empty: '{}',
  refused: JSON.stringify({ colors: { ...packers.colors, label: 'Refused' } }),
}
export const entry = (name: string): FsEntry => ({ name, kind: 'dir', size: 0, mtimeMs: 0, isLink: false })

/** An app with nothing in it but the mod, and what the tests can see and change of it. */
export function engine(on: On, saved?: string) {
  const clock = mock.clock(on)
  const log: string[] = []
  const reads: string[] = []
  // What the question box was given, and the answers to give back. With none left, it is closed.
  const asked: string[][] = []
  const answers: string[] = []
  const box = { onShown: async () => {} }
  // The store as one file that every session shares, so a test can write to it as another session would.
  const store: Record<string, unknown> = saved === undefined ? {} : { theme: saved }
  on('store.get', (_, e) => ({ value: store[e.key] }))
  on('store.set', (_, e) => {
    store[e.key] = e.value
    return { value: undefined }
  })
  on('command.register', () => ({ value: { command: 'scene' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', { tool: 'AskUserQuestion' }, async (_, e) => {
    const [question] = e.questions
    await box.onShown()
    asked.push(question?.options.map(option => option.label) ?? [])
    const answer = answers.shift()

    return answer === undefined || question === undefined
      ? { isError: true, result: undefined, text: 'The question was closed.' }
      : { result: { questions: e.questions, answers: { [question.question]: answer } } }
  })
  on('tool.call', (_, e) =>
    e.tool === 'Bash' ? { isError: true, result: undefined, text: String(e.command) } : { result: {} },
  )
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('session.state', (_, e) => ({ status: e.status }))
  on('ui.log', () => ({ value: undefined }))
  on('fs.list', () => ({ value: Object.keys(FILES).map(entry) }))
  on('fs.read', (_, e) => {
    const name = /\/themes\/([^/]+)\/theme\.json$/.exec(e.path)?.[1] ?? ''
    reads.push(name)
    const text = FILES[name]
    if (text === undefined) {
      throw new Error('ENOENT')
    }
    return { value: text }
  })
  on('theme.set', (_, e: ThemeSetArgs) => {
    if (e.colors?.label === 'Refused') {
      throw new Error('bad colors')
    }
    log.push(`set ${e.colors?.label}`)
    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('theme.clear', () => {
    log.push('clear')
    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  return { log, reads, clock, asked, answers, box, store }
}

export const items = (...status: ('pending' | 'in_progress' | 'completed')[]) =>
  status.map(one => ({ content: 'step', status: one }))

/** The strip in use: what it says, and what it draws. */
export async function watch($: Parameters<TestBody>[0]) {
  const ui = await $.ui.mount(BAND)
  const svg = async () => (await ui.find({ type: 'Svg' }))?.props

  return {
    alt: async () => String((await svg())?.alt),
    source: async () => String((await svg())?.source),
    close: () => ui.unmount(),
  }
}
export const FAIL = { tool: 'Bash', command: 'exit 1' } as const
export const YOU = { text: 'go on', wait: false, origin: { kind: 'composer' } } as const

export const BESIDE = {
  plugin: 'scenes',
  component: 'BesidePrompt',
  requestId: 'beside',
  surface: 'desktop',
  props: { maxColumns: 0, floatRows: 0, floatColumns: 0, isWorking: false, view: {} },
} as const

/** Whether the backdrop is a moving shader, a held one, one that never rests, by its file, or just a picture. */
export const motionOf = (drawn: unknown) => {
  const { type, props } = drawn as { type?: string; props?: { module?: string; values?: { awake?: number } } }

  return type !== 'Shader' ? type : props?.values === undefined ? props?.module : props.values.awake === 1 ? 'moving' : 'held'
}
