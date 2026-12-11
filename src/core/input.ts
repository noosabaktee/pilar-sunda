import type { Fighter } from '../content/schemas'
import { Button as B, type Facing, type InputFrame } from './types'

const direction = (forward:boolean, backward:boolean, down:boolean, up:boolean) =>
  5 + Number(forward) - Number(backward) + 3 * (Number(up) - Number(down))

export class InputBuffer {
  held = 0
  pressed = 0
  guardAt = -100
  throwAt = -100
  dashAt = -100
  private previousForwardAt = -100
  private lastDirection = 5
  private directions: {n:number; tick:number}[] = []
  private entries: string[] = []
  private pending: {id:string; until:number}|null = null

  get history(): readonly string[] { return this.entries }
  clear() {
    this.held = this.pressed = 0
    this.guardAt = this.throwAt = this.dashAt = this.previousForwardAt = -100
    this.lastDirection = 5
    this.directions.length = this.entries.length = 0
    this.pending = null
  }
  private log(entry: string) {
    this.entries.unshift(entry)
    if (this.entries.length > 12) this.entries.pop()
  }
  private motion(pattern:string, tick:number) {
    const last = this.directions.filter(d => tick - d.tick < 24).map(d => d.n).filter(n => n !== 5).join('')
    return last.endsWith(pattern) || (pattern === '236' && last.endsWith('26')) ||
      (pattern === '214' && last.endsWith('24')) || (pattern === '623' && last.endsWith('63'))
  }
  capture(frame:InputFrame, facing:Facing, tick:number, clock:number, fighter:Fighter, airborne:boolean) {
    this.pressed = frame.pressed ?? (frame.held & ~this.held)
    this.held = frame.held
    const forward = facing === 1 ? B.Right : B.Left
    const backward = facing === 1 ? B.Left : B.Right
    const n = direction(!!(frame.held & forward), !!(frame.held & backward), !!(frame.held & B.Down), !!(frame.held & B.Up))
    if (n !== this.lastDirection) {
      this.directions.push({n,tick})
      if (this.directions.length > 24) this.directions.shift()
      if (n !== 5) this.log(String(n))
      if (n === 6) {
        if (tick - this.previousForwardAt <= 12) this.dashAt = clock
        this.previousForwardAt = tick
      }
      this.lastDirection = n
    }
    if (this.pressed & B.Guard) this.guardAt = clock
    const throwPress = !!(this.pressed & (B.Light|B.Medium)) && ((this.held|this.pressed) & (B.Light|B.Medium)) === (B.Light|B.Medium)
    if (throwPress) this.throwAt = clock
    let id: string|undefined
    if (this.pressed & B.Super) id = 'super'
    else if (throwPress) id = 'throw'
    else if (frame.shortcut && fighter.moves.some(m => m.id === frame.shortcut && m.id.startsWith('special'))) id = frame.shortcut
    else {
      const button = this.pressed & B.Heavy ? 'H' : this.pressed & B.Medium ? 'M' : this.pressed & B.Light ? 'L' : ''
      if (button) {
        for (const m of fighter.moves) {
          const [pattern, key] = m.input.split('+')
          if (key === button && pattern.length === 3 && /^\d+$/.test(pattern) && this.motion(pattern,tick)) {
            id = m.id
            this.directions.length = 0
            break
          }
        }
        if (!id && button === 'H' && airborne) id = 'air'
        if (!id && button === 'H' && (frame.held & B.Down)) id = 'low'
        id ??= button === 'L' ? 'light' : button === 'M' ? 'medium' : 'heavy'
      }
    }
    if (id) {
      this.pending = {id,until:clock + 5}
      this.log(fighter.moves.find(m => m.id === id)?.input ?? id)
    }
  }
  command(clock:number) { return this.pending && this.pending.until >= clock ? this.pending.id : undefined }
  consume() { this.pending = null }
}
