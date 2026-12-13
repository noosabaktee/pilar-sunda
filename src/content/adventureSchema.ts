import { z } from 'zod'

const id = z.string().regex(/^[a-z0-9-]+$/)
const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const count = z.number().int().min(0).max(99)
const ms = z.number().int().min(0).max(20_000)
const x = z.number().min(-200).max(840)
const facing = z.union([z.literal(1), z.literal(-1)])
const text = z.string().min(1).max(320)
/** A costume ID, or `$hero` for the chapter hero in the player's equipped costume. */
export const HERO_SKIN = '$hero'
const skinRef = z.string().min(1)

/** Colour grading applied to a scene or fight: night, flashback sepia, forest, fire. */
/** A spot on the Adventure map, in percent of its width and height. */
const mapPoint = z.object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) })

/** Stops the story music when used as a `music` step's track. */
export const NO_MUSIC = 'none'

export const toneSchema = z.enum(['none', 'night', 'sepia', 'forest', 'ember'])
export const difficultySchema = z.enum(['easy', 'normal', 'hard'])

export const conditionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('maxProjectileHitsTaken'), value: count }),
  z.object({ type: z.literal('maxHitsTaken'), value: count }),
  z.object({ type: z.literal('withinSeconds'), value: z.number().int().min(1).max(600) }),
  z.object({ type: z.literal('minHpPercent'), value: z.number().int().min(1).max(100) }),
  z.object({ type: z.literal('minPerfectBlocks'), value: z.number().int().min(1).max(99) }),
  z.object({ type: z.literal('noRoundLost') }),
])

/**
 * One step of a cutscene. Steps run in order; each either finishes at once,
 * takes a fixed time, or waits for the player (`say`, `narrate`).
 */
export const stepSchema = z.discriminatedUnion('do', [
  z.object({ do: z.literal('actor'), id, skinId: skinRef, x, facing: facing.default(1), anim: z.string().optional(),
    tint: color.optional(), scale: z.number().min(.25).max(3).default(1), alpha: z.number().min(0).max(1).default(1) }),
  z.object({ do: z.literal('move'), id, to: x, anim: z.string().default('walk'), speed: z.number().min(10).max(600).default(80),
    wait: z.boolean().default(true) }),
  z.object({ do: z.literal('anim'), id, anim: z.string(), wait: z.boolean().default(true) }),
  z.object({ do: z.literal('face'), id, facing }),
  z.object({ do: z.literal('tint'), id, tint: color.nullable() }),
  z.object({ do: z.literal('fadeActor'), id, alpha: z.number().min(0).max(1), ms }),
  z.object({ do: z.literal('remove'), id }),
  z.object({ do: z.literal('say'), speaker: z.string().min(1).max(40), skinId: skinRef.optional(), tint: color.optional(), text }),
  z.object({ do: z.literal('narrate'), text }),
  z.object({ do: z.literal('title'), text: z.string().min(1).max(40), sub: z.string().max(80).optional(), ms }),
  z.object({ do: z.literal('camera'), x: x.optional(), zoom: z.number().min(.5).max(3).default(1), ms }),
  z.object({ do: z.literal('shake'), ms }),
  z.object({ do: z.literal('fade'), to: z.enum(['black', 'white', 'clear']), ms }),
  z.object({ do: z.literal('flash') }),
  z.object({ do: z.literal('tone'), tone: toneSchema }),
  z.object({ do: z.literal('particles'), kind: z.enum(['none', 'leaves', 'paper', 'embers']) }),
  z.object({ do: z.literal('popup'), text: z.string().min(1).max(30), x, y: z.number().min(0).max(360) }),
  z.object({ do: z.literal('clearPopups') }),
  z.object({ do: z.literal('bars'), show: z.boolean() }),
  z.object({ do: z.literal('crack') }),
  z.object({ do: z.literal('pillars') }),
  z.object({ do: z.literal('sfx'), key: z.string().min(1) }),
  /** A looping track replaces the story music; a one-shot track plays over it. `none` stops the music. */
  z.object({ do: z.literal('music'), track: id }),
  z.object({ do: z.literal('wait'), ms }),
])

export const sceneSchema = z.object({
  id, tone: toneSchema.default('none'), steps: z.array(stepSchema).min(1).max(200),
})

export const enemySchema = z.object({
  id, name: z.string().min(1).max(32), title: z.string().min(1).max(48), fighterId: id, skinId: z.string(),
  tint: color, difficulty: difficultySchema, victory: z.string().min(1).max(40),
  /** `placeholder`: the enemy borrows an existing fighter's art until its own sprites exist. */
  art: z.enum(['placeholder', 'final']),
  possessed: z.object({ tint: color, text: z.string().min(1).max(60) }).optional(),
})

export const factCardSchema = z.object({
  id, title: z.string().min(1).max(60), fact: text, source: z.string().min(1).max(120), action: text,
  /** False until the figure has been checked against the official source; the card then says so. */
  verified: z.boolean(),
})

const npcSchema = z.object({
  id, name: z.string().min(1).max(32), skinId: z.string(), x, facing, tint: color.optional(),
  required: z.boolean(), scene: id,
})

export const lemburSchema = z.object({
  start: x, exit: x, hint: z.string().min(1).max(120), npcs: z.array(npcSchema).max(8),
  /** Looping track for the walk; the previous scene's music continues when absent. */
  music: id.optional(),
})

export const nodeKindSchema = z.enum(['lembur', 'tarung', 'ujian', 'rentetan', 'bos'])

export const nodeSchema = z.object({
  id, kind: nodeKindSchema, name: z.string().min(1).max(40), place: z.string().min(1).max(40),
  summary: z.string().min(1).max(160), reward: z.number().int().min(0).max(1000),
  /** Marker position on the map; tools/generate_adventure_map.py paints the landmark there. */
  map: mapPoint,
  tone: toneSchema.optional(), stageId: id.optional(),
  opponents: z.array(id).max(5).default([]), difficulty: difficultySchema.optional(),
  /** Must be met to clear the node (Ujian). */
  requirement: conditionSchema.optional(),
  /** Earns the third star. */
  bonus: conditionSchema.optional(),
  /**
   * Escort duty: one round of this many seconds. Lasting until the clock runs out
   * counts as winning the fight, as does a knockout.
   */
  surviveSeconds: z.number().int().min(10).max(99).optional(),
  intro: id.optional(), outro: id.optional(), factCard: id.optional(),
  /** Shows the basic controls before the fight. */
  tutorial: z.boolean().default(false),
  lembur: lemburSchema.optional(),
}).superRefine((node, ctx) => {
  const fight = node.kind !== 'lembur'
  if (fight && node.opponents.length === 0) ctx.addIssue({ code: 'custom', message: `${node.id}: a fight needs opponents` })
  if (node.kind === 'rentetan' && node.opponents.length < 2) ctx.addIssue({ code: 'custom', message: `${node.id}: a gauntlet needs two or more opponents` })
  if (node.kind !== 'rentetan' && node.opponents.length > 1) ctx.addIssue({ code: 'custom', message: `${node.id}: only gauntlets have several opponents` })
  if (node.kind === 'ujian' && !node.requirement && !node.surviveSeconds) {
    ctx.addIssue({ code: 'custom', message: `${node.id}: an Ujian needs a requirement or a time to survive` })
  }
  if (node.surviveSeconds && (node.kind === 'rentetan' || !fight)) {
    ctx.addIssue({ code: 'custom', message: `${node.id}: only a single fight can be survived` })
  }
  if (!fight && !node.lembur) ctx.addIssue({ code: 'custom', message: `${node.id}: a lembur node needs its walk` })
  if (!fight && (node.opponents.length || node.requirement || node.bonus)) {
    ctx.addIssue({ code: 'custom', message: `${node.id}: a lembur node has no fight settings` })
  }
})

export const chapterSchema = z.object({
  id, title: z.string().min(1).max(24), subtitle: z.string().min(1).max(48), era: z.string().min(1).max(24),
  heroId: id, stageId: id, tone: toneSchema, available: z.boolean(),
  /** Where the chapter's sign stands on the map. */
  map: mapPoint,
  intro: id.optional(), outro: id.optional(),
  relic: z.object({ id, name: z.string().min(1).max(32), detail: z.string().min(1).max(160) }).optional(),
  nodes: z.array(nodeSchema).max(12),
}).superRefine((chapter, ctx) => {
  if (chapter.available && chapter.nodes.length === 0) ctx.addIssue({ code: 'custom', message: `${chapter.id}: an open chapter needs nodes` })
})

export const trackSchema = z.object({
  id: id.refine(value => value !== NO_MUSIC, 'none is reserved'),
  file: z.string().regex(/^audio\/bgm\/[a-z0-9-]+\.(mp3|wav|ogg)$/),
  /** Looping background music, or a short one-shot cue (sting) that plays over it. */
  loop: z.boolean(),
})

/** Background music for the story's menu-style screens; absent keeps the current track. */
export const screenMusicSchema = z.object({
  tutorial: id.optional(), failed: id.optional(), fact: id.optional(), summary: id.optional(),
})

export const adventureSchema = z.object({
  version: z.literal(1),
  disclaimer: z.string().min(1).max(400),
  music: z.object({ tracks: z.array(trackSchema), screens: screenMusicSchema }),
  enemies: z.array(enemySchema),
  factCards: z.array(factCardSchema),
  scenes: z.array(sceneSchema),
  chapters: z.array(chapterSchema).min(1),
})

export type Condition = z.infer<typeof conditionSchema>
export type Step = z.infer<typeof stepSchema>
export type StoryScene = z.infer<typeof sceneSchema>
export type Enemy = z.infer<typeof enemySchema>
export type FactCard = z.infer<typeof factCardSchema>
export type Lembur = z.infer<typeof lemburSchema>
export type Npc = Lembur['npcs'][number]
export type StoryNode = z.infer<typeof nodeSchema>
export type NodeKind = z.infer<typeof nodeKindSchema>
export type Chapter = z.infer<typeof chapterSchema>
export type Tone = z.infer<typeof toneSchema>
export type Track = z.infer<typeof trackSchema>
export type ScreenMusic = z.infer<typeof screenMusicSchema>
export type AdventureData = z.infer<typeof adventureSchema>
