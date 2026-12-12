/** Integer damage math shared by combat and the technique catalog. */

const MIN_SCALE_PERCENT = 35
const SCALE_STEP_PERCENT = 10
const COUNTER_HIT_PERCENT = 110

/** Splits a multi-hit total evenly; earlier hits receive the remainder. */
export function splitDamage(total: number, index: number, hits: number) {
  return Math.floor(total / hits) + Number(index < total % hits)
}

/** Applies combo scaling, the counter-hit bonus and an active buff, rounding down. */
export function hitDamage(base: number, comboHits: number, counter: boolean, buff: number) {
  const scale = Math.max(MIN_SCALE_PERCENT, 100 - (comboHits - 1) * SCALE_STEP_PERCENT)
  const counterBonus = counter ? COUNTER_HIT_PERCENT : 100
  return Math.floor(base * scale * counterBonus * buff / 10000)
}
