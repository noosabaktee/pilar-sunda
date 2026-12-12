import type { Difficulty } from '../types'

/**
 * Behaviour weights per difficulty. Every level uses the same commands, frame
 * data and damage as a human; only perception delay and decision quality differ.
 */
export interface CpuProfile {
  /** Perception delay range in ticks: decisions use the opponent as seen this long ago. */
  reaction: readonly [number, number]
  /** Chance a decision is wasted standing still. */
  hesitate: number
  /** Chance to guard a seen attack, and to choose the correct guard height. */
  guard: number
  guardAccuracy: number
  antiAir: number
  punish: number
  /** Chance to throw or sweep an opponent who is holding guard. */
  breakGuard: number
  combo: number
  /** Abort a combo when the opener does not connect. */
  hitConfirm: boolean
  jumpIn: number
  /** Chance to sidestep a projectile or telegraphed strike. */
  dodge: number
  zoning: number
  buff: number
  counter: number
}

export const CPU_PROFILES: Readonly<Record<Difficulty, CpuProfile>> = {
  easy: {
    reaction: [18, 30], hesitate: .3, guard: .2, guardAccuracy: .5, antiAir: .1, punish: .2, breakGuard: .15,
    combo: .15, hitConfirm: false, jumpIn: .04, dodge: .2, zoning: .4, buff: .05, counter: .05,
  },
  normal: {
    reaction: [10, 18], hesitate: .1, guard: .45, guardAccuracy: .75, antiAir: .4, punish: .55, breakGuard: .35,
    combo: .45, hitConfirm: true, jumpIn: .07, dodge: .5, zoning: .55, buff: .12, counter: .15,
  },
  hard: {
    reaction: [6, 12], hesitate: .03, guard: .68, guardAccuracy: .9, antiAir: .7, punish: .85, breakGuard: .5,
    combo: .75, hitConfirm: true, jumpIn: .08, dodge: .75, zoning: .65, buff: .2, counter: .25,
  },
}
