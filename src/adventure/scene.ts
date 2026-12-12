import type { Step } from '../content/adventure'

/** How long the runner waits after a step: milliseconds, or until the player continues. */
export type Wait = number | 'input'

/** Applies steps to the screen. The runner owns order and timing; the director owns visuals. */
export interface Director {
  run(step: Step): Wait
}

/**
 * Plays a cutscene's steps in order against a director. Pure timing: feed it
 * elapsed milliseconds with update() and the player's "continue" with advance().
 * Time left over from a finished wait carries into the next one, so a slow
 * frame does not stretch the scene.
 */
export class SceneRunner {
  private index = 0
  private remaining = 0
  private waiting = false

  constructor(private readonly steps: readonly Step[], private readonly director: Director) {}

  get awaitingInput() { return this.waiting }
  get finished() { return this.index >= this.steps.length && !this.waiting && this.remaining <= 0 }

  update(elapsedMs: number) {
    if (this.waiting) return
    this.remaining -= elapsedMs
    while (this.remaining <= 0 && !this.waiting && this.index < this.steps.length) {
      const wait = this.director.run(this.steps[this.index++])
      if (wait === 'input') {
        this.waiting = true
        this.remaining = 0
      } else {
        this.remaining += wait
      }
    }
  }

  /** Continues past a dialogue line. Ignored while no line is waiting. */
  advance() {
    if (!this.waiting) return
    this.waiting = false
    this.remaining = 0
  }
}
