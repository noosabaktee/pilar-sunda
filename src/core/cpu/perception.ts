import type { Move } from '../../content/schemas'
import { totalFrames } from '../fighter'
import type { Facing, FighterView, Player, ProjectileView, ReadonlyView } from '../types'

/** What the CPU can see on one tick. Positions and timers only; never future input. */
export interface CpuView {
  player: Player
  self: ReadonlyView<FighterView>
  other: ReadonlyView<FighterView>
  groundY: number
  projectiles: readonly ReadonlyView<ProjectileView>[]
}

export type AttackPhase = 'none' | 'startup' | 'active' | 'recovery'

export interface Snapshot {
  distance: number
  facing: Facing
  selfX: number
  selfMeter: number
  selfBuffed: boolean
  otherAirborne: boolean
  otherGuarding: boolean
  otherDown: boolean
  otherPhase: AttackPhase
  otherMove: Move | null
  /** Ticks until the opponent's current move ends, as seen at the time. */
  otherRemaining: number
  otherTargetX: number | null
  /** Distance to the nearest opposing projectile, or Infinity. */
  projectileDistance: number
}

/** Covers the slowest reaction (30 ticks) with room to spare. */
const MEMORY = 32

const blank = (): Snapshot => ({
  distance: 0, facing: 1, selfX: 0, selfMeter: 0, selfBuffed: false, otherAirborne: false, otherGuarding: false,
  otherDown: false, otherPhase: 'none', otherMove: null, otherRemaining: 0, otherTargetX: null,
  projectileDistance: Infinity,
})

function phaseOf(move: Move | null, tick: number): AttackPhase {
  if (!move) return 'none'
  if (tick < move.startup) return 'startup'
  return tick < move.startup + move.active ? 'active' : 'recovery'
}

/** Remembers recent snapshots so decisions can be based on a delayed view. Allocation-free per tick. */
export class Perception {
  private readonly memory = Array.from({ length: MEMORY }, blank)
  private count = 0

  constructor(private readonly opponentMoves: ReadonlyMap<string, Move>) {}

  clear() { this.count = 0 }

  observe(view: CpuView) {
    const { self, other } = view
    const s = this.memory[this.count++ % MEMORY]
    const move = other.moveId ? this.opponentMoves.get(other.moveId) ?? null : null
    s.distance = Math.abs(self.x - other.x)
    s.facing = self.facing
    s.selfX = self.x
    s.selfMeter = self.meter
    s.selfBuffed = self.buffTicks > 0
    s.otherAirborne = other.y < view.groundY
    s.otherGuarding = other.guarded
    s.otherDown = other.animation === 'knockdown' || other.animation === 'getup'
    s.otherMove = move
    s.otherPhase = phaseOf(move, other.moveTick)
    s.otherRemaining = move ? totalFrames(move) - other.moveTick : 0
    s.otherTargetX = other.targetX
    s.projectileDistance = Infinity
    for (const p of view.projectiles) {
      if (p.owner === view.player) continue
      s.projectileDistance = Math.min(s.projectileDistance, Math.abs(p.x + p.width / 2 - self.x))
    }
  }

  /** The snapshot from `delay` ticks ago, or the oldest one remembered. */
  recall(delay: number): Snapshot {
    const age = Math.min(delay, this.count - 1, MEMORY - 1)
    return this.memory[(this.count - 1 - Math.max(0, age)) % MEMORY]
  }
}

/** Bit flags summarising threats; a change while idling interrupts the current plan. */
export const Alert = { attack: 1, airborne: 2, projectile: 4, recovering: 8, telegraph: 16, down: 32 } as const
export const PROJECTILE_ALERT_DISTANCE = 160

export function alertsOf(s: Snapshot) {
  let flags = 0
  if (s.otherPhase === 'startup' || s.otherPhase === 'active') flags |= Alert.attack
  if (s.otherPhase === 'recovery') flags |= Alert.recovering
  if (s.otherAirborne) flags |= Alert.airborne
  if (s.projectileDistance < PROJECTILE_ALERT_DISTANCE) flags |= Alert.projectile
  if (s.otherTargetX !== null) flags |= Alert.telegraph
  if (s.otherDown) flags |= Alert.down
  return flags
}
