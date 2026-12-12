import manifest from '../../ASSET_MANIFEST.json'
import adventureData from '../../content/adventure.json'
import { CoreMove, SPECIAL_SLOTS } from '../core/moves'
import {
  adventureSchema, HERO_SKIN, NO_MUSIC,
  type Chapter, type Enemy, type FactCard, type StoryNode, type StoryScene, type Track,
} from './adventureSchema'
import { registry, STATE_ANIMATIONS, type Registry } from './registry'

export type * from './adventureSchema'
export { HERO_SKIN, NO_MUSIC } from './adventureSchema'

/** Every costume provides these strips, so scenes may play any of them on any actor. */
const ANIMATIONS = new Set<string>([...STATE_ANIMATIONS, ...Object.values(CoreMove), ...SPECIAL_SLOTS])

export interface NodeRef { chapter: Chapter; node: StoryNode; index: number }

function index<T extends { id: string }>(items: readonly T[], kind: string) {
  const map = new Map<string, T>()
  for (const item of items) {
    if (map.has(item.id)) throw new Error(`Duplicate ${kind} ID: ${item.id}`)
    map.set(item.id, item)
  }
  return (id: string): T => {
    const item = map.get(id)
    if (!item) throw new Error(`Unknown ${kind}: ${id}`)
    return item
  }
}

type Catalog = Pick<Registry, 'fighter' | 'skin' | 'stage'>

/**
 * Validates the story against the fighter catalog and asset manifest: every
 * costume, scene, enemy, sound and animation a chapter names must exist, and
 * scene steps may only address actors that an earlier step placed.
 */
export function buildAdventure(raw: unknown, content: Catalog, files: readonly { path: string }[]) {
  const data = adventureSchema.parse(raw)
  const enemy = index(data.enemies, 'enemy')
  const factCard = index(data.factCards, 'fact card')
  const scene = index(data.scenes, 'scene')
  const chapter = index(data.chapters, 'chapter')
  const track = index(data.music.tracks, 'music track')
  const sounds = new Set(files.map(f => f.path))
  const skin = (id: string) => { if (id !== HERO_SKIN) content.skin(id) }
  /** Lembur walks and screens need a track that keeps playing. */
  const backgroundTrack = (id: string, where: string) => {
    if (!track(id).loop) throw new Error(`${where}: music ${id} is a one-shot cue, not background music`)
  }

  for (const t of data.music.tracks) if (!sounds.has(t.file)) throw new Error(`Music ${t.id}: missing file ${t.file}`)
  for (const [screen, id] of Object.entries(data.music.screens)) if (id) backgroundTrack(id, 'Screen ' + screen)

  for (const e of data.enemies) {
    if (content.skin(e.skinId).fighterId !== content.fighter(e.fighterId).id) throw new Error(`Enemy ${e.id} wears another fighter's costume`)
  }
  for (const s of data.scenes) validateScene(s, skin, sounds, track)

  const nodes = new Map<string, NodeRef>()
  for (const c of data.chapters) {
    content.fighter(c.heroId); content.stage(c.stageId)
    if (c.intro) scene(c.intro)
    if (c.outro) scene(c.outro)
    c.nodes.forEach((node, i) => {
      if (nodes.has(node.id)) throw new Error('Duplicate node ID: ' + node.id)
      nodes.set(node.id, { chapter: c, node, index: i })
      node.opponents.forEach(enemy)
      for (const id of [node.intro, node.outro]) if (id) scene(id)
      if (node.factCard) factCard(node.factCard)
      if (node.stageId) content.stage(node.stageId)
      for (const npc of node.lembur?.npcs ?? []) { skin(npc.skinId); scene(npc.scene) }
      const walk = node.lembur
      if (walk && !(walk.start < walk.exit)) throw new Error(`Node ${node.id}: the exit must lie right of the start`)
      if (walk?.music) backgroundTrack(walk.music, 'Node ' + node.id)
    })
  }

  const node = (id: string): NodeRef => {
    const ref = nodes.get(id)
    if (!ref) throw new Error('Unknown node: ' + id)
    return ref
  }
  return Object.freeze({
    disclaimer: data.disclaimer, chapters: data.chapters, enemies: data.enemies, screenMusic: data.music.screens,
    chapter, node, scene, enemy, factCard, track,
  })
}

function validateScene(s: StoryScene, skin: (id: string) => void, files: Set<string>, track: (id: string) => Track) {
  const placed = new Set<string>()
  const actor = (id: string) => { if (!placed.has(id)) throw new Error(`Scene ${s.id} uses actor ${id} before placing it`) }
  const animation = (name: string) => { if (!ANIMATIONS.has(name)) throw new Error(`Scene ${s.id}: unknown animation ${name}`) }
  for (const step of s.steps) {
    switch (step.do) {
      case 'actor':
        skin(step.skinId)
        if (step.anim) animation(step.anim)
        placed.add(step.id)
        break
      case 'move': actor(step.id); animation(step.anim); break
      case 'anim': actor(step.id); animation(step.anim); break
      case 'face': case 'tint': case 'fadeActor': actor(step.id); break
      case 'remove': actor(step.id); placed.delete(step.id); break
      case 'say': if (step.skinId) skin(step.skinId); break
      case 'sfx':
        if (!files.has('audio/sfx/' + step.key + '.wav')) throw new Error(`Scene ${s.id}: missing sound ${step.key}`)
        break
      case 'music': if (step.track !== NO_MUSIC) track(step.track); break
      default: break
    }
  }
}

export type Adventure = ReturnType<typeof buildAdventure>
export type { Chapter, Enemy, FactCard, StoryNode, StoryScene, Track }

export const adventure: Adventure = buildAdventure(adventureData, registry, manifest.files)
