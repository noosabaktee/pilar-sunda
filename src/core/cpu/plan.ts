import type { InputFrame } from '../types'
import type { CpuView } from './perception'

/**
 * A plan is a short list of input steps produced by one CPU decision.
 * - hold: send these held buttons for N ticks (a shortcut is sent on the first tick only)
 * - confirm: wait until the CPU's own combo counter rises; abort or continue on timeout
 * - until: hold buttons until a condition on the live view is true, or time runs out
 */
export type Step =
  | { kind: 'hold'; held: number; ticks: number; shortcut?: string; interruptible?: boolean }
  | { kind: 'confirm'; timeout: number; abortOnMiss: boolean }
  | { kind: 'until'; held: number; timeout: number; test: (view: CpuView) => boolean }

export const hold = (held: number, ticks: number, interruptible = false): Step => ({ kind: 'hold', held, ticks, interruptible })
/** Presses buttons for one tick, then releases for one tick so the next press is a fresh edge. */
export const press = (buttons: number): Step[] => [hold(buttons, 1), hold(0, 1)]
export const shortcut = (id: string): Step[] => [{ kind: 'hold', held: 0, ticks: 1, shortcut: id }, hold(0, 1)]
export const confirm = (timeout: number, abortOnMiss: boolean): Step => ({ kind: 'confirm', timeout, abortOnMiss })
export const until = (held: number, timeout: number, test: (view: CpuView) => boolean): Step =>
  ({ kind: 'until', held, timeout, test })

/** Executes a plan one tick at a time. Reuses one frame object to avoid per-tick allocation. */
export class PlanRunner {
  private steps: readonly Step[] = []
  private index = 0
  private elapsed = 0
  private baselineHits = 0
  private readonly frame: { held: number; shortcut: string | undefined } = { held: 0, shortcut: undefined }

  get done() { return this.index >= this.steps.length }

  get interruptible() {
    const step = this.steps[this.index]
    return step?.kind === 'hold' && !!step.interruptible
  }

  start(steps: readonly Step[]) {
    this.steps = steps
    this.index = 0
    this.elapsed = 0
  }

  abort() {
    this.steps = []
    this.index = 0
  }

  next(view: CpuView): InputFrame {
    while (this.index < this.steps.length) {
      const step = this.steps[this.index]
      if (step.kind === 'hold') {
        if (this.elapsed < step.ticks) return this.emit(step.held, this.elapsed++ === 0 ? step.shortcut : undefined)
      } else if (step.kind === 'confirm') {
        if (this.elapsed === 0) this.baselineHits = view.self.comboHits
        if (view.self.comboHits <= this.baselineHits && this.elapsed < step.timeout) {
          this.elapsed++
          return this.emit(0)
        }
        if (view.self.comboHits <= this.baselineHits && step.abortOnMiss) {
          this.abort()
          break
        }
      } else if (!step.test(view) && this.elapsed < step.timeout) {
        this.elapsed++
        return this.emit(step.held)
      }
      this.index++
      this.elapsed = 0
    }
    return this.emit(0)
  }

  private emit(held: number, id?: string): InputFrame {
    this.frame.held = held
    this.frame.shortcut = id
    return this.frame
  }
}
