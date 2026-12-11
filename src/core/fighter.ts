import type { Fighter, Move } from '../content/schemas'
import { InputBuffer } from './input'
import type { Facing, FighterView, Rect, Selection } from './types'

export const clamp = (v:number,min:number,max:number) => Math.max(min, Math.min(v, max))
export const quantize = (v:number) => Math.round(v * 1000) / 1000
export const overlaps = (a:Rect,b:Rect) => a.x < b.x+b.width && b.x < a.x+a.width && a.y < b.y+b.height && b.y < a.y+a.height
const emptyBox = ():Rect => ({x:0,y:0,width:0,height:0})
function box(out:Rect,x:number,y:number,width:number,height:number) {
  out.x=x; out.y=y; out.width=width; out.height=height
  return out
}
export class Actor implements FighterView {
  readonly input = new InputBuffer()
  readonly id:string
  readonly skinId:string
  readonly maxHp:number
  readonly moves:Map<string,Move>
  hp:number
  meter=0
  animation='idle'
  animTick=0
  animDuration=0
  moveId:string|null=null
  moveTick=0
  comboHits=0
  comboDamage=0
  buffTicks=0
  targetX:number|null=null
  hurtbox=emptyBox()
  pushbox=emptyBox()
  hitbox:Rect|null=null
  private readonly activeBox=emptyBox()
  move:Move|null=null
  instance=0
  usedHits=0
  credited=false
  cinematicConfirmed=false
  confirmedAt=-100
  stun=0
  blockstun=0
  down=0
  getup=0
  immunity=0
  perfectCooldown=0
  vy=0
  vx=0
  juggle=0
  launched=false
  lastAirInstance=-1
  buffMultiplier=1
  crouched=false
  guarded=false
  dashTicks=0
  constructor(readonly def:Fighter,selection:Selection,public x:number, public y:number, public facing:Facing) {
    this.id=def.id; this.skinId=selection.skinId
    this.hp=this.maxHp=def.hp
    this.moves=new Map(def.moves.map(m => [m.id,m]))
    this.geometry()
  }
  get busy() { return !!(this.stun || this.blockstun || this.down || this.getup) }
  setAnimation(name:string,tick?:number,duration=0) {
    if (this.animation !== name) this.animTick=0
    this.animation=name
    this.animDuration=duration
    if (tick !== undefined) this.animTick=tick
  }
  stopMove() {
    this.move=null; this.moveId=null; this.moveTick=0; this.targetX=null; this.hitbox=null
    this.confirmedAt=-100
  }
  startMove(move:Move,otherX:number,instance:number) {
    this.move=move; this.moveId=move.id; this.moveTick=0; this.instance=instance
    this.usedHits=0; this.credited=false; this.cinematicConfirmed=false; this.confirmedAt=-100
    this.crouched=move.level==='low'; this.guarded=false; this.dashTicks=0
    this.meter -= move.meterCost
    this.targetX=move.target ? clamp(otherX,this.x-move.target.maxDistance,this.x+move.target.maxDistance) : null
    this.setAnimation(move.animation,0,move.startup+move.active+move.recovery)
  }
  hitIndex() {
    const m=this.move
    if (!m) return -1
    const t=this.moveTick-m.startup
    if (t<0 || t>=m.active) return -1
    for (let i=m.hitOffsets.length-1;i>=0;i--) {
      if (t>=m.hitOffsets[i]) return this.usedHits & (1<<i) ? -1 : i
    }
    return -1
  }
  geometry() {
    const [px,py,pw,ph]=this.def.pushbox
    const [hx,hy,hw,hh]=this.def.hurtbox
    const shrink=this.crouched ? 32 : 0
    box(this.pushbox,this.x+(this.facing===1 ? px : -px-pw),this.y+py+shrink,pw,ph-shrink)
    box(this.hurtbox,this.x+(this.facing===1 ? hx : -hx-hw),this.y+hy+shrink,hw,hh-shrink)
    const m=this.move
    this.hitbox=null
    if (!m || this.hitIndex()<0 || m.buff || m.projectile) return
    if (m.target && this.targetX!==null) {
      this.hitbox=box(this.activeBox,this.targetX-m.target.width/2,this.y-150,m.target.width,150)
      return
    }
    if (m.hitbox) {
      const [dx,dy,width,height]=m.hitbox
      this.hitbox=box(this.activeBox,this.x+(this.facing===1 ? dx : -dx-width),this.y+dy,width,height)
    }
  }
}
