/** A subtitle line shown over a story scene. Shared by the Phaser stage and the React overlay. */
export interface DialogueLine {
  /** Increments with each line so the overlay can restart its reveal. */
  id: number
  speaker: string
  /** Costume whose portrait accompanies the line. */
  skinId?: string
  tint?: string
  text: string
  /** Narration is centred with no speaker or portrait. */
  narration: boolean
}

/** Milliseconds per character of the dialogue reveal. */
export const REVEAL_MS_PER_CHAR = 28
export const REVEAL_MAX_MS = 2400
