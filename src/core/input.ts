import type { Fighter } from '../content/schemas'
import { CoreMove, isSpecialMove } from './moves'
import { Button as B, type Facing, type InputFrame } from './types'

/** Directions stay usable for a motion command for this many ticks. */
const MOTION_WINDOW = 24
/** A recognised command stays queued for this many ticks after the press (inclusive). */
const COMMAND_BUFFER = 5
/** Two forward taps within this many ticks start a dash. */
const DASH_WINDOW = 12
const DIRECTION_LIMIT = 24
const HISTORY_LIMIT = 12
const NEUTRAL_DIRECTION = 5
/** Diagonal shortcuts accepted in place of the full motion. */
const MOTION_SHORTCUTS: Readonly<Record<string, string>> = { '236': '26', '214': '24', '623': '63' }

/** Numpad direction relative to facing: 6 forward, 4 back, 2 down, 8 up. */
function numpadDirection(forward: boolean, backward: boolean, down: boolean, up: boolean) {
  return NEUTRAL_DIRECTION + Number(forward) - Number(backward) + 3 * (Number(up) - Number(down))
}

function attackButton(pressed: number) {
  if (pressed & B.Heavy) return 'H'
  if (pressed & B.Medium) return 'M'
  if (pressed & B.Light) return 'L'
  return ''
}

const BOTH_THROW_BUTTONS = B.Light | B.Medium

export class InputBuffer {
  held = 0
  pressed = 0
  guardAt = -100
  throwAt = -100
  dashAt = -100
  private previousForwardAt = -100
  private lastDirection = NEUTRAL_DIRECTION
  private directions: { n: number; tick: number }[] = []
  private entries: string[] = []
  private pending: { id: string; until: number } | null = null

  get history(): readonly string[] { return this.entries }

  clear() {
    this.held = this.pressed = 0
    this.guardAt = this.throwAt = this.dashAt = this.previousForwardAt = -100
    this.lastDirection = NEUTRAL_DIRECTION
    this.directions.length = this.entries.length = 0
    this.pending = null
  }

  capture(frame: InputFrame, facing: Facing, tick: number, clock: number, fighter: Fighter, airborne: boolean) {
    this.pressed = frame.pressed ?? (frame.held & ~this.held)
    this.held = frame.held
    this.trackDirection(facing, tick, clock)
    if (this.pressed & B.Guard) this.guardAt = clock
    const throwPress = !!(this.pressed & BOTH_THROW_BUTTONS) && ((this.held | this.pressed) & BOTH_THROW_BUTTONS) === BOTH_THROW_BUTTONS
    if (throwPress) this.throwAt = clock
    const id = this.resolveCommand(frame, throwPress, tick, fighter, airborne)
    if (id) {
      this.pending = { id, until: clock + COMMAND_BUFFER }
      this.log(fighter.moves.find(m => m.id === id)?.input ?? id)
    }
  }

  command(clock: number) { return this.pending && this.pending.until >= clock ? this.pending.id : undefined }
  consume() { this.pending = null }

  private log(entry: string) {
    this.entries.unshift(entry)
    if (this.entries.length > HISTORY_LIMIT) this.entries.pop()
  }

  private trackDirection(facing: Facing, tick: number, clock: number) {
    const forward = facing === 1 ? B.Right : B.Left
    const backward = facing === 1 ? B.Left : B.Right
    const n = numpadDirection(!!(this.held & forward), !!(this.held & backward), !!(this.held & B.Down), !!(this.held & B.Up))
    if (n === this.lastDirection) return
    this.directions.push({ n, tick })
    if (this.directions.length > DIRECTION_LIMIT) this.directions.shift()
    if (n !== NEUTRAL_DIRECTION) this.log(String(n))
    if (n === 6) {
      if (tick - this.previousForwardAt <= DASH_WINDOW) this.dashAt = clock
      this.previousForwardAt = tick
    }
    this.lastDirection = n
  }

  /** Priority: super, throw, touch shortcut, motion special, then the normal for the pressed button. */
  private resolveCommand(frame: InputFrame, throwPress: boolean, tick: number, fighter: Fighter, airborne: boolean) {
    if (this.pressed & B.Super) return CoreMove.super
    if (throwPress) return CoreMove.throw
    if (frame.shortcut && isSpecialMove(frame.shortcut) && fighter.moves.some(m => m.id === frame.shortcut)) return frame.shortcut
    const button = attackButton(this.pressed)
    if (!button) return undefined
    const special = this.motionSpecial(button, tick, fighter)
    if (special) return special
    if (button === 'H' && airborne) return CoreMove.air
    if (button === 'H' && (frame.held & B.Down)) return CoreMove.low
    return button === 'L' ? CoreMove.light : button === 'M' ? CoreMove.medium : CoreMove.heavy
  }

  private motionSpecial(button: string, tick: number, fighter: Fighter) {
    for (const move of fighter.moves) {
      const [pattern, key] = move.input.split('+')
      if (key === button && pattern.length === 3 && /^\d+$/.test(pattern) && this.matchesMotion(pattern, tick)) {
        this.directions.length = 0
        return move.id
      }
    }
    return undefined
  }

  private matchesMotion(pattern: string, tick: number) {
    let recent = ''
    for (const d of this.directions) {
      if (tick - d.tick < MOTION_WINDOW && d.n !== NEUTRAL_DIRECTION) recent += d.n
    }
    const shortcut = MOTION_SHORTCUTS[pattern]
    return recent.endsWith(pattern) || (shortcut !== undefined && recent.endsWith(shortcut))
  }
}
