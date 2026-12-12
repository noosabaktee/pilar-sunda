import Phaser from 'phaser'
import type { Wait } from '../../adventure/scene'
import { HERO_SKIN, type Step, type Tone } from '../../content/adventure'
import type { Stage } from '../../content/schemas'
import type { AnimationStrip } from '../animation'
import type { GameSettings } from '../contracts'
import { skinAnimations, textureKey } from '../loading'
import type { DialogueLine } from './dialogue'
import { ACTOR_TONE, hexColor as hex, LAYER_TONE } from './tones'

const PARTICLES = 36
const BAR_HEIGHT = 30
const PILLARS = ['CAGEUR', 'BAGEUR', 'BENER', 'PINTER', 'SINGER']
const PILLAR_RISE_MS = 520
const DEPTH = { layer: 0, shadow: 4, actor: 6, popup: 9, particles: 10, effects: 12, bars: 40, title: 45, fade: 60 } as const
const TEXT = { fontFamily: 'monospace', fontStyle: 'bold', resolution: 1, stroke: '#1d1820' } as const

type Particle = 'none' | 'leaves' | 'paper' | 'embers'

class StoryActor {
  anim = 'idle'
  elapsed = 0
  tint: number | null = null
  target: { x: number; speed: number } | null = null
  constructor(readonly sprite: Phaser.GameObjects.Sprite, readonly shadow: Phaser.GameObjects.Ellipse,
    readonly skinId: string, readonly strips: Record<string, AnimationStrip>) {}

  strip() { return this.strips[this.anim] ?? this.strips.idle }
  duration(anim: string) {
    const strip = this.strips[anim] ?? this.strips.idle
    return Math.round(strip.frames / strip.fps * 1000)
  }
  play(anim: string) { this.anim = anim; this.elapsed = 0 }
  destroy() { this.sprite.destroy(); this.shadow.destroy() }
}

/**
 * Draws story scenes on the stage backdrop with existing fighter art: actors,
 * colour tone, particles, notification pop-ups, cinema bars, fades, the sky
 * crack and the five pillars. Implements the scene runner's Director.
 */
export class StoryStage {
  private readonly layers: Phaser.GameObjects.Image[]
  private readonly actors = new Map<string, StoryActor>()
  private readonly popups: Phaser.GameObjects.Container[] = []
  private readonly particles: Phaser.GameObjects.Graphics
  private readonly effects: Phaser.GameObjects.Graphics
  private readonly bars: [Phaser.GameObjects.Rectangle, Phaser.GameObjects.Rectangle]
  private readonly fade: Phaser.GameObjects.Rectangle
  private readonly title: Phaser.GameObjects.Text
  private readonly subtitle: Phaser.GameObjects.Text
  private readonly pillarLabels: Phaser.GameObjects.Text[]
  private readonly markers = new Map<string, Phaser.GameObjects.Text>()
  private exitSign: Phaser.GameObjects.Text | null = null
  private tone: Tone = 'none'
  private particle: Particle = 'none'
  private clock = 0
  private lineSerial = 0
  private crackShown = -1
  private pillarsSince = -1

  constructor(private readonly scene: Phaser.Scene, private readonly stage: Stage, private readonly heroSkinId: string,
    private readonly settings: GameSettings, private readonly onLine: (line: DialogueLine) => void) {
    this.layers = stage.layers.map(layer => scene.add.image(320, 180, layer.file).setDepth(layer.depth === 4 ? 8 : layer.depth))
    this.particles = scene.add.graphics().setDepth(DEPTH.particles)
    this.effects = scene.add.graphics().setDepth(DEPTH.effects)
    this.bars = [
      scene.add.rectangle(320, 0, 640, BAR_HEIGHT * 2, 0x000000).setDepth(DEPTH.bars).setScale(1, 0),
      scene.add.rectangle(320, 360, 640, BAR_HEIGHT * 2, 0x000000).setDepth(DEPTH.bars).setScale(1, 0),
    ]
    this.fade = scene.add.rectangle(320, 180, 640, 360, 0x000000).setDepth(DEPTH.fade).setAlpha(0).setScrollFactor(0)
    this.title = scene.add.text(320, 150, '', { ...TEXT, fontSize: '34px', color: '#ffe6a6', strokeThickness: 5 })
      .setOrigin(.5).setDepth(DEPTH.title).setAlpha(0).setScrollFactor(0)
    this.subtitle = scene.add.text(320, 188, '', { ...TEXT, fontSize: '12px', color: '#fff4d8', strokeThickness: 3 })
      .setOrigin(.5).setDepth(DEPTH.title).setAlpha(0).setScrollFactor(0)
    this.pillarLabels = PILLARS.map((name, i) => scene.add.text(this.pillarX(i), 300, name,
      { ...TEXT, fontSize: '9px', color: '#fff2c2', strokeThickness: 2 }).setOrigin(.5, 0).setDepth(DEPTH.effects + 1).setAlpha(0))
    for (const bar of this.bars) bar.setScrollFactor(0)
  }

  private get reduced() { return this.settings.reducedMotion }

  /** Clears everything a previous scene left behind and applies the new tone. */
  reset(tone: Tone) {
    for (const actor of this.actors.values()) actor.destroy()
    this.actors.clear()
    for (const marker of this.markers.values()) marker.destroy()
    this.markers.clear()
    this.exitSign?.destroy()
    this.exitSign = null
    this.clearPopups()
    this.particle = 'none'
    this.crackShown = -1
    this.pillarsSince = -1
    this.pillarLabels.forEach(label => label.setAlpha(0))
    this.effects.clear()
    this.scene.tweens.killAll()
    this.fade.setAlpha(0)
    this.title.setAlpha(0)
    this.subtitle.setAlpha(0)
    this.bars.forEach(bar => bar.setScale(1, 0))
    this.scene.cameras.main.setZoom(1).centerOn(320, 180)
    this.setTone(tone)
  }

  setTone(tone: Tone) {
    this.tone = tone
    for (const layer of this.layers) layer.setTint(LAYER_TONE[tone])
    for (const actor of this.actors.values()) this.applyTint(actor)
  }

  // ---------------------------------------------------------------------------
  // Actors (also used by the lembur walk)
  // ---------------------------------------------------------------------------

  place(id: string, skinRef: string, x: number, facing: 1 | -1, options: { tint?: string; scale?: number; alpha?: number; anim?: string } = {}) {
    this.actors.get(id)?.destroy()
    const skinId = skinRef === HERO_SKIN ? this.heroSkinId : skinRef
    const strips = skinAnimations(this.scene, skinId)
    if (!strips) throw new Error('Kostum belum dimuat: ' + skinId)
    const sprite = this.scene.add.sprite(x, this.stage.groundY, textureKey(skinId, 'idle')).setDepth(DEPTH.actor)
      .setScale(options.scale ?? 1).setAlpha(options.alpha ?? 1).setFlipX(facing < 0)
    const shadow = this.scene.add.ellipse(x, this.stage.groundY, 45 * (options.scale ?? 1), 6, 0x221a24, .45).setDepth(DEPTH.shadow)
      .setAlpha((options.alpha ?? 1) * .45)
    const actor = new StoryActor(sprite, shadow, skinId, strips)
    actor.tint = options.tint ? hex(options.tint) : null
    if (options.anim) actor.play(options.anim)
    this.actors.set(id, actor)
    this.applyTint(actor)
    this.drawActor(actor)
    return actor
  }

  has(id: string) { return this.actors.has(id) }

  /** Moves an actor to `x` immediately and loops walk or idle. */
  position(id: string, x: number, facing: 1 | -1, walking: boolean) {
    const actor = this.actors.get(id)
    if (!actor) return
    actor.sprite.setX(Math.round(x)).setFlipX(facing < 0)
    actor.shadow.setX(Math.round(x))
    const anim = walking ? 'walk' : 'idle'
    if (actor.anim !== anim) actor.play(anim)
  }

  face(id: string, facing: 1 | -1) { this.actors.get(id)?.sprite.setFlipX(facing < 0) }

  /** A floating "!" over someone worth talking to; gold when the talk is required. Null removes it. */
  mark(id: string, kind: 'required' | 'optional' | null) {
    const actor = this.actors.get(id)
    const existing = this.markers.get(id)
    if (!kind || !actor) { existing?.destroy(); this.markers.delete(id); return }
    const color = kind === 'required' ? '#ffd36b' : '#e8e2d0'
    if (existing) { existing.setColor(color); return }
    this.markers.set(id, this.scene.add.text(actor.sprite.x, this.stage.groundY - 118, '!',
      { ...TEXT, fontSize: '16px', color, strokeThickness: 3 }).setOrigin(.5, 1).setDepth(DEPTH.popup))
  }

  /** The way out of a lembur walk, shown once the hero may leave. */
  showExit(x: number, open: boolean) {
    this.exitSign ??= this.scene.add.text(x, this.stage.groundY - 70, 'LANJUT ▶',
      { ...TEXT, fontSize: '11px', color: '#ffe6a6', strokeThickness: 3 }).setOrigin(1, .5).setDepth(DEPTH.popup)
    this.exitSign.setVisible(open)
  }

  private applyTint(actor: StoryActor) {
    actor.sprite.setTint(actor.tint ?? ACTOR_TONE[this.tone])
  }

  private drawActor(actor: StoryActor) {
    const strip = actor.strip()
    const step = Math.floor(actor.elapsed * strip.fps / 1000)
    const frame = strip.loop ? step % strip.frames : Math.min(strip.frames - 1, step)
    actor.sprite.setTexture(textureKey(actor.skinId, actor.strips[actor.anim] ? actor.anim : 'idle'), frame).setOrigin(...strip.origin)
  }

  // ---------------------------------------------------------------------------
  // Director
  // ---------------------------------------------------------------------------

  run(step: Step): Wait {
    switch (step.do) {
      case 'actor':
        this.place(step.id, step.skinId, step.x, step.facing, step)
        return 0
      case 'move': return this.move(step)
      case 'anim': {
        const actor = this.actor(step.id)
        actor.play(step.anim)
        return step.wait ? actor.duration(step.anim) : 0
      }
      case 'face': this.face(step.id, step.facing); return 0
      case 'tint': {
        const actor = this.actor(step.id)
        actor.tint = step.tint ? hex(step.tint) : null
        this.applyTint(actor)
        return 0
      }
      case 'fadeActor': {
        const actor = this.actor(step.id)
        this.scene.tweens.add({ targets: actor.sprite, alpha: step.alpha, duration: step.ms })
        this.scene.tweens.add({ targets: actor.shadow, alpha: step.alpha * .45, duration: step.ms })
        return step.ms
      }
      case 'remove':
        this.actor(step.id).destroy()
        this.actors.delete(step.id)
        return 0
      case 'say':
        this.onLine({ id: ++this.lineSerial, speaker: step.speaker, skinId: step.skinId === HERO_SKIN ? this.heroSkinId : step.skinId,
          tint: step.tint, text: step.text, narration: false })
        return 'input'
      case 'narrate':
        this.onLine({ id: ++this.lineSerial, speaker: '', text: step.text, narration: true })
        return 'input'
      case 'title': return this.showTitle(step.text, step.sub ?? '', step.ms)
      case 'camera': return this.camera(step.x ?? 320, step.zoom, step.ms)
      case 'shake':
        if (this.reduced) return 0
        this.scene.cameras.main.shake(step.ms, .006)
        return step.ms
      case 'fade': {
        this.fade.setFillStyle(step.to === 'white' ? 0xfff6e6 : 0x000000)
        const alpha = step.to === 'clear' ? 0 : 1
        if (!step.ms) { this.fade.setAlpha(alpha); return 0 }
        this.scene.tweens.add({ targets: this.fade, alpha, duration: step.ms })
        return step.ms
      }
      case 'flash':
        if (this.reduced) return 0
        this.scene.cameras.main.flash(260, 255, 246, 230)
        return 260
      case 'tone': this.setTone(step.tone); return 0
      case 'particles': this.particle = this.reduced ? 'none' : step.kind; return 0
      case 'popup': this.popup(step.text, step.x, step.y); return 0
      case 'clearPopups': this.clearPopups(); return 0
      case 'bars':
        for (const bar of this.bars) this.scene.tweens.add({ targets: bar, scaleY: step.show ? 1 : 0, duration: 300 })
        return 300
      case 'crack':
        this.crackShown = this.clock
        return 600
      case 'pillars':
        this.pillarsSince = this.clock
        return PILLAR_RISE_MS * PILLARS.length + 600
      case 'sfx': this.sound(step.key); return 0
      // Music is played by the story's host, outside the Phaser game.
      case 'music': return 0
      case 'wait': return step.ms
    }
  }

  private actor(id: string): StoryActor {
    const actor = this.actors.get(id)
    if (!actor) throw new Error('Aktor tidak ada di adegan: ' + id)
    return actor
  }

  private move(step: Extract<Step, { do: 'move' }>): Wait {
    const actor = this.actor(step.id)
    const distance = step.to - actor.sprite.x
    if (step.anim !== 'backwalk' && distance) actor.sprite.setFlipX(distance < 0)
    actor.target = { x: step.to, speed: step.speed }
    actor.play(step.anim)
    return step.wait ? Math.round(Math.abs(distance) / step.speed * 1000) : 0
  }

  private camera(x: number, zoom: number, ms: number): Wait {
    const camera = this.scene.cameras.main
    const halfWidth = 320 / zoom, halfHeight = 180 / zoom
    const cx = Phaser.Math.Clamp(x, halfWidth, 640 - halfWidth)
    const cy = Phaser.Math.Clamp(zoom > 1 ? 205 : 180, halfHeight, 360 - halfHeight)
    if (!ms || this.reduced) {
      camera.setZoom(zoom).centerOn(cx, cy)
      return 0
    }
    camera.pan(cx, cy, ms, 'Sine.easeInOut')
    camera.zoomTo(zoom, ms, 'Sine.easeInOut')
    return ms
  }

  private showTitle(text: string, sub: string, ms: number): Wait {
    this.title.setText(text)
    this.subtitle.setText(sub)
    const fadeMs = Math.min(500, ms / 3)
    for (const target of [this.title, this.subtitle]) {
      this.scene.tweens.add({ targets: target, alpha: 1, duration: fadeMs, yoyo: true, hold: Math.max(0, ms - fadeMs * 2) })
    }
    return ms
  }

  private popup(text: string, x: number, y: number) {
    const label = this.scene.add.text(0, 0, text, { ...TEXT, fontSize: '9px', color: '#fff7ff', strokeThickness: 0 }).setOrigin(.5)
    const width = Math.ceil(label.width) + 12
    const frame = this.scene.add.graphics()
      .fillStyle(0x47205e, .94).fillRect(-width / 2, -9, width, 18)
      .fillStyle(0xff5fd2).fillRect(-width / 2, -9, width, 2).fillRect(-3, 9, 6, 3)
    this.popups.push(this.scene.add.container(x, y, [frame, label]).setDepth(DEPTH.popup))
  }

  private clearPopups() {
    for (const popup of this.popups) popup.destroy()
    this.popups.length = 0
  }

  private sound(key: string) {
    const { mute, master, sfx } = this.settings
    if (mute || !master || !sfx || !this.scene.cache.audio.exists(key)) return
    this.scene.sound.play(key, { volume: master * sfx })
  }

  // ---------------------------------------------------------------------------
  // Per-frame drawing
  // ---------------------------------------------------------------------------

  update(elapsedMs: number) {
    this.clock += elapsedMs
    for (const actor of this.actors.values()) {
      if (actor.target) {
        const dx = actor.target.x - actor.sprite.x
        const stride = actor.target.speed * elapsedMs / 1000
        if (Math.abs(dx) <= stride) {
          actor.sprite.setX(actor.target.x)
          actor.target = null
          actor.play('idle')
        } else {
          actor.sprite.setX(actor.sprite.x + Math.sign(dx) * stride)
        }
        actor.shadow.setX(Math.round(actor.sprite.x))
      }
      actor.elapsed += elapsedMs
      this.drawActor(actor)
    }
    this.popups.forEach((popup, i) => { if (!this.reduced) popup.setY(popup.y + Math.sin((this.clock + i * 400) / 260) * .12) })
    const bob = this.reduced ? 0 : Math.round(Math.sin(this.clock / 220) * 2)
    for (const marker of this.markers.values()) marker.setY(this.stage.groundY - 118 + bob)
    if (this.exitSign && !this.reduced) this.exitSign.setX(this.exitSign.x + Math.sin(this.clock / 180) * .15)
    this.drawParticles()
    this.drawEffects()
  }

  /** Deterministic drifting shapes: no per-frame allocation and no randomness. */
  private drawParticles() {
    const g = this.particles.clear()
    if (this.particle === 'none') return
    const t = this.clock / 1000
    for (let i = 0; i < PARTICLES; i++) {
      const seed = i * 97.31
      if (this.particle === 'leaves') {
        const x = (seed * 7 + t * (18 + i % 5 * 4)) % 680 - 20 + Math.sin(t * 1.3 + i) * 10
        const y = (seed * 3 + t * (26 + i % 4 * 6)) % 380 - 10
        g.fillStyle(i % 3 ? 0xc98a3c : 0x7f9a46, .85).fillRect(Math.round(x), Math.round(y), 3, 2)
      } else if (this.particle === 'paper') {
        const x = 640 - (seed * 5 + t * (60 + i % 6 * 12)) % 700
        const y = (seed * 2 + t * 40) % 300 + Math.sin(t * 3 + i) * 12
        g.fillStyle(i % 2 ? 0xffffff : 0xffb6ec, .9).fillRect(Math.round(x), Math.round(y), 4, 3)
      } else {
        const x = (seed * 6) % 640 + Math.sin(t * 2 + i) * 8
        const y = 360 - (seed * 4 + t * (30 + i % 5 * 8)) % 380
        g.fillStyle(i % 2 ? 0xff9a3c : 0xffd27a, .8).fillRect(Math.round(x), Math.round(y), 2, 2)
      }
    }
  }

  private drawEffects() {
    const g = this.effects.clear()
    if (this.crackShown >= 0) {
      const grow = Math.min(1, (this.clock - this.crackShown) / 600)
      const pulse = this.reduced ? 1 : .75 + Math.sin(this.clock / 140) * .25
      // A fixed jagged line across the sky, revealed left to right.
      const points = [[70, 20], [150, 64], [205, 40], [270, 96], [338, 70], [402, 120], [470, 84], [540, 132], [600, 104]]
      const shown = Math.max(2, Math.ceil(points.length * grow))
      g.lineStyle(7, 0x8a3cff, .35 * pulse)
      for (let i = 1; i < shown; i++) g.lineBetween(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1])
      g.lineStyle(2, 0xf3d9ff, pulse)
      for (let i = 1; i < shown; i++) g.lineBetween(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1])
    }
    if (this.pillarsSince >= 0) {
      const elapsed = this.clock - this.pillarsSince
      PILLARS.forEach((_, i) => {
        const rise = Phaser.Math.Clamp((elapsed - i * PILLAR_RISE_MS) / PILLAR_RISE_MS, 0, 1)
        if (!rise) return
        const x = this.pillarX(i), height = 230 * rise, glow = this.reduced ? 1 : .8 + Math.sin(this.clock / 200 + i) * .2
        g.fillStyle(0xffd77a, .22 * glow).fillRect(x - 9, this.stage.groundY + 14 - height, 18, height)
        g.fillStyle(0xfff3c4, .85 * glow).fillRect(x - 2, this.stage.groundY + 14 - height, 4, height)
        this.pillarLabels[i].setAlpha(rise)
      })
    }
  }

  private pillarX(i: number) { return 120 + i * 100 }

}
