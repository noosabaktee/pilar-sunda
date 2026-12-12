import type { Move } from '../content/schemas'
import { Rules } from './rules'

/**
 * Attacker's frame advantage when the move's last hit connects on its first
 * possible active frame (positive = attacker acts first). Matches the
 * `advantage` reported on hit and block events for that timing.
 */
function advantageAfterLastHit(move: Move, defenderStun: number) {
  const lastOffset = move.hitOffsets[move.hitOffsets.length - 1]
  const attackerRemaining = move.active - lastOffset - 1 + move.recovery
  return defenderStun - attackerRemaining
}

/** Strikes that leave both fighters on the ground with a comparable recovery. */
const hasStaticAdvantage = (move: Move) => move.level === 'mid' || move.level === 'low' || move.level === 'overhead'

export interface FrameSummary {
  startup: number
  active: number
  recovery: number
  /** Undefined when the move does not produce a fixed comparison (projectiles, buffs, throws, counters). */
  onBlock?: number
  onHit?: number
}

export function frameSummary(move: Move): FrameSummary {
  const summary: FrameSummary = { startup: move.startup, active: move.active, recovery: move.recovery }
  if (!hasStaticAdvantage(move)) return summary
  summary.onBlock = advantageAfterLastHit(move, move.blockstun)
  // A launched opponent recovers on landing, which depends on height rather than hitstun.
  if (move.launch) return summary
  const knockdownStun = Rules.knockdownTicks + Rules.getupTicks
  summary.onHit = advantageAfterLastHit(move, move.knockdown ? knockdownStun : move.hitstun)
  return summary
}
