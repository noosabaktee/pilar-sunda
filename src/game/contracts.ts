import type { MatchConfig, TrainingOptions as CoreTrainingOptions } from '../core/types'
export type { MatchConfig } from '../core/types'
export interface GameSettings {
  master: number
  music: number
  sfx: number
  mute: boolean
  reducedMotion: boolean
  crt: boolean
  touchScale: number
  bindings: Record<string, string>
}
export interface CompletedMatch {
  matchId: string
  mode: MatchConfig['mode']
  p1: string
  p2: string
  winner: 1 | 2 | 'draw'
  rounds: [number, number]
  roundCount: number
  reason: 'ko' | 'timeout'
}
/** Core training options plus the renderer-only hitbox overlay. */
export interface TrainingOptions extends CoreTrainingOptions {
  debug: boolean
}
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}assets/${path}`
