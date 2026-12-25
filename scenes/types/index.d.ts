/** A step of the plan the app shows under the latest message. */
export type Step = 'pending' | 'in_progress' | 'completed'

/** What Claude waits on you for: a box the app is showing, or a question that ended its reply. */
export type Wait = 'box' | 'question'

/**
 * What a strip remembers: the steps, and how far along they were before the last
 * change, from 0 to 1. Each strip adds what it needs. See `themes/<name>/strip.ts`.
 */
export type StripState = { steps: readonly unknown[]; from: number }

declare module 'claude-code' {
  interface PluginState {
    scenes: {
      /** What the theme in use draws above the message box, by its name in `themes/index.tsx`, or ''. */
      strip: string
      /** What moves over its scene, by its name there, or ''. */
      motion: string
      /** Each strip's own progress. */
      progress: StateFamily<StripState>
      /** What `/scene preview` is showing in place of it, or null. */
      preview: StateFamily<StripState | null>
      /** Set while a strip plays its finish, for a scene that joins in. */
      isFinishing: boolean
      /** Whether the window is in front. */
      isFront: boolean
      /** Whether nothing has happened for a while. */
      isIdle: boolean
    }
  }
}
