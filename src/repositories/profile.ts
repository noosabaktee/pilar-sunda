import { z } from 'zod'
import { chapterCleared, isFight, mergeRecord, nodeOpen, rewardFor, starCount, type NodeRecord } from '../adventure/progress'
import { adventure } from '../content/adventure'
import { registry } from '../content/registry'
import { defaultBindings } from '../game/bindings'
import type { CompletedMatch, GameSettings } from '../game/contracts'

const integer = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
const volume = z.number().min(0).max(1)
const settingsSchema = z.object({
  master: volume, music: volume, sfx: volume, mute: z.boolean(),
  reducedMotion: z.boolean(), crt: z.boolean(), touchScale: z.number().min(.75).max(1.25),
  bindings: z.record(z.string()),
})
const resultSchema = z.object({
  matchId: z.string().min(1).max(128), mode: z.enum(['quick', 'versus', 'training', 'adventure']),
  p1: z.string(), p2: z.string(), winner: z.union([z.literal(1), z.literal(2), z.literal('draw')]),
  rounds: z.tuple([integer.max(2), integer.max(2)]), roundCount: z.number().int().min(1).max(5), reason: z.enum(['ko','timeout']),
})
const receiptSchema = resultSchema.extend({
  reason: resultSchema.shape.reason.optional(), roundCount: resultSchema.shape.roundCount.optional(),
  endedAt: z.string().datetime(), coinsAwarded: integer,
})
const nodeRecordSchema = z.object({ clear: z.boolean(), noRetry: z.boolean(), bonus: z.boolean() })
const adventureSchema = z.object({
  nodes: z.record(nodeRecordSchema), relics: z.array(z.string()),
  /** The fiction notice has been shown once. */
  introSeen: z.boolean(),
})
const schema = z.object({
  schemaVersion: z.literal(1), revision: integer, coins: integer, ownedSkinIds: z.array(z.string()),
  ownedTechniqueIds: z.array(z.string()).default([]), equippedTechniqueByFighter: z.record(z.string()).default({}),
  equippedSkinByFighter: z.record(z.string()), stats: z.object({ wins: integer, losses: integer, draws: integer }),
  history: z.array(receiptSchema), settledMatchIds: z.array(z.string()), settings: settingsSchema,
  adventure: adventureSchema.default({ nodes: {}, relics: [], introSeen: false }),
})
export type Profile = z.infer<typeof schema>
export type MatchReceipt = z.infer<typeof receiptSchema>
export interface AdventureReceipt {
  nodeId: string
  coinsAwarded: number
  record: NodeRecord
  stars: number
  previousStars: number
  /** Relic granted because this clear completed its chapter. */
  relic?: { id: string; name: string; detail: string }
}
export const PROFILE_KEY = 'pilar-sunda:profile'
export const BACKUP_KEY = PROFILE_KEY + ':backup'
const freeSkins = registry.skins.filter(s => s.unlockedByDefault)
const freeTechniques = registry.techniques.filter(t => t.price === 0)
const techniqueCatalog = new Map(registry.techniques.map(t => [t.id, t]))
const catalog = new Map(registry.skins.map(s => [s.id, s]))

export function freshProfile(): Profile {
  return {
    schemaVersion: 1, revision: 0, coins: 150, ownedSkinIds: freeSkins.map(s => s.id),
    ownedTechniqueIds: freeTechniques.map(t => t.id),
    equippedTechniqueByFighter: Object.fromEntries(freeTechniques.map(t => [t.fighterId,t.id])),
    equippedSkinByFighter: Object.fromEntries(freeSkins.map(s => [s.fighterId, s.id])),
    stats: { wins: 0, losses: 0, draws: 0 }, history: [], settledMatchIds: [],
    settings: { master: .75, music: .5, sfx: .75, mute: false, reducedMotion: false, crt: false, touchScale: 1, bindings: {} },
    adventure: { nodes: {}, relics: [], introSeen: false },
  }
}

/** Keeps records of known nodes only, with flags that imply a clear, and relics the story defines. */
function readAdventure(saved: Profile['adventure']): Profile['adventure'] {
  const knownNodes = new Set(adventure.chapters.flatMap(c => c.nodes.map(n => n.id)))
  const knownRelics = new Set(adventure.chapters.flatMap(c => c.relic ? [c.relic.id] : []))
  const nodes = Object.fromEntries(Object.entries(saved.nodes)
    .filter(([id, r]) => knownNodes.has(id) && r.clear)
    .map(([id, r]) => [id, { clear: true, noRetry: r.noRetry, bonus: r.bonus }]))
  return { nodes, relics: [...new Set(saved.relics.filter(id => knownRelics.has(id)))], introSeen: saved.introSeen }
}

/** Repair removed cosmetic IDs and stale key overrides after validating monetary values. */
export function readProfile(data: unknown): Profile {
  const profile = schema.parse(data)
  const owned = new Set([...freeSkins.map(s => s.id), ...profile.ownedSkinIds.filter(id => catalog.has(id))])
  profile.ownedSkinIds = [...owned]
  const equipped = freshProfile().equippedSkinByFighter
  for (const [fighter, skin] of Object.entries(profile.equippedSkinByFighter)) {
    if (owned.has(skin) && catalog.get(skin)?.fighterId === fighter) equipped[fighter] = skin
  }
  profile.equippedSkinByFighter = equipped
  const techniques = new Set([...freeTechniques.map(t => t.id), ...profile.ownedTechniqueIds.filter(id => techniqueCatalog.has(id))])
  profile.ownedTechniqueIds = [...techniques]
  const selected = Object.fromEntries(freeTechniques.map(t => [t.fighterId,t.id]))
  for (const [fighter, id] of Object.entries(profile.equippedTechniqueByFighter)) {
    if (techniques.has(id) && techniqueCatalog.get(id)?.fighterId === fighter) selected[fighter] = id
  }
  profile.equippedTechniqueByFighter = selected
  profile.adventure = readAdventure(profile.adventure)
  profile.history = profile.history.slice(0, 100)
  profile.settledMatchIds = [...new Set([...profile.history.map(r => r.matchId), ...profile.settledMatchIds])].slice(0, 500)
  const bindings = Object.fromEntries(Object.entries(profile.settings.bindings).filter(([k,v]) => k in defaultBindings && /^[A-Za-z0-9]+$/.test(v) && !reservedKeys.has(v)))
  const values = Object.values({ ...defaultBindings, ...bindings })
  profile.settings.bindings = new Set(values).size === values.length ? bindings : {}
  return profile
}

export const reservedKeys = new Set(['Escape','Tab','Enter','Space','MetaLeft','MetaRight','ControlLeft','ControlRight','AltLeft','AltRight'])
export type StoragePort = Pick<Storage, 'getItem' | 'setItem'>
export interface ProfileView { profile: Profile; warning: string; durable: boolean; pending: boolean }
export interface Operation<T> extends ProfileView { ok: boolean; value?: T; message: string }
export interface PlayerRepository {
  load(): Promise<ProfileView>
  purchaseTechnique(id: string): Promise<Operation<string>>
  equipTechnique(fighterId: string, id: string): Promise<Operation<string>>
  purchaseSkin(id: string): Promise<Operation<string>>
  equipSkin(id: string): Promise<Operation<string>>
  settleMatch(result: CompletedMatch): Promise<Operation<MatchReceipt>>
  settleAdventure(nodeId: string, runId: string, record: NodeRecord): Promise<Operation<AdventureReceipt>>
  markAdventureIntroSeen(): Promise<Operation<void>>
  updateSettings(patch: Partial<GameSettings>): Promise<Operation<void>>
  save(profile: Profile): Promise<Operation<void>>
  retrySave(): Promise<Operation<void>>
  reset(): Promise<Operation<void>>
}

const unavailable = 'Penyimpanan tidak tersedia. Progres hanya berlaku selama sesi ini.'
const full = 'Perubahan tersimpan di sesi ini. Penyimpanan perangkat gagal.'
const newer = 'Versi simpanan lebih baru. Sesi ini memakai profil sementara.'
type Change<T> = (draft: Profile) => { value?: T; unchanged?: boolean }

export class LocalPlayerRepository implements PlayerRepository {
  private profile = freshProfile()
  private queue: Promise<unknown> = Promise.resolve()
  private warning = ''
  private pending = false
  private protectedVersion = false
  private baseline: string | null | undefined
  private storageAvailable = true
  constructor(private readonly storage: () => StoragePort) {}

  private serial<T>(task: () => T): Promise<T> {
    const next = this.queue.then(task)
    this.queue = next.catch(() => {})
    return next
  }
  private view(): ProfileView {
    return { profile: structuredClone(this.profile), warning: this.warning, pending: this.pending,
      durable: !this.pending && !this.protectedVersion && this.storageAvailable }
  }
  private backup(raw: string) {
    try { this.storage().setItem(BACKUP_KEY, raw) } catch { /* Preserve an unreadable original at its key until the next write. */ }
  }
  private read() {
    if (this.pending) return
    let raw: string | null
    try { raw = this.storage().getItem(PROFILE_KEY); this.storageAvailable = true }
    catch { this.storageAvailable = false; this.warning = unavailable; return }
    if (raw === this.baseline) return
    this.baseline = raw
    this.protectedVersion = false
    this.warning = ''
    if (raw === null) { this.profile = freshProfile(); return }
    try {
      const data: unknown = JSON.parse(raw)
      if (data && typeof data === 'object' && 'schemaVersion' in data && typeof data.schemaVersion === 'number') {
        if (data.schemaVersion > 1) {
          this.profile = freshProfile(); this.protectedVersion = true; this.warning = newer; return
        }
        if (data.schemaVersion === 0) {
          const legacy = z.object({ coins: integer, ownedSkinIds: z.array(z.string()).optional() }).parse(data)
          this.profile = readProfile({ ...freshProfile(), ...legacy, ownedSkinIds: legacy.ownedSkinIds ?? [], revision: 1 })
          this.backup(raw); this.write(); return
        }
      }
      this.profile = readProfile(data)
    } catch {
      this.backup(raw)
      this.profile = freshProfile()
      this.warning = 'Simpanan rusak. Profil awal dipulihkan.'
    }
  }
  private write() {
    if (this.protectedVersion) { this.warning = newer; return }
    const raw = JSON.stringify(this.profile)
    try {
      this.storage().setItem(PROFILE_KEY, raw)
      this.baseline = raw; this.pending = false; this.storageAvailable = true; this.warning = ''
    } catch {
      this.pending = true; this.warning = this.storageAvailable ? full : unavailable
    }
  }
  private change<T>(task: Change<T>): Promise<Operation<T>> {
    return this.serial(() => {
      this.read()
      const draft = structuredClone(this.profile)
      try {
        const result = task(draft)
        if (!result.unchanged) {
          draft.revision = this.profile.revision + 1
          this.profile = readProfile(draft)
          // Keep future-version envelopes intact through all ordinary operations.
          if (this.protectedVersion) this.warning = newer
          else if (!this.pending) this.write()
        }
        return { ...this.view(), ok: true, message: '', value: result.value }
      } catch (e) {
        return { ...this.view(), ok: false, message: e instanceof Error ? e.message : 'Operasi gagal.' }
      }
    })
  }
  load() { return this.serial(() => { this.read(); return this.view() }) }
  purchaseSkin(id: string) { return this.purchase(id, 'skin') }
  purchaseTechnique(id: string) { return this.purchase(id, 'technique') }
  private purchase(id: string, kind:'skin'|'technique') {
    return this.change<string>(p => {
      const item = kind === 'skin' ? catalog.get(id) : techniqueCatalog.get(id)
      const owned = kind === 'skin' ? p.ownedSkinIds : p.ownedTechniqueIds
      const label = kind === 'skin' ? 'Kostum' : 'Teknik'
      if (!item) throw new Error(label + ' tidak tersedia.')
      if (owned.includes(id)) throw new Error(label + ' sudah dimiliki.')
      if (p.coins < item.price) throw new Error('Koin belum cukup.')
      p.coins -= item.price
      owned.push(id)
      return { value: id }
    })
  }
  equipTechnique(fighterId: string, id: string) {
    return this.change<string>(p => {
      if (techniqueCatalog.get(id)?.fighterId !== fighterId || !p.ownedTechniqueIds.includes(id))
        throw new Error('Teknik ini belum tersedia untuk petarung tersebut.')
      const unchanged = p.equippedTechniqueByFighter[fighterId] === id
      p.equippedTechniqueByFighter[fighterId] = id
      return { value: id, unchanged }
    })
  }
  equipSkin(id: string) {
    return this.change<string>(p => {
      const skin = catalog.get(id)
      if (!skin || !p.ownedSkinIds.includes(id)) throw new Error('Kostum belum dimiliki.')
      p.equippedSkinByFighter[skin.fighterId] = id
      return { value: id }
    })
  }
  settleMatch(result: CompletedMatch) {
    return this.change<MatchReceipt>(p => {
      const record = resultSchema.parse(result)
      registry.fighter(record.p1); registry.fighter(record.p2)
      const [a,b] = record.rounds
      if (record.winner !== (a === b ? 'draw' : a > b ? 1 : 2)) throw new Error('Hasil ronde tidak sesuai.')
      if (a+b > record.roundCount || (a===2 && b===2) || (a<2 && b<2 && record.roundCount<5)) {
        throw new Error('Pertandingan belum selesai.')
      }
      const existing = p.history.find(r => r.matchId === record.matchId)
      if (existing) return { value: existing, unchanged: true }
      if (p.settledMatchIds.includes(record.matchId)) throw new Error('Hadiah pertandingan ini sudah dihitung.')
      let coinsAwarded = 0
      if (record.mode === 'quick') {
        coinsAwarded = record.winner === 1 ? 100 : record.winner === 2 ? 25 : 40
        p.coins += coinsAwarded
        p.stats[record.winner === 1 ? 'wins' : record.winner === 2 ? 'losses' : 'draws']++
      }
      const receipt = { ...record, coinsAwarded, endedAt: new Date().toISOString() }
      p.history.unshift(receipt); p.settledMatchIds.unshift(record.matchId)
      return { value: receipt }
    })
  }
  /**
   * Records a cleared story node once per attempt (`runId`). Pays the node reward
   * on the first clear and the bonus on the first third star, and grants the
   * chapter relic when the last node falls. Nodes must be cleared in order.
   */
  settleAdventure(nodeId: string, runId: string, outcome: NodeRecord) {
    return this.change<AdventureReceipt>(p => {
      const { node, chapter } = adventure.node(nodeId)
      const previous = p.adventure.nodes[nodeId]
      const receipt = (coinsAwarded: number, record: NodeRecord, relic?: AdventureReceipt['relic']): AdventureReceipt =>
        ({ nodeId, coinsAwarded, record, relic, stars: starCount(record), previousStars: starCount(previous) })
      if (p.settledMatchIds.includes(runId)) return { value: receipt(0, previous ?? outcome), unchanged: true }
      if (!outcome.clear) throw new Error('Titik ini belum diselesaikan.')
      if (!nodeOpen(adventure, p.adventure, nodeId)) throw new Error('Titik ini belum terbuka.')
      const fight = isFight(node)
      const clean = { clear: true, noRetry: fight && outcome.noRetry, bonus: fight && Boolean(node.bonus) && outcome.bonus }
      const merged = mergeRecord(previous, clean)
      const coins = rewardFor(node, previous, merged)
      p.adventure.nodes[nodeId] = merged
      p.coins += coins
      p.settledMatchIds.unshift(runId)
      let relic: AdventureReceipt['relic']
      if (chapter.relic && !p.adventure.relics.includes(chapter.relic.id) && chapterCleared(chapter, p.adventure)) {
        p.adventure.relics.push(chapter.relic.id)
        relic = chapter.relic
      }
      return { value: receipt(coins, merged, relic) }
    })
  }
  markAdventureIntroSeen() {
    return this.change<void>(p => {
      if (p.adventure.introSeen) return { unchanged: true }
      p.adventure.introSeen = true
      return {}
    })
  }
  updateSettings(patch: Partial<GameSettings>) {
    return this.change<void>(p => { p.settings = settingsSchema.parse({ ...p.settings, ...patch }); return {} })
  }
  save(profile: Profile) {
    return this.change<void>(p => {
      if (profile.revision !== p.revision) throw new Error('Profil telah berubah. Muat ulang sebelum menyimpan.')
      Object.assign(p, readProfile(profile))
      return {}
    })
  }
  retrySave() {
    return this.serial<Operation<void>>(() => {
      if (this.pending && !this.protectedVersion) {
        try {
          const raw = this.storage().getItem(PROFILE_KEY)
          if (raw !== (this.baseline ?? null)) {
            return { ...this.view(), ok: false, message: 'Simpanan telah diubah tab lain. Muat ulang untuk memakai simpanan perangkat.' }
          }
          this.write()
        } catch { this.warning = unavailable }
      }
      const state = this.view()
      return { ...state, ok: state.durable, message: state.warning }
    })
  }
  reset() {
    return this.serial<Operation<void>>(() => {
      this.read()
      if (this.baseline) this.backup(this.baseline)
      this.profile = freshProfile(); this.protectedVersion = false; this.pending = false
      this.write()
      return { ...this.view(), ok: true, message: '' }
    })
  }
}
