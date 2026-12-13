import type { Adventure, Chapter, Condition, NodeRef, StoryNode } from '../content/adventure'
import type { MatchStats } from '../core/types'

/** What a player has achieved on one node. Records only ever gain flags. */
export interface NodeRecord {
  clear: boolean
  /** Cleared without losing a fight in the same attempt. */
  noRetry: boolean
  /** Met the node's bonus challenge. */
  bonus: boolean
}
export interface AdventureProgress {
  readonly nodes: Readonly<Record<string, NodeRecord>>
  readonly relics: readonly string[]
}

/** Coins for the first time the third star is earned on a fight node. */
export const BONUS_REWARD = 50

export const isFight = (node: StoryNode) => node.kind !== 'lembur'

export function starCount(record: NodeRecord | undefined): number {
  return record ? Number(record.clear) + Number(record.noRetry) + Number(record.bonus) : 0
}

export function chapterCleared(chapter: Chapter, progress: AdventureProgress): boolean {
  return chapter.available && chapter.nodes.every(n => progress.nodes[n.id]?.clear)
}

/** A chapter opens once it is released and every chapter before it is cleared. */
export function chapterOpen(adventure: Adventure, progress: AdventureProgress, chapterId: string): boolean {
  const position = adventure.chapters.findIndex(c => c.id === chapterId)
  const chapter = adventure.chapters[position]
  return Boolean(chapter?.available) && adventure.chapters.slice(0, position).every(c => chapterCleared(c, progress))
}

/** Nodes open in order: the first of an open chapter, then each after the previous one is cleared. */
export function nodeOpen(adventure: Adventure, progress: AdventureProgress, nodeId: string): boolean {
  const { chapter, index } = adventure.node(nodeId)
  if (!chapterOpen(adventure, progress, chapter.id)) return false
  return index === 0 || Boolean(progress.nodes[chapter.nodes[index - 1].id]?.clear)
}

/** The first open node that is not yet cleared: where "Lanjutkan" leads. */
export function nextNode(adventure: Adventure, progress: AdventureProgress): NodeRef | null {
  for (const chapter of adventure.chapters) {
    for (const node of chapter.nodes) {
      if (!progress.nodes[node.id]?.clear && nodeOpen(adventure, progress, node.id)) return adventure.node(node.id)
    }
  }
  return null
}

// ---------------------------------------------------------------------------
// Judging a run
// ---------------------------------------------------------------------------

/** The player's side of one or more fights, as challenges read it. */
export interface RunSummary {
  hitsTaken: number
  projectileHitsTaken: number
  perfectBlocks: number
  seconds: number
  /** Player 1's remaining health after the last fight, in whole percent. */
  hpPercent: number
  roundsLost: number
}
export interface FightRecord {
  winner: 1 | 2 | 'draw'; rounds: readonly [number, number]; stats?: MatchStats
  /** How the last round ended; a survival fight is won by lasting until `timeout`. */
  reason?: 'ko' | 'timeout'
}

/** Player 1 won the fight, or lasted the whole round of a survival node. */
export function fightWon(node: StoryNode, fight: FightRecord): boolean {
  return fight.winner === 1 || (node.surviveSeconds !== undefined && fight.reason === 'timeout')
}

export function summarize(fights: readonly FightRecord[]): RunSummary | null {
  if (!fights.length || fights.some(f => !f.stats)) return null
  const stats = fights.map(f => f.stats!)
  const sum = (pick: (s: MatchStats) => number) => stats.reduce((total, s) => total + pick(s), 0)
  const last = stats[stats.length - 1]
  return {
    hitsTaken: sum(s => s.hitsTaken[0]),
    projectileHitsTaken: sum(s => s.projectileHitsTaken[0]),
    perfectBlocks: sum(s => s.perfectBlocks[0]),
    seconds: Math.ceil(sum(s => s.fightTicks) / 60),
    hpPercent: Math.floor(last.hp[0] * 100 / last.maxHp[0]),
    roundsLost: fights.reduce((total, f) => total + f.rounds[1], 0),
  }
}

export function meets(condition: Condition, run: RunSummary): boolean {
  switch (condition.type) {
    case 'maxProjectileHitsTaken': return run.projectileHitsTaken <= condition.value
    case 'maxHitsTaken': return run.hitsTaken <= condition.value
    case 'withinSeconds': return run.seconds <= condition.value
    case 'minHpPercent': return run.hpPercent >= condition.value
    case 'minPerfectBlocks': return run.perfectBlocks >= condition.value
    case 'noRoundLost': return run.roundsLost === 0
  }
}

export function describeCondition(condition: Condition): string {
  switch (condition.type) {
    case 'maxProjectileHitsTaken':
      return condition.value === 0 ? 'Jangan terkena proyektil sama sekali' : `Terkena proyektil paling banyak ${condition.value} kali`
    case 'maxHitsTaken': return `Terkena serangan paling banyak ${condition.value} kali`
    case 'withinSeconds': return `Menang dalam ${condition.value} detik`
    case 'minHpPercent': return `Sisakan HP minimal ${condition.value}%`
    case 'minPerfectBlocks': return `Tangkis sempurna minimal ${condition.value} kali`
    case 'noRoundLost': return 'Menang tanpa kalah satu ronde pun'
  }
}

/** How far the run got against a condition, for the result screen. */
export function conditionProgress(condition: Condition, run: RunSummary): string {
  switch (condition.type) {
    case 'maxProjectileHitsTaken': return `${run.projectileHitsTaken} kali terkena proyektil`
    case 'maxHitsTaken': return `${run.hitsTaken} kali terkena serangan`
    case 'withinSeconds': return `${run.seconds} detik`
    case 'minHpPercent': return `HP tersisa ${run.hpPercent}%`
    case 'minPerfectBlocks': return `${run.perfectBlocks} tangkis sempurna`
    case 'noRoundLost': return `${run.roundsLost} ronde kalah`
  }
}

export interface Verdict {
  cleared: boolean
  /** Every fight was won but the Ujian requirement was not met. */
  failedRequirement: boolean
  record: NodeRecord
  summary: RunSummary | null
}

/**
 * Judges a finished attempt. A fight node is cleared when every fight was won
 * and the requirement (if any) holds. `retried` means the player lost earlier
 * in this attempt and tried again.
 */
export function judge(node: StoryNode, fights: readonly FightRecord[], retried: boolean): Verdict {
  if (!isFight(node)) return { cleared: true, failedRequirement: false, summary: null, record: { clear: true, noRetry: false, bonus: false } }
  const summary = summarize(fights)
  const won = fights.length === node.opponents.length && fights.every(f => fightWon(node, f))
  const required = !node.requirement || (summary !== null && meets(node.requirement, summary))
  const cleared = won && required
  const bonus = cleared && node.bonus !== undefined && summary !== null && meets(node.bonus, summary)
  return { cleared, failedRequirement: won && !required, summary, record: { clear: cleared, noRetry: cleared && !retried, bonus } }
}

export function mergeRecord(previous: NodeRecord | undefined, next: NodeRecord): NodeRecord {
  return {
    clear: Boolean(previous?.clear) || next.clear,
    noRetry: Boolean(previous?.noRetry) || next.noRetry,
    bonus: Boolean(previous?.bonus) || next.bonus,
  }
}

/** Coins paid for newly earned flags only: the node reward on first clear, the bonus on the first third star. */
export function rewardFor(node: StoryNode, previous: NodeRecord | undefined, merged: NodeRecord): number {
  const firstClear = merged.clear && !previous?.clear ? node.reward : 0
  const firstBonus = merged.bonus && !previous?.bonus ? BONUS_REWARD : 0
  return firstClear + firstBonus
}
