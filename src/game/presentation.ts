import Phaser from 'phaser'
import { registry, type Move } from '../content/registry'
import { HUD_FACE } from '../content/schemas'
import { Rules, type CombatCore, type CombatEvent, type FighterView, type ReadonlyView } from '../core'
import { attackFrame, type AnimationSet, type AnimationStrip } from './animation'
import type { GameSettings, MatchConfig, MatchDecor } from './contracts'
import { KO_CALL, ROUND_CALL, projectileKey, textureKey } from './loading'
import { downsampleBox } from './pixels'

export { textureKey } from './loading'
export const fxKinds = ['hit', 'guard', 'dust', 'maung', 'projectile', 'lightning', 'super'] as const

const INK = 0x1c1921
const GOLD = 0xe4c87c
const LIGHT = '#fff2cf'
const HUD_FACE_SIZE = HUD_FACE.crop / HUD_FACE.scale
const EFFECT_POOL = 12
const EFFECT_LIFETIME = 20
const SOUND_COOLDOWN = 4
const MAX_SOUNDS = 8
const CUT_IN_TICKS = 30
const HP_BAR = { width: 222, leftX: 52, rightX: 366, y: 26, height: 8 }
const METER_BAR = { leftX: 15, rightX: 476, y: 333, width: 143 }

type Fighter = ReadonlyView<FighterView>

/** Builds a 38x38 HUD face from the costume's selection portrait by an exact 3:1 box reduction. */
function hudPortrait(scene: Phaser.Scene, skinId: string): string {
  const key = textureKey(skinId, 'hud-face')
  const portrait = textureKey(skinId, 'portrait')
  if (scene.textures.exists(key)) return key
  const texture = scene.textures.createCanvas(key, HUD_FACE_SIZE, HUD_FACE_SIZE)
  const scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!texture || !scratch) return portrait
  const [x, y] = registry.skin(skinId).hudFace
  scratch.canvas.width = scratch.canvas.height = HUD_FACE.crop
  scratch.drawImage(scene.textures.get(portrait).getSourceImage() as HTMLImageElement,
    x, y, HUD_FACE.crop, HUD_FACE.crop, 0, 0, HUD_FACE.crop, HUD_FACE.crop)
  const source = scratch.getImageData(0, 0, HUD_FACE.crop, HUD_FACE.crop).data
  const pixels = downsampleBox(source, HUD_FACE.crop, HUD_FACE.scale)
  texture.getContext().putImageData(new ImageData(pixels, HUD_FACE_SIZE, HUD_FACE_SIZE), 0, 0)
  texture.refresh()
  return key
}

const signed = (n: number) => (n > 0 ? '+' : '') + n

/** Renders the match from read-only core state and plays event feedback. Owns no combat rules. */
export class ArenaPresentation {
  private readonly stage
  private readonly training: boolean
  private readonly layers: Phaser.GameObjects.Image[]
  private readonly actors: Phaser.GameObjects.Sprite[]
  private readonly shadows: Phaser.GameObjects.Ellipse[]
  private readonly hud: Phaser.GameObjects.Graphics
  private readonly boxes: Phaser.GameObjects.Graphics
  private readonly energy: Phaser.GameObjects.Graphics
  private readonly motes: Phaser.GameObjects.Graphics
  private readonly clock: Phaser.GameObjects.Text
  private readonly subtitle: Phaser.GameObjects.Text
  private readonly banner: Phaser.GameObjects.Text
  private readonly frameData: Phaser.GameObjects.Text
  private readonly recordingText: Phaser.GameObjects.Text
  private readonly historyText: Phaser.GameObjects.Text
  private readonly combos: Phaser.GameObjects.Text[]
  private readonly cut: Phaser.GameObjects.Container
  private readonly cutPortrait: Phaser.GameObjects.Image
  private readonly cutText: Phaser.GameObjects.Text
  private readonly effects: { sprite: Phaser.GameObjects.Sprite; born: number }[]
  private readonly projectiles: Phaser.GameObjects.Sprite[]
  /** Per player: the costume's own projectile texture, or null for the fighter's shared bolt. */
  private readonly shotTextures: (string | null)[]
  private readonly hpTrail = [1, 1]
  private readonly lastSound = new Map<string, number>()
  private readonly feet: number[]
  private readonly poseTicks = [0, 0]
  private readonly poseNames = ['', '']
  private readonly poses: AnimationSet[]
  private readonly moves: Map<string, Move>[]
  private lastPhase = ''
  private lastTick = -1
  private lastEvent = -1
  private cutUntil = -1
  private subtitleUntil = -1
  private fightBannerUntil = -1
  private roundCall: Phaser.Sound.BaseSound | null = null
  private roundCallTick = -1
  private nextEffect = 0
  private roundBanner = 'RONDE SELESAI'

  private possessedShown = false

  constructor(private readonly scene: Phaser.Scene, private readonly core: CombatCore, private readonly config: MatchConfig,
    private readonly settings: GameSettings, private readonly decor?: MatchDecor) {
    this.stage = registry.stage(config.stageId)
    this.training = config.mode === 'training'
    const players = [config.p1, config.p2]
    this.layers = this.stage.layers.map(layer => scene.add.image(320, 180, layer.file).setDepth(layer.depth === 4 ? 8 : layer.depth))
    this.motes = scene.add.graphics().setDepth(4)
    this.energy = scene.add.graphics().setDepth(5)
    this.poses = players.map(p => scene.cache.json.get('meta:' + p.skinId) as AnimationSet)
    this.moves = players.map(p => new Map(registry.fighterBuild(p.fighterId, p.techniqueId).moves.map(m => [m.id, m])))
    this.shadows = players.map(() => scene.add.ellipse(0, this.stage.groundY, 45, 6, 0x342729, .51).setDepth(4))
    this.feet = players.map(() => this.stage.groundY)
    this.actors = players.map(p => scene.add.sprite(0, 0, textureKey(p.skinId, 'idle')).setDepth(6))
    this.boxes = scene.add.graphics().setDepth(12)
    this.hud = scene.add.graphics().setDepth(21)
    this.effects = Array.from({ length: EFFECT_POOL }, () => ({ sprite: scene.add.sprite(0, 0, 'fx:hit').setDepth(10).setVisible(false), born: -100 }))
    this.projectiles = Array.from({ length: EFFECT_POOL }, () => scene.add.sprite(0, 0, 'fx:projectile').setDepth(7).setVisible(false).setAngle(90))
    this.shotTextures = players.map(p => scene.textures.exists(projectileKey(p.skinId)) ? projectileKey(p.skinId) : null)
    players.forEach((p, index) => this.drawNameplate(p.skinId, p.fighterId, index === 1))
    if (decor?.p2Tint !== undefined) this.actors[1].setTint(decor.p2Tint)
    if (decor?.stageTint !== undefined) for (const layer of this.layers) layer.setTint(decor.stageTint)
    this.clock = this.label(320, 9, '99', 26, .5)
    this.combos = [this.label(17, 65, '', 13, 0), this.label(623, 65, '', 13, 1)]
    this.subtitle = this.label(320, 74, '', 13, .5, '#ffea9e').setBackgroundColor('#302932')
    this.banner = this.label(320, 117, '', 29, .5).setStroke('#201a22', 5).setAlign('center')
    this.frameData = this.label(320, 52, '', 8, .5, '#bcecf2').setBackgroundColor('#28232c')
    this.recordingText = this.label(320, 322, '', 8, .5, '#ffb59a').setBackgroundColor('#28232c')
    this.historyText = this.label(320, 337, '', 8, .5, '#fff3c9').setBackgroundColor('#28232c')

    const backing = scene.add.graphics().fillStyle(INK, .89).fillRect(0, 0, 640, 104)
      .fillStyle(GOLD).fillRect(0, 0, 640, 2).fillRect(0, 101, 640, 2)
    this.cutPortrait = scene.add.image(140, 51, textureKey(config.p1.skinId, 'portrait')).setDisplaySize(112, 83)
    this.cutText = scene.add.text(200, 50, '', { fontFamily: 'monospace', fontStyle: 'bold', fontSize: '20px', color: LIGHT, resolution: 1 }).setOrigin(0, .5)
    this.cut = scene.add.container(0, 104, [backing, this.cutPortrait, this.cutText]).setDepth(20).setVisible(false)
  }

  get cutInCaption(): string {
    return this.cut.visible ? this.cutText.text : ''
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------

  event(event: CombatEvent) {
    if (event.id === this.lastEvent) return
    this.lastEvent = event.id
    const index = event.player ?? 0
    const fighter = this.core.state.fighters[index]
    const move = event.moveId ? this.moves[index].get(event.moveId) : undefined
    switch (event.type) {
      case 'superConfirmed': return this.showSuper(event, fighter, move)
      case 'hit': case 'block': case 'perfectBlock': return this.showImpact(event, index, move)
      case 'moveStart':
        this.sound('whoosh')
        if (move?.dialog && !move.cinematic && !this.isStoryEnemy(index)) this.say(move.dialog)
        return
      case 'projectileSpawn': return this.sound(event.sfx ?? 'lightning')
      case 'throwTech': case 'counter':
        this.say(event.text ?? 'BALAS!', 35)
        if (event.sfx) this.sound(event.sfx)
        return
      case 'roundStart': {
        this.callRound()
        const taunts = registry.fighter(fighter.id).taunts
        return this.say(taunts[(this.core.state.round - 1) % taunts.length])
      }
      case 'ko':
        this.call(KO_CALL.key, 'ko')
        return
      case 'roundEnd':
        this.roundBanner = event.text ?? (this.core.state.seconds === 0 ? 'WAKTU HABIS' : 'K.O.')
        if (this.decor?.survived && this.core.state.seconds === 0) {
          this.roundBanner = this.decor.survived
          return
        }
        if (event.player === 0 && this.decor?.possessed && !this.possessedShown) return this.possess(this.decor.possessed)
        if (event.player !== undefined) {
          this.say(this.isStoryEnemy(event.player) ? this.decor!.p2Victory : registry.fighter(fighter.id).victory, 90)
        }
        return
      default: return
    }
  }

  /** Player 2 is a story enemy wearing an existing fighter's art; that fighter's own lines do not fit. */
  private isStoryEnemy(index: number) { return index === 1 && this.decor !== undefined }

  /** The enemy changes colour after losing a round, with a subtitle that says why. */
  private possess(possessed: NonNullable<MatchDecor['possessed']>) {
    this.possessedShown = true
    this.actors[1].setTint(possessed.tint)
    this.say(possessed.text, 150)
    if (!this.settings.reducedMotion) this.scene.cameras.main.shake(160, .003)
  }

  private showSuper(event: CombatEvent, fighter: Fighter, move: Move | undefined) {
    this.sound(move?.sfx ?? 'heavy_hit')
    const index = event.player ?? 0
    const shout = this.isStoryEnemy(index) ? this.decor!.p2Name.toUpperCase() + '!' : event.text ?? move?.dialog ?? move?.name ?? 'SUPER'
    if (this.settings.reducedMotion) {
      this.say(shout)
      return
    }
    this.cutText.setText(shout)
    this.cutPortrait.setTexture(textureKey(fighter.skinId, 'portrait')).setDisplaySize(112, 83)
    if (this.isStoryEnemy(index)) this.cutPortrait.setTint(this.actors[1].tintTopLeft)
    else this.cutPortrait.clearTint()
    this.cutUntil = this.core.state.tick + CUT_IN_TICKS
    this.scene.cameras.main.shake(100, .002)
  }

  private showImpact(event: CombatEvent, index: number, move: Move | undefined) {
    const attacker = this.core.state.fighters[index]
    const target = this.core.state.fighters[index === 0 ? 1 : 0]
    const guarded = event.type !== 'hit'
    const sound = guarded ? (event.type === 'perfectBlock' ? 'perfect_block' : 'block')
      : move?.cinematic ? 'heavy_hit' : event.sfx ?? move?.sfx ?? 'medium_hit'
    this.sound(sound)
    const effect = this.effects[this.nextEffect++ % this.effects.length]
    effect.born = this.core.state.tick
    effect.sprite.setTexture('fx:' + (guarded ? 'guard' : event.fx ?? move?.fx ?? 'hit'), 0)
      .setPosition(target.x - 11 * attacker.facing, target.y - (move?.level === 'low' ? 18 : 55))
      .setFlipX(attacker.facing < 0).setScale(this.settings.reducedMotion ? .53 : .83).setVisible(true)
    if (event.type === 'perfectBlock') this.say('TANGKIS SEMPURNA', 35)
    if (this.training && move && event.advantage !== undefined) this.showFrameData(index, move, guarded, event.advantage)
  }

  /** Training readout: startup/active/recovery and the attacker's advantage after this contact. */
  private showFrameData(index: number, move: Move, guarded: boolean, advantage: number) {
    const who = index === 0 ? '' : 'LAWAN · '
    const outcome = guarded ? 'Tangkis' : 'Kena'
    this.frameData.setText(` ${who}${move.name} ${move.startup}/${move.active}/${move.recovery} · ${outcome} ${signed(advantage)} `)
  }

  /** Starts the spoken countdown, or falls back to the synthesised tick when it is muted or missing. */
  private callRound() {
    this.roundCall?.stop()
    this.roundCall = this.call(ROUND_CALL.key, 'countdown')
    this.roundCallTick = this.core.state.tick
  }

  /**
   * Plays a spoken call once, outside the effect cap so it is never dropped, or
   * the synthesised fallback when the call did not load. Returns the call's sound.
   */
  private call(key: string, fallback: string): Phaser.Sound.BaseSound | null {
    const { mute, sfx, master } = this.settings
    if (mute || !sfx || !master) return null
    if (!this.scene.cache.audio.exists(key)) { this.sound(fallback); return null }
    const sound = this.scene.sound.add(key, { volume: master * sfx })
    sound.once(Phaser.Sound.Events.COMPLETE, () => sound.destroy())
    sound.play()
    return sound
  }

  sound(id: string) {
    const now = this.core.state.tick
    const { mute, sfx, master } = this.settings
    if (mute || !sfx || !this.scene.cache.audio.exists(id) || now - (this.lastSound.get(id) ?? -100) < SOUND_COOLDOWN) return
    if (this.scene.sound.getAllPlaying().length >= MAX_SOUNDS) return
    this.lastSound.set(id, now)
    this.scene.sound.play(id, { volume: master * sfx })
  }

  private say(value: string, ticks = 65) {
    this.subtitle.setText(' ' + value + ' ')
    this.subtitleUntil = this.core.state.tick + ticks
  }

  // ---------------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------------

  draw(debug: boolean, inputHistory: string) {
    const s = this.core.state
    const advanced = s.tick !== this.lastTick
    const ticks = this.lastTick < 0 ? 1 : Math.max(0, s.tick - this.lastTick)
    this.lastTick = s.tick
    if (s.phase === 'fight' && this.lastPhase === 'intro') {
      this.fightBannerUntil = s.tick + 25
      // The round call ends on its own "fight"; a skipped intro cuts it and plays the short cue instead.
      if (!this.roundCall || s.tick - this.roundCallTick < Rules.introTicks - 10) {
        this.roundCall?.stop()
        this.sound('fight_start')
      }
    }
    this.lastPhase = s.phase
    this.drawParallax()
    this.boxes.clear()
    this.drawAmbience(s.tick)
    this.drawHudFrame()
    this.energy.clear()
    for (let i = 0; i < 2; i++) {
      this.drawFighter(i, advanced && !s.hitstop, ticks, debug)
      this.drawHealthAndMeter(i, ticks)
    }
    this.drawEffects(debug)
    this.drawTexts(inputHistory)
  }

  private drawNameplate(skinId: string, fighterId: string, right: boolean) {
    const x = right ? 607 : 33
    const face = this.scene.add.image(x, 28, hudPortrait(this.scene, skinId)).setDisplaySize(HUD_FACE_SIZE, HUD_FACE_SIZE).setFlipX(right).setDepth(22)
    if (right && this.decor?.p2Tint !== undefined) face.setTint(this.decor.p2Tint)
    const name = right && this.decor ? this.decor.p2Name : registry.fighter(fighterId).name
    this.label(right ? 587 : 53, 11, name.toUpperCase(), 11, right ? 1 : 0)
    const role = right ? (this.decor?.p2Role ?? (this.config.mode === 'quick' ? 'CPU' : this.training ? 'DUMMY' : 'P2')) : 'P1'
    this.label(right ? 587 : 53, 37, role, 8, right ? 1 : 0, '#e6cd87')
    this.label(right ? 620 : 20, 323, 'TENAGA', 8, right ? 1 : 0, '#f4db94')
  }

  private label(x: number, y: number, value: string, size: number, align: number, color = LIGHT) {
    return this.scene.add.text(x, y, value, {
      fontFamily: 'monospace', fontSize: size + 'px', fontStyle: 'bold', color, resolution: 1,
      stroke: '#241e27', strokeThickness: size < 10 ? 2 : 3,
    }).setOrigin(align, 0).setDepth(22)
  }

  private drawParallax() {
    const [a, b] = this.core.state.fighters
    const focus = (a.x + b.x - 640) / 2
    this.layers.forEach((layer, i) => {
      if (i !== 1 && i !== 2) return
      const shift = Math.round(Phaser.Math.Clamp(focus * this.stage.layers[i].parallax * .10, -3, 3))
      layer.setScale(1 + Math.abs(shift) / 320, 1).setX(320 - shift)
    })
  }

  /** Drifting rice-field motes and distant birds; skipped with reduced motion. */
  private drawAmbience(tick: number) {
    this.motes.clear()
    if (this.settings.reducedMotion) return
    for (let i = 0; i < 8; i++) {
      const x = (61 * i + tick * .31) % 660 - 10
      const y = 130 + (i * 23) % 121 + Math.sin(tick / 53 + i) * 8
      this.motes.fillStyle(i % 2 ? 0xd0b66b : 0x899c53, .67).fillRect(Math.round(x), Math.round(y), 3, 1)
    }
    this.motes.lineStyle(1, 0x47424d, .6)
    for (let i = 0; i < 3; i++) {
      const x = Math.round(640 - (tick * .13 + i * 12) % 660)
      const y = 93 + i % 2 * 4
      const flap = Math.sin(tick / 10 + i) > 0 ? 2 : -1
      this.motes.lineBetween(x - 3, y - flap, x, y).lineBetween(x, y, x + 3, y - flap)
    }
  }

  private drawHudFrame() {
    this.hud.clear()
      .fillStyle(INK, .94).fillRect(12, 7, 268, 42).fillRect(360, 7, 268, 42).fillRect(291, 3, 58, 40)
      .fillStyle(GOLD).fillRect(12, 7, 268, 2).fillRect(360, 7, 268, 2).fillRect(291, 41, 58, 2)
  }

  private drawFighter(i: number, advancePose: boolean, ticks: number, debug: boolean) {
    const f = this.core.state.fighters[i]
    const strips = this.poses[i]
    const move = f.moveId ? this.moves[i].get(f.moveId) : undefined
    const name = this.poseName(f, move, strips)
    const strip = strips[name] ?? strips.idle
    if (name !== this.poseNames[i]) {
      this.poseNames[i] = name
      this.poseTicks[i] = 0
    } else if (advancePose) this.poseTicks[i] += ticks
    const frame = move ? attackFrame(strip, move, f.moveTick) : this.loopFrame(strip, this.poseTicks[i])
    this.actors[i].setTexture(textureKey(f.skinId, name), Math.max(0, frame)).setOrigin(...strip.origin)
      .setFlipX(f.facing < 0).setPosition(Math.round(f.x), Math.round(f.y))
    const groundY = this.stage.groundY
    this.shadows[i].setX(f.x).setScale(Math.max(.42, 1 - (groundY - f.y) / 260), 1)
    if (this.feet[i] === groundY && f.y < groundY) this.sound('jump')
    if (this.feet[i] < groundY && f.y >= groundY) this.sound('land')
    this.feet[i] = f.y
    if (f.targetX !== null) {
      this.energy.lineStyle(2, 0x9eefff).strokeEllipse(f.targetX, groundY - 1, 46, 8)
        .lineStyle(1, 0xfff2c9, .75).lineBetween(f.targetX, groundY - 73, f.targetX, groundY)
    }
    if (f.buffTicks) this.energy.lineStyle(2, GOLD, .9).strokeEllipse(f.x, f.y - 1, 49, 9)
    if (debug) {
      this.boxes.lineStyle(1, 0xafc8ff).strokeRect(f.pushbox.x, f.pushbox.y, f.pushbox.width, f.pushbox.height)
      this.boxes.lineStyle(1, 0x92ffa7).strokeRect(f.hurtbox.x, f.hurtbox.y, f.hurtbox.width, f.hurtbox.height)
      if (f.hitbox) this.boxes.lineStyle(1, 0xff7771).strokeRect(f.hitbox.x, f.hitbox.y, f.hitbox.width, f.hitbox.height)
    }
    this.combos[i].setText(f.comboHits > 1 ? f.comboHits + ' HIT' : '')
  }

  /** Multi-pose techniques switch strips at each hit offset; everything else uses the state animation. */
  private poseName(f: Fighter, move: Move | undefined, strips: AnimationSet) {
    let pose = f.animation
    if (move?.poseSequence) {
      const activeTick = f.moveTick - 1 - move.startup
      let poseIndex = 0
      while (poseIndex + 1 < move.hitOffsets.length && move.hitOffsets[poseIndex + 1] <= activeTick) poseIndex++
      pose = move.poseSequence[poseIndex] ?? pose
    }
    return strips[pose] ? pose : 'idle'
  }

  private loopFrame(strip: AnimationStrip, ticks: number) {
    const frame = Math.floor(ticks * strip.fps / 60)
    return strip.loop ? frame % strip.frames : Math.min(strip.frames - 1, frame)
  }

  private drawHealthAndMeter(i: number, ticks: number) {
    const f = this.core.state.fighters[i], right = i === 1, hud = this.hud
    const hp = f.hp / f.maxHp
    this.hpTrail[i] = Math.max(hp, this.hpTrail[i] - ticks * .004)
    const barX = right ? HP_BAR.rightX : HP_BAR.leftX
    const fill = (value: number, color: number, height: number) => {
      const w = Math.round(HP_BAR.width * value)
      hud.fillStyle(color).fillRect(right ? barX : barX + HP_BAR.width - w, HP_BAR.y, w, height)
    }
    hud.fillStyle(0x776858).fillRect(barX - 1, HP_BAR.y - 1, HP_BAR.width + 2, HP_BAR.height + 2)
      .fillStyle(0x473945).fillRect(barX, HP_BAR.y, HP_BAR.width, HP_BAR.height)
    fill(this.hpTrail[i], 0xd48665, HP_BAR.height)
    fill(hp, hp > .25 ? 0xa2b968 : 0xee895c, HP_BAR.height)
    fill(hp, hp > .25 ? 0xdfdf8e : 0xffc282, 2)
    const wins = this.core.state.wins[i]
    for (let n = 0; n < 2; n++) hud.fillStyle(n < wins ? GOLD : 0x665963).fillCircle(right ? 377 + n * 9 : 263 - n * 9, 41, 3)
    const mx = right ? METER_BAR.rightX : METER_BAR.leftX
    hud.fillStyle(INK, .92).fillRect(mx, METER_BAR.y, 149, 13).fillStyle(0x6b5c60).fillRect(mx + 2, METER_BAR.y + 2, 145, 9)
    const mw = Math.round(METER_BAR.width * f.meter / 100)
    hud.fillStyle(f.meter >= 100 ? 0xffdf88 : 0x88bbcb).fillRect(right ? mx + 146 - mw : mx + 3, METER_BAR.y + 3, mw, 7)
    for (let n = 1; n < 4; n++) hud.fillStyle(INK).fillRect(mx + 2 + n * 36, METER_BAR.y + 2, 1, 9)
  }

  private drawEffects(debug: boolean) {
    const s = this.core.state
    for (const { sprite, born } of this.effects) {
      const age = s.tick - born
      if (age >= EFFECT_LIFETIME || age < 0) sprite.setVisible(false)
      else if (sprite.visible) sprite.setFrame(Math.min(7, Math.floor(age * .4)))
    }
    this.projectiles.forEach((sprite, i) => {
      const p = s.projectiles[i]
      sprite.setVisible(Boolean(p))
      if (!p) return
      const frame = Math.floor(s.tick / 4) % 4
      const own = this.shotTextures[p.owner]
      sprite.setPosition(Math.round(p.x + p.width / 2), Math.round(p.y + p.height / 2))
      if (own) {
        // Drawn at game resolution, pointing right: twice the hit box, mirrored for shots going left.
        if (sprite.texture.key !== own) sprite.setTexture(own).setAngle(0)
        sprite.setFlipX(p.direction < 0).setDisplaySize(p.width * 2, p.height * 2).setFrame(frame)
      } else {
        if (sprite.texture.key !== 'fx:projectile') sprite.setTexture('fx:projectile').setAngle(90).setFlipX(false)
        sprite.setDisplaySize(p.height * 1.6, p.width * 1.3).setFrame(frame)
      }
      if (debug) this.boxes.lineStyle(1, 0xff7771).strokeRect(p.x, p.y, p.width, p.height)
    })
  }

  private drawTexts(inputHistory: string) {
    const s = this.core.state
    this.cut.setVisible(s.tick < this.cutUntil)
    this.subtitle.setVisible(s.tick < this.subtitleUntil && !this.cut.visible)
    const banner = s.phase === 'intro' ? this.introBanner(s.round, Rules.introTicks - s.phaseTicks) : s.phase === 'roundEnd' ? this.roundBanner : s.tick < this.fightBannerUntil ? 'MULAI!' : ''
    this.banner.setText(banner)
    this.clock.setText(this.training ? '∞' : String(s.seconds).padStart(2, '0'))
    this.historyText.setText(this.training && inputHistory ? 'Tombol  ' + inputHistory : '')
    this.frameData.setVisible(this.training && this.frameData.text !== '')
    this.recordingText.setText(this.training ? this.recordingLabel() : '')
  }

  /** "RONDE n", then the count that the round call is saying. */
  private introBanner(round: number, elapsed: number) {
    const said = Rules.countdownTicks.filter(tick => elapsed >= tick).length
    return said ? `RONDE ${round}\n${Rules.countdownTicks.length - said + 1}` : 'RONDE ' + round
  }

  private recordingLabel() {
    const { recording, ticks, capacity } = this.core.recording
    if (recording) return ` ● REKAM ${(ticks / 60).toFixed(1)}/${capacity / 60} dtk${ticks >= capacity ? ' · PENUH' : ''} `
    return ''
  }
}
