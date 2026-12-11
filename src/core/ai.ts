import type { Fighter } from '../content/schemas'
import { Button as B, NEUTRAL, type Difficulty, type FighterView, type InputFrame } from './types'

export class SeededRandom {
  constructor(private value:number) { this.value = value >>> 0 || 1 }
  next() {
    this.value ^= this.value << 13
    this.value ^= this.value >>> 17
    this.value ^= this.value << 5
    return (this.value >>> 0) / 4294967296
  }
}
type Observation = {distance:number; attacking:boolean; facing:number; meter:number; recovering:boolean}
type Decision = 'approach'|'retreat'|'guard'|'poke'|'punish'|'special'|'recover'
const reactions = {easy:[18,30],normal:[10,18],hard:[6,12]} as const
export class Cpu {
  private remaining = 0
  private observation?:Observation
  private held = 0
  private readonly attackSlots:string[]
  private readonly zoner:boolean
  private readonly projectile?:string
  decision:Decision = 'approach'
  constructor(private readonly fighter:Fighter, private readonly difficulty:Difficulty, private readonly rng:SeededRandom) {
    this.projectile = fighter.moves.find(m => m.projectile)?.id
    this.zoner = !!this.projectile
    this.attackSlots = fighter.moves.filter(m => ['special1','special2','special3','special6'].includes(m.id)).map(m => m.id)
  }
  clear() { this.remaining = this.held = 0; this.observation = undefined }
  input(self:FighterView,other:FighterView):InputFrame {
    if (this.remaining-- > 0) return {held:this.held,pressed:0}
    const [min,max] = reactions[this.difficulty]
    this.remaining = min - 1 + Math.floor(this.rng.next() * (max-min+1))
    const prior = this.observation
    const move = this.fighter.moves.find(m => m.id === self.moveId)
    this.observation = {distance:Math.abs(self.x-other.x),attacking:!!other.moveId,facing:self.facing,
      meter:self.meter,recovering:!!move && self.moveTick >= move.startup + move.active}
    const previousHeld = this.held
    this.held = 0
    if (!prior) return NEUTRAL
    const forward = prior.facing === 1 ? B.Right : B.Left
    const back = prior.facing === 1 ? B.Left : B.Right
    const chance = this.rng.next()
    if (chance < (this.difficulty === 'easy' ? .18 : .05) || prior.recovering) this.decision = 'recover'
    else if (prior.attacking && prior.distance < 125 && chance < .48) this.decision = 'guard'
    else if (this.zoner && prior.distance > 105 && chance < .65) this.decision = 'special'
    else if (prior.distance > 50) this.decision = 'approach'
    else if (prior.meter >= 100 || chance > .76) this.decision = 'special'
    else if (this.zoner && chance < .15) this.decision = 'retreat'
    else this.decision = prior.attacking ? 'punish' : 'poke'
    let pressed = 0
    let shortcut:string|undefined
    switch (this.decision) {
      case 'approach': this.held = forward; break
      case 'retreat': this.held = back; break
      case 'guard': this.held = B.Guard | (chance < .22 ? B.Down : 0); break
      case 'punish': pressed = B.Heavy; break
      case 'poke': pressed = chance < .35 ? B.Light : B.Medium; break
      case 'special':
        if (prior.meter === 100 && prior.distance < 95) pressed = B.Super
        else shortcut = this.zoner && prior.distance > 105 ? this.projectile : this.attackSlots[Math.floor(this.rng.next()*this.attackSlots.length)]
        break
    }
    return {held:this.held,pressed:pressed | (this.held & ~previousHeld & B.Guard),shortcut}
  }
}
