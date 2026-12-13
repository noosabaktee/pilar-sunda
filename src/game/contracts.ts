import type { MatchConfig, MatchStats, TrainingOptions as CoreTrainingOptions } from '../core/types'
export type { MatchConfig, MatchStats } from '../core/types'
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
  /** Present for matches played by the arena; omitted by older saved receipts. */
  stats?: MatchStats
}
/**
 * Presentation-only dressing for story fights. The simulation never sees it:
 * an enemy is an existing fighter with a story name and a colour tint.
 */
export interface MatchDecor {
  /** Toolbar label in place of the mode name. */
  title: string
  p2Name: string
  p2Role: string
  /** Replaces the borrowed fighter's victory line when the enemy wins a round. */
  p2Victory: string
  /** Multiplied into Player 2's sprite and HUD face, e.g. 0x6a5a8a for a shadow. */
  p2Tint?: number
  /** Multiplied into the stage layers, e.g. sepia for flashbacks. */
  stageTint?: number
  /** Shown once Player 1 wins a round: the enemy changes colour and a banner explains why. */
  possessed?: { tint: number; text: string }
  /** Escort fights: the banner when Player 1 lasts until the clock runs out, which wins whatever the health. */
  survived?: string
}
/** Core training options plus the renderer-only hitbox overlay. */
export interface TrainingOptions extends CoreTrainingOptions {
  debug: boolean
}
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}assets/${path}`
