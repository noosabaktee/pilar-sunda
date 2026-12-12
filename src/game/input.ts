import { Button, type InputFrame } from '../core'
import { defaultBindings, fallbackBindings, keyLabel } from './bindings'

export type Side = 0 | 1
const actions: Record<string, number> = {
  left: Button.Left, right: Button.Right, up: Button.Up, down: Button.Down,
  light: Button.Light, medium: Button.Medium, heavy: Button.Heavy, guard: Button.Guard, super: Button.Super,
}
function playerInput() {
  return { sources: new Map<string, number>(), held: 0, pressed: 0, released: 0, shortcut: '' }
}

/** Keep edges until a simulation tick consumes them, including taps shorter than a paint. */
export class ArenaInput {
  private readonly players = [playerInput(), playerInput()]
  private readonly keys = new Map<string, [Side, number]>()
  private readonly gamepadStart = [false, false]
  private readonly waitForNeutral = [true, true]
  private active = true
  private readonly listeners = new AbortController()
  private readonly recent: string[] = []
  history = ''

  private record(label:string) {
    this.recent.push(label)
    if (this.recent.length>6) this.recent.shift()
    this.history=this.recent.join(' · ')
  }

  constructor(bindings: Record<string, string>, private readonly versus: boolean, onPause: () => void, onSkip: () => void) {
    for (const [id, code] of Object.entries({ ...defaultBindings, ...bindings })) this.bind(id, code)
    for (const [id, code] of Object.entries(fallbackBindings)) {
      if (!this.keys.has(code) && (!bindings[id] || bindings[id] === defaultBindings[id as keyof typeof defaultBindings])) this.bind(id, code)
    }
    const options = { signal: this.listeners.signal }
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
      if (e.code === 'Escape' && !e.repeat) { e.preventDefault(); onPause(); return }
      if (!this.active || (e.target instanceof HTMLElement && e.target.matches('select,input,textarea'))) return
      if (e.code === 'Space' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault(); onSkip(); return
      }
      const assigned = this.keys.get(e.code)
      if (!assigned) return
      e.preventDefault()
      if (!e.repeat) {
        if (assigned[0]===0) this.record(keyLabel(e.code))
        this.change(assigned[0], e.code, assigned[1])
      }
    }, options)
    window.addEventListener('keyup', e => {
      const assigned = this.keys.get(e.code)
      if (assigned) this.change(assigned[0], e.code, 0)
    }, options)
  }

  private bind(id: string, code: string) {
    const [prefix, action] = id.split('.')
    if ((prefix === 'p1' || (prefix === 'p2' && this.versus)) && actions[action] && !this.keys.has(code)) {
      this.keys.set(code, [prefix === 'p1' ? 0 : 1, actions[action]])
    }
  }
  private change(side: Side, source: string, mask: number) {
    const p = this.players[side]
    if ((!this.active && mask) || (p.sources.get(source) ?? 0) === mask) return
    if (mask) p.sources.set(source, mask)
    else p.sources.delete(source)
    let next = 0
    for (const value of p.sources.values()) next |= value
    p.pressed |= next & ~p.held
    p.released |= p.held & ~next
    p.held = next
  }
  private recordPad(mask:number, gamepad:boolean) {
    if (!mask) return
    const labels = ['←','→','↓','↑',...(gamepad ? ['A','X','B','LB','Y'] : ['L','M','H','G','S'])]
    const label=labels.filter((_,bit)=>mask & (1<<bit)).join('+')
    if (label) this.record(label)
  }
  /** On-screen pad input. Side 1 is accepted only in Local Versus. */
  touch(side: Side, pointerId: number, mask: number) {
    if (side === 1 && !this.versus) return
    const source = 'touch-' + pointerId
    if (side === 0 && this.active && mask && this.players[0].sources.get(source) !== mask) this.recordPad(mask, false)
    this.change(side, source, mask)
  }
  /** Quick-special button: queues a registered special for the next tick. */
  special(side: Side, id: string) {
    if (!this.active || (side === 1 && !this.versus)) return
    this.players[side].shortcut = id
    if (side === 0) this.record('Jurus ' + id.replace('special', ''))
  }
  setActive(enabled: boolean) {
    this.active = enabled
    this.recent.length=0
    this.history=''
    for (const p of this.players) {
      p.sources.clear()
      p.held = p.pressed = p.released = 0
      p.shortcut = ''
    }
    this.waitForNeutral.fill(true)
  }
  pollPads(onPause: () => void) {
    let pads: (Gamepad | null)[]
    try { pads = navigator.getGamepads?.() ?? [] } catch { return }
    let slot: Side = 0
    for (const pad of pads) {
      if (!pad || !pad.connected || pad.mapping !== 'standard') continue
      const b = (i: number) => Boolean(pad.buttons[i]?.pressed)
      const start = b(9)
      if (start && !this.gamepadStart[slot]) onPause()
      this.gamepadStart[slot] = start
      let mask = 0
      if (pad.axes[0] < -.4 || b(14)) mask |= Button.Left
      if (pad.axes[0] > .4 || b(15)) mask |= Button.Right
      if (pad.axes[1] < -.4 || b(12)) mask |= Button.Up
      if (pad.axes[1] > .4 || b(13)) mask |= Button.Down
      if (b(0)) mask |= Button.Light
      if (b(2)) mask |= Button.Medium
      if (b(1)) mask |= Button.Heavy
      if (b(4)) mask |= Button.Guard
      if (b(3)) mask |= Button.Super
      if (!mask) this.waitForNeutral[slot] = false
      if (!this.waitForNeutral[slot]) {
        if(this.active && slot===0) this.recordPad(mask & ~(this.players[0].sources.get('gamepad') ?? 0),true)
        this.change(slot, 'gamepad', mask)
      }
      if (slot === 1 || !this.versus) { slot = 1; break }
      slot = 1
    }
    if (!pads.some(p => p?.connected && p.mapping === 'standard')) {
      this.change(0, 'gamepad', 0)
      this.gamepadStart[0] = false
    }
    if (this.versus && pads.filter(p => p?.connected && p.mapping === 'standard').length < 2) {
      this.change(1, 'gamepad', 0)
      this.gamepadStart[1] = false
    }
  }
  read(side: Side): InputFrame {
    const p = this.players[side]
    const frame = { held: p.held, pressed: p.pressed, released: p.released, shortcut: p.shortcut || undefined }
    p.pressed = p.released = 0
    p.shortcut = ''
    return frame
  }
  destroy() {
    this.setActive(false)
    this.listeners.abort()
  }
}
