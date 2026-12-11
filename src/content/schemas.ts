import { z } from 'zod'

const id = z.string().min(1)
const natural = z.number().int().nonnegative()
const positive = z.number().int().positive()
const box = z.tuple([z.number(), z.number(), positive, positive])
const pair = z.tuple([z.number(), z.number()])

export const moveSchema = z.object({
  id, name: id, input: id, animation: id,
  startup: natural, active: positive, recovery: natural, damage: natural,
  hitstun: natural, blockstun: natural, reach: natural,
  hitbox: box.optional(), poseSequence: z.array(id).optional(),
  level: z.enum(['mid', 'low', 'overhead', 'throw', 'buff', 'counter', 'targeted', 'projectile']),
  cancel: z.array(id).default([]), hitOffsets: z.array(natural).min(1).max(16).default([0]),
  chip: natural.default(0), meterCost: natural.max(100).default(0), forward: natural.default(0),
  fx: id, sfx: id.optional(), dialog: id.optional(), knockdown: z.boolean().default(false),
  launch: natural.optional(), cinematic: z.boolean().default(false),
  projectile: z.object({ speed: positive, life: positive, width: positive, height: positive }).optional(),
  target: z.object({ telegraphFrames: positive, width: positive, maxDistance: positive }).optional(),
  buff: z.object({ duration: positive, damageMultiplier: z.number().positive() }).optional(),
}).strict().superRefine((m, ctx) => {
  if (m.hitOffsets[0] !== 0 || m.hitOffsets.some((n, i) => n >= m.active || (i > 0 && n <= m.hitOffsets[i - 1]))) {
    ctx.addIssue({code: 'custom', message: 'Hit offsets must increase from zero within the active interval'})
  }
  if ((m.level === 'projectile') !== Boolean(m.projectile) || (m.level === 'targeted') !== Boolean(m.target) ||
      (m.level === 'buff') !== Boolean(m.buff) || (m.target && m.target.telegraphFrames !== m.startup)) {
    ctx.addIssue({code: 'custom', message: 'Move behavior does not match its payload or telegraph'})
  }
  if (m.reach > 0 && (!m.hitbox || m.hitbox[0] + m.hitbox[2] !== m.reach)) {
    ctx.addIssue({code:'custom', message:'Melee hitbox must extend to the declared reach'})
  }
})
export const fighterSchema = z.object({
  id, name: id, title: id, unlocked: z.boolean(), hp: positive, walk: z.number().positive(),
  backwalk: z.number().positive(), dash: z.number().positive(), jumpVelocity: z.number().negative(),
  gravity: z.number().positive(), pushbox: box, hurtbox: box, palette: z.string().regex(/^#[0-9a-f]{6}$/i),
  moves: z.array(moveSchema).nonempty(), taunts: z.array(id).nonempty(), victory: id,
}).strict()
export const skinSchema = z.object({
  id, fighterId: id, assetFolder: id, name: id, price: natural, unlockedByDefault: z.boolean(), cosmeticOnly: z.literal(true),
}).strict()
export const stageSchema = z.object({
  id, name: id, unlocked: z.boolean(), width: positive, height: positive, groundY: positive,
  bounds: pair, spawn: pair, layers: z.array(z.object({file: id, depth: z.number(), parallax: z.number()})).nonempty(), bgm: id,
}).strict()
export const comboSchema = z.object({
  fighterId: id, name: id, steps: z.array(id).nonempty(), difficulty: id, condition: id,
  expectedHits: positive, verifiedDamage: positive,
}).strict()
export const techniqueSchema = z.object({
  id, fighterId: id, name: id, kind: z.enum(['jurus','kombo']), price: natural,
  baseMove: id, damage: positive, hitOffsets: z.array(natural).nonempty(), sequence: z.array(id).nonempty(),
}).strict()
export type Technique = z.infer<typeof techniqueSchema>
export type Move = z.infer<typeof moveSchema>
export type Fighter = z.infer<typeof fighterSchema>
export type Stage = z.infer<typeof stageSchema>
export type Skin = z.infer<typeof skinSchema>
export type Combo = z.infer<typeof comboSchema>
