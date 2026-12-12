import type { Fighter, Move } from '../../content/schemas'
import { CoreMove, isSpecialMove } from '../moves'

/** Approximate half-width of a hurtbox: a strike connects when distance <= reach + this. */
const HURTBOX_MARGIN = 18

/**
 * Classifies a fighter's moves by tactical role using only their data (level,
 * reach, launch, projectile, cost), so the CPU works for any fighter that
 * follows the move contract in src/core/moves.ts.
 */
export class MoveBook {
  readonly light: Move
  readonly medium: Move
  readonly heavy: Move
  readonly low: Move
  readonly air: Move
  readonly throw: Move
  readonly super: Move
  readonly projectile?: Move
  readonly targeted?: Move
  readonly buff?: Move
  readonly counter?: Move
  /** Fastest launcher, otherwise the heavy normal. */
  readonly antiAir: Move
  /** Strike specials usable from neutral without meter. */
  readonly strikes: readonly Move[]
  /** Highest-damage special the medium normal can cancel into. */
  readonly comboEnder?: Move
  private readonly punishers: readonly Move[]

  constructor(fighter: Fighter) {
    const byId = new Map(fighter.moves.map(m => [m.id, m]))
    const core = (id: string) => {
      const move = byId.get(id)
      if (!move) throw new Error(`Fighter ${fighter.id} is missing core move ${id}`)
      return move
    }
    this.light = core(CoreMove.light)
    this.medium = core(CoreMove.medium)
    this.heavy = core(CoreMove.heavy)
    this.low = core(CoreMove.low)
    this.air = core(CoreMove.air)
    this.throw = core(CoreMove.throw)
    this.super = core(CoreMove.super)

    const specials = fighter.moves.filter(m => isSpecialMove(m.id))
    this.projectile = specials.find(m => m.level === 'projectile')
    this.targeted = specials.find(m => m.level === 'targeted')
    this.buff = specials.find(m => m.level === 'buff')
    this.counter = specials.find(m => m.level === 'counter')
    this.strikes = specials.filter(m => isStrike(m) && !m.meterCost)

    const launchers = specials.filter(m => isStrike(m) && m.launch).sort((a, b) => a.startup - b.startup)
    this.antiAir = launchers[0] && launchers[0].startup <= this.heavy.startup ? launchers[0] : this.heavy
    this.comboEnder = this.medium.cancel
      .map(id => byId.get(id))
      .filter((m): m is Move => !!m && isSpecialMove(m.id) && isStrike(m))
      .sort((a, b) => b.damage - a.damage)[0]
    this.punishers = [this.heavy, this.medium, this.light, ...specials.filter(isStrike), this.super]
      .sort((a, b) => b.damage - a.damage)
  }

  get zoner() { return !!this.projectile }

  /** Horizontal distance at which the move's first active frame connects. */
  range(move: Move) {
    return move.reach + move.forward + HURTBOX_MARGIN
  }

  inRange(move: Move, distance: number) {
    return distance <= this.range(move)
  }

  /** Highest-damage strike that starts inside the opening, reaches and is affordable. */
  bestPunish(distance: number, opening: number, meter: number) {
    return this.punishers.find(m => m.startup < opening && this.inRange(m, distance) && m.meterCost <= meter)
  }

  /** A normal to poke with at this distance, preferring the faster one. */
  poke(distance: number) {
    return [this.light, this.medium, this.heavy].find(m => this.inRange(m, distance))
  }
}

function isStrike(move: Move) {
  return move.level === 'mid' || move.level === 'low' || move.level === 'overhead'
}
