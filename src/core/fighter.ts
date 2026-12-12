import type { Fighter, Move } from '../content/schemas'
import { InputBuffer } from './input'
import type { Facing, FighterView, Rect, Selection } from './types'

/** Crouching lowers the top of the push and hurt boxes by this many pixels. */
const CROUCH_SHRINK = 32
/** Height of the column struck by a targeted (telegraphed) move. */
const TARGETED_STRIKE_HEIGHT = 150

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))
/** Rounds to 1/1000 px so floating-point drift cannot desynchronise replays. */
export const quantize = (v: number) => Math.round(v * 1000) / 1000
export const overlaps = (a: Rect, b: Rect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

const emptyBox = (): Rect => ({ x: 0, y: 0, width: 0, height: 0 })
function setBox(out: Rect, x: number, y: number, width: number, height: number) {
  out.x = x; out.y = y; out.width = width; out.height = height
  return out
}

export const totalFrames = (move: Move) => move.startup + move.active + move.recovery

/** Mutable fighter state owned by the simulation. Consumers only see it as a FighterView. */
export class Actor implements FighterView {
  readonly input = new InputBuffer()
  readonly id: string
  readonly skinId: string
  readonly maxHp: number
  readonly moves: Map<string, Move>
  hp: number
  meter = 0
  animation = 'idle'
  animTick = 0
  animDuration = 0
  moveId: string | null = null
  moveTick = 0
  comboHits = 0
  comboDamage = 0
  buffTicks = 0
  targetX: number | null = null
  hurtbox = emptyBox()
  pushbox = emptyBox()
  hitbox: Rect | null = null
  private readonly activeBox = emptyBox()

  // Current move instance
  move: Move | null = null
  instance = 0
  usedHits = 0
  credited = false
  cinematicConfirmed = false
  confirmedAt = -100

  // Timers
  stun = 0
  blockstun = 0
  down = 0
  getup = 0
  immunity = 0
  perfectCooldown = 0
  dashTicks = 0

  // Motion
  vy = 0
  vx = 0
  juggle = 0
  launched = false
  lastAirInstance = -1
  buffMultiplier = 1
  crouched = false
  guarded = false

  constructor(readonly def: Fighter, selection: Selection, public x: number, public y: number, public facing: Facing) {
    this.id = def.id
    this.skinId = selection.skinId
    this.hp = this.maxHp = def.hp
    this.moves = new Map(def.moves.map(m => [m.id, m]))
    this.geometry()
  }

  get busy() { return !!(this.stun || this.blockstun || this.down || this.getup) }

  setAnimation(name: string, tick?: number, duration = 0) {
    if (this.animation !== name) this.animTick = 0
    this.animation = name
    this.animDuration = duration
    if (tick !== undefined) this.animTick = tick
  }

  stopMove() {
    this.move = null
    this.moveId = null
    this.moveTick = 0
    this.targetX = null
    this.hitbox = null
    this.confirmedAt = -100
  }

  startMove(move: Move, otherX: number, instance: number) {
    this.move = move
    this.moveId = move.id
    this.moveTick = 0
    this.instance = instance
    this.usedHits = 0
    this.credited = false
    this.cinematicConfirmed = false
    this.confirmedAt = -100
    this.crouched = move.level === 'low'
    this.guarded = false
    this.dashTicks = 0
    this.meter -= move.meterCost
    this.targetX = move.target
      ? clamp(otherX, this.x - move.target.maxDistance, this.x + move.target.maxDistance)
      : null
    this.setAnimation(move.animation, 0, totalFrames(move))
  }

  /** Ticks until this fighter can act again if nothing interrupts the current move. */
  remainingMoveTicks(instance: number) {
    return this.move && this.instance === instance ? totalFrames(this.move) - this.moveTick : 0
  }

  /** The unused hit index active on this tick, or -1. */
  hitIndex() {
    const m = this.move
    if (!m) return -1
    const t = this.moveTick - m.startup
    if (t < 0 || t >= m.active) return -1
    for (let i = m.hitOffsets.length - 1; i >= 0; i--) {
      if (t >= m.hitOffsets[i]) return this.usedHits & (1 << i) ? -1 : i
    }
    return -1
  }

  /** Recomputes push, hurt and hit boxes from the position, facing and current move. */
  geometry() {
    const [px, py, pw, ph] = this.def.pushbox
    const [hx, hy, hw, hh] = this.def.hurtbox
    const shrink = this.crouched ? CROUCH_SHRINK : 0
    setBox(this.pushbox, this.x + (this.facing === 1 ? px : -px - pw), this.y + py + shrink, pw, ph - shrink)
    setBox(this.hurtbox, this.x + (this.facing === 1 ? hx : -hx - hw), this.y + hy + shrink, hw, hh - shrink)
    this.hitbox = null
    const m = this.move
    if (!m || this.hitIndex() < 0 || m.buff || m.projectile) return
    if (m.target && this.targetX !== null) {
      this.hitbox = setBox(this.activeBox, this.targetX - m.target.width / 2, this.y - TARGETED_STRIKE_HEIGHT,
        m.target.width, TARGETED_STRIKE_HEIGHT)
      return
    }
    if (m.hitbox) {
      const [dx, dy, width, height] = m.hitbox
      this.hitbox = setBox(this.activeBox, this.x + (this.facing === 1 ? dx : -dx - width), this.y + dy, width, height)
    }
  }
}
