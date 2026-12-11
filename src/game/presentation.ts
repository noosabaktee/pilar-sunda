import Phaser from 'phaser'
import { registry } from '../content/registry'
import type { CombatCore, CombatEvent } from '../core'
import type { GameSettings, MatchConfig } from './contracts'
import { attackFrame, type AnimationSet } from './animation'
export const textureKey = (skin: string, animation: string) => skin + '/' + animation

function hudPortrait(scene: Phaser.Scene, skin: string): string {
  const key = textureKey(skin, 'hud-face')
  if (scene.textures.exists(key)) return key
  const portrait = textureKey(skin, 'portrait')
  const texture = scene.textures.createCanvas(key, 38, 38)
  if (!texture) return portrait
  const context = texture.getContext()
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.drawImage(scene.textures.get(portrait).getSourceImage() as HTMLImageElement,
    51, 3, 106, 106, 0, 0, 38, 38)
  texture.refresh()
  return key
}

const ink = 0x1c1921
const gold = 0xe4c87c
const light = '#fff2cf'
const fxKinds = ['hit', 'guard', 'dust', 'maung', 'projectile', 'lightning', 'super'] as const
export { fxKinds }

export class ArenaPresentation {
  private readonly stage
  private readonly layers: Phaser.GameObjects.Image[]
  private readonly actors: Phaser.GameObjects.Sprite[]
  private readonly shadows: Phaser.GameObjects.Ellipse[]
  private readonly ribbons: Phaser.GameObjects.Graphics
  private readonly boxes: Phaser.GameObjects.Graphics
  private readonly energy: Phaser.GameObjects.Graphics
  private readonly motes: Phaser.GameObjects.Graphics
  private readonly clock: Phaser.GameObjects.Text
  private readonly subtitle: Phaser.GameObjects.Text
  private readonly banner: Phaser.GameObjects.Text
  private readonly combos: Phaser.GameObjects.Text[]
  private readonly cut: Phaser.GameObjects.Container
  private readonly cutPortrait: Phaser.GameObjects.Image
  private readonly cutText: Phaser.GameObjects.Text
  private readonly pool: { sprite: Phaser.GameObjects.Sprite; born: number }[]
  private readonly projectiles: Phaser.GameObjects.Sprite[]
  private readonly hpTrail = [1, 1]
  private readonly historyText: Phaser.GameObjects.Text
  private readonly lastSound = new Map<string, number>()
  private readonly feet: number[]
  private readonly poseTicks = [0, 0]
  private readonly poseNames = ['', '']
  private readonly poses: AnimationSet[]
  private readonly moves
  private lastPhase = ''
  private lastTick = -1
  private lastEvent = -1
  private cutUntil = -1
  private subtitleUntil = -1
  private fightBannerUntil = -1
  private nextEffect = 0
  private roundBanner = 'RONDE SELESAI'

  get cutInCaption(): string {
    return this.cut.visible ? this.cutText.text : ''
  }

  constructor(private readonly scene: Phaser.Scene, private readonly core: CombatCore, private readonly config: MatchConfig, private readonly settings: GameSettings) {
    this.stage = registry.stage(config.stageId)
    this.layers = this.stage.layers.map(layer => scene.add.image(320, 180, layer.file)
      .setDepth(layer.depth === 4 ? 8 : layer.depth))
    this.motes = scene.add.graphics().setDepth(4)
    this.energy = scene.add.graphics().setDepth(5)
    const players = [config.p1, config.p2]
    this.poses = players.map(p => scene.cache.json.get('meta:' + p.skinId) as AnimationSet)
    this.moves = players.map(p => new Map(registry.fighterBuild(p.fighterId,p.techniqueId).moves.map(m => [m.id,m])))
    this.shadows = players.map(() => scene.add.ellipse(0, this.stage.groundY, 45, 6, 0x342729, .51).setDepth(4))
    this.feet = players.map(() => this.stage.groundY)
    this.actors = players.map(p => scene.add.sprite(0, 0, textureKey(p.skinId, 'idle')).setDepth(6))
    this.boxes = scene.add.graphics().setDepth(12)
    this.ribbons = scene.add.graphics().setDepth(21)
    this.pool = Array.from({ length: 12 }, () => ({ sprite: scene.add.sprite(0, 0, 'fx:hit').setDepth(10).setVisible(false), born: -100 }))
    this.projectiles = Array.from({ length: 12 }, () => scene.add.sprite(0, 0, 'fx:projectile').setDepth(7).setVisible(false).setAngle(90))

    players.forEach((p, index) => {
      const right = index === 1
      const x = right ? 607 : 33
      scene.add.image(x, 28, hudPortrait(scene, p.skinId)).setDisplaySize(38, 38).setFlipX(right).setDepth(22)
      this.label(right ? 587 : 53, 11, registry.fighter(p.fighterId).name.toUpperCase(), 11, right ? 1 : 0)
      this.label(right ? 587 : 53, 37, right ? (config.mode === 'quick' ? 'CPU' : config.mode === 'training' ? 'DUMMY' : 'P2') : 'P1', 8, right ? 1 : 0, '#e6cd87')
      this.label(right ? 620 : 20, 323, 'TENAGA', 8, right ? 1 : 0, '#f4db94')
    })
    this.clock = this.label(320, 9, '99', 26, .5)
    this.combos = [this.label(17, 65, '', 13, 0), this.label(623, 65, '', 13, 1)]
    this.subtitle = this.label(320, 74, '', 13, .5, '#ffea9e').setBackgroundColor('#302932')
    this.banner = this.label(320, 117, '', 29, .5).setStroke('#201a22', 5)
    this.historyText = this.label(320, 337, '', 8, .5, '#fff3c9').setBackgroundColor('#28232c')

    const backing = scene.add.graphics().fillStyle(ink, .89).fillRect(0, 0, 640, 104)
      .fillStyle(gold).fillRect(0, 0, 640, 2).fillRect(0, 101, 640, 2)
    this.cutPortrait = scene.add.image(140, 51, textureKey(config.p1.skinId, 'portrait')).setDisplaySize(112, 83)
    this.cutText = scene.add.text(200, 50, '', { fontFamily: 'monospace', fontStyle: 'bold', fontSize: '20px', color: light, resolution: 1 }).setOrigin(0, .5)
    this.cut = scene.add.container(0, 104, [backing, this.cutPortrait, this.cutText]).setDepth(20).setVisible(false)
  }

  private label(x: number, y: number, value: string, size: number, align: number, color = light) {
    return this.scene.add.text(x, y, value, { fontFamily: 'monospace', fontSize: size + 'px', fontStyle: 'bold', color,
      resolution: 1, stroke: '#241e27', strokeThickness: size < 10 ? 2 : 3 }).setOrigin(align, 0).setDepth(22)
  }
  sound(id: string) {
    const now = this.core.state.tick
    if (this.settings.mute || !this.settings.sfx || !this.scene.cache.audio.exists(id) || now - (this.lastSound.get(id) ?? -100) < 4) return
    if (this.scene.sound.getAllPlaying().length >= 8) return
    this.lastSound.set(id, now)
    this.scene.sound.play(id, { volume: this.settings.master * this.settings.sfx })
  }
  private say(value: string, ticks = 65) {
    this.subtitle.setText(' ' + value + ' ')
    this.subtitleUntil = this.core.state.tick + ticks
  }
  event(event: CombatEvent) {
    if (event.id === this.lastEvent) return
    this.lastEvent = event.id
    const index = event.player ?? 0
    const fighter = this.core.state.fighters[index]
    const target = this.core.state.fighters[index === 0 ? 1 : 0]
    const spec = registry.fighter(fighter.id)
    const move = event.moveId ? this.moves[index].get(event.moveId) : undefined
    if (event.type === 'superConfirmed') {
      this.sound(move?.sfx ?? 'heavy_hit')
      const shout = event.text ?? move?.dialog ?? move?.name ?? 'SUPER'
      if (this.settings.reducedMotion) this.say(shout)
      else {
        this.cutText.setText(shout)
        this.cutPortrait.setTexture(textureKey(fighter.skinId, 'portrait')).setDisplaySize(112, 83)
        this.cutUntil = this.core.state.tick + 30
        this.scene.cameras.main.shake(100, .002)
      }
    } else if (event.type === 'hit' || event.type === 'block' || event.type === 'perfectBlock') {
      const guard = event.type !== 'hit'
      this.sound(guard ? (event.type === 'perfectBlock' ? 'perfect_block' : 'block') : move?.cinematic ? 'heavy_hit' : (event.sfx ?? move?.sfx ?? 'medium_hit'))
      const fx = guard ? 'guard' : event.fx ?? move?.fx ?? 'hit'
      const part = this.pool[this.nextEffect++ % this.pool.length]
      part.born = this.core.state.tick
      part.sprite.setTexture('fx:' + fx, 0).setPosition(target.x - 11 * fighter.facing, target.y - (move?.level === 'low' ? 18 : 55))
        .setFlipX(fighter.facing < 0).setScale(this.settings.reducedMotion ? .53 : .83).setVisible(true)
      if (event.type === 'perfectBlock') this.say('TANGKIS SEMPURNA', 35)
    } else if (event.type === 'moveStart') {
      this.sound('whoosh')
      if (move?.dialog && !move.cinematic) this.say(move.dialog)
    } else if (event.type === 'projectileSpawn') this.sound(event.sfx ?? 'lightning')
    else if (event.type === 'throwTech' || event.type === 'counter') {
      this.say(event.text ?? 'BALAS!',35)
      if (event.sfx) this.sound(event.sfx)
    } else if (event.type === 'roundStart') {
      this.sound('countdown')
      this.say(spec.taunts[(this.core.state.round - 1) % spec.taunts.length])
    }
    else if (event.type === 'ko') this.sound('ko')
    else if (event.type === 'roundEnd') {
      this.roundBanner = event.text ?? (this.core.state.seconds === 0 ? 'WAKTU HABIS' : 'K.O.')
      if (event.player !== undefined) this.say(spec.victory, 90)
    }
  }

  draw(debug: boolean, inputHistory: string) {
    const s = this.core.state
    if (this.lastTick === s.tick && !debug) this.boxes.clear()
    const advanced = s.tick !== this.lastTick
    const ticks = this.lastTick < 0 ? 1 : Math.max(0, s.tick - this.lastTick)
    this.lastTick = s.tick
    if (s.phase === 'fight' && this.lastPhase === 'intro') {
      this.fightBannerUntil = s.tick + 25
      this.sound('fight_start')
    }
    this.lastPhase = s.phase
    const focus = (s.fighters[0].x + s.fighters[1].x - 640) / 2
    this.layers.forEach((layer, i) => {
      if (i === 1 || i === 2) {
        const shift = Math.round(Phaser.Math.Clamp(focus * this.stage.layers[i].parallax * .10, -3, 3))
        layer.setScale(1 + Math.abs(shift)/320,1).setX(320-shift)
      }
    })
    this.boxes.clear()
    this.motes.clear()
    if (!this.settings.reducedMotion) {
      const t = s.tick
      for (let i = 0; i < 8; i++) {
        const x = (61 * i + t * .31) % 660 - 10
        const y = 130 + (i * 23) % 121 + Math.sin(t / 53 + i) * 8
        this.motes.fillStyle(i % 2 ? 0xd0b66b : 0x899c53, .67).fillRect(Math.round(x), Math.round(y), 3, 1)
      }
      this.motes.lineStyle(1, 0x47424d, .6)
      for (let i = 0; i < 3; i++) {
        const x = Math.round(640 - (t * .13 + i * 12) % 660)
        const y = 93 + i % 2 * 4
        const flap = Math.sin(t / 10 + i) > 0 ? 2 : -1
        this.motes.lineBetween(x - 3, y - flap, x, y).lineBetween(x, y, x + 3, y - flap)
      }
    }
    const hud = this.ribbons.clear()
    hud.fillStyle(ink, .94).fillRect(12, 7, 268, 42).fillRect(360, 7, 268, 42).fillRect(291, 3, 58, 40)
      .fillStyle(gold).fillRect(12, 7, 268, 2).fillRect(360, 7, 268, 2).fillRect(291, 41, 58, 2)
    this.energy.clear()
    for (let i = 0; i < 2; i++) {
      const f = s.fighters[i]
      const right = i === 1
      const strips = this.poses[i]
      const idle = strips.idle
      const activeMove = f.moveId ? this.moves[i].get(f.moveId) : undefined
      const activeTick = f.moveTick - 1 - (activeMove?.startup ?? 0)
      let poseIndex = 0
      if (activeMove?.poseSequence) {
        while (poseIndex+1 < activeMove.hitOffsets.length && activeMove.hitOffsets[poseIndex+1] <= activeTick) poseIndex++
      }
      const pose = activeMove?.poseSequence?.[poseIndex] ?? f.animation
      const name = strips[pose] ? pose : 'idle' 
      const info = strips[name] ?? idle
      if (name !== this.poseNames[i]) { this.poseNames[i] = name; this.poseTicks[i] = 0 }
      else if (advanced && !s.hitstop) this.poseTicks[i] += ticks
      const frame = activeMove
        ? attackFrame(info, activeMove, f.moveTick)
        : (info.loop ? Math.floor(this.poseTicks[i] * info.fps / 60) % info.frames : Math.min(info.frames - 1, Math.floor(this.poseTicks[i] * info.fps / 60)))
      this.actors[i].setTexture(textureKey(f.skinId, name), Math.max(0, frame)).setOrigin(...info.origin).setFlipX(f.facing < 0)
        .setPosition(Math.round(f.x), Math.round(f.y))
      this.shadows[i].setX(f.x).setScale(Math.max(.42, 1 - (this.stage.groundY - f.y) / 260), 1)
      if (this.feet[i] === this.stage.groundY && f.y < this.stage.groundY) this.sound('jump')
      if (this.feet[i] < this.stage.groundY && f.y >= this.stage.groundY) this.sound('land')
      this.feet[i] = f.y
      if (f.targetX !== null) {
        this.energy.lineStyle(2, 0x9eefff).strokeEllipse(f.targetX, this.stage.groundY - 1, 46, 8)
          .lineStyle(1, 0xfff2c9, .75).lineBetween(f.targetX, this.stage.groundY - 73, f.targetX, this.stage.groundY)
      }
      if (f.buffTicks) this.energy.lineStyle(2, gold, .9).strokeEllipse(f.x, f.y - 1, 49, 9)
      if (debug) {
        for (const [box, color] of [[f.pushbox, 0xafc8ff], [f.hurtbox, 0x92ffa7], [f.hitbox, 0xff7771]] as const) {
          if (box) this.boxes.lineStyle(1, color).strokeRect(box.x, box.y, box.width, box.height)
        }
      }
      const hp = f.hp / f.maxHp
      this.hpTrail[i] = Math.max(hp, this.hpTrail[i] - ticks * .004)
      const barX = right ? 366 : 52
      const barW = 222
      const health = (value: number, color: number, y: number, h: number) => {
        const w = Math.round(barW * value)
        hud.fillStyle(color).fillRect(right ? barX : barX + barW - w, y, w, h)
      }
      hud.fillStyle(0x776858).fillRect(barX - 1, 25, barW + 2, 10).fillStyle(0x473945).fillRect(barX, 26, barW, 8)
      health(this.hpTrail[i], 0xd48665, 26, 8)
      health(hp, hp > .25 ? 0xa2b968 : 0xee895c, 26, 8)
      health(hp, hp > .25 ? 0xdfdf8e : 0xffc282, 26, 2)
      for (let n = 0; n < 2; n++) hud.fillStyle(n < s.wins[i] ? gold : 0x665963).fillCircle(right ? 377 + n * 9 : 263 - n * 9, 41, 3)
      const mx = right ? 476 : 15
      hud.fillStyle(ink, .92).fillRect(mx, 333, 149, 13).fillStyle(0x6b5c60).fillRect(mx + 2, 335, 145, 9)
      const mw = Math.round(143 * f.meter / 100)
      hud.fillStyle(f.meter >= 100 ? 0xffdf88 : 0x88bbcb).fillRect(right ? mx + 146 - mw : mx + 3, 336, mw, 7)
      for (let n = 1; n < 4; n++) hud.fillStyle(ink).fillRect(mx + 2 + n * 36, 335, 1, 9)
      this.combos[i].setText(f.comboHits > 1 ? f.comboHits + ' HIT' : '')
    }
    this.pool.forEach(({ sprite, born }) => {
      const age = s.tick - born
      if (age >= 20 || age < 0) sprite.setVisible(false)
      else if (sprite.visible) sprite.setFrame(Math.min(7, Math.floor(age * .4)))
    })
    this.projectiles.forEach((sprite, i) => {
      const p = s.projectiles[i]
      sprite.setVisible(Boolean(p))
      if (p) {
        sprite.setPosition(Math.round(p.x + p.width / 2), Math.round(p.y + p.height / 2))
          .setDisplaySize(p.height * 1.6, p.width * 1.3).setFrame(Math.floor(s.tick / 4) % 4)
        if (debug) this.boxes.lineStyle(1, 0xff7771).strokeRect(p.x, p.y, p.width, p.height)
      }
    })
    this.cut.setVisible(s.tick < this.cutUntil)
    this.subtitle.setVisible(s.tick < this.subtitleUntil && !this.cut.visible)
    this.banner.setText(s.phase === 'intro' ? 'RONDE ' + s.round : s.phase === 'roundEnd' ? this.roundBanner : s.tick < this.fightBannerUntil ? 'MULAI!' : '')
    this.clock.setText(this.config.mode === 'training' ? '∞' : String(s.seconds).padStart(2, '0'))
    this.historyText.setText(this.config.mode === 'training' && inputHistory ? 'Tombol  '+inputHistory : '')
  }
}
