import type { Fighter, Move } from '../../content/schemas'
import { totalFrames } from '../fighter'
import { CoreMove } from '../moves'
import { Button as B, NEUTRAL, type Difficulty, type InputFrame } from '../types'
import { MoveBook } from './moveBook'
import { alertsOf, Perception, type CpuView, type Snapshot } from './perception'
import { confirm, hold, PlanRunner, press, shortcut, until, type Step } from './plan'
import { CPU_PROFILES, type CpuProfile } from './profiles'
import type { SeededRandom } from './random'

export type { CpuView } from './perception'

export type Tactic = 'idle' | 'approach' | 'retreat' | 'dash' | 'guard' | 'tech' | 'dodge' | 'counter' | 'antiAir' |
  'punish' | 'guardBreak' | 'poke' | 'sweep' | 'combo' | 'super' | 'zone' | 'strike' | 'jumpIn' | 'buff'

const ANTI_AIR_RANGE = 115
const ZONING_RANGE = 120
const MID_RANGE = 170
const BUFF_RANGE = 150
const PROJECTILE_DODGE_RANGE = 150
const TELEGRAPH_MARGIN = 22
const THREAT_MARGIN = 30
const MAX_GUARD_TICKS = 40
/** Share of the guard rate spent guarding pre-emptively at close range. */
const ANTICIPATE_GUARD = .45
/** Share of the guard rate spent covering with guard after a close-range attack recovers. */
const COVER_GUARD = .6
/** Jump arc: rise for this long, then strike when low enough over the opponent. */
const JUMP_RISE_TICKS = 14
const AIR_STRIKE_HEIGHT = 75

/**
 * Seeded CPU opponent. Each decision reads a snapshot delayed by the profile's
 * reaction time and turns it into a short plan of ordinary inputs. The plan runs
 * through the same input buffer, command parser, costs and cancel rules as a player.
 */
export class Cpu {
  decision: Tactic = 'idle'
  private readonly book: MoveBook
  private readonly profile: CpuProfile
  private readonly perception: Perception
  private readonly plan = new PlanRunner()
  private delay: number
  private decidedAlerts = 0

  constructor(self: Fighter, opponent: Fighter, difficulty: Difficulty, private readonly rng: SeededRandom) {
    this.book = new MoveBook(self)
    this.profile = CPU_PROFILES[difficulty]
    this.perception = new Perception(new Map(opponent.moves.map(m => [m.id, m])))
    this.delay = this.profile.reaction[0]
  }

  clear() {
    this.plan.abort()
    this.perception.clear()
    this.decidedAlerts = 0
  }

  input(view: CpuView): InputFrame {
    this.perception.observe(view)
    if (view.self.busy && view.self.animation !== 'block') {
      this.plan.abort()
      return NEUTRAL
    }
    if (this.plan.interruptible && alertsOf(this.perception.recall(this.delay)) !== this.decidedAlerts) this.plan.abort()
    if (this.plan.done) {
      this.delay = this.rng.between(...this.profile.reaction)
      const seen = this.perception.recall(this.delay)
      this.decidedAlerts = alertsOf(seen)
      this.plan.start(this.decide(seen))
    }
    return this.plan.next(view)
  }

  // ---------------------------------------------------------------------------
  // Decisions
  // ---------------------------------------------------------------------------

  private decide(s: Snapshot): readonly Step[] {
    const { profile: p, rng, book } = this
    if (rng.chance(p.hesitate)) return this.choose('idle', this.idle(0))
    const defense = this.defend(s)
    if (defense) return defense
    if (s.otherAirborne && s.distance < ANTI_AIR_RANGE && rng.chance(p.antiAir)) {
      return this.choose('antiAir', this.perform(book.antiAir))
    }
    if (s.otherPhase === 'recovery' && rng.chance(p.punish)) {
      const punish = book.bestPunish(s.distance, s.otherRemaining - this.delay, s.selfMeter)
      if (punish) return this.choose('punish', this.perform(punish))
    }
    if (s.otherDown) return this.choose('approach', this.idle(this.forward(s)))
    if (book.buff && !s.selfBuffed && s.selfMeter >= book.buff.meterCost && s.distance > BUFF_RANGE && rng.chance(p.buff)) {
      return this.choose('buff', this.perform(book.buff))
    }
    if (s.distance <= book.range(book.medium)) return this.closeRange(s)
    return this.neutral(s)
  }

  /** Reacts to projectiles, telegraphed strikes and attacks that are already coming. */
  private defend(s: Snapshot): readonly Step[] | undefined {
    const { profile: p, rng, book } = this
    if (s.projectileDistance < PROJECTILE_DODGE_RANGE) {
      if (rng.chance(p.dodge)) return this.choose('dodge', [hold(B.Up | this.forward(s), 1), hold(this.forward(s), 40)])
      if (rng.chance(p.guard)) {
        return this.choose('guard', [until(B.Guard, MAX_GUARD_TICKS, v => !v.projectiles.some(q => q.owner !== v.player))])
      }
    }
    const target = s.otherMove?.target
    if (target && s.otherTargetX !== null && Math.abs(s.otherTargetX - s.selfX) < target.width / 2 + TELEGRAPH_MARGIN &&
        rng.chance(p.dodge)) {
      const away = s.selfX < s.otherTargetX ? B.Left : B.Right
      return this.choose('dodge', [hold(away, 24)])
    }
    const move = s.otherMove
    const incoming = (s.otherPhase === 'startup' || s.otherPhase === 'active') && move &&
      move.level !== 'buff' && move.level !== 'projectile' && move.level !== 'targeted' &&
      s.distance <= book.range(move) + THREAT_MARGIN
    if (!incoming || !move) return undefined
    if (move.level === 'throw') {
      return rng.chance(p.guard) ? this.choose('tech', press(B.Light | B.Medium)) : undefined
    }
    if (book.counter && book.inRange(book.counter, s.distance) && rng.chance(p.counter)) {
      return this.choose('counter', this.perform(book.counter))
    }
    if (!rng.chance(p.guard)) return undefined
    const crouch = move.level === 'low'
    const correct = rng.chance(p.guardAccuracy)
    const guard = B.Guard | (crouch === correct ? B.Down : 0)
    const ticks = Math.min(MAX_GUARD_TICKS, Math.max(8, s.otherRemaining - this.delay + 4))
    return this.choose('guard', [hold(guard, ticks)])
  }

  private closeRange(s: Snapshot): readonly Step[] {
    const { profile: p, rng, book } = this
    if (s.otherGuarding && rng.chance(p.breakGuard)) return this.choose('guardBreak', this.guardBreak(s))
    // Fast normals beat any reaction, so a careful player guards in advance at close range.
    if (rng.chance(p.guard * ANTICIPATE_GUARD)) {
      const guard = B.Guard | (rng.chance(.3) ? B.Down : 0)
      return this.choose('guard', [hold(guard, rng.between(...p.reaction))])
    }
    if (s.selfMeter >= book.super.meterCost && book.inRange(book.super, s.distance) && rng.chance(.25)) {
      return this.choose('super', this.perform(book.super))
    }
    if (rng.chance(p.combo)) return this.choose('combo', [...this.combo(s), ...this.cover()])
    if (book.zoner && rng.chance(.2)) return this.choose('retreat', this.idle(this.back(s)))
    if (book.inRange(book.low, s.distance) && rng.chance(.2)) return this.choose('sweep', this.perform(book.low))
    const poke = book.poke(s.distance) ?? book.light
    return this.choose('poke', [...this.perform(poke), ...this.cover()])
  }

  private neutral(s: Snapshot): readonly Step[] {
    const { profile: p, rng, book } = this
    if (book.projectile && s.distance > ZONING_RANGE && rng.chance(p.zoning)) {
      return this.choose('zone', this.perform(book.projectile))
    }
    const targeted = book.targeted
    if (targeted?.target && s.distance > ZONING_RANGE && s.distance <= targeted.target.maxDistance && rng.chance(.18)) {
      return this.choose('strike', this.perform(targeted))
    }
    if (s.distance <= MID_RANGE) {
      const strike = rng.pick(book.strikes.filter(m => book.inRange(m, s.distance)))
      if (strike && rng.chance(.25)) return this.choose('strike', this.perform(strike))
      if (rng.chance(p.jumpIn)) return this.choose('jumpIn', this.jumpIn(s))
      if (rng.chance(.25)) return this.choose('dash', this.dash(s))
    }
    return this.choose('approach', this.idle(this.forward(s)))
  }

  // ---------------------------------------------------------------------------
  // Plans
  // ---------------------------------------------------------------------------

  /** Starts a move with its ordinary command, then waits until the move has finished. */
  private perform(move: Move): Step[] {
    return [...this.command(move), until(0, totalFrames(move) + 2, v => v.self.moveId === null)]
  }

  private command(move: Move): Step[] {
    switch (move.id) {
      case CoreMove.light: return press(B.Light)
      case CoreMove.medium: return press(B.Medium)
      case CoreMove.heavy: case CoreMove.air: return press(B.Heavy)
      case CoreMove.low: return press(B.Down | B.Heavy)
      case CoreMove.throw: return press(B.Light | B.Medium)
      case CoreMove.super: return press(B.Super)
      default: return shortcut(move.id)
    }
  }

  /** light -> medium -> special (-> super), continuing only while the hits connect on higher levels. */
  private combo(s: Snapshot): Step[] {
    const { book, profile: p } = this
    const steps: Step[] = []
    if (book.inRange(book.light, s.distance)) steps.push(...press(B.Light), confirm(16, p.hitConfirm))
    steps.push(...press(B.Medium), confirm(18, p.hitConfirm))
    const ender = book.comboEnder
    if (ender) {
      steps.push(...shortcut(ender.id))
      const finish = s.selfMeter >= book.super.meterCost && ender.cancel.includes(CoreMove.super)
      if (finish && p.hitConfirm) steps.push(confirm(40, true), ...press(B.Super))
    }
    steps.push(until(0, 90, v => v.self.moveId === null))
    return steps
  }

  /** Walks into throw range and throws, or sweeps under a standing guard. */
  private guardBreak(s: Snapshot): Step[] {
    const { book, rng } = this
    if (book.inRange(book.low, s.distance) && rng.chance(.4)) return this.perform(book.low)
    const reach = book.throw.reach
    return [until(this.forward(s), 20, v => Math.abs(v.self.x - v.other.x) <= reach), ...this.perform(book.throw)]
  }

  private jumpIn(s: Snapshot): Step[] {
    const forward = this.forward(s), range = this.book.range(this.book.air)
    return [
      hold(B.Up | forward, 1),
      hold(forward, JUMP_RISE_TICKS),
      until(forward, 40, v => v.self.y > v.groundY - AIR_STRIKE_HEIGHT && Math.abs(v.self.x - v.other.x) <= range),
      ...press(B.Heavy),
      until(0, 40, v => v.self.y >= v.groundY && v.self.moveId === null),
    ]
  }

  /** Forward, neutral, forward: the parser's double-tap dash. */
  private dash(s: Snapshot): Step[] {
    const forward = this.forward(s)
    return [hold(forward, 2), hold(0, 2), hold(forward, 12)]
  }

  /** After a close-range attack, sometimes hold guard briefly instead of acting on stale information. */
  private cover(): Step[] {
    const { profile: p, rng } = this
    return rng.chance(p.guard * COVER_GUARD) ? [hold(B.Guard, rng.between(6, 14))] : []
  }

  /** A passive hold that ends early when a new threat becomes visible. */
  private idle(held: number): Step[] {
    return [hold(held, this.rng.between(...this.profile.reaction), true)]
  }

  private choose(tactic: Tactic, steps: readonly Step[]) {
    this.decision = tactic
    return steps
  }

  private forward(s: Snapshot) { return s.facing === 1 ? B.Right : B.Left }
  private back(s: Snapshot) { return s.facing === 1 ? B.Left : B.Right }
}
