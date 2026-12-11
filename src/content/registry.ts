import { techniqueDamage } from './damage'
import { z } from 'zod'
import fighterData from '../../content/fighters.json'
import stageData from '../../content/stages.json'
import skinData from '../../content/skins.json'
import techniqueData from '../../content/techniques.json'
import comboData from '../../content/combos.json'
import manifest from '../../ASSET_MANIFEST.json'
import { techniqueSchema, moveSchema, comboSchema, fighterSchema, skinSchema, stageSchema } from './schemas'
export type { Fighter, Move, Stage, Skin, Combo, Technique } from './schemas'

function lookup<T extends {id:string}>(items: readonly T[]) {
  const byId = new Map(items.map(item => [item.id, item]))
  if (byId.size !== items.length) throw new Error('Duplicate content ID')
  return (id: string): T => {
    const item = byId.get(id)
    if (!item) throw new Error('Unknown content ID: ' + id)
    return item
  }
}
const animations = ['idle','walk','backwalk','dash','jump','crouch','hit','block','knockdown','getup','defeat','victory']
function freeze<T>(item: T): T {
  if (item && typeof item === 'object') {
    Object.values(item).forEach(freeze)
    Object.freeze(item)
  }
  return item
}
export function buildRegistry(raw: {fighters: unknown; stages: unknown; skins: unknown; combos: unknown; techniques?: unknown}, files: readonly {path:string}[]) {
  const fighters = z.array(fighterSchema).nonempty().parse(raw.fighters)
  const skins = z.array(skinSchema).nonempty().parse(raw.skins)
  const stages = z.array(stageSchema).nonempty().parse(raw.stages)
  const combos = z.array(comboSchema).parse(raw.combos)
  const fighter = lookup(fighters), skin = lookup(skins), stage = lookup(stages)
  const assets = new Set(files.map(file => file.path))
  const asset = (path:string) => { if (!assets.has(path)) throw new Error('Missing asset: ' + path) }
  for (const f of fighters) {
    const move = lookup(f.moves)
    for (const m of f.moves) {
      m.cancel.forEach(move)
      asset('effects/' + m.fx + '.png')
      if (m.sfx) asset('audio/sfx/' + m.sfx + '.wav')
    }
    if (!skins.some(s => s.fighterId === f.id && s.unlockedByDefault && !s.price)) throw new Error('Missing free default skin: ' + f.id)
  }
  for (const s of skins) {
    const f = fighter(s.fighterId)
    for (const name of [...animations, ...f.moves.map(m => m.animation), 'selection']) asset(s.assetFolder + '/' + name + '.png')
    asset(s.assetFolder + '/animations.json')
  }
  for (const s of stages) {
    if (s.bounds[0] >= s.bounds[1] || s.spawn.some(x => x < s.bounds[0] || x > s.bounds[1])) throw new Error('Invalid arena bounds')
    s.layers.forEach(l => asset(l.file))
    asset(s.bgm)
  }
  for (const c of combos) c.steps.forEach(lookup(fighter(c.fighterId).moves))
  const techniques = z.array(techniqueSchema).parse(raw.techniques ?? [])
  const technique = lookup(techniques)
  const builds = new Map<string, typeof fighters[number]>()
  for (const t of techniques) {
    const f = fighter(t.fighterId)
    const byMove = lookup(f.moves)
    const base = byMove(t.baseMove)
    const sequence = t.sequence.map(id => byMove(id).animation)
    if (f.moves.some(m => m.id === 'special6' || m.input === '214+H') ||
        sequence.length !== t.hitOffsets.length || (t.kind === 'kombo') !== (sequence.length > 1)) {
      throw new Error('Invalid technique slot or sequence: ' + t.id)
    }
    const move = moveSchema.parse({...base, id:'special6', input:'214+H', name:t.name, damage:t.damage,
      launch:t.kind === 'kombo' ? undefined : base.launch,
      hitOffsets:t.hitOffsets, animation:sequence[0], poseSequence:sequence, dialog:t.name,
      active:Math.max(base.active, t.hitOffsets[t.hitOffsets.length-1]+3), cancel:[]})
    builds.set(t.id, {...f, moves:[...f.moves, move]})
  }
  for (const f of fighters) {
    const tiers = techniques.filter(t => t.fighterId === f.id).sort((a,b) => a.price-b.price)
    if (techniques.length && (tiers.filter(t => !t.price).length !== 1 ||
        tiers.some((t,i) => i > 0 && t.price > tiers[i-1].price && techniqueDamage(t) <= techniqueDamage(tiers[i-1])))) {
      throw new Error('Invalid technique progression: ' + f.id)
    }
  }
  const fighterBuild = (fighterId:string, techniqueId?:string) => {
    if (!techniqueId) return fighter(fighterId)
    const build = builds.get(techniqueId)
    if (build?.id !== fighterId) throw new Error('Invalid technique for ' + fighterId)
    return build
  }
  builds.forEach(freeze)
  return freeze({fighters, skins, stages, combos, techniques, technique, fighterBuild, fighter, skin, stage})
}
export const registry = buildRegistry({fighters:fighterData, skins:skinData, stages:stageData, combos:comboData, techniques:techniqueData}, manifest.files)
