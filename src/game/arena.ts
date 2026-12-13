import Phaser from 'phaser'
import { registry } from '../content/registry'
import { CombatCore } from '../core'
import { assetUrl, type CompletedMatch, type GameSettings, type MatchConfig, type MatchDecor, type TrainingOptions } from './contracts'
import { ArenaInput } from './input'
import { queueSkinMetadata, queueSkinProjectiles, queueSkinSheets, queueSoundEffects } from './loading'
import { disposeGame, previousGameGone } from './phaserGate'
import { ArenaPresentation, fxKinds } from './presentation'

interface ArenaCallbacks {
  progress(value: number): void
  error(message: string): void
  ready(): void
  result(value: CompletedMatch): void
  pause(): void
  status(text: string): void
}
export interface ArenaHandle {
  input: ArenaInput
  facing(side:'p1'|'p2'): 1|-1
  pause(value: boolean): void
  training(settings: TrainingOptions): void
  reset(): void
  skip(): void
  destroy(): void
}

const pair = (value: readonly [number, number]): [number, number] => [value[0], value[1]]

export async function openArena(parent: HTMLElement, config: MatchConfig, settings: GameSettings, callbacks: ArenaCallbacks,
  signal: AbortSignal, decor?: MatchDecor): Promise<ArenaHandle | null> {
  await previousGameGone()
  if (signal.aborted) return null
  const core = new CombatCore(config, registry)
  let debug = false
  let paused = false
  let failed = false
  let accumulator = 0
  let bgm: Phaser.Sound.BaseSound | undefined
  let game: Phaser.Game
  let disposed = false
  const input = new ArenaInput(settings.bindings, config.mode === 'versus', callbacks.pause, () => core.skipIntro())
  const stage = registry.stage(config.stageId)
  const skins = [...new Set([config.p1.skinId, config.p2.skinId])].map(id => registry.skin(id))
  const fail = (message: string) => {
    if (!failed && !disposed) { failed = true; input.setActive(false); callbacks.error(message) }
  }
  const onError = (file: Phaser.Loader.File) => {
    if (file.type !== 'audio') fail('Aset tidak dapat dimuat: ' + file.key)
  }
  class Boot extends Phaser.Scene {
    constructor() { super('boot') }
    preload() {
      this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError)
      queueSkinMetadata(this.load, skins)
    }
    create() { if (!failed && !disposed) this.scene.start('fight') }
  }
  class Fight extends Phaser.Scene {
    private view?: ArenaPresentation
    private delivered = false
    private summary = ''
    private lastReport = -60
    constructor() { super('fight') }
    preload() {
      this.load.on(Phaser.Loader.Events.PROGRESS, (fraction: number) => { if (!disposed) callbacks.progress(Math.floor(fraction * 100)) })
      this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError)
      for (const layer of stage.layers) this.load.image(layer.file, assetUrl(layer.file))
      for (const skin of skins) {
        const problem = queueSkinSheets(this, skin)
        if (problem) { fail(problem); return }
      }
      queueSkinProjectiles(this.load, skins)
      for (const name of fxKinds) this.load.spritesheet('fx:' + name, assetUrl('effects/' + name + '.png'), { frameWidth: 96, frameHeight: 96 })
      this.load.audio('arena-music', assetUrl(stage.bgm))
      queueSoundEffects(this.load)
    }
    create() {
      if (failed || disposed) return
      this.view = new ArenaPresentation(this, core, config, settings, decor)
      if (this.cache.audio.exists('arena-music')) {
        bgm = this.sound.add('arena-music', { loop: true, volume: settings.mute ? 0 : settings.master * settings.music })
        const play = () => { if (!disposed && !paused && !bgm?.isPlaying) bgm?.play() }
        if (this.sound.locked) this.sound.once(Phaser.Sound.Events.UNLOCKED, play)
        else play()
      }
      callbacks.ready()
      this.view.draw(debug,input.history)
    }
    update(_time: number, delta: number) {
      if (!this.view || disposed || failed || this.delivered) return
      input.pollPads(callbacks.pause)
      if (!paused) {
        const stepMs = 1000 / 60
        accumulator = Math.min(accumulator + Math.min(delta, 100), 5 * stepMs)
        while (accumulator + 1e-8 >= stepMs) {
          accumulator -= stepMs
          const events = core.step(input.read(0), input.read(1))
          for (const event of events) this.view.event(event)
          if (core.state.result) {
            const result = core.state.result
            this.delivered = true
            input.setActive(false)
            const complete: CompletedMatch = { ...result, rounds: pair(result.rounds), roundCount: core.state.round,
              mode: config.mode, p1: config.p1.fighterId, p2: config.p2.fighterId, stats: {
                hitsTaken: pair(result.stats.hitsTaken), projectileHitsTaken: pair(result.stats.projectileHitsTaken),
                perfectBlocks: pair(result.stats.perfectBlocks), fightTicks: result.stats.fightTicks,
                hp: pair(result.stats.hp), maxHp: pair(result.stats.maxHp),
              } }
            queueMicrotask(() => { if (!disposed) callbacks.result(complete) })
            break
          }
        }
      }
      this.view.draw(debug,input.history)
      if (core.state.tick - this.lastReport >= 12 || core.state.tick < this.lastReport) {
        const s = core.state
        this.lastReport = s.tick
        const distance = Math.round(Math.abs(s.fighters[0].x - s.fighters[1].x))
        const phase = { intro:'Bersiap', fight:'Bertarung', roundEnd:'Akhir ronde', matchEnd:'Selesai' }[s.phase]
        const caption = this.view.cutInCaption
        const info = (decor ? decor.title + ' · ' : '') + `Ronde ${s.round} · ${config.mode === 'training' ? 'Latihan' : s.seconds + ' dtk'} · P1 ${s.fighters[0].hp} HP, ${s.fighters[0].meter} tenaga · P2 ${s.fighters[1].hp} HP, ${s.fighters[1].meter} tenaga · ${phase} · Jarak ${distance} px` + (caption ? ' · ' + caption : '')
        const report = config.mode==='training' && input.history ? info+' · Tombol '+input.history : info
        if (report !== this.summary) { this.summary = report; callbacks.status(report) }
      }
    }
  }
  try {
    game = new Phaser.Game({
      type: Phaser.AUTO, parent, width: 640, height: 360, backgroundColor: '#25242a',
      pixelArt: true, roundPixels: true, antialias: false, banner: false,
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      scene: [Boot, Fight], audio: { noAudio: false }, input: { keyboard: false, mouse: false, touch: false, gamepad: false },
      render: { powerPreference: 'low-power' },
      callbacks: { postBoot: g => { g.canvas.setAttribute('role', 'img'); g.canvas.setAttribute('aria-label', 'Arena pertarungan Tatar Pasundan') } },
    })
  } catch (e) { input.destroy(); throw e }
  // Phaser's input manager is disabled because physical controls have one owner.
  // Explicit user activation also unlocks Web Audio on browsers that gate its context.
  const activate = () => {
    if ('context' in game.sound && typeof AudioContext !== 'undefined' && game.sound.context instanceof AudioContext) {
      void game.sound.context.resume().catch(() => {})
    }
    if (game.sound.locked) game.sound.unlock()
  }
  window.addEventListener('keydown', activate, { signal })
  window.addEventListener('pointerdown', activate, { signal })
  return {
    input,
    facing: side=>core.state.fighters[side==='p1'?0:1].facing,
    pause(value) {
      paused = value
      core.setPaused(value)
      core.clearInput()
      input.setActive(!value)
      accumulator = 0
      if (value) { game.sound.stopByKey('whoosh'); bgm?.pause() }
      else if (bgm && !game.sound.locked && !bgm.isPlaying) { if (bgm.isPaused) bgm.resume(); else bgm.play() }
    },
    training(value) { debug = value.debug; core.configureTraining(value) },
    reset() { core.resetTraining(); core.clearInput(); accumulator = 0; input.setActive(!paused) },
    skip() { core.skipIntro() },
    destroy() {
      if (disposed) return
      disposed = true
      input.destroy()
      game.sound.stopAll()
      disposeGame(game)
    },
  }
}
