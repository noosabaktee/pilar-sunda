import { describe, expect, it } from 'vitest'
import { buildRegistry, registry } from '../src/content/registry'
import {
  Button as B, CombatCore, Cpu, RECORDING_CAPACITY, SeededRandom, frameSummary,
  type CombatEvent, type CpuView, type Difficulty, type InputFrame, type MatchConfig,
} from '../src/core'
import { MoveBook } from '../src/core/cpu/moveBook'
import { DummyRecorder } from '../src/core/training'
import { downsampleBox } from '../src/game/pixels'
import fighters from '../content/fighters.json'
import stages from '../content/stages.json'
import skins from '../content/skins.json'
import combos from '../content/combos.json'
import techniques from '../content/techniques.json'
import manifest from '../ASSET_MANIFEST.json'

const NEUTRAL_FRAME: InputFrame = { held: 0 }

function matchConfig(p1: string, p2: string, mode: MatchConfig['mode'], extra: Partial<MatchConfig> = {}): MatchConfig {
  return {
    matchId: 'systems', mode, stageId: 'tatar-pasundan', seed: 4242, difficulty: 'normal',
    p1: { fighterId: p1, skinId: p1 + ':default' }, p2: { fighterId: p2, skinId: p2 + ':default' }, ...extra,
  }
}

function started(config: MatchConfig) {
  const core = new CombatCore(config, registry)
  core.skipIntro()
  core.step()
  return core
}

function run(core: CombatCore, ticks: number, p1: InputFrame = NEUTRAL_FRAME, p2: InputFrame = NEUTRAL_FRAME) {
  const events: CombatEvent[] = []
  for (let i = 0; i < ticks; i++) events.push(...core.step(p1, p2))
  return events
}

/** Walks Player 1 into the opponent and returns once they touch. */
function closeIn(core: CombatCore) {
  run(core, 130, { held: B.Right })
  core.step()
}

const motion214H: InputFrame[] = [{ held: B.Down }, { held: B.Down | B.Left }, { held: B.Left, pressed: B.Heavy }]

describe('move contract validation', () => {
  const raw = { fighters, skins, stages, combos, techniques }
  const withMove = (change: (moves: typeof fighters[number]['moves']) => void) => {
    const edited = structuredClone(fighters)
    change(edited[0].moves)
    return () => buildRegistry({ ...raw, fighters: edited }, manifest.files)
  }

  it('accepts the shipped content', () => {
    expect(() => buildRegistry(raw, manifest.files)).not.toThrow()
  })
  it('rejects a reused command', () => {
    expect(withMove(moves => { moves[7].input = moves[6].input })).toThrow(/reuses command/)
  })
  it('rejects a core move on a non-standard command', () => {
    expect(withMove(moves => { moves[0].input = 'M+H' })).toThrow(/light must use command L/)
  })
  it('rejects an unknown move slot', () => {
    expect(withMove(moves => { moves[6].id = 'fireball' })).toThrow(/core move or special1..special5/)
  })
  it('rejects a special on the reserved technique command', () => {
    expect(withMove(moves => { moves[6].input = '214+H' })).toThrow(/motion command other than 214\+H/)
  })
  it('rejects a fighter without every core move', () => {
    expect(withMove(moves => { moves.splice(5, 1) })).toThrow(/missing core move throw/)
  })
})

describe('frame data', () => {
  it('summarises startup, active and recovery for every move', () => {
    for (const fighter of registry.fighters) for (const move of fighter.moves) {
      const summary = frameSummary(move)
      expect([summary.startup, summary.active, summary.recovery]).toEqual([move.startup, move.active, move.recovery])
      if (move.level === 'projectile' || move.level === 'buff' || move.level === 'throw') expect(summary.onBlock).toBeUndefined()
    }
  })

  it('reports the same block advantage as the frame summary, and it matches who acts first', () => {
    const core = started(matchConfig('kdm', 'zeus', 'training'))
    closeIn(core)
    core.configureTraining({ dummy: 'guard' })
    run(core, 5)
    const light = registry.fighter('kdm').moves.find(m => m.id === 'light')!
    const events = run(core, 1, { held: 0, pressed: B.Light }).concat(run(core, light.startup + 1))
    const block = events.find(e => e.type === 'block' || e.type === 'perfectBlock')
    expect(block?.type).toBe('block')
    expect(block?.advantage).toBe(frameSummary(light).onBlock)

    // Count the ticks until each side can act again; the difference is the advantage.
    core.configureTraining({ dummy: 'idle' })
    let attackerFree = -1, defenderFree = -1
    for (let t = 0; t < 60 && (attackerFree < 0 || defenderFree < 0); t++) {
      const [a, d] = core.state.fighters
      if (attackerFree < 0 && a.moveId === null) attackerFree = t
      if (defenderFree < 0 && !d.busy) defenderFree = t
      core.step()
    }
    expect(defenderFree - attackerFree).toBe(block?.advantage)
  })
})

describe('shop techniques', () => {
  it('copies the technique meter cost onto the built move', () => {
    for (const t of registry.techniques) {
      const move = registry.fighterBuild(t.fighterId, t.id).moves.find(m => m.id === 'special6')!
      expect(move.meterCost).toBe(t.meterCost)
      expect(move.hitstop).toBe(t.hitstop)
      expect(t.kind === 'kombo' ? t.meterCost : 0).toBe(t.meterCost)
    }
  })

  it('refuses a kombo technique without enough meter', () => {
    const p1 = { fighterId: 'kdm', skinId: 'kdm:default', techniqueId: 'kdm:tri-maung' }
    const core = started(matchConfig('kdm', 'zeus', 'versus', { p1 }))
    closeIn(core)
    expect(core.state.fighters[0].meter).toBeLessThan(30)
    const events = motion214H.flatMap(frame => core.step(frame))
    expect(events.some(e => e.type === 'moveStart' && e.moveId === 'special6')).toBe(false)
  })
})

describe('training recorder', () => {
  it('stores input relative to facing and mirrors it on playback', () => {
    const recorder = new DummyRecorder()
    recorder.start()
    recorder.record({ held: B.Left | B.Light }, -1)
    recorder.record({ held: B.Left }, -1)
    recorder.stop()
    expect(recorder.ticks).toBe(2)
    expect(recorder.next(-1)).toEqual({ held: B.Left | B.Light, pressed: B.Left | B.Light, shortcut: undefined })
    expect(recorder.next(1)).toEqual({ held: B.Right, pressed: 0, shortcut: undefined })
    expect(recorder.next(-1).held).toBe(B.Left | B.Light)
  })

  it('stops storing at capacity', () => {
    const recorder = new DummyRecorder()
    recorder.start()
    for (let i = 0; i < RECORDING_CAPACITY + 50; i++) recorder.record({ held: i % 2 ? B.Right : 0 }, 1)
    expect(recorder.ticks).toBe(RECORDING_CAPACITY)
  })

  it('lets Player 1 drive the dummy while recording, then replays it', () => {
    const core = started(matchConfig('kdm', 'zeus', 'training'))
    core.configureTraining({ dummy: 'record' })
    const [p1Start, dummyStart] = [core.state.fighters[0].x, core.state.fighters[1].x]
    run(core, 30, { held: B.Left })
    expect(core.state.fighters[0].x).toBe(p1Start)
    expect(core.state.fighters[1].x).toBeLessThan(dummyStart)
    expect(core.recording).toMatchObject({ recording: true, ticks: 30 })

    core.configureTraining({ dummy: 'playback' })
    expect(core.recording.recording).toBe(false)
    const before = core.state.fighters[1].x
    run(core, 30)
    expect(core.state.fighters[1].x).toBeLessThan(before)
  })

  it('can hand the dummy to the CPU', () => {
    const core = started(matchConfig('zeus', 'kdm', 'training'))
    core.configureTraining({ dummy: 'cpu' })
    const events = run(core, 600)
    expect(events.some(e => e.type === 'moveStart' && e.player === 1)).toBe(true)
  })
})

describe('CPU opponent', () => {
  /** Runs a whole match: the built-in CPU (Player 2) against an outside CPU driving Player 1. */
  function duel(internal: Difficulty, external: Difficulty, seed: number, p1: string, p2: string) {
    const core = new CombatCore(matchConfig(p1, p2, 'quick', { seed, difficulty: internal }), registry)
    const state = core.state
    const outside = new Cpu(registry.fighter(p1), registry.fighter(p2), external, new SeededRandom(seed * 7 + 3))
    const view: CpuView = { player: 0, self: state.fighters[0], other: state.fighters[1], groundY: 282, projectiles: state.projectiles }
    const used = new Set<string>()
    let round = 1
    for (let i = 0; i < 40000 && !state.result; i++) {
      if (state.round !== round) { round = state.round; outside.clear() }
      view.self = state.fighters[0]
      view.other = state.fighters[1]
      const frame = state.phase === 'fight' ? outside.input(view) : NEUTRAL_FRAME
      for (const e of core.step(frame)) if (e.type === 'moveStart' && e.player === 1 && e.moveId) used.add(e.moveId)
    }
    return { winner: state.result?.winner, used }
  }

  const pairs = [['kdm', 'zeus'], ['zeus', 'prabu'], ['prabu', 'kdm'], ['zeus', 'kdm']] as const

  it('hard beats easy across fighters and seeds', () => {
    const wins = pairs.filter(([a, b], i) => duel('hard', 'easy', i + 1, a, b).winner === 2).length
    expect(wins).toBeGreaterThanOrEqual(3)
  })

  it('is deterministic for a seed and mixes tactics', () => {
    const first = duel('hard', 'normal', 5, 'kdm', 'zeus')
    const again = duel('hard', 'normal', 5, 'kdm', 'zeus')
    expect(again.winner).toBe(first.winner)
    expect([...again.used]).toEqual([...first.used])
    expect(first.used.size).toBeGreaterThanOrEqual(5)
  })

  it('classifies moves by their data', () => {
    for (const fighter of registry.fighters) {
      const book = new MoveBook(fighter)
      expect(book.antiAir.launch || book.antiAir.id === 'heavy').toBeTruthy()
      if (book.comboEnder) expect(book.medium.cancel).toContain(book.comboEnder.id)
      expect(book.strikes.every(m => m.meterCost === 0)).toBe(true)
      expect(book.range(book.light)).toBe(book.light.reach + book.light.forward + 18)
      expect(book.bestPunish(0, 0, 100)).toBeUndefined()
      const punish = book.bestPunish(10, 60, 0)
      expect(punish && punish.meterCost).toBe(0)
    }
  })
})

describe('HUD pixel downsampling', () => {
  it('averages each block with alpha weighting and keeps alpha binary', () => {
    const red = [255, 0, 0, 255], blue = [0, 0, 255, 255], clear = [0, 255, 0, 0]
    // 4x2 source -> 2x1: an all-opaque red/blue block and a mostly transparent block.
    const source = new Uint8ClampedArray([...red, ...blue, ...red, ...clear, ...red, ...blue, ...clear, ...clear])
    const out = downsampleBox(source, 4, 2)
    expect([...out]).toEqual([128, 0, 128, 255, 0, 0, 0, 0])
  })
})
