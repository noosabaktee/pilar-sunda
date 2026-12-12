import type { InputFrame, MatchConfig } from './types'

export interface RecordedTick { readonly count: number; readonly p1: InputFrame; readonly p2: InputFrame }
export interface Replay { readonly version: 1; readonly config: MatchConfig; readonly frames: readonly RecordedTick[] }

const sameFrame = (a: InputFrame, b: InputFrame) =>
  a.held === b.held && a.pressed === b.pressed && a.released === b.released && a.shortcut === b.shortcut

/** Optional bounded recorder. Consumers replay external inputs with the original seed. */
export class ReplayRecorder {
  private frames: { count: number; p1: InputFrame; p2: InputFrame }[] = []
  private ticks = 0
  complete = true

  constructor(private readonly config: MatchConfig, private readonly maxTicks = 60 * 60 * 20) {}

  capture(p1: InputFrame, p2: InputFrame) {
    if (++this.ticks > this.maxTicks) {
      this.complete = false
      return
    }
    const last = this.frames[this.frames.length - 1]
    if (last && sameFrame(last.p1, p1) && sameFrame(last.p2, p2)) last.count++
    else this.frames.push({ count: 1, p1: { ...p1 }, p2: { ...p2 } })
  }

  export(): Replay {
    if (!this.complete) throw new Error('Replay recording exceeded its configured duration')
    return { version: 1, config: this.config, frames: this.frames.map(f => ({ ...f })) }
  }
}
