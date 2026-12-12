import { registry } from '../content/registry'
import type { Mode } from '../core'
import type { MatchConfig } from '../game/contracts'
import { useProfile } from './profileStore'

/** A fresh random match id and simulation seed. */
export function matchIds(): { matchId: string; seed: number } {
  const numbers = crypto.getRandomValues(new Uint32Array(4))
  return { matchId: Array.from(numbers, n => n.toString(16).padStart(8, '0')).join(''), seed: numbers[0] }
}

/** Same fighters and stage with a fresh match id and seed. */
export function nextMatch(config: MatchConfig): MatchConfig {
  return { ...config, ...matchIds() }
}

/** First two unlocked fighters in their equipped skins and techniques, on the first unlocked stage. */
export function defaultMatch(mode: Mode): MatchConfig {
  const [first, second] = registry.fighters.filter(f => f.unlocked)
  const { equippedSkinByFighter, equippedTechniqueByFighter } = useProfile.getState().profile
  const side = (fighterId: string) => ({
    fighterId,
    skinId: equippedSkinByFighter[fighterId],
    techniqueId: equippedTechniqueByFighter[fighterId],
  })
  return nextMatch({
    mode, matchId: '', seed: 0, difficulty: 'normal',
    stageId: registry.stages.find(s => s.unlocked)!.id,
    p1: side(first.id), p2: side(second.id),
  })
}

/** Loads the match screen and the Phaser arena chunk. Shared by React.lazy and the prefetch. */
export const loadMatchHost = () => import('../game/MatchHost')

let arenaPrefetch: Promise<unknown> | undefined

/**
 * Starts downloading the arena (including Phaser) while the player is still
 * choosing fighters, so the fight opens without a long wait. A failed prefetch
 * is forgotten so the real load can retry and report its own error.
 */
export function prefetchArena() {
  arenaPrefetch ??= Promise.all([loadMatchHost(), import('../game/arena')]).catch(() => { arenaPrefetch = undefined })
}
