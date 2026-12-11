import type { Move } from '../content/registry'

export interface AnimationStrip {
  file: string
  frameWidth: number
  frameHeight: number
  frames: number
  fps: number
  loop: boolean
  origin: [number, number]
  phases?: { impact: number; recover: number }
}
export type AnimationSet = Record<string, AnimationStrip>

/** The pose follows the last simulated attack tick, including its held impact in hitstop. */
export function attackFrame(strip: AnimationStrip, move: Move, moveTick: number): number {
  const t = Math.max(0, moveTick - 1)
  const end = strip.frames
  const phases = strip.phases
  if (!phases) return Math.min(end-1, Math.floor(t * end / (move.startup+move.active+move.recovery)))
  const {impact,recover} = phases
  if (t < move.startup) return Math.min(impact-1, Math.floor(t*impact/move.startup))
  const activeTick = t-move.startup
  if (activeTick < move.active) return impact + Math.floor(activeTick*(recover-impact)/move.active)
  return Math.min(end-1, recover + Math.floor((activeTick-move.active)*(end-recover)/Math.max(1,move.recovery)))
}
