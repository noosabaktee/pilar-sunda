import { describe, expect, it, vi } from 'vitest'
import adventureData from '../content/adventure.json'
import manifest from '../ASSET_MANIFEST.json'
import { LemburWalk, TALK_RANGE } from '../src/adventure/lembur'
import {
  BONUS_REWARD, chapterOpen, fightWon, judge, mergeRecord, meets, nextNode, nodeOpen, rewardFor, starCount, summarize,
  type AdventureProgress, type FightRecord,
} from '../src/adventure/progress'
import { SceneRunner, type Director, type Wait } from '../src/adventure/scene'
import { heroSelection, storyFight, storyPlan } from '../src/app/adventure/storyFights'
import { describeTestTools, readTestTools } from '../src/app/testTools'
import { adventure, buildAdventure, type Step } from '../src/content/adventure'
import { registry } from '../src/content/registry'
import { CombatCore, type MatchConfig, type MatchStats } from '../src/core'
import { freshProfile, LocalPlayerRepository, PROFILE_KEY, type StoragePort } from '../src/repositories/profile'

const clone = <T,>(value: T): T => structuredClone(value)
const build = (data: unknown) => buildAdventure(data, registry, manifest.files)
const progress = (cleared: string[] = []): AdventureProgress =>
  ({ nodes: Object.fromEntries(cleared.map(id => [id, { clear: true, noRetry: false, bonus: false }])), relics: [] })
const allNodes = (chapterId: string) => adventure.chapter(chapterId).nodes.map(n => n.id)

function stats(overrides: Partial<MatchStats> = {}): MatchStats {
  return { hitsTaken: [0, 5], projectileHitsTaken: [0, 0], perfectBlocks: [0, 0], fightTicks: 3600, hp: [800, 0], maxHp: [1000, 1000], ...overrides }
}
const win = (s: Partial<MatchStats> = {}): FightRecord => ({ winner: 1, rounds: [2, 0], stats: stats(s) })
const loss: FightRecord = { winner: 2, rounds: [0, 2], stats: stats({ hp: [0, 500] }) }

describe('story content', () => {
  it('builds the shipped story with every reference resolved', () => {
    expect(adventure.chapters.map(c => c.id)).toEqual(['prolog', 'babak-1', 'babak-2', 'babak-3', 'final'])
    expect(adventure.chapters.filter(c => c.available).flatMap(c => c.nodes)).toHaveLength(13)
    expect(adventure.node('babak1-4').node.opponents).toHaveLength(3)
    expect(adventure.factCard('judol-anak').verified).toBe(false)
    expect(adventure.track(adventure.screenMusic.summary!).loop).toBe(true)
    expect(adventure.track('boss').loop).toBe(false)
  })

  it.each([
    ['an unknown costume', (d: typeof adventureData) => { d.enemies[0].skinId = 'kdm:missing' }, /Unknown content ID/],
    ['an enemy in another fighter\'s costume', (d: typeof adventureData) => { d.enemies[0].skinId = 'kdm:default' }, /another fighter/],
    ['an actor used before it is placed', (d: typeof adventureData) => {
      (d.scenes[0].steps as unknown[]).unshift({ do: 'move', id: 'ghost', to: 10 })
    }, /before placing/],
    ['an unknown animation', (d: typeof adventureData) => {
      (d.scenes[0].steps as unknown[]).push({ do: 'anim', id: 'hero', anim: 'moonwalk' })
    }, /unknown animation/],
    ['a missing sound', (d: typeof adventureData) => { (d.scenes[0].steps as unknown[]).push({ do: 'sfx', key: 'nope' }) }, /missing sound/],
    ['an unknown scene', (d: typeof adventureData) => { d.chapters[0].intro = 'nowhere' }, /Unknown scene/],
    ['an Ujian without requirement', (d: typeof adventureData) => {
      delete (d.chapters[1].nodes[2] as { requirement?: unknown }).requirement
    }, /needs a requirement/],
    ['a gauntlet with one opponent', (d: typeof adventureData) => { d.chapters[1].nodes[3].opponents = ['prajurit-kala'] }, /two or more/],
    ['a duplicate node', (d: typeof adventureData) => { d.chapters[1].nodes[0].id = 'prolog-1' }, /Duplicate node/],
    ['an unknown music track', (d: typeof adventureData) => {
      (d.scenes[0].steps as unknown[]).push({ do: 'music', track: 'silence' })
    }, /Unknown music track/],
    ['a music file missing from the manifest', (d: typeof adventureData) => { d.music.tracks[0].file = 'audio/bgm/nope.mp3' }, /missing file/],
    ['a one-shot cue as walk music', (d: typeof adventureData) => {
      (d.chapters[0].nodes[0].lembur as { music?: string }).music = 'boss'
    }, /one-shot cue/],
    ['a one-shot cue as screen music', (d: typeof adventureData) => { d.music.screens.summary = 'bad-news' }, /one-shot cue/],
  ])('rejects %s', (_name, mutate, error) => {
    const data = clone(adventureData)
    mutate(data)
    expect(() => build(data)).toThrow(error)
  })
})

describe('scene runner', () => {
  class Recorder implements Director {
    readonly ran: string[] = []
    run(step: Step): Wait {
      this.ran.push(step.do)
      if (step.do === 'say') return 'input'
      return step.do === 'wait' ? step.ms : 0
    }
  }
  const steps: Step[] = [
    { do: 'wait', ms: 100 },
    { do: 'say', speaker: 'A', text: 'satu' },
    { do: 'bars', show: true },
    { do: 'wait', ms: 50 },
  ]

  it('waits for time and for the player, carrying overshoot into the next wait', () => {
    const director = new Recorder()
    const runner = new SceneRunner(steps, director)
    runner.update(40)
    expect(director.ran).toEqual(['wait'])
    runner.update(70)
    expect(director.ran).toEqual(['wait', 'say'])
    expect(runner.awaitingInput).toBe(true)
    runner.update(5000)
    expect(director.ran).toHaveLength(2)
    runner.advance()
    runner.update(30)
    expect(director.ran).toEqual(['wait', 'say', 'bars', 'wait'])
    expect(runner.finished).toBe(false)
    runner.update(20)
    expect(runner.finished).toBe(true)
  })

  it('ignores continue presses while nothing waits for the player', () => {
    const runner = new SceneRunner([{ do: 'wait', ms: 100 }], new Recorder())
    runner.advance()
    runner.update(10)
    expect(runner.finished).toBe(false)
  })
})

describe('lembur walk', () => {
  const walk = adventure.node('prolog-1').node.lembur!

  it('walks within the street, finds people in range and leaves once the required talk is done', () => {
    const lembur = new LemburWalk(walk)
    expect(lembur.step(1000, -1)).toBe(true)
    expect(lembur.x).toBe(20)
    expect(lembur.facing).toBe(-1)
    lembur.x = walk.npcs[0].x - TALK_RANGE + 1
    expect(lembur.nearest()?.id).toBe('ibu')
    lembur.x = walk.exit
    expect(lembur.atExit).toBe(true)
    expect(lembur.canLeave).toBe(false)
    expect(lembur.pending.map(n => n.id)).toEqual(['ibu'])
    lembur.talkedTo('ibu')
    expect(lembur.canLeave).toBe(true)
    expect(lembur.step(1000, 1)).toBe(false)
  })
})

describe('story progress', () => {
  it('opens nodes and chapters strictly in order', () => {
    expect(nodeOpen(adventure, progress(), 'prolog-1')).toBe(true)
    expect(nodeOpen(adventure, progress(), 'prolog-2')).toBe(false)
    expect(nodeOpen(adventure, progress(['prolog-1']), 'prolog-2')).toBe(true)
    expect(chapterOpen(adventure, progress(['prolog-1']), 'babak-1')).toBe(false)
    const afterPrologue = progress(allNodes('prolog'))
    expect(nodeOpen(adventure, afterPrologue, 'babak1-1')).toBe(true)
    expect(nextNode(adventure, afterPrologue)?.node.id).toBe('babak1-1')
    const afterBabakI = progress([...allNodes('prolog'), ...allNodes('babak-1')])
    expect(chapterOpen(adventure, afterBabakI, 'babak-2')).toBe(true)
    expect(nextNode(adventure, afterBabakI)?.node.id).toBe('babak2-1')
    const everything = progress([...allNodes('prolog'), ...allNodes('babak-1'), ...allNodes('babak-2')])
    expect(chapterOpen(adventure, everything, 'babak-3')).toBe(false)
    expect(nextNode(adventure, everything)).toBeNull()
  })

  it('judges wins, Ujian requirements, retries and the bonus star', () => {
    const archer = adventure.node('babak1-3').node
    expect(judge(archer, [win({ projectileHitsTaken: [0, 0] })], false).record).toEqual({ clear: true, noRetry: true, bonus: true })
    const grazed = judge(archer, [win({ projectileHitsTaken: [2, 0] })], true)
    expect(grazed.record).toEqual({ clear: true, noRetry: false, bonus: false })
    const failed = judge(archer, [win({ projectileHitsTaken: [3, 0] })], false)
    expect(failed).toMatchObject({ cleared: false, failedRequirement: true })
    expect(judge(archer, [loss], false)).toMatchObject({ cleared: false, failedRequirement: false })
    const gauntlet = adventure.node('babak1-4').node
    expect(judge(gauntlet, [win(), win()], false).cleared).toBe(false)
    expect(judge(gauntlet, [win(), win(), win({ hp: [250, 0] })], false).record.bonus).toBe(false)
    expect(judge(gauntlet, [win(), win(), win({ hp: [300, 0] })], false).record.bonus).toBe(true)
  })

  it('sums a gauntlet from the player side and evaluates every condition', () => {
    const run = summarize([win({ hitsTaken: [3, 9], fightTicks: 600 }), { winner: 1, rounds: [1, 0], stats: stats({ hitsTaken: [2, 4], fightTicks: 610, hp: [123, 0] }) }])!
    expect(run).toMatchObject({ hitsTaken: 5, seconds: 21, hpPercent: 12, roundsLost: 0 })
    expect(meets({ type: 'withinSeconds', value: 21 }, run)).toBe(true)
    expect(meets({ type: 'withinSeconds', value: 20 }, run)).toBe(false)
    expect(meets({ type: 'maxHitsTaken', value: 4 }, run)).toBe(false)
    expect(meets({ type: 'minPerfectBlocks', value: 1 }, run)).toBe(false)
    expect(meets({ type: 'noRoundLost' }, summarize([{ winner: 1, rounds: [2, 1], stats: stats() }])!)).toBe(false)
    expect(summarize([{ winner: 1, rounds: [2, 0] }])).toBeNull()
  })

  it('pays the reward on the first clear and the bonus on the first third star only', () => {
    const node = adventure.node('babak1-5').node
    const first = mergeRecord(undefined, { clear: true, noRetry: false, bonus: false })
    expect(rewardFor(node, undefined, first)).toBe(node.reward)
    const second = mergeRecord(first, { clear: true, noRetry: true, bonus: true })
    expect(second).toEqual({ clear: true, noRetry: true, bonus: true })
    expect(rewardFor(node, first, second)).toBe(BONUS_REWARD)
    expect(rewardFor(node, second, mergeRecord(second, first))).toBe(0)
    expect(starCount(second)).toBe(3)
  })
})

describe('story-only costumes', () => {
  it('wear their own drawn art and stay out of the shop, select screen and saves', () => {
    const story = adventure.enemies.map(e => e.skinId)
    expect(story).toEqual(['zeus:admin-judol', 'prabu:prajurit-kala', 'zeus:pemanah-kala', 'prabu:senapati-kalamerta',
      'zeus:serdadu-kompeni', 'prabu:kapten-vos'])
    for (const id of story) {
      expect(registry.skin(id).storyOnly).toBe(true)
      expect(registry.skins.some(s => s.id === id)).toBe(false)
      expect(freshProfile().ownedSkinIds).not.toContain(id)
    }
    expect(adventure.enemies.every(e => e.art === 'final')).toBe(true)
  })

  it('dresses every townsperson in a drawn story costume', () => {
    const lembur = adventure.chapters.flatMap(c => c.nodes).flatMap(n => n.lembur?.npcs ?? []).map(npc => npc.skinId)
    expect(new Set(lembur)).toEqual(new Set(['prabu:ibu-pedagang', 'prabu:pemuda', 'prabu:punggawa', 'prabu:juru-tani',
      'prabu:pejuang', 'prabu:jang-seuneu']))
    for (const id of lembur) expect(registry.skin(id).storyOnly).toBe(true)
  })

  it('gives the archer, the gambling admin and the rifleman their own projectile sheets', () => {
    const files = new Set(manifest.files.map(f => f.path))
    for (const id of ['zeus:pemanah-kala', 'zeus:admin-judol', 'zeus:serdadu-kompeni']) {
      expect(files.has(registry.skin(id).assetFolder + '/projectile.png')).toBe(true)
    }
    expect(files.has(registry.skin('zeus:default').assetFolder + '/projectile.png')).toBe(false)
  })
})

describe('painted arenas', () => {
  it('stage every Babak I and prolog node in its own place', () => {
    const stages = Object.fromEntries(adventure.chapters.flatMap(c => c.nodes).map(n => [n.id, n.stageId]))
    expect(stages).toMatchObject({
      'prolog-1': 'pasar-malam', 'prolog-2': 'pasar-malam', 'babak1-1': 'karaton-pakuan', 'babak1-2': 'karaton-pakuan',
      'babak1-3': 'leuweung-sagara', 'babak1-4': 'gerbang-perbatasan', 'babak1-5': 'karaton-pakuan',
      'babak2-1': 'kota-kembang-1946', 'babak2-2': 'kota-kembang-1946', 'babak2-3': 'kota-kembang-1946',
      'babak2-4': 'gudang-mesiu', 'babak2-5': 'gudang-mesiu', 'babak2-6': 'kota-kembang-hurung',
    })
    for (const id of ['pasar-malam', 'karaton-pakuan', 'leuweung-sagara', 'gerbang-perbatasan', 'kota-kembang-1946',
      'gudang-mesiu', 'kota-kembang-hurung']) {
      const stage = registry.stage(id)
      expect(stage.unlocked).toBe(true)
      expect(stage.layers.map(l => l.parallax)).toEqual([0, .1, .25, 1, 1.1])
    }
  })
})

describe('Babak II', () => {
  const chapter = adventure.chapter('babak-2')
  const ids = { matchId: 'm', seed: 7 }

  it('follows Nyi Sekar through the six planned nodes', () => {
    expect(chapter).toMatchObject({ heroId: 'sekar', available: true, relic: { id: 'kujang-sekar' } })
    expect(chapter.nodes.map(n => n.kind)).toEqual(['lembur', 'ujian', 'rentetan', 'lembur', 'ujian', 'bos'])
    expect(adventure.node('babak2-6').node.opponents).toEqual(['kapten-vos'])
    expect(adventure.enemy('kapten-vos').possessed).toBeDefined()
    expect(adventure.factCard(adventure.node('babak2-6').node.factCard!).verified).toBe(false)
  })

  it('plays Nyi Sekar as a story-only hero outside the roster, shop and saves', () => {
    expect(registry.fighters.map(f => f.id)).not.toContain('sekar')
    expect(registry.fighter('sekar').storyOnly).toBe(true)
    expect(registry.skinsOf('sekar').map(s => s.id)).toEqual(['sekar:default'])
    expect(registry.skin('sekar:default').storyOnly).toBe(true)
    expect(freshProfile().ownedSkinIds).not.toContain('sekar:default')
    const hero = heroSelection(chapter, freshProfile())
    expect(hero).toEqual({ fighterId: 'sekar', skinId: 'sekar:default', techniqueId: undefined })
    const config: MatchConfig = {
      matchId: 'sekar', mode: 'versus', p1: { fighterId: 'sekar', skinId: 'sekar:default' }, p2: { fighterId: 'kdm', skinId: 'kdm:default' },
      stageId: 'kota-kembang-1946', seed: 3, difficulty: 'normal',
    }
    expect(() => new CombatCore(config, registry)).toThrow(/Invalid fighter selection/)
    expect(() => new CombatCore({ ...config, mode: 'adventure' }, registry)).not.toThrow()
  })

  it('wins the escort by lasting until the clock runs out, but not by being knocked out', () => {
    const { node } = adventure.node('babak2-5')
    const { config, decor } = storyFight(chapter, node, 0, { fighterId: 'sekar', skinId: 'sekar:default' }, ids)
    expect(config).toMatchObject({ bestOf: 1, roundSeconds: 45, difficulty: 'easy', p2: { skinId: 'zeus:serdadu-kompeni' } })
    expect(decor.title).toMatch(/bertahan 45 detik/)
    expect(decor.survived).toBe('BERTAHAN!')
    expect(storyFight(chapter, adventure.node('babak2-2').node, 0, { fighterId: 'sekar', skinId: 'sekar:default' }, ids).decor.survived)
      .toBeUndefined()
    const outlasted: FightRecord = { winner: 2, rounds: [0, 1], reason: 'timeout', stats: stats({ hp: [600, 900] }) }
    const knockedOut: FightRecord = { winner: 2, rounds: [0, 1], reason: 'ko', stats: stats({ hp: [0, 900] }) }
    expect(fightWon(node, outlasted)).toBe(true)
    expect(judge(node, [outlasted], false).record).toEqual({ clear: true, noRetry: true, bonus: true })
    expect(judge(node, [knockedOut], false).cleared).toBe(false)
    expect(fightWon(adventure.node('babak2-2').node, outlasted)).toBe(false)
  })
})

describe('story fights', () => {
  const chapter = adventure.chapter('babak-1')
  const hero = { fighterId: 'prabu', skinId: 'prabu:default' }
  const ids = { matchId: 'm', seed: 7 }

  it('dresses an existing fighter as the enemy and keeps gauntlet health', () => {
    const { node } = adventure.node('babak1-4')
    const { config, decor } = storyFight(chapter, node, 1, hero, ids, 420)
    expect(config).toMatchObject({ mode: 'adventure', bestOf: 1, difficulty: 'normal', startHp: { p1: 420 },
      p2: { fighterId: 'prabu', skinId: 'prabu:prajurit-kala' } })
    expect(decor).toMatchObject({ p2Name: 'Prajurit Kala', title: 'Babak I · Barisan bayangan (2/3)' })
    expect(decor.stageTint).toBeDefined()
    const boss = storyFight(chapter, adventure.node('babak1-5').node, 0, hero, ids)
    expect(boss.config.bestOf).toBe(3)
    expect(boss.config.startHp).toBeUndefined()
    expect(boss.decor.possessed?.text).toMatch(/merasuki/)
  })

  it('plans the lembur walk with its talk scenes', () => {
    const { node, chapter: prologue } = adventure.node('prolog-1')
    const plan = storyPlan(prologue, node, 'kdm:default', ['prolog-open'], true)
    expect(plan.scenes.map(s => s.id)).toEqual(['prolog-open'])
    expect(Object.keys(plan.lembur!.talks).sort()).toEqual(['prolog-ibu', 'prolog-pemuda'])
    expect(storyPlan(prologue, node, 'kdm:default', [], false).lembur).toBeUndefined()
  })
})

describe('core support for story fights', () => {
  const base = (overrides: Partial<MatchConfig> = {}): MatchConfig => ({
    matchId: 'story', mode: 'versus', p1: { fighterId: 'zeus', skinId: 'zeus:default' }, p2: { fighterId: 'kdm', skinId: 'kdm:default' },
    stageId: 'tatar-pasundan', seed: 99, difficulty: 'normal', ...overrides,
  })

  it('starts round one with the carried health and later rounds at full health', () => {
    const core = new CombatCore(base({ startHp: { p1: 400 }, roundSeconds: 1 }), registry)
    expect(core.state.fighters[0].hp).toBe(400)
    for (let i = 0; i < 400 && core.state.round === 1; i++) core.step()
    expect(core.state.round).toBe(2)
    expect(core.state.fighters[0].hp).toBe(core.state.fighters[0].maxHp)
    expect(new CombatCore(base({ startHp: { p1: 99_999 } }), registry).state.fighters[0].hp).toBe(1050)
    expect(() => new CombatCore(base({ startHp: { p1: 0 } }), registry)).toThrow()
    expect(() => new CombatCore(base({ startHp: { p2: 1.5 } }), registry)).toThrow()
  })

  it('counts projectile hits taken for each side', () => {
    const core = new CombatCore(base({ roundSeconds: 3, bestOf: 1 }), registry)
    core.skipIntro(); core.step()
    core.step({ held: 0, shortcut: 'special1' })
    for (let i = 0; i < 600 && !core.state.result; i++) core.step()
    expect(core.state.result?.stats).toMatchObject({ projectileHitsTaken: [0, 1], hitsTaken: [0, 1] })
  })

  it('lets the CPU control the enemy in adventure mode', () => {
    const core = new CombatCore(base({ mode: 'adventure', difficulty: 'hard' }), registry)
    core.skipIntro()
    const started = new Set<number>()
    for (let i = 0; i < 900; i++) for (const e of core.step()) if (e.type === 'moveStart' && e.player !== undefined) started.add(e.player)
    expect(started.has(1)).toBe(true)
    expect(started.has(0)).toBe(false)
  })
})

describe('story progress in the profile', () => {
  class Memory implements StoragePort {
    data = new Map<string, string>()
    getItem(key: string) { return this.data.get(key) ?? null }
    setItem(key: string, value: string) { this.data.set(key, value) }
  }
  const open = () => { const storage = new Memory(); return { storage, repo: new LocalPlayerRepository(() => storage) } }
  const clearRecord = { clear: true, noRetry: true, bonus: true }

  it('reads older saves without story progress', async () => {
    const { storage, repo } = open()
    const older: Partial<ReturnType<typeof freshProfile>> = freshProfile()
    delete older.adventure
    storage.setItem(PROFILE_KEY, JSON.stringify({ ...older, coins: 77 }))
    const { profile } = await repo.load()
    expect(profile.coins).toBe(77)
    expect(profile.adventure).toEqual({ nodes: {}, relics: [], introSeen: false })
  })

  it('settles nodes in order, once per attempt, and pays newly earned flags only', async () => {
    const { repo } = open()
    const start = (await repo.load()).profile.coins
    expect((await repo.settleAdventure('prolog-2', 'run-a', clearRecord)).message).toMatch(/belum terbuka/)
    const walk = await repo.settleAdventure('prolog-1', 'run-b', clearRecord)
    expect(walk.value).toMatchObject({ coinsAwarded: 30, record: { clear: true, noRetry: false, bonus: false } })
    const again = await repo.settleAdventure('prolog-1', 'run-b', clearRecord)
    expect(again.value?.coinsAwarded).toBe(0)
    const fight = await repo.settleAdventure('prolog-2', 'run-c', { clear: true, noRetry: false, bonus: false })
    expect(fight.value).toMatchObject({ coinsAwarded: 100, stars: 1 })
    const better = await repo.settleAdventure('prolog-2', 'run-d', clearRecord)
    expect(better.value).toMatchObject({ coinsAwarded: BONUS_REWARD, stars: 3, previousStars: 1 })
    expect(better.profile.coins).toBe(start + 30 + 100 + BONUS_REWARD)
    expect((await repo.settleAdventure('prolog-2', 'run-e', { clear: false, noRetry: false, bonus: false })).ok).toBe(false)
  })

  it('grants the chapter relic when its last node is cleared', async () => {
    const { repo } = open()
    let n = 0
    for (const id of [...allNodes('prolog'), ...allNodes('babak-1')]) {
      const result = await repo.settleAdventure(id, 'run-' + n++, clearRecord)
      expect(result.ok).toBe(true)
      if (id === 'babak1-5') expect(result.value?.relic?.id).toBe('kujang-pilar')
      else expect(result.value?.relic).toBeUndefined()
    }
    const { profile } = await repo.load()
    expect(profile.adventure.relics).toEqual(['kujang-pilar'])
    expect((await repo.markAdventureIntroSeen()).profile.adventure.introSeen).toBe(true)
  })
})

describe('playtest shortcuts', () => {
  it('stay off without the master switch, whatever else is set', () => {
    const tools = readTestTools({ VITE_TEST_NODE: 'babak1-5', VITE_TEST_UNLOCK_ALL: 'true', VITE_TEST_ENEMY_HP: '1', VITE_TEST_SKIP_SCENES: 'true' })
    expect(tools).toEqual({ enabled: false, startNode: null, unlockAll: false, enemyHp: null, skipScenes: false })
    expect(describeTestTools(tools)).toEqual([])
  })

  it('read a start node, unlock, enemy HP and scene skipping when switched on', () => {
    const tools = readTestTools({ VITE_TEST_TOOLS: 'true', VITE_TEST_NODE: ' babak1-5 ', VITE_TEST_UNLOCK_ALL: '1', VITE_TEST_ENEMY_HP: '1', VITE_TEST_SKIP_SCENES: 'true' })
    expect(tools).toEqual({ enabled: true, startNode: 'babak1-5', unlockAll: true, enemyHp: 1, skipScenes: true })
    expect(describeTestTools(tools)).toEqual(['mulai: babak1-5', 'semua titik terbuka', 'HP musuh 1', 'tanpa adegan'])
  })

  it('ignore an unknown node and an invalid HP', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const tools = readTestTools({ VITE_TEST_TOOLS: 'true', VITE_TEST_NODE: 'babak9-9', VITE_TEST_ENEMY_HP: '0.5' })
    expect(tools.startNode).toBeNull()
    expect(tools.enemyHp).toBeNull()
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })
})
