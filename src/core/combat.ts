import {hitDamage, splitDamage} from '../content/damage'
import {registry, type Move, type Stage} from '../content/registry'
import {Cpu, SeededRandom} from './ai'
import {Actor, clamp, overlaps, quantize} from './fighter'
import {Button as B, NEUTRAL, type CombatEvent, type EventType, type InputFrame, type MatchConfig,
  type MatchResult, type MatchState, type Player, type ProjectileView, type ReadonlyView, type TrainingOptions} from './types'

interface Projectile extends ProjectileView {
  speed:number; life:number; move:Move; instance:number; credited:boolean
}
interface Impact {
  from:Player; move:Move; index:number; instance:number; projectile?:Projectile
  outcome:'hit'|'block'|'perfectBlock'|'counter'|'throwTech'|'throwHold'; startup:boolean
}
const opponent = (p:Player):Player => p===0 ? 1 : 0
const players = [0,1] as const
const gain = (a:Actor,n:number) => { a.meter = Math.min(100,a.meter+n) }
const stopLength = (m:Move) => m.cinematic ? 12 : m.id.startsWith('special') ? 10 :
  ['heavy','throw','low'].includes(m.id) ? 9 : m.id==='medium' ? 6 : 4

export class CombatCore {
  private readonly stage:Stage
  private readonly cpu:Cpu
  private actors:[Actor,Actor]
  private shots:Projectile[]=[]
  private readonly current:MatchState
  private events:CombatEvent[]=[]
  private serial=0
  private instance=0
  private clock=0
  private timer=0
  private paused=false
  private lastReason:'ko'|'timeout'='ko'
  private lastDamageClock=-100
  private training:TrainingOptions={dummy:'idle',refillHp:true,refillMeter:true}
  private throwHold:{hit:Impact; until:number}|null=null

  constructor(readonly config:MatchConfig) {
    this.stage=registry.stage(config.stageId)
    if (!this.stage.unlocked || !Number.isFinite(config.seed) || (config.roundSeconds!==undefined &&
      (!Number.isInteger(config.roundSeconds) || config.roundSeconds<1)) || (config.bestOf!==undefined && ![1,3,5].includes(config.bestOf))) {
      throw new Error('Invalid match settings')
    }
    for (const selection of [config.p1,config.p2]) {
      if (!registry.fighter(selection.fighterId).unlocked || registry.skin(selection.skinId).fighterId!==selection.fighterId)
        throw new Error('Invalid fighter selection')
    }
    this.actors=this.createActors()
    this.cpu=new Cpu(this.actors[1].def,config.difficulty,new SeededRandom(config.seed))
    this.timer=(config.roundSeconds??99)*60
    this.current={tick:0,phase:config.mode==='training'?'fight':'intro',phaseTicks:config.mode==='training'?0:90,
      round:1,seconds:config.mode==='training'?Infinity:this.timer/60,wins:[0,0],hitstop:0,fighters:this.actors,
      projectiles:this.shots,result:null}
    if (config.mode==='training') this.actors.forEach(f=>{f.meter=100})
  }
  private createActors():[Actor,Actor] {
    const create=(p:Player) => {
      const s=p===0?this.config.p1:this.config.p2
      return new Actor(registry.fighterBuild(s.fighterId,s.techniqueId),s,this.stage.spawn[p],this.stage.groundY,p===0?1:-1)
    }
    return [create(0),create(1)]
  }
  get state():ReadonlyView<MatchState> {return this.current}
  history(player:Player) {return this.actors[player].input.history}
  clearInput() {this.actors.forEach(f=>f.input.clear()); this.cpu.clear()}
  setPaused(paused:boolean) {if (this.paused!==paused) {this.paused=paused; this.clearInput()}}
  skipIntro() {if (this.current.phase==='intro') this.current.phaseTicks=1}
  configureTraining(options:Partial<TrainingOptions>) {
    if (this.config.mode!=='training') return
    this.training={...this.training,...options}
    if (options.refillMeter) this.actors.forEach(f=>{f.meter=100})
  }
  resetTraining() {
    if (this.config.mode!=='training') return
    this.resetActors()
    if (this.training.refillMeter) this.actors.forEach(f=>{f.meter=100})
    this.lastDamageClock=-100
  }
  private resetActors() {
    this.actors=this.createActors(); this.current.fighters=this.actors
    this.shots.length=0; this.throwHold=null; this.current.hitstop=0; this.clearInput()
  }
  private event(type:EventType,details:Partial<Omit<CombatEvent,'type'|'id'|'tick'>>={}) {
    this.events.push({type,id:++this.serial,tick:this.current.tick,...details})
  }
  private roundBreak() {
    const s=this.current
    if (s.phase==='intro' && s.phaseTicks===90) this.event('roundStart',{sfx:'countdown',text:'RONDE '+s.round})
    if (--s.phaseTicks>0) return
    if (s.phase==='intro') {
      s.phase='fight'; this.clearInput(); this.event('fightStart',{sfx:'fight_start',text:'TARUNG!'})
      return
    }
    const needed=Math.ceil((this.config.bestOf??3)/2)
    if (s.wins.some(w=>w>=needed) || s.round>=5) {
      const result:MatchResult={matchId:this.config.matchId,winner:s.wins[0]===s.wins[1]?'draw':s.wins[0]>s.wins[1]?1:2,
        rounds:[...s.wins],reason:this.lastReason}
      s.phase='matchEnd'; s.result=result; this.event('matchEnd')
    } else {
      this.resetActors(); s.round++; s.phase='intro'; s.phaseTicks=90
      this.timer=(this.config.roundSeconds??99)*60; s.seconds=this.timer/60
    }
  }
  private capture(p:Player,frame:InputFrame) {
    const f=this.actors[p], other=this.actors[opponent(p)]
    if (!f.move && f.y===this.stage.groundY && !f.busy && other.x!==f.x) f.facing=other.x>f.x?1:-1
    f.input.capture(frame,f.facing,this.current.tick,this.clock,f.def,f.y<this.stage.groundY)
  }
  private act(p:Player) {
    const f=this.actors[p], other=this.actors[opponent(p)]
    f.guarded=false
    if (f.busy || f.launched) return
    const ground=f.y===this.stage.groundY
    const command=f.input.command(this.clock), next=command?f.moves.get(command):undefined
    const cancel=!!next && f.move?.cancel.includes(next.id) && this.clock-f.confirmedAt<=10
    if (next && (!f.move || cancel) && f.meter>=next.meterCost && (ground ? next.id!=='air' : next.id==='air')) {
      f.startMove(next,other.x,++this.instance); f.input.consume()
      this.event('moveStart',{player:p,moveId:next.id,sfx:next.cinematic?undefined:'whoosh',text:next.cinematic?undefined:next.dialog})
    }
    const m=f.move
    if (m) {
      if (ground) f.vx=0
      if (m.forward && f.moveTick<m.startup) f.vx=m.forward*f.facing/Math.max(1,m.startup)
      if (f.moveTick===m.startup) {
        if (m.buff) {f.buffTicks=m.buff.duration; f.buffMultiplier=m.buff.damageMultiplier; this.event('buff',{player:p,moveId:m.id,fx:m.fx})}
        if (m.projectile && this.shots.length<8) {
          const q=m.projectile
          this.shots.push({owner:p,x:f.x+(f.facing===1?12:-12-q.width),y:f.y-52,width:q.width,height:q.height,
            speed:q.speed*f.facing,life:q.life,move:m,instance:f.instance,credited:false})
          this.event('projectileSpawn',{player:p,moveId:m.id,sfx:m.sfx,fx:m.fx})
        }
      }
      return
    }
    if (!ground) {f.setAnimation('jump'); return}
    const held=f.input.held
    f.crouched=!!(held & B.Down); f.guarded=!!(held & B.Guard)
    const direction=Number(!!(held&B.Right))-Number(!!(held&B.Left))
    const forward=direction===f.facing
    if (this.clock===f.input.dashAt && forward) f.dashTicks=10
    f.vx=f.crouched || f.guarded ? 0 : direction*(f.dashTicks && forward ? f.def.dash : forward ? f.def.walk : f.def.backwalk)
    if ((f.input.pressed&B.Up) && !f.guarded) {
      f.vy=f.def.jumpVelocity; f.crouched=false; f.setAnimation('jump',0)
      this.event('jump',{player:p,sfx:'jump'})
    } else f.setAnimation(f.guarded?'block':f.crouched?'crouch':!direction?'idle':!forward?'backwalk':f.dashTicks?'dash':'walk')
  }
  private integrate() {
    const [a,b]=this.actors, floor=this.stage.groundY, [left,right]=this.stage.bounds
    for (const p of players) {
      const f=this.actors[p], airborne=f.y<floor
      f.x=quantize(clamp(f.x+f.vx,left,right))
      if (airborne || f.vy) {
        f.y=quantize(Math.min(floor,f.y+f.vy))
        f.vy=f.y===floor?0:quantize(f.vy+f.def.gravity)
        if (airborne && f.y===floor) {
          f.juggle=0; f.launched=false
          this.event('land',{player:p,sfx:'land'})
        }
      }
      if (f.busy) f.vx=quantize(f.vx*.64)
      f.geometry()
    }
    if (overlaps(a.pushbox,b.pushbox)) {
      const [l,r]=a.x<=b.x?[a,b]:[b,a]
      const gap=l.pushbox.x+l.pushbox.width-r.pushbox.x
      const shiftL=Math.min(gap/2,l.x-left)
      const shiftR=Math.min(gap-shiftL,right-r.x)
      l.x=quantize(Math.max(left,l.x-(gap-shiftR))); r.x=quantize(r.x+shiftR)
      l.geometry(); r.geometry()
    }
  }
  private evaluate(from:Player,m:Move,index:number,instance:number,q?:Projectile):Impact|null {
    const a=this.actors[from],d=this.actors[opponent(from)]
    if (d.down || d.getup || this.throwHold) return null
    const strike=q ?? a.hitbox
    if (!strike || !overlaps(strike,d.hurtbox)) return null
    const h:Impact={from,move:m,index,instance,outcome:'hit',startup:!!d.move && d.moveTick<d.move.startup,projectile:q}
    if (m.level==='throw') {
      if (d.y!==this.stage.groundY || a.y!==this.stage.groundY || Math.abs(a.x-d.x)>m.reach || d.stun || d.immunity || d.blockstun) return null
      h.outcome=this.clock-d.input.throwAt<=6?'throwTech':'throwHold'
    } else if (d.move?.level==='counter' && d.hitbox && !q && m.level!=='targeted' && overlaps(d.hitbox,a.hurtbox)) {
      h.outcome='counter'
    } else if (!d.move && !d.stun && d.y===this.stage.groundY && (d.input.held&B.Guard) &&
        (m.level!=='low' || (d.input.held&B.Down)) && (m.level!=='overhead' || !(d.input.held&B.Down))) {
      h.outcome=this.clock-d.input.guardAt<3 && !d.perfectCooldown?'perfectBlock':'block'
    }
    return h
  }
  private contacts():Impact[] {
    const out:Impact[]=[]
    for (const p of players) {
      const f=this.actors[p], m=f.move, index=f.hitIndex()
      if (m && index>=0 && m.level!=='counter') {
        const h=this.evaluate(p,m,index,f.instance)
        if (h) {f.usedHits|=1<<index; out.push(h)}
      }
    }
    for (let i=this.shots.length-1;i>=0;i--) {
      const q=this.shots[i]
      q.x=quantize(q.x+q.speed); q.life--
      const h=this.evaluate(q.owner,q.move,0,q.instance,q)
      if (h) out.push(h)
      if (h || q.life<=0 || q.x+q.width<this.stage.bounds[0]-24 || q.x>this.stage.bounds[1]+24) this.shots.splice(i,1)
    }
    return out
  }
  private resolve(hit:Impact) {
    const p=hit.from, victim=opponent(p), a=this.actors[p], d=this.actors[victim], m=hit.move
    if (hit.outcome==='throwTech') {
      this.throwHold=null; a.stopMove(); d.stopMove(); a.stun=d.stun=10; a.immunity=d.immunity=15
      a.vx=-2*a.facing; d.vx=-2*d.facing
      this.event('throwTech',{player:victim,sfx:'perfect_block',text:'LEPAS!'}); return
    }
    if (hit.outcome==='throwHold') {
      this.throwHold={hit:{...hit,outcome:'hit'},until:this.clock+6}; d.stun=7; d.stopMove(); d.vx=0
      return
    }
    if (hit.outcome==='counter') {
      const counter=d.move
      if (!counter) return
      d.usedHits=1
      this.event('counter',{player:victim,moveId:counter.id,text:'BALAS!'})
      this.resolve({from:victim,instance:d.instance,move:counter,index:0,outcome:'hit',startup:false}); return
    }
    const source=hit.projectile ?? a
    const hits=m.hitOffsets.length
    const blocked=hit.outcome!=='hit', perfect=hit.outcome==='perfectBlock'
    if (!source.credited) {
      source.credited=true
      if (a.instance===hit.instance) a.credited=true
      if (blocked) {gain(a,3); gain(d,4)}
      else {if (!m.cinematic) gain(a,m.id.startsWith('special')?10:8); gain(d,5)}
    }
    if (blocked) {
      const chip=perfect?0:splitDamage(m.chip,hit.index,hits)
      const damage=Math.min(Math.max(0,d.hp-1),chip)
      d.hp-=damage; d.blockstun=Math.max(1,m.blockstun-(perfect?4:0)); d.vx=1.3*a.facing
      d.setAnimation('block',0)
      if (perfect) d.perfectCooldown=20
      this.event(perfect?'perfectBlock':'block',{player:p,moveId:m.id,damage,fx:'guard',sfx:perfect?'perfect_block':'block'})
    } else {
      a.comboHits++
      const base=splitDamage(m.damage,hit.index,hits)
      const damage=hitDamage(base,a.comboHits,hit.startup,a.buffTicks?a.buffMultiplier:1)
      d.hp=Math.max(0,d.hp-damage); a.comboDamage+=damage
      const alreadyAir=d.y<this.stage.groundY
      d.stopMove(); d.blockstun=0; d.stun=m.hitstun
      d.vx = a.facing * (hits > 1 ? 0.5 : 1.6)
      d.crouched=false; d.dashTicks=0
      d.setAnimation('hit',0)
      if (m.launch) {
        d.vy=-Math.sqrt(2*d.def.gravity*m.launch)
        d.launched=true
      }
      if (alreadyAir && d.lastAirInstance!==hit.instance) { d.juggle++; d.lastAirInstance=hit.instance }
      if ((m.knockdown && hit.index===hits-1) || d.juggle>=3) {
        d.down=35; d.stun=0; d.setAnimation('knockdown',0,35)
      }
      if (hit.index===hits-1 && a.instance===hit.instance && a.move===m) a.confirmedAt=this.clock
      this.event('hit',{player:p,moveId:m.id,damage,hits:a.comboHits,sfx:m.sfx??'heavy_hit',fx:m.fx})
      if (m.cinematic && !a.cinematicConfirmed) {
        a.cinematicConfirmed=true
        this.current.hitstop=Math.max(this.current.hitstop,30)
        this.event('superConfirmed',{player:p,moveId:m.id,text:m.dialog,sfx:m.sfx,fx:m.fx})
      }
    }
    this.lastDamageClock=this.clock
    this.current.hitstop=Math.max(this.current.hitstop,stopLength(m))
  }
  private advanceActor(f:Actor) {
    f.animTick++
    if (f.stun && --f.stun===0) f.immunity=16
    if (f.blockstun) f.blockstun--
    if (f.perfectCooldown) f.perfectCooldown--
    if (f.immunity) f.immunity--
    if (f.dashTicks) f.dashTicks--
    if (f.buffTicks && --f.buffTicks===0) f.buffMultiplier=1
    if (f.getup) {
      if (--f.getup===0) f.immunity=15
    } else if (f.down && (f.down>1 || f.y===this.stage.groundY) && --f.down===0) {
      f.getup=15; f.setAnimation('getup',0,15)
    }
    if (f.move) {
      if (++f.moveTick>=f.move.startup+f.move.active+f.move.recovery) f.stopMove()
      else f.animTick=f.moveTick
    }
  }
  private finishRound() {
    const s=this.current,[a,b]=this.actors
    if (this.config.mode==='training') {
      // A KO always restores practice, even when automatic healing is off.
      if (this.clock-this.lastDamageClock>=60 && !a.busy && !b.busy) {
        for (const f of this.actors) if (this.training.refillHp || f.hp===0) f.hp=f.maxHp
      }
      if (this.training.refillMeter) for (const f of this.actors) if (!f.move) f.meter=100
      return
    }
    s.seconds=Math.ceil(--this.timer/60)
    if (this.timer>0 && a.hp>0 && b.hp>0) return
    this.lastReason=!a.hp || !b.hp?'ko':'timeout'
    const difference=a.hp*b.maxHp-b.hp*a.maxHp
    if (difference) s.wins[difference>0?0:1]++
    for (const p of players) {
      const f=this.actors[p]
      f.stopMove()
      f.setAnimation(!difference?'defeat':(difference>0)===(p===0)?'victory':'defeat',0)
    }
    this.shots.length=0; this.throwHold=null; s.hitstop=0; s.phase='roundEnd'; s.phaseTicks=120
    if (this.lastReason==='ko') this.event('ko',{sfx:'ko',text:'K.O.!'})
    this.event('roundEnd',{player:difference===0?undefined:difference>0?0:1,text:difference===0?'SERI':this.lastReason==='timeout'?'WAKTU HABIS':'K.O.!'})
  }
  step(p1:InputFrame=NEUTRAL,p2:InputFrame=NEUTRAL):readonly CombatEvent[] {
    this.events=[]
    const s=this.current
    if (this.paused || s.phase==='matchEnd') return this.events
    s.tick++
    if (s.phase!=='fight') {
      this.actors.forEach(f=>{f.animTick++}); this.roundBreak(); return this.events
    }
    const dummy=this.training.dummy
    const second=this.config.mode==='quick' ? this.cpu.input(this.actors[1],this.actors[0]) :
      this.config.mode==='training' ? {held:dummy==='guard'?B.Guard:dummy==='jump'?B.Up:0,
        pressed:dummy==='jump' && this.actors[1].y===this.stage.groundY?B.Up:undefined} : p2
    this.capture(0,p1); this.capture(1,second)
    if (s.hitstop>0) {s.hitstop--; return this.events}
    for (const p of players) {
      const a=this.actors[p],d=this.actors[opponent(p)]
      if (a.comboHits && !d.stun && !d.down && !d.launched) {
        this.event('comboEnd',{player:p,damage:a.comboDamage,hits:a.comboHits}); a.comboHits=a.comboDamage=0
      }
    }
    for (const p of players) this.act(p)
    this.integrate()
    const impacts=this.contacts()
    if (this.throwHold) {
      const {hit,until}=this.throwHold
      if (this.actors[opponent(hit.from)].input.throwAt>=until-6) {
        this.resolve({...hit,outcome:'throwTech'})
      } else if (this.clock>=until) {this.throwHold=null; this.resolve(hit)}
    }
    // Advance old timers before writing fresh stun and hit-confirm windows.
    for (const f of this.actors) this.advanceActor(f)
    for (const h of impacts) this.resolve(h)
    this.finishRound()
    this.clock++
    return this.events
  }
}
