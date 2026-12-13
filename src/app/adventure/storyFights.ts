import { adventure, type Chapter, type StoryNode } from '../../content/adventure'
import type { MatchConfig, MatchDecor } from '../../game/contracts'
import type { StoryPlan } from '../../game/story/openStory'
import { hexColor, LAYER_TONE } from '../../game/story/tones'
import { registry } from '../../content/registry'
import type { Profile } from '../../repositories/profile'

/**
 * The chapter hero in the player's equipped costume and technique. A story-only
 * hero (never owned or equipped) wears its first costume and no shop technique.
 */
export function heroSelection(chapter: Chapter, profile: Pick<Profile, 'equippedSkinByFighter' | 'equippedTechniqueByFighter'>) {
  if (registry.fighter(chapter.heroId).storyOnly) {
    return { fighterId: chapter.heroId, skinId: registry.skinsOf(chapter.heroId)[0].id, techniqueId: undefined }
  }
  return {
    fighterId: chapter.heroId,
    skinId: profile.equippedSkinByFighter[chapter.heroId],
    techniqueId: profile.equippedTechniqueByFighter[chapter.heroId],
  }
}

/**
 * The match and its dressing for opponent `index` of a fight node. Gauntlets
 * play single rounds and carry the hero's remaining health into the next fight.
 */
export function storyFight(chapter: Chapter, node: StoryNode, index: number, hero: MatchConfig['p1'],
  ids: { matchId: string; seed: number }, carriedHp?: number): { config: MatchConfig; decor: MatchDecor } {
  const enemy = adventure.enemy(node.opponents[index])
  const gauntlet = node.kind === 'rentetan'
  const tone = node.tone ?? chapter.tone
  const config: MatchConfig = {
    mode: 'adventure', ...ids,
    difficulty: node.difficulty ?? enemy.difficulty,
    stageId: node.stageId ?? chapter.stageId,
    p1: hero,
    p2: { fighterId: enemy.fighterId, skinId: enemy.skinId },
    bestOf: gauntlet || node.surviveSeconds ? 1 : 3,
    roundSeconds: node.surviveSeconds,
    startHp: carriedHp === undefined ? undefined : { p1: carriedHp },
  }
  const decor: MatchDecor = {
    title: `${chapter.title} · ${node.name}` + (gauntlet ? ` (${index + 1}/${node.opponents.length})` : '')
      + (node.surviveSeconds ? ` · bertahan ${node.surviveSeconds} detik` : ''),
    p2Name: enemy.name,
    p2Role: enemy.title.toUpperCase(),
    p2Tint: hexColor(enemy.tint),
    stageTint: tone === 'none' ? undefined : LAYER_TONE[tone],
    p2Victory: enemy.victory,
    possessed: enemy.possessed && { tint: hexColor(enemy.possessed.tint), text: enemy.possessed.text },
    survived: node.surviveSeconds ? 'BERTAHAN!' : undefined,
  }
  return { config, decor }
}

/** A story screen of the named scenes, optionally ending with the node's lembur walk. */
export function storyPlan(chapter: Chapter, node: StoryNode, heroSkinId: string, sceneIds: readonly string[], walk: boolean): StoryPlan {
  const lembur = walk && node.lembur ? {
    walk: node.lembur,
    tone: node.tone ?? chapter.tone,
    talks: Object.fromEntries(node.lembur.npcs.map(npc => [npc.scene, adventure.scene(npc.scene)])),
  } : undefined
  return {
    stageId: node.stageId ?? chapter.stageId,
    heroSkinId,
    scenes: sceneIds.map(id => adventure.scene(id)),
    lembur,
  }
}
