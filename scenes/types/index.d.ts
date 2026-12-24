/** A step of the plan the app shows under the latest message. */
export type Step = 'pending' | 'in_progress' | 'completed'

/** Where the ball is, and where it was before the last play. */
export type Drive = { steps: Step[]; from: number }

declare module 'claude-code' {
  interface PluginState {
    /** `strip` is what the theme in use draws above the message box, or ''. */
    scenes: { drive: Drive; strip: string }
  }
}
