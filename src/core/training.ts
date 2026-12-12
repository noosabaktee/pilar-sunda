import { Button as B, NEUTRAL, type Facing, type InputFrame, type RecordingStatus } from './types'

/** Ten seconds of dummy input. */
export const RECORDING_CAPACITY = 10 * 60

/** Swaps the left and right bits so input can be stored relative to facing. */
function mirror(mask: number) {
  const left = mask & B.Left, right = mask & B.Right
  return (mask & ~(B.Left | B.Right)) | (left ? B.Right : 0) | (right ? B.Left : 0)
}
const relative = (mask: number, facing: Facing) => facing === 1 ? mask : mirror(mask)

interface StoredFrame { held: number; pressed: number; shortcut?: string }

/**
 * Records the dummy's controls relative to its facing and loops them back, so a
 * recorded cross-up or approach still works after the fighters switch sides.
 */
export class DummyRecorder implements RecordingStatus {
  private readonly frames: StoredFrame[] = []
  private cursor = 0
  private lastHeld = 0
  recording = false
  readonly capacity = RECORDING_CAPACITY

  get ticks() { return this.frames.length }

  start() {
    this.frames.length = 0
    this.cursor = 0
    this.lastHeld = 0
    this.recording = true
  }

  stop() {
    this.recording = false
    this.cursor = 0
  }

  /** Stores one frame while space remains; the dummy keeps obeying controls after the buffer fills. */
  record(frame: InputFrame, facing: Facing) {
    if (!this.recording || this.frames.length >= this.capacity) return
    const pressed = frame.pressed ?? (frame.held & ~this.lastHeld)
    this.lastHeld = frame.held
    this.frames.push({ held: relative(frame.held, facing), pressed: relative(pressed, facing), shortcut: frame.shortcut })
  }

  next(facing: Facing): InputFrame {
    if (!this.frames.length) return NEUTRAL
    const frame = this.frames[this.cursor]
    this.cursor = (this.cursor + 1) % this.frames.length
    return { held: relative(frame.held, facing), pressed: relative(frame.pressed, facing), shortcut: frame.shortcut }
  }
}
