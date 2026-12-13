import type { Fighter, Skin, Stage } from '../content/schemas'

export type Mode = 'quick' | 'versus' | 'training' | 'adventure'
/** Modes in which the CPU controls the second fighter. */
export const cpuControlsP2 = (mode: Mode) => mode === 'quick' || mode === 'adventure'
export type Difficulty = 'easy' | 'normal' | 'hard'
export type Player = 0 | 1
export type Facing = -1 | 1

/**
 * The validated catalog the simulation reads. The core never imports the global
 * registry, so tests and tools can run matches against any conforming content.
 */
export interface CombatContent {
  stage(id: string): Stage
  skin(id: string): Skin
  fighter(id: string): Fighter
  /** The fighter definition with the selected shop technique added as special6. */
  fighterBuild(fighterId: string, techniqueId?: string): Fighter
}

export interface Selection { fighterId: string; skinId: string; techniqueId?: string }
export interface MatchConfig {
  matchId: string
  mode: Mode
  p1: Selection
  p2: Selection
  stageId: string
  seed: number
  difficulty: Difficulty
  roundSeconds?: number
  bestOf?: number
  /** Health at the start of round one, capped at the fighter's maximum. Story gauntlets carry damage between fights. */
  startHp?: { p1?: number; p2?: number }
}
/** Per-match tallies indexed by player, used by story challenges. */
export interface MatchStats {
  hitsTaken: [number, number]
  projectileHitsTaken: [number, number]
  perfectBlocks: [number, number]
  /** Simulated fight ticks (60 per second), excluding intros, round breaks and hitstop. */
  fightTicks: number
  /** Health when the match ended. */
  hp: [number, number]
  maxHp: [number, number]
}
export interface MatchResult {
  matchId: string; winner: 1 | 2 | 'draw'; rounds: [number, number]; reason: 'ko' | 'timeout'; stats: MatchStats
}

/**
 * Training dummy behaviour. `record` hands Player 1's controls to the dummy and
 * stores them; `playback` loops the recording; `cpu` uses the match difficulty.
 */
export type DummyMode = 'idle' | 'guard' | 'jump' | 'cpu' | 'record' | 'playback'
export interface TrainingOptions { dummy: DummyMode; refillHp: boolean; refillMeter: boolean }
export interface RecordingStatus { readonly ticks: number; readonly capacity: number; readonly recording: boolean }

export interface Rect { x: number; y: number; width: number; height: number }
export interface FighterView {
  id: string; skinId: string; x: number; y: number; facing: Facing; hp: number; maxHp: number; meter: number
  animation: string; animTick: number; animDuration: number; moveId: string | null; moveTick: number
  comboHits: number; comboDamage: number; buffTicks: number; targetX: number | null
  hurtbox: Rect; pushbox: Rect; hitbox: Rect | null
  /** In hitstun, blockstun, knockdown or getup. */
  readonly busy: boolean
  /** Holding guard while grounded and free this tick. */
  guarded: boolean
}
/** `direction` is the way the shot travels, fixed at spawn even if its owner turns around. */
export interface ProjectileView extends Rect { owner: Player; direction: Facing }
export type Phase = 'intro' | 'fight' | 'roundEnd' | 'matchEnd'
export interface MatchState {
  tick: number; phase: Phase; phaseTicks: number; round: number; seconds: number; wins: [number, number]
  hitstop: number; fighters: [FighterView, FighterView]; projectiles: ProjectileView[]; result: MatchResult | null
}
export type ReadonlyView<T> = T extends object ? { readonly [P in keyof T]: ReadonlyView<T[P]> } : T

export type EventType = 'roundStart' | 'fightStart' | 'moveStart' | 'hit' | 'block' | 'perfectBlock' | 'projectileSpawn' |
  'comboEnd' | 'superConfirmed' | 'ko' | 'roundEnd' | 'matchEnd' | 'jump' | 'land' | 'throwTech' | 'buff' | 'counter'
export type CombatEvent = { [T in EventType]: {
  readonly type: T; readonly id: number; readonly tick: number; readonly player?: Player; readonly moveId?: string
  readonly damage?: number; readonly hits?: number; readonly sfx?: string; readonly fx?: string; readonly text?: string
  /** On hit or block: attacker's frame advantage once both sides recover (positive = attacker acts first). */
  readonly advantage?: number
} }[EventType]

export const Button = {
  Left: 1, Right: 2, Down: 4, Up: 8, Light: 16, Medium: 32, Heavy: 64, Guard: 128, Super: 256,
} as const
export interface InputFrame { readonly held: number; readonly pressed?: number; readonly released?: number; readonly shortcut?: string }
export const NEUTRAL: InputFrame = Object.freeze({ held: 0 })
