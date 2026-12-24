/** A step of the plan the app shows under the latest message. */
export type Step = 'pending' | 'in_progress' | 'completed'

/** A penalty flag: how far down the field it lies, and whether the ref is still to be seen throwing it. */
export type Flag = { at: number; isFalling: boolean }

/** Where the ball is, where it was before the last play, and what is happening on the field. */
export type Drive = { steps: Step[]; from: number; isTouchdown?: boolean; flag?: Flag; wait?: Wait }

/** What Claude waits on you for: a box the app is showing, or a question that ended its reply. */
export type Wait = 'box' | 'question'

declare module 'claude-code' {
  interface PluginState {
    /** `strip` is what the theme in use draws above the message box, or ''. */
    scenes: {
      drive: Drive
      strip: string
      /** What `/scene preview` is showing in place of the real drive, or null. */
      demo: Drive | null
      /** What moves over the scene of the theme in use, or ''. */
      motion: string
      /** Whether the window is in front. */
      isFront: boolean
      /** Whether nothing has happened for a while. */
      isIdle: boolean
    }
  }
}
