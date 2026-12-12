/**
 * Move ids that carry engine meaning. Every fighter declares each core move with
 * the listed command; the content registry rejects a fighter that does not.
 * Specials use the ids special1..special5 and the shop technique uses special6.
 */
export const CoreMove = {
  light: 'light',
  medium: 'medium',
  heavy: 'heavy',
  low: 'low',
  air: 'air',
  throw: 'throw',
  super: 'super',
} as const
export type CoreMoveId = (typeof CoreMove)[keyof typeof CoreMove]

export const CORE_MOVE_INPUTS: Readonly<Record<CoreMoveId, string>> = {
  light: 'L',
  medium: 'M',
  heavy: 'H',
  low: '2+H',
  air: 'air+H',
  throw: 'L+M',
  super: 'S',
}

export const SPECIAL_SLOTS = ['special1', 'special2', 'special3', 'special4', 'special5'] as const
export const TECHNIQUE_SLOT = 'special6'
export const TECHNIQUE_INPUT = '214+H'

/** Motion commands accepted for specials, written in facing-relative numpad notation. */
export const SPECIAL_MOTIONS = ['236', '214', '623'] as const

export const isSpecialMove = (id: string) => id.startsWith('special')
