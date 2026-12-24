/** A step of the plan the app shows under the latest message. */
export type Step = 'pending' | 'in_progress' | 'completed'

/** A penalty flag: how far down the field it lies, and whether it is still to be seen falling. */
export type Flag = { at: number; isFalling: boolean }

/** Where the ball is, where it was before the last play, and what is happening on the field. */
export type Drive = { steps: Step[]; from: number; isTouchdown?: boolean; flag?: Flag }

declare module 'claude-code' {
  interface PluginState {
    /** `strip` is what the theme in use draws above the message box, or ''. */
    scenes: {
      drive: Drive
      strip: string
      /** What `/scene preview` is showing in place of the real drive, or null. */
      demo: Drive | null
    }
  }
}
