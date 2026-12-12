import Phaser from 'phaser'
import { LemburWalk } from '../../adventure/lembur'
import { SceneRunner, type Director } from '../../adventure/scene'
import { HERO_SKIN, type Lembur, type Step, type StoryScene, type Tone } from '../../content/adventure'
import { registry } from '../../content/registry'
import { defaultBindings } from '../bindings'
import { assetUrl, type GameSettings } from '../contracts'
import { queueSkinMetadata, queueSkinSheets, queueSoundEffects } from '../loading'
import { disposeGame, previousGameGone } from '../phaserGate'
import { REVEAL_MAX_MS, REVEAL_MS_PER_CHAR, type DialogueLine } from './dialogue'
import { StoryStage } from './storyStage'

/** What one story screen plays: cutscenes in order, then optionally a lembur walk. */
export interface StoryPlan {
  stageId: string
  heroSkinId: string
  scenes: readonly StoryScene[]
  lembur?: { walk: Lembur; tone: Tone; talks: Readonly<Record<string, StoryScene>> }
}
export type StoryMode = 'loading' | 'scene' | 'walk'
export interface StoryCallbacks {
  progress(value: number): void
  error(message: string): void
  mode(mode: StoryMode): void
  /** A dialogue line to show, `revealed` once the player hurried it, or null to hide it. */
  line(line: (DialogueLine & { revealed: boolean }) | null): void
  /** A hint for the walk: who can be talked to, or what is still needed before leaving. */
  prompt(text: string | null): void
  /**
   * A `music` step or a lembur walk's track. The host owns music, so it
   * outlives this screen. `skipped` replays a skipped scene's cues so its
   * final mood still applies; one-shot cues should then stay silent.
   */
  music(track: string, skipped: boolean): void
  complete(): void
}
export interface StoryHandle {
  /** Continue: reveal the line, next line, or talk to the person nearby. */
  confirm(): void
  /** Touch walking: -1, 0 or 1. */
  steer(direction: -1 | 0 | 1): void
  /** Skips the current cutscene. Walking cannot be skipped. */
  skip(): void
  destroy(): void
}

const HERO = 'hero'
const npcActor = (id: string) => 'npc:' + id
/** How far apart the hero and the person stand while talking. */
const TALK_DISTANCE = 64

function skinsOf(plan: StoryPlan): string[] {
  const ids = new Set([plan.heroSkinId])
  const scenes = [...plan.scenes, ...Object.values(plan.lembur?.talks ?? {})]
  for (const scene of scenes) {
    for (const step of scene.steps) if (step.do === 'actor' && step.skinId !== HERO_SKIN) ids.add(step.skinId)
  }
  for (const npc of plan.lembur?.walk.npcs ?? []) ids.add(npc.skinId)
  return [...ids]
}

/** Keys: walk with the Player 1 directions or arrows; continue with Light, Enter, Space or E; Escape skips. */
function storyKeys(bindings: Record<string, string>) {
  const keys = { ...defaultBindings, ...bindings }
  return {
    left: new Set([keys['p1.left'], 'ArrowLeft']),
    right: new Set([keys['p1.right'], 'ArrowRight']),
    confirm: new Set([keys['p1.light'], 'Enter', 'Space', 'KeyE', 'NumpadEnter']),
  }
}

export async function openStory(parent: HTMLElement, plan: StoryPlan, settings: GameSettings, callbacks: StoryCallbacks,
  signal: AbortSignal): Promise<StoryHandle | null> {
  await previousGameGone()
  if (signal.aborted) return null
  const stage = registry.stage(plan.stageId)
  const skins = skinsOf(plan).map(id => registry.skin(id))
  let disposed = false
  let failed = false
  let director: StoryStage | undefined
  let runner: SceneRunner | null = null
  let playing: readonly Step[] = []
  let walk: LemburWalk | null = null
  let talking: string | null = null
  const queue = [...plan.scenes]
  let line: (DialogueLine & { shownAt: number; revealed: boolean }) | null = null
  let clock = 0
  let held = { left: false, right: false }
  let steering: -1 | 0 | 1 = 0
  let prompt: string | null = null
  let finished = false

  const fail = (message: string) => {
    if (!failed && !disposed) { failed = true; callbacks.error(message) }
  }
  const setPrompt = (text: string | null) => {
    if (text !== prompt) { prompt = text; callbacks.prompt(text) }
  }
  const showLine = (next: DialogueLine) => {
    line = { ...next, shownAt: clock, revealed: settings.reducedMotion }
    callbacks.line({ ...next, revealed: line.revealed })
  }
  const hideLine = () => { if (line) { line = null; callbacks.line(null) } }
  const finish = () => {
    if (finished || disposed) return
    finished = true
    hideLine()
    setPrompt(null)
    queueMicrotask(() => { if (!disposed) callbacks.complete() })
  }

  /** Starts the next queued cutscene, then the walk, then completes. */
  const advanceQueue = () => {
    if (!director) return
    const next = queue.shift()
    if (next) {
      director.reset(next.tone)
      playing = next.steps
      runner = new SceneRunner(next.steps, directing)
      callbacks.mode('scene')
      return
    }
    runner = null
    if (plan.lembur && !walk) return startWalk(plan.lembur)
    finish()
  }

  const startWalk = (lembur: NonNullable<StoryPlan['lembur']>) => {
    if (!director) return
    director.reset(lembur.tone)
    walk = new LemburWalk(lembur.walk)
    if (lembur.walk.music) callbacks.music(lembur.walk.music, false)
    for (const npc of lembur.walk.npcs) {
      director.place(npcActor(npc.id), npc.skinId, npc.x, npc.facing, { tint: npc.tint })
      director.mark(npcActor(npc.id), npc.required ? 'required' : 'optional')
    }
    director.place(HERO, HERO_SKIN, walk.x, 1)
    director.showExit(lembur.walk.exit, false)
    callbacks.mode('walk')
  }

  const talk = () => {
    if (!walk || !director || !plan.lembur) return
    const npc = walk.nearest()
    if (!npc) return
    talking = npc.id
    const side = npc.x >= walk.x ? 1 : -1
    // Step back to a polite distance instead of talking from inside each other.
    if (Math.abs(npc.x - walk.x) < TALK_DISTANCE) walk.standAt(npc.x - side * TALK_DISTANCE)
    director.position(HERO, walk.x, side, false)
    director.face(npcActor(npc.id), side === 1 ? -1 : 1)
    director.mark(npcActor(npc.id), null)
    setPrompt(null)
    runner = new SceneRunner(plan.lembur.talks[npc.scene].steps, directing)
    callbacks.mode('scene')
  }

  const confirm = () => {
    if (finished || failed) return
    if (line) {
      const revealMs = Math.min(REVEAL_MAX_MS, line.text.length * REVEAL_MS_PER_CHAR)
      if (!line.revealed && clock - line.shownAt < revealMs) {
        line.revealed = true
        callbacks.line({ ...line, revealed: true })
        return
      }
      hideLine()
      runner?.advance()
      return
    }
    if (!runner && walk) talk()
  }

  const skip = () => {
    if (!runner || talking !== null || finished) return
    hideLine()
    runner = null
    for (const step of playing) if (step.do === 'music') callbacks.music(step.track, true)
    // A skipped scene still leaves the next one or the walk to play.
    advanceQueue()
  }

  /** Music belongs to the host; every other step is drawn by the stage. */
  const directing: Director = {
    run(step) {
      if (step.do !== 'music') return director!.run(step)
      callbacks.music(step.track, false)
      return 0
    },
  }

  const keys = storyKeys(settings.bindings)
  const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && target.matches('button,select,input,textarea')
  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || isTyping(e.target)) return
    if (keys.left.has(e.code)) { held.left = true; e.preventDefault() }
    else if (keys.right.has(e.code)) { held.right = true; e.preventDefault() }
    else if (keys.confirm.has(e.code)) { e.preventDefault(); if (!e.repeat) confirm() }
    else if (e.code === 'Escape' && !e.repeat) skip()
  }, { signal })
  window.addEventListener('keyup', e => {
    if (keys.left.has(e.code)) held.left = false
    if (keys.right.has(e.code)) held.right = false
  }, { signal })
  window.addEventListener('blur', () => { held = { left: false, right: false }; steering = 0 }, { signal })

  class Boot extends Phaser.Scene {
    constructor() { super('boot') }
    preload() {
      this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => fail('Aset tidak dapat dimuat: ' + file.key))
      queueSkinMetadata(this.load, skins)
    }
    create() { if (!failed && !disposed) this.scene.start('story') }
  }

  class Story extends Phaser.Scene {
    constructor() { super('story') }
    preload() {
      this.load.on(Phaser.Loader.Events.PROGRESS, (fraction: number) => { if (!disposed) callbacks.progress(Math.floor(fraction * 100)) })
      this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
        if (file.type !== 'audio') fail('Aset tidak dapat dimuat: ' + file.key)
      })
      for (const layer of stage.layers) this.load.image(layer.file, assetUrl(layer.file))
      for (const skin of skins) {
        const problem = queueSkinSheets(this, skin)
        if (problem) { fail(problem); return }
      }
      queueSoundEffects(this.load)
    }
    create() {
      if (failed || disposed) return
      try {
        director = new StoryStage(this, stage, plan.heroSkinId, settings, showLine)
        advanceQueue()
      } catch (e) {
        fail(e instanceof Error ? e.message : 'Adegan tidak dapat dimulai')
      }
    }
    update(_time: number, delta: number) {
      if (!director || failed || disposed || finished) return
      const elapsed = Math.min(delta, 100)
      clock += elapsed
      try {
        if (runner) {
          runner.update(elapsed)
          if (runner.finished) {
            runner = null
            if (talking !== null) {
              walk?.talkedTo(talking)
              director.showExit(plan.lembur!.walk.exit, Boolean(walk?.pending.length === 0))
              talking = null
              callbacks.mode('walk')
            } else {
              advanceQueue()
            }
          }
        } else if (walk) {
          const direction = steering || ((held.right ? 1 : 0) - (held.left ? 1 : 0)) as -1 | 0 | 1
          const moved = walk.step(elapsed, direction)
          director.position(HERO, walk.x, walk.facing, moved)
          const near = walk.nearest()
          if (walk.canLeave) finish()
          else if (near) setPrompt((walk.hasHeard(near.id) ? 'Bicara lagi dengan ' : 'Bicara dengan ') + near.name)
          else setPrompt(walk.atExit ? plan.lembur!.walk.hint : null)
        }
        director.update(elapsed)
      } catch (e) {
        fail(e instanceof Error ? e.message : 'Adegan berhenti karena kesalahan')
      }
    }
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, width: 640, height: 360, backgroundColor: '#15131a',
    pixelArt: true, roundPixels: true, antialias: false, banner: false,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [Boot, Story], audio: { noAudio: false }, input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    render: { powerPreference: 'low-power' },
    callbacks: { postBoot: g => { g.canvas.setAttribute('role', 'img'); g.canvas.setAttribute('aria-label', 'Adegan cerita') } },
  })
  callbacks.mode('loading')
  return {
    confirm,
    steer(direction) { steering = direction },
    skip,
    destroy() {
      if (disposed) return
      disposed = true
      game.sound.stopAll()
      disposeGame(game)
    },
  }
}
