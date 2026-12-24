/** A step of the plan the app shows under the latest message. */
export type Step = 'pending' | 'in_progress' | 'completed'

/** Where the ball is, and where it was before the last play. */
export type Drive = { steps: Step[]; from: number }

declare module 'claude-code' {
  interface PluginState {
    'game-day': { drive: Drive; isOff: boolean }
  }
}
