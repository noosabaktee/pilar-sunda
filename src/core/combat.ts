import type { Move, Stage } from '../content/schemas'
import { Cpu, SeededRandom, type CpuView } from './cpu'
import { hitDamage, splitDamage } from './damage'
import { Actor, clamp, overlaps, quantize, totalFrames } from './fighter'
import { CoreMove, isSpecialMove } from './moves'
import { Rules } from './rules'
import { DummyRecorder } from './training'
import {
  Button as B, NEUTRAL, type CombatContent, type CombatEvent, type EventType, type InputFrame, type MatchConfig,
  type MatchResult, type MatchState, type Player, type ProjectileView, type ReadonlyView, type RecordingStatus,
  type TrainingOptions, cpuControlsP2,
} from './types'

interface Projectile extends ProjectileView {
  speed: number; life: number; move: Move; instance: number; credited: boolean
}
type Outcome = 'hit' | 'block' | 'perfectBlock' | 'counter' | 'throwTech' | 'throwHold'
interface Impact {
  from: Player; move: Move; index: number; instance: number; projectile?: Projectile
  outcome: Outcome
  /** The defender was struck during their own startup (counter-hit). */
  startup: boolean
}

const opponent = (p: Player): Player => p === 0 ? 1 : 0
const PLAYERS = [0, 1] as const
const gainMeter = (a: Actor, amount: number) => { a.meter = Math.min(Rules.meter.max, a.meter + amount) }

/**
 * Authoritative 60 Hz match simulation. Tick order inside step():
 * inputs -> hitstop -> combo bookkeeping -> actions -> movement and pushboxes ->
 * hit detection from one snapshot -> throws -> timers -> resolve hits -> round end.
 */
export class CombatCore {
  private readonly stage: Stage
  private readonly cpu: Cpu
  private readonly cpuView: CpuView
  private readonly recorder = new DummyRecorder()
  private actors: [Actor, Actor]
  private shots: Projectile[] = []
  private readonly current: MatchState
  private events: CombatEvent[] = []
  private serial = 0
  private instance = 0
  private clock = 0
  private timer = 0
  private paused = false
  private lastReason: 'ko' | 'timeout' = 'ko'
  private lastDamageClock = -100
  private training: TrainingOptions = { dummy: 'idle', refillHp: true, refillMeter: true }
  private throwHold: { hit: Impact; until: number } | null = null
  private readonly tally = { hitsTaken: [0, 0], projectileHitsTaken: [0, 0], perfectBlocks: [0, 0] }

  constructor(readonly config: MatchConfig, private readonly content: CombatContent) {
    this.stage = content.stage(config.stageId)
    this.validate()
    this.actors = this.createActors(true)
    this.cpu = new Cpu(this.actors[1].def, this.actors[0].def, config.difficulty, new SeededRandom(config.seed))
    this.cpuView = { player: 1, self: this.actors[1], other: this.actors[0], groundY: this.stage.groundY, projectiles: this.shots }
    this.timer = this.roundTicks()
    const training = config.mode === 'training'
    this.current = {
      tick: 0, phase: training ? 'fight' : 'intro', phaseTicks: training ? 0 : Rules.introTicks, round: 1,
      seconds: training ? Infinity : this.timer / 60, wins: [0, 0], hitstop: 0, fighters: this.actors,
      projectiles: this.shots, result: null,
    }
    if (training) this.refillMeter()
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  get state(): ReadonlyView<MatchState> { return this.current }
  get recording(): RecordingStatus { return this.recorder }
  history(player: Player) { return this.actors[player].input.history }

  clearInput() {
    this.actors.forEach(f => f.input.clear())
    this.cpu.clear()
  }

  setPaused(paused: boolean) {
    if (this.paused === paused) return
    this.paused = paused
    this.clearInput()
  }

  skipIntro() { if (this.current.phase === 'intro') this.current.phaseTicks = 1 }

  configureTraining(options: Partial<TrainingOptions>) {
    if (this.config.mode !== 'training') return
    const previous = this.training.dummy
    this.training = { ...this.training, ...options }
    if (this.training.dummy !== previous) {
      if (this.training.dummy === 'record') this.recorder.start()
      else this.recorder.stop()
      // Only the dummy changes controller; Player 1 keeps their buffer and history.
      this.actors[1].input.clear()
      this.cpu.clear()
    }
    if (options.refillMeter) this.refillMeter()
  }

  resetTraining() {
    if (this.config.mode !== 'training') return
    this.resetActors()
    if (this.training.refillMeter) this.refillMeter()
    this.lastDamageClock = -100
  }

  step(p1: InputFrame = NEUTRAL, p2: InputFrame = NEUTRAL): readonly CombatEvent[] {
    this.events = []
    const s = this.current
    if (this.paused || s.phase === 'matchEnd') return this.events
    s.tick++
    if (s.phase !== 'fight') {
      this.actors.forEach(f => { f.animTick++ })
      this.advanceRoundBreak()
      return this.events
    }
    const [first, second] = this.inputs(p1, p2)
    this.capture(0, first)
    this.capture(1, second)
    if (s.hitstop > 0) {
      s.hitstop--
      return this.events
    }
    this.endFinishedCombos()
    for (const p of PLAYERS) this.act(p)
    this.integrate()
    const impacts = this.contacts()
    this.resolveThrowHold()
    // Advance old timers before writing fresh stun and hit-confirm windows.
    for (const f of this.actors) this.advanceActor(f)
    for (const h of impacts) this.resolve(h)
    this.finishRound()
    this.clock++
    return this.events
  }

  // ---------------------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------------------

  private validate() {
    const { config, content } = this
    const { roundSeconds, bestOf } = config
    const badRound = roundSeconds !== undefined && (!Number.isInteger(roundSeconds) || roundSeconds < 1)
    const badBestOf = bestOf !== undefined && ![1, 3, 5].includes(bestOf)
    const badHp = [config.startHp?.p1, config.startHp?.p2].some(hp => hp !== undefined && (!Number.isInteger(hp) || hp < 1))
    if (!this.stage.unlocked || !Number.isFinite(config.seed) || badRound || badBestOf || badHp) throw new Error('Invalid match settings')
    for (const selection of [config.p1, config.p2]) {
      const fighter = content.fighter(selection.fighterId)
      // Story-only heroes and costumes belong to Adventure chapters.
      const storyOnly = fighter.storyOnly || content.skin(selection.skinId).storyOnly
      if (!fighter.unlocked || content.skin(selection.skinId).fighterId !== selection.fighterId || (storyOnly && config.mode !== 'adventure')) {
        throw new Error('Invalid fighter selection')
      }
    }
  }

  /** `opening` applies the configured starting health, which only round one uses. */
  private createActors(opening: boolean): [Actor, Actor] {
    const create = (p: Player) => {
      const selection = p === 0 ? this.config.p1 : this.config.p2
      const def = this.content.fighterBuild(selection.fighterId, selection.techniqueId)
      const actor = new Actor(def, selection, this.stage.spawn[p], this.stage.groundY, p === 0 ? 1 : -1)
      const hp = opening ? this.config.startHp?.[p === 0 ? 'p1' : 'p2'] : undefined
      if (hp !== undefined) actor.hp = Math.min(actor.maxHp, hp)
      return actor
    }
    return [create(0), create(1)]
  }

  private resetActors() {
    this.actors = this.createActors(false)
    this.current.fighters = this.actors
    this.shots.length = 0
    this.throwHold = null
    this.current.hitstop = 0
    this.clearInput()
  }

  private stats(): MatchResult['stats'] {
    const [a, b] = this.actors, t = this.tally
    return {
      hitsTaken: [t.hitsTaken[0], t.hitsTaken[1]], projectileHitsTaken: [t.projectileHitsTaken[0], t.projectileHitsTaken[1]],
      perfectBlocks: [t.perfectBlocks[0], t.perfectBlocks[1]], fightTicks: this.clock, hp: [a.hp, b.hp], maxHp: [a.maxHp, b.maxHp],
    }
  }

  private roundTicks() { return (this.config.roundSeconds ?? Rules.roundSeconds) * 60 }
  private refillMeter() { this.actors.forEach(f => { f.meter = Rules.meter.max }) }

  private event(type: EventType, details: Partial<Omit<CombatEvent, 'type' | 'id' | 'tick'>> = {}) {
    this.events.push({ type, id: ++this.serial, tick: this.current.tick, ...details })
  }

  // ---------------------------------------------------------------------------
  // Inputs
  // ---------------------------------------------------------------------------

  /** Player 1 is always local; the second side is a person, the CPU or the training dummy. */
  private inputs(p1: InputFrame, p2: InputFrame): [InputFrame, InputFrame] {
    if (cpuControlsP2(this.config.mode)) return [p1, this.cpuInput()]
    if (this.config.mode === 'versus') return [p1, p2]
    const dummy = this.actors[1]
    switch (this.training.dummy) {
      case 'guard': return [p1, { held: B.Guard }]
      case 'jump': return [p1, { held: B.Up, pressed: dummy.y === this.stage.groundY ? B.Up : undefined }]
      case 'cpu': return [p1, this.cpuInput()]
      case 'record':
        this.recorder.record(p1, dummy.facing)
        return [NEUTRAL, p1]
      case 'playback': return [p1, this.recorder.next(dummy.facing)]
      default: return [p1, NEUTRAL]
    }
  }

  private cpuInput() {
    this.cpuView.self = this.actors[1]
    this.cpuView.other = this.actors[0]
    return this.cpu.input(this.cpuView)
  }

  private capture(p: Player, frame: InputFrame) {
    const f = this.actors[p], other = this.actors[opponent(p)]
    if (!f.move && f.y === this.stage.groundY && !f.busy && other.x !== f.x) f.facing = other.x > f.x ? 1 : -1
    f.input.capture(frame, f.facing, this.current.tick, this.clock, f.def, f.y < this.stage.groundY)
  }

  // ---------------------------------------------------------------------------
  // Rounds
  // ---------------------------------------------------------------------------

  private advanceRoundBreak() {
    const s = this.current
    if (s.phase === 'intro' && s.phaseTicks === Rules.introTicks) this.event('roundStart', { sfx: 'countdown', text: 'RONDE ' + s.round })
    if (--s.phaseTicks > 0) return
    if (s.phase === 'intro') {
      s.phase = 'fight'
      this.clearInput()
      this.event('fightStart', { sfx: 'fight_start', text: 'TARUNG!' })
      return
    }
    const needed = Math.ceil((this.config.bestOf ?? Rules.defaultBestOf) / 2)
    if (s.wins.some(w => w >= needed) || s.round >= Rules.maxRounds) {
      const winner = s.wins[0] === s.wins[1] ? 'draw' : s.wins[0] > s.wins[1] ? 1 : 2
      const result: MatchResult = { matchId: this.config.matchId, winner, rounds: [...s.wins], reason: this.lastReason, stats: this.stats() }
      s.phase = 'matchEnd'
      s.result = result
      this.event('matchEnd')
    } else {
      this.resetActors()
      s.round++
      s.phase = 'intro'
      s.phaseTicks = Rules.introTicks
      this.timer = this.roundTicks()
      s.seconds = this.timer / 60
    }
  }

  private finishRound() {
    const s = this.current, [a, b] = this.actors
    if (this.config.mode === 'training') {
      // A KO always restores practice, even when automatic healing is off.
      if (this.clock - this.lastDamageClock >= Rules.trainingRefillDelay && !a.busy && !b.busy) {
        for (const f of this.actors) if (this.training.refillHp || f.hp === 0) f.hp = f.maxHp
      }
      if (this.training.refillMeter) for (const f of this.actors) if (!f.move) f.meter = Rules.meter.max
      return
    }
    s.seconds = Math.ceil(--this.timer / 60)
    if (this.timer > 0 && a.hp > 0 && b.hp > 0) return
    this.lastReason = !a.hp || !b.hp ? 'ko' : 'timeout'
    // Compare health fractions without division.
    const difference = a.hp * b.maxHp - b.hp * a.maxHp
    if (difference) s.wins[difference > 0 ? 0 : 1]++
    for (const p of PLAYERS) {
      const f = this.actors[p]
      f.stopMove()
      const won = difference !== 0 && (difference > 0) === (p === 0)
      f.setAnimation(won ? 'victory' : 'defeat', 0)
    }
    this.shots.length = 0
    this.throwHold = null
    s.hitstop = 0
    s.phase = 'roundEnd'
    s.phaseTicks = Rules.roundEndTicks
    if (this.lastReason === 'ko') this.event('ko', { sfx: 'ko', text: 'K.O.!' })
    const text = difference === 0 ? 'SERI' : this.lastReason === 'timeout' ? 'WAKTU HABIS' : 'K.O.!'
    this.event('roundEnd', { player: difference === 0 ? undefined : difference > 0 ? 0 : 1, text })
  }

  // ---------------------------------------------------------------------------
  // Actions and movement
  // ---------------------------------------------------------------------------

  private endFinishedCombos() {
    for (const p of PLAYERS) {
      const a = this.actors[p], d = this.actors[opponent(p)]
      if (a.comboHits && !d.stun && !d.down && !d.launched) {
        this.event('comboEnd', { player: p, damage: a.comboDamage, hits: a.comboHits })
        a.comboHits = a.comboDamage = 0
      }
    }
  }

  private act(p: Player) {
    const f = this.actors[p], other = this.actors[opponent(p)]
    f.guarded = false
    if (f.busy || f.launched) return
    const grounded = f.y === this.stage.groundY
    this.tryStartMove(p, f, other.x, grounded)
    if (f.move) {
      this.continueMove(p, f, grounded)
      return
    }
    if (!grounded) {
      f.setAnimation('jump')
      return
    }
    this.moveOnGround(p, f)
  }

  private tryStartMove(p: Player, f: Actor, otherX: number, grounded: boolean) {
    const command = f.input.command(this.clock)
    const next = command ? f.moves.get(command) : undefined
    if (!next) return
    const cancel = !!f.move?.cancel.includes(next.id) && this.clock - f.confirmedAt <= Rules.cancelWindow
    const rightPlace = grounded ? next.id !== CoreMove.air : next.id === CoreMove.air
    if ((f.move && !cancel) || f.meter < next.meterCost || !rightPlace) return
    f.startMove(next, otherX, ++this.instance)
    f.input.consume()
    this.event('moveStart', {
      player: p, moveId: next.id, sfx: next.cinematic ? undefined : 'whoosh', text: next.cinematic ? undefined : next.dialog,
    })
  }

  private continueMove(p: Player, f: Actor, grounded: boolean) {
    const m = f.move!
    if (grounded) f.vx = 0
    if (m.forward && f.moveTick < m.startup) f.vx = m.forward * f.facing / Math.max(1, m.startup)
    if (f.moveTick !== m.startup) return
    if (m.buff) {
      f.buffTicks = m.buff.duration
      f.buffMultiplier = m.buff.damageMultiplier
      this.event('buff', { player: p, moveId: m.id, fx: m.fx })
    }
    if (m.projectile && this.shots.length < Rules.maxProjectiles) {
      const q = m.projectile
      const x = f.x + (f.facing === 1 ? Rules.projectileSpawnOffset : -Rules.projectileSpawnOffset - q.width)
      this.shots.push({
        owner: p, direction: f.facing, x, y: f.y - Rules.projectileHeight, width: q.width, height: q.height, speed: q.speed * f.facing,
        life: q.life, move: m, instance: f.instance, credited: false,
      })
      this.event('projectileSpawn', { player: p, moveId: m.id, sfx: m.sfx, fx: m.fx })
    }
  }

  private moveOnGround(p: Player, f: Actor) {
    const held = f.input.held
    f.crouched = !!(held & B.Down)
    f.guarded = !!(held & B.Guard)
    const direction = Number(!!(held & B.Right)) - Number(!!(held & B.Left))
    const forward = direction === f.facing
    if (this.clock === f.input.dashAt && forward) f.dashTicks = Rules.dashTicks
    const speed = f.dashTicks && forward ? f.def.dash : forward ? f.def.walk : f.def.backwalk
    f.vx = f.crouched || f.guarded ? 0 : direction * speed
    if ((f.input.pressed & B.Up) && !f.guarded) {
      f.vy = f.def.jumpVelocity
      f.crouched = false
      f.setAnimation('jump', 0)
      this.event('jump', { player: p, sfx: 'jump' })
      return
    }
    const animation = f.guarded ? 'block' : f.crouched ? 'crouch' : !direction ? 'idle' : !forward ? 'backwalk' : f.dashTicks ? 'dash' : 'walk'
    f.setAnimation(animation)
  }

  private integrate() {
    const floor = this.stage.groundY, [left, right] = this.stage.bounds
    for (const p of PLAYERS) {
      const f = this.actors[p], airborne = f.y < floor
      f.x = quantize(clamp(f.x + f.vx, left, right))
      if (airborne || f.vy) {
        f.y = quantize(Math.min(floor, f.y + f.vy))
        f.vy = f.y === floor ? 0 : quantize(f.vy + f.def.gravity)
        if (airborne && f.y === floor) {
          f.juggle = 0
          f.launched = false
          this.event('land', { player: p, sfx: 'land' })
        }
      }
      if (f.busy) f.vx = quantize(f.vx * Rules.stunFriction)
      f.geometry()
    }
    this.separatePushboxes(left, right)
  }

  private separatePushboxes(left: number, right: number) {
    const [a, b] = this.actors
    if (!overlaps(a.pushbox, b.pushbox)) return
    const [l, r] = a.x <= b.x ? [a, b] : [b, a]
    const gap = l.pushbox.x + l.pushbox.width - r.pushbox.x
    const shiftL = Math.min(gap / 2, l.x - left)
    const shiftR = Math.min(gap - shiftL, right - r.x)
    l.x = quantize(Math.max(left, l.x - (gap - shiftR)))
    r.x = quantize(r.x + shiftR)
    l.geometry()
    r.geometry()
  }

  // ---------------------------------------------------------------------------
  // Hit detection
  // ---------------------------------------------------------------------------

  private contacts(): Impact[] {
    const out: Impact[] = []
    for (const p of PLAYERS) {
      const f = this.actors[p], m = f.move, index = f.hitIndex()
      if (!m || index < 0 || m.level === 'counter') continue
      const h = this.evaluate(p, m, index, f.instance)
      if (h) {
        f.usedHits |= 1 << index
        out.push(h)
      }
    }
    const [left, right] = this.stage.bounds
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const q = this.shots[i]
      q.x = quantize(q.x + q.speed)
      q.life--
      const h = this.evaluate(q.owner, q.move, 0, q.instance, q)
      if (h) out.push(h)
      const offstage = q.x + q.width < left - Rules.projectileMargin || q.x > right + Rules.projectileMargin
      if (h || q.life <= 0 || offstage) this.shots.splice(i, 1)
    }
    return out
  }

  private evaluate(from: Player, m: Move, index: number, instance: number, q?: Projectile): Impact | null {
    const a = this.actors[from], d = this.actors[opponent(from)]
    if (d.down || d.getup || this.throwHold) return null
    const strike = q ?? a.hitbox
    if (!strike || !overlaps(strike, d.hurtbox)) return null
    const h: Impact = { from, move: m, index, instance, outcome: 'hit', startup: !!d.move && d.moveTick < d.move.startup, projectile: q }
    const grounded = d.y === this.stage.groundY
    if (m.level === 'throw') {
      const outOfReach = Math.abs(a.x - d.x) > m.reach
      if (!grounded || a.y !== this.stage.groundY || outOfReach || d.stun || d.immunity || d.blockstun) return null
      h.outcome = this.clock - d.input.throwAt <= Rules.throwTechWindow ? 'throwTech' : 'throwHold'
    } else if (d.move?.level === 'counter' && d.hitbox && !q && m.level !== 'targeted' && overlaps(d.hitbox, a.hurtbox)) {
      h.outcome = 'counter'
    } else if (!d.move && !d.stun && grounded && this.guards(d.input.held, m)) {
      const fresh = this.clock - d.input.guardAt < Rules.perfectGuardWindow
      h.outcome = fresh && !d.perfectCooldown ? 'perfectBlock' : 'block'
    }
    return h
  }

  /** Guard blocks mids either way; lows need a crouching guard, overheads a standing one. */
  private guards(held: number, m: Move) {
    if (!(held & B.Guard)) return false
    const crouching = !!(held & B.Down)
    return (m.level !== 'low' || crouching) && (m.level !== 'overhead' || !crouching)
  }

  private resolveThrowHold() {
    if (!this.throwHold) return
    const { hit, until } = this.throwHold
    if (this.actors[opponent(hit.from)].input.throwAt >= until - Rules.throwHoldTicks) {
      this.resolve({ ...hit, outcome: 'throwTech' })
    } else if (this.clock >= until) {
      this.throwHold = null
      this.resolve(hit)
    }
  }

  // ---------------------------------------------------------------------------
  // Hit resolution
  // ---------------------------------------------------------------------------

  private resolve(hit: Impact) {
    switch (hit.outcome) {
      case 'throwTech': return this.resolveThrowTech(hit)
      case 'throwHold': return this.holdThrow(hit)
      case 'counter': return this.resolveCounter(hit)
      default: break
    }
    this.creditMeter(hit)
    if (hit.outcome === 'hit') this.resolveHit(hit)
    else this.resolveBlock(hit)
    this.lastDamageClock = this.clock
    this.current.hitstop = Math.max(this.current.hitstop, hit.move.hitstop)
  }

  private resolveThrowTech(hit: Impact) {
    const victim = opponent(hit.from), a = this.actors[hit.from], d = this.actors[victim]
    this.throwHold = null
    a.stopMove()
    d.stopMove()
    a.stun = d.stun = Rules.throwTechStun
    a.immunity = d.immunity = Rules.throwTechImmunity
    a.vx = -Rules.throwTechPush * a.facing
    d.vx = -Rules.throwTechPush * d.facing
    this.event('throwTech', { player: victim, sfx: 'perfect_block', text: 'LEPAS!' })
  }

  /** A connected throw waits a few ticks so the defender can still tech it. */
  private holdThrow(hit: Impact) {
    const d = this.actors[opponent(hit.from)]
    this.throwHold = { hit: { ...hit, outcome: 'hit' }, until: this.clock + Rules.throwHoldTicks }
    d.stun = Rules.throwHoldStun
    d.stopMove()
    d.vx = 0
  }

  private resolveCounter(hit: Impact) {
    const victim = opponent(hit.from), d = this.actors[victim], counter = d.move
    if (!counter) return
    d.usedHits = 1
    this.event('counter', { player: victim, moveId: counter.id, text: 'BALAS!' })
    this.resolve({ from: victim, instance: d.instance, move: counter, index: 0, outcome: 'hit', startup: false })
  }

  /** Meter is credited once per move instance (or projectile), not once per hit index. */
  private creditMeter(hit: Impact) {
    const a = this.actors[hit.from], d = this.actors[opponent(hit.from)], m = hit.move
    const source = hit.projectile ?? a
    if (source.credited) return
    source.credited = true
    if (a.instance === hit.instance) a.credited = true
    if (hit.outcome !== 'hit') {
      gainMeter(a, Rules.meter.blockedAttacker)
      gainMeter(d, Rules.meter.blockedDefender)
      return
    }
    if (!m.cinematic) gainMeter(a, isSpecialMove(m.id) ? Rules.meter.specialHit : Rules.meter.normalHit)
    gainMeter(d, Rules.meter.damaged)
  }

  private resolveBlock(hit: Impact) {
    const p = hit.from, a = this.actors[p], d = this.actors[opponent(p)], m = hit.move
    const perfect = hit.outcome === 'perfectBlock'
    const chip = perfect ? 0 : splitDamage(m.chip, hit.index, m.hitOffsets.length)
    // Chip damage never knocks out.
    const damage = Math.min(Math.max(0, d.hp - 1), chip)
    d.hp -= damage
    d.blockstun = Math.max(1, m.blockstun - (perfect ? Rules.perfectGuardStunReduction : 0))
    d.vx = Rules.blockPush * a.facing
    d.setAnimation('block', 0)
    if (perfect) {
      d.perfectCooldown = Rules.perfectGuardCooldown
      this.tally.perfectBlocks[opponent(p)]++
    }
    this.event(perfect ? 'perfectBlock' : 'block', {
      player: p, moveId: m.id, damage, fx: 'guard', sfx: perfect ? 'perfect_block' : 'block',
      advantage: d.blockstun - a.remainingMoveTicks(hit.instance),
    })
  }

  private resolveHit(hit: Impact) {
    const p = hit.from, a = this.actors[p], d = this.actors[opponent(p)], m = hit.move
    const hits = m.hitOffsets.length
    const lastIndex = hit.index === hits - 1
    a.comboHits++
    const base = splitDamage(m.damage, hit.index, hits)
    const damage = hitDamage(base, a.comboHits, hit.startup, a.buffTicks ? a.buffMultiplier : 1)
    d.hp = Math.max(0, d.hp - damage)
    a.comboDamage += damage
    this.tally.hitsTaken[opponent(p)]++
    if (hit.projectile) this.tally.projectileHitsTaken[opponent(p)]++
    const alreadyAirborne = d.y < this.stage.groundY
    d.stopMove()
    d.blockstun = 0
    d.stun = m.hitstun
    d.vx = a.facing * (hits > 1 ? Rules.hitPushMulti : Rules.hitPushSingle)
    d.crouched = false
    d.dashTicks = 0
    d.setAnimation('hit', 0)
    if (m.launch) {
      d.vy = -Math.sqrt(2 * d.def.gravity * m.launch)
      d.launched = true
    }
    if (alreadyAirborne && d.lastAirInstance !== hit.instance) {
      d.juggle++
      d.lastAirInstance = hit.instance
    }
    if ((m.knockdown && lastIndex) || d.juggle >= Rules.juggleLimit) {
      d.down = Rules.knockdownTicks
      d.stun = 0
      d.setAnimation('knockdown', 0, Rules.knockdownTicks)
    }
    if (lastIndex && a.instance === hit.instance && a.move === m) a.confirmedAt = this.clock
    const defenderBusy = d.down ? d.down + Rules.getupTicks : d.stun
    this.event('hit', {
      player: p, moveId: m.id, damage, hits: a.comboHits, sfx: m.sfx ?? 'heavy_hit', fx: m.fx,
      advantage: defenderBusy - a.remainingMoveTicks(hit.instance),
    })
    if (m.cinematic && !a.cinematicConfirmed) {
      a.cinematicConfirmed = true
      this.current.hitstop = Math.max(this.current.hitstop, Rules.superFreeze)
      this.event('superConfirmed', { player: p, moveId: m.id, text: m.dialog, sfx: m.sfx, fx: m.fx })
    }
  }

  // ---------------------------------------------------------------------------
  // Timers
  // ---------------------------------------------------------------------------

  private advanceActor(f: Actor) {
    f.animTick++
    if (f.stun && --f.stun === 0) f.immunity = Rules.hitstunImmunity
    if (f.blockstun) f.blockstun--
    if (f.perfectCooldown) f.perfectCooldown--
    if (f.immunity) f.immunity--
    if (f.dashTicks) f.dashTicks--
    if (f.buffTicks && --f.buffTicks === 0) f.buffMultiplier = 1
    if (f.getup) {
      if (--f.getup === 0) f.immunity = Rules.wakeupImmunity
    } else if (f.down && (f.down > 1 || f.y === this.stage.groundY) && --f.down === 0) {
      f.getup = Rules.getupTicks
      f.setAnimation('getup', 0, Rules.getupTicks)
    }
    if (f.move) {
      if (++f.moveTick >= totalFrames(f.move)) f.stopMove()
      else f.animTick = f.moveTick
    }
  }
}
