import { hitDamage, splitDamage } from '../core/damage'
import type { Technique } from './schemas'

export { hitDamage, splitDamage }

/** Damage of a technique landed from neutral against an unbuffed, idle target. */
export function techniqueDamage(technique: Technique) {
  const hits = technique.hitOffsets.length
  let total = 0
  for (let i = 0; i < hits; i++) {
    total += hitDamage(splitDamage(technique.damage, i, hits), i + 1, false, 1)
  }
  return total
}
