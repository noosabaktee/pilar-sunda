import type { MatchConfig } from '../core/types'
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
export interface TrainingOptions {
  dummy: 'idle' | 'guard' | 'jump'
  refillHp: boolean
  refillMeter: boolean
  debug: boolean
}
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}assets/${path}`
