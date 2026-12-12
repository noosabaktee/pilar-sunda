import type { Tone } from '../../content/adventure'

/** Colour multipliers for the stage layers per tone. */
export const LAYER_TONE: Readonly<Record<Tone, number>> = { none: 0xffffff, night: 0x5d6aa8, sepia: 0xe2c79f, forest: 0xa6c493, ember: 0xf2a777 }
/** Gentler multipliers for actors without their own tint. */
export const ACTOR_TONE: Readonly<Record<Tone, number>> = { none: 0xffffff, night: 0xb3bbe4, sepia: 0xf1e0c4, forest: 0xd5e6c9, ember: 0xffd0a8 }

export const hexColor = (value: string) => parseInt(value.slice(1), 16)
