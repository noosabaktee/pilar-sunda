import { z } from 'zod'
import manifest from '../../ASSET_MANIFEST.json'
import comboData from '../../content/combos.json'
import fighterData from '../../content/fighters.json'
import skinData from '../../content/skins.json'
import stageData from '../../content/stages.json'
import techniqueData from '../../content/techniques.json'
import { CORE_MOVE_INPUTS, SPECIAL_MOTIONS, SPECIAL_SLOTS, TECHNIQUE_INPUT, TECHNIQUE_SLOT } from '../core/moves'
import { techniqueDamage } from './damage'
import {
  comboSchema, fighterSchema, moveSchema, skinSchema, stageSchema, techniqueSchema,
  type Fighter, type Skin, type Stage, type Technique,
} from './schemas'

export type { Combo, Fighter, Move, Skin, Stage, Technique } from './schemas'

/** Animations every costume must provide besides one strip per move. */
export const STATE_ANIMATIONS = ['idle', 'walk', 'backwalk', 'dash', 'jump', 'crouch', 'hit', 'block', 'knockdown', 'getup', 'defeat', 'victory']
const SPECIAL_INPUT = new RegExp(`^(${SPECIAL_MOTIONS.join('|')})\\+[LMH]$`)

interface RawContent { fighters: unknown; stages: unknown; skins: unknown; combos: unknown; techniques?: unknown }

function lookup<T extends { id: string }>(items: readonly T[]) {
  const byId = new Map(items.map(item => [item.id, item]))
  if (byId.size !== items.length) throw new Error('Duplicate content ID')
  return (id: string): T => {
    const item = byId.get(id)
    if (!item) throw new Error('Unknown content ID: ' + id)
    return item
  }
}

function deepFreeze<T>(item: T): T {
  if (item && typeof item === 'object') {
    Object.values(item).forEach(deepFreeze)
    Object.freeze(item)
  }
  return item
}

/** Every fighter declares the core moves with fixed commands and up to five motion specials. */
function validateMoveContract(fighter: Fighter) {
  const inputs = new Set<string>()
  for (const move of fighter.moves) {
    if (inputs.has(move.input)) throw new Error(`Fighter ${fighter.id} reuses command ${move.input}`)
    inputs.add(move.input)
    const coreInput = CORE_MOVE_INPUTS[move.id as keyof typeof CORE_MOVE_INPUTS]
    if (coreInput !== undefined) {
      if (move.input !== coreInput) throw new Error(`Fighter ${fighter.id}: ${move.id} must use command ${coreInput}`)
    } else if (!(SPECIAL_SLOTS as readonly string[]).includes(move.id)) {
      throw new Error(`Fighter ${fighter.id}: move id ${move.id} must be a core move or special1..special5`)
    } else if (!SPECIAL_INPUT.test(move.input) || move.input === TECHNIQUE_INPUT) {
      throw new Error(`Fighter ${fighter.id}: ${move.id} needs a motion command other than ${TECHNIQUE_INPUT}`)
    }
  }
  for (const id of Object.keys(CORE_MOVE_INPUTS)) {
    if (!fighter.moves.some(m => m.id === id)) throw new Error(`Fighter ${fighter.id} is missing core move ${id}`)
  }
}

function validateFighters(fighters: readonly Fighter[], skins: readonly Skin[], asset: (path: string) => void) {
  for (const f of fighters) {
    validateMoveContract(f)
    const move = lookup(f.moves)
    for (const m of f.moves) {
      m.cancel.forEach(move)
      asset('effects/' + m.fx + '.png')
      if (m.sfx) asset('audio/sfx/' + m.sfx + '.wav')
    }
    const own = skins.filter(s => s.fighterId === f.id)
    if (f.storyOnly) {
      // A story fighter wears story costumes only, so nothing of it can be bought or owned.
      if (!own.length || own.some(s => !s.storyOnly)) throw new Error('A story fighter needs story-only costumes: ' + f.id)
    } else if (!own.some(s => s.unlockedByDefault && !s.price)) throw new Error('Missing free default skin: ' + f.id)
  }
}

function validateSkins(skins: readonly Skin[], fighter: (id: string) => Fighter, asset: (path: string) => void) {
  for (const s of skins) {
    const f = fighter(s.fighterId)
    for (const name of [...STATE_ANIMATIONS, ...f.moves.map(m => m.animation), 'selection']) asset(s.assetFolder + '/' + name + '.png')
    asset(s.assetFolder + '/animations.json')
  }
}

function validateStages(stages: readonly Stage[], asset: (path: string) => void) {
  for (const s of stages) {
    if (s.bounds[0] >= s.bounds[1] || s.spawn.some(x => x < s.bounds[0] || x > s.bounds[1])) throw new Error('Invalid arena bounds')
    s.layers.forEach(l => asset(l.file))
    asset(s.bgm)
  }
}

/** Adds a technique to its fighter as special6 on the reserved 214+H command. */
function buildTechnique(t: Technique, f: Fighter): Fighter {
  const byMove = lookup(f.moves)
  const base = byMove(t.baseMove)
  const sequence = t.sequence.map(id => byMove(id).animation)
  const slotTaken = f.moves.some(m => m.id === TECHNIQUE_SLOT || m.input === TECHNIQUE_INPUT)
  if (slotTaken || sequence.length !== t.hitOffsets.length || (t.kind === 'kombo') !== (sequence.length > 1)) {
    throw new Error('Invalid technique slot or sequence: ' + t.id)
  }
  const move = moveSchema.parse({
    ...base, id: TECHNIQUE_SLOT, input: TECHNIQUE_INPUT, name: t.name, damage: t.damage, dialog: t.name,
    launch: t.kind === 'kombo' ? undefined : base.launch, hitOffsets: t.hitOffsets,
    animation: sequence[0], poseSequence: sequence, cancel: [], meterCost: t.meterCost, hitstop: t.hitstop,
    active: Math.max(base.active, t.hitOffsets[t.hitOffsets.length - 1] + 3),
  })
  return { ...f, moves: [...f.moves, move] }
}

/** Exactly one free technique per fighter; each pricier tier must deal more damage. */
function validateTechniqueTiers(fighters: readonly Fighter[], techniques: readonly Technique[]) {
  if (!techniques.length) return
  for (const f of fighters) {
    const tiers = techniques.filter(t => t.fighterId === f.id).sort((a, b) => a.price - b.price)
    const free = tiers.filter(t => !t.price).length
    const regress = tiers.some((t, i) => i > 0 && t.price > tiers[i - 1].price && techniqueDamage(t) <= techniqueDamage(tiers[i - 1]))
    if (free !== 1 || regress) throw new Error('Invalid technique progression: ' + f.id)
  }
}

export function buildRegistry(raw: RawContent, files: readonly { path: string }[]) {
  const fighters = z.array(fighterSchema).nonempty().parse(raw.fighters)
  const skins = z.array(skinSchema).nonempty().parse(raw.skins)
  const stages = z.array(stageSchema).nonempty().parse(raw.stages)
  const combos = z.array(comboSchema).parse(raw.combos)
  const techniques = z.array(techniqueSchema).parse(raw.techniques ?? [])
  const fighter = lookup(fighters), skin = lookup(skins), stage = lookup(stages), technique = lookup(techniques)

  const assets = new Set(files.map(file => file.path))
  const asset = (path: string) => { if (!assets.has(path)) throw new Error('Missing asset: ' + path) }
  validateFighters(fighters, skins, asset)
  validateSkins(skins, fighter, asset)
  validateStages(stages, asset)
  for (const c of combos) c.steps.forEach(lookup(fighter(c.fighterId).moves))

  const builds = new Map<string, Fighter>()
  for (const t of techniques) builds.set(t.id, buildTechnique(t, fighter(t.fighterId)))
  // Story fighters and costumes resolve through `fighter` and `skin` but stay out
  // of the roster lists that the shop, character select and saved profiles read.
  const fighterRoster = fighters.filter(f => !f.storyOnly)
  if (techniques.some(t => fighter(t.fighterId).storyOnly)) throw new Error('Story fighters have no shop techniques')
  validateTechniqueTiers(fighterRoster, techniques)
  builds.forEach(deepFreeze)

  const fighterBuild = (fighterId: string, techniqueId?: string): Fighter => {
    if (!techniqueId) return fighter(fighterId)
    const build = builds.get(techniqueId)
    if (build?.id !== fighterId) throw new Error('Invalid technique for ' + fighterId)
    return build
  }
  const roster = skins.filter(s => !s.storyOnly)
  /** Every costume of a fighter, story-only ones included, in catalog order. */
  const skinsOf = (fighterId: string) => skins.filter(s => s.fighterId === fighterId)
  return deepFreeze({
    fighters: fighterRoster, skins: roster, stages, combos, techniques, technique, fighterBuild, fighter, skin, skinsOf, stage,
  })
}

export type Registry = ReturnType<typeof buildRegistry>

export const registry: Registry = buildRegistry(
  { fighters: fighterData, skins: skinData, stages: stageData, combos: comboData, techniques: techniqueData },
  manifest.files,
)
