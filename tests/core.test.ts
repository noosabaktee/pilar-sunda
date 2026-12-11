import {describe,expect,it} from 'vitest'
import {registry,buildRegistry} from '../src/content/registry'
import {Button as B, CombatCore, ReplayRecorder, type CombatEvent, type InputFrame, type MatchConfig} from '../src/core'
import {techniqueDamage} from '../src/content/damage'
import {InputBuffer} from '../src/core/input'
import {keyboardCommand, touchCommand} from '../src/game/bindings'
import {attackFrame, type AnimationSet} from '../src/game/animation'
import kdmStrips from '../public/assets/characters/kdm/default/animations.json'
import prabuStrips from '../public/assets/characters/prabu/default/animations.json'
import zeusStrips from '../public/assets/characters/zeus/default/animations.json'
import fighters from '../content/fighters.json'
import stages from '../content/stages.json'
import skins from '../content/skins.json'
import combos from '../content/combos.json'
import manifest from '../ASSET_MANIFEST.json'

const neutral={held:0}
function config(id='kdm',mode:MatchConfig['mode']='versus',overrides:Partial<MatchConfig>={}):MatchConfig {
  const other=id==='kdm'?'zeus':'kdm'
  return {matchId:'test',mode,p1:{fighterId:id,skinId:id+':default'},p2:{fighterId:other,skinId:other+':default'},
    stageId:'tatar-pasundan',seed:123456,difficulty:'normal',...overrides}
}
function setup(id='kdm',mode:MatchConfig['mode']='versus',overrides:Partial<MatchConfig>={}) {
  const core=new CombatCore(config(id,mode,overrides))
  core.skipIntro(); core.step()
  return core
}
function run(core:CombatCore,n:number,p1:InputFrame=neutral,p2:InputFrame=neutral) {
  const events:CombatEvent[]=[]
  for(let i=0;i<n;i++)events.push(...core.step(p1,p2))
  return events
}
function close(core:CombatCore) {
  run(core,130,{held:B.Right})
  core.step()
  expect(Math.abs(core.state.fighters[0].x-core.state.fighters[1].x)).toBeLessThanOrEqual(32)
}
function motion(input:string):InputFrame[] {
  const keys:Record<string,number>={L:B.Light,M:B.Medium,H:B.Heavy,S:B.Super}
  const dirs:Record<string,number>={'2':B.Down,'3':B.Down|B.Right,'6':B.Right,'1':B.Down|B.Left,'4':B.Left}
  if(keys[input])return [{held:0,pressed:keys[input]}]
  const [sequence,button]=input.split('+')
  return Array.from(sequence,(n,i)=>({held:dirs[n],pressed:i===sequence.length-1?keys[button]:0}))
}
const attacks=(events:readonly CombatEvent[])=>events.filter(e=>e.type==='hit')

describe('content and input',()=>{
  it('writes moves using physical bindings, including a remapped button and either facing',()=>{
    expect(keyboardCommand('L','p1',{},1)).toBe('J')
    expect(keyboardCommand('H','p1',{},1)).toBe('L')
    expect(keyboardCommand('S','p1',{},1)).toBe('U')
    expect(keyboardCommand('236+L','p1',{'p1.light':'KeyV'},-1)).toBe('S → S+A → A + V')
    expect(keyboardCommand('214+M','p2',{},-1)).toBe('Down → Down+Right → Right + Num 2')
    expect(touchCommand('623+H',-1)).toBe('←↓↙ + H')
  })
  it('aligns authored anticipation, impact and recovery to every registered move',()=>{
    for (const [fighterId,metadata] of [['kdm',kdmStrips],['zeus',zeusStrips],['prabu',prabuStrips]] as const) {
      for (const move of registry.fighter(fighterId).moves) {
        const strip=(metadata as unknown as AnimationSet)[move.animation]
        const {impact,recover}=strip.phases!
        expect(attackFrame(strip,move,move.startup)).toBeLessThan(impact)
        expect(attackFrame(strip,move,move.startup+1)).toBe(impact)
        expect(attackFrame(strip,move,move.startup+move.active)).toBeLessThan(recover)
        expect(attackFrame(strip,move,move.startup+move.active+1)).toBe(recover)
        expect(attackFrame(strip,move,move.startup+move.active+move.recovery)).toBe(strip.frames-1)
      }
    }
  })
  it('validates catalogs, frame intervals, references and skin ownership',()=>{
    expect(registry.fighters.map(f=>f.id)).toEqual(['kdm','zeus','prabu'])
    const raw={fighters,skins,stages,combos}
    expect(()=>buildRegistry({...raw,skins:[...skins,skins[0]]},manifest.files)).toThrow(/Duplicate/)
    expect(()=>buildRegistry({...raw,combos:[{...combos[0],steps:['missing']}]},manifest.files)).toThrow(/Unknown/)
    expect(()=>buildRegistry(raw,[])).toThrow(/Missing asset/)
    expect(()=>new CombatCore(config('kdm','versus',{p1:{fighterId:'kdm',skinId:'zeus:default'}}))).toThrow()
    const invalid=structuredClone(fighters)
    invalid[0].moves[0].hitOffsets=[invalid[0].moves[0].active]
    expect(()=>buildRegistry({...raw,fighters:invalid},manifest.files)).toThrow()
  })
  it('resolves facing-relative direction when captured and rejects out-of-order or expired motion',()=>{
    const f=registry.fighter('kdm')
    function parse(dirs:number[],times:number[],flip=false) {
      const b=new InputBuffer()
      dirs.forEach((held,i)=>b.capture({held,pressed:i===dirs.length-1?B.Light:0},flip?-1:1,times[i],times[i],f,false))
      return b.command(times[times.length-1])
    }
    expect(parse([B.Down,B.Down|B.Left,B.Left],[1,6,10],true)).toBe('special1')
    expect(parse([B.Down,B.Right],[1,22])).toBe('special1')
    expect(parse([B.Down,B.Right],[1,25])).toBe('light')
    expect(parse([B.Right,B.Down],[1,2])).toBe('light')
    const b=new InputBuffer()
    b.capture({held:0,pressed:B.Heavy,released:B.Heavy},1,1,1,f,false)
    expect(b.command(6)).toBe('heavy')
    expect(b.command(7)).toBeUndefined()
  })
})

describe('equipped shop techniques',()=>{
  for (const t of registry.techniques) it(t.name+' lands its advertised hits and damage via the normal command',()=>{
    const p1={fighterId:t.fighterId,skinId:t.fighterId+':default',techniqueId:t.id}
    const core=setup(t.fighterId,'training',{p1})
    core.configureTraining({refillHp:false})
    close(core)
    const hp=core.state.fighters[1].hp
    const events=motion('214+H').flatMap(input=>core.step(input)).concat(run(core,120))
    expect(events.some(e=>e.type==='moveStart' && e.moveId==='special6')).toBe(true)
    expect(attacks(events)).toHaveLength(t.hitOffsets.length)
    expect(hp-core.state.fighters[1].hp).toBe(techniqueDamage(t))
    expect(techniqueDamage(t)).toBe(t.price===0 ? 85 : t.price===150 ? 155 : 216)
  })
  it('rejects a technique belonging to the other fighter',()=>{
    expect(()=>new CombatCore(config('kdm','training',{p1:{fighterId:'kdm',skinId:'kdm:default',techniqueId:'zeus:guntur'}}))).toThrow(/technique/)
  })
})

describe('live combat',()=>{
  it('confirms a super exactly once when the defender releases guard after its first hit index',()=>{
    const c=setup('kdm','training')
    close(c); c.configureTraining({dummy:'guard',refillHp:false})
    run(c,5)
    c.step({held:B.Super}); const first=run(c,8)
    expect(first.map(e=>e.type)).toContain('block')
    expect(first.map(e=>e.type)).not.toContain('superConfirmed')
    c.configureTraining({dummy:'idle'})
    const follow=run(c,160)
    expect(follow.filter(e=>e.type==='superConfirmed')).toHaveLength(1)
    expect(attacks(follow).length).toBeGreaterThan(1)
  })
  for(const fighter of registry.fighters) for(const move of fighter.moves.filter(m=>m.id.startsWith('special') || m.cinematic)) {
    it(fighter.id+' accepts '+move.name+' by '+move.input,()=>{
      const c=setup(fighter.id,'training')
      const events=motion(move.input).flatMap(frame=>c.step(frame))
      expect(events.find(e=>e.type==='moveStart')?.moveId).toBe(move.id)
      if(move.meterCost)expect(c.state.fighters[0].meter).toBe(100-move.meterCost)
      if(move.buff) {
        run(c,move.startup)
        expect(c.state.fighters[0].buffTicks).toBeGreaterThan(0)
        run(c,move.buff.duration)
        expect(c.state.fighters[0].buffTicks).toBe(0)
      }
    })
  }
  it('checks startup, one hit per index, hitstop, pause, chip floor and whiffed costs',()=>{
    const c=setup(); close(c)
    expect(c.step({held:B.Super}).length).toBe(0)
    const m=registry.fighter('kdm').moves[0]
    expect(c.step({held:B.Light}).map(e=>e.type)).toContain('moveStart')
    expect(attacks(run(c,m.startup-1))).toHaveLength(0)
    expect(attacks(c.step())).toHaveLength(1)
    const view=c.state.fighters[0]
    const at=view.moveTick
    expect(c.state.hitstop).toBe(4)
    const time=c.state.seconds
    run(c,4)
    expect(view.moveTick).toBe(at);expect(c.state.seconds).toBe(time)
    c.setPaused(true)
    const tick=c.state.tick
    run(c,500)
    expect(c.state.tick).toBe(tick)
    c.setPaused(false)
    expect(attacks(run(c,50))).toHaveLength(0)
    const whiff=setup('zeus','training')
    whiff.configureTraining({refillMeter:false})
    expect(run(whiff,80,{held:B.Super}).some(e=>e.type==='superConfirmed')).toBe(false)
    expect(whiff.state.fighters[0].meter).toBe(0)
    const guarded=setup('kdm','training')
    close(guarded); guarded.configureTraining({dummy:'guard',refillHp:false})
    run(guarded,10)
    // Repeated blocked supers cost meter and never inflict the last hit point.
    let confirmed=0
    for(let i=0;i<85;i++) {
      const events=[...guarded.step({held:0,pressed:B.Super}),...run(guarded,170)]
      confirmed+=events.filter(e=>e.type==='superConfirmed').length
      if (guarded.state.fighters[1].hp===1)break
      run(guarded,25,{held:B.Right})
    }
    expect(confirmed).toBe(0);expect(guarded.state.fighters[1].hp).toBe(1)
  })
  it('resolves trades from both pre-hit states and prevents whiff/block cancels',()=>{
    const t=setup('kdm','versus',{p2:{fighterId:'kdm',skinId:'kdm:default'}});close(t)
    t.step({held:B.Light},{held:B.Light}); const hits=attacks(run(t,8))
    expect(hits.map(h=>h.damage)).toEqual([35,35]);expect(t.state.fighters.map(f=>f.hp)).toEqual([965,965])
    for(const guard of [false,true]) {
      const c=setup()
      if(guard)close(c)
      c.step({held:B.Light},{held:guard?B.Guard:0})
      run(c,4,neutral,{held:guard?B.Guard:0})
      c.step({held:B.Medium},{held:guard?B.Guard:0})
      expect(run(c,10).some(e=>e.type==='moveStart' && e.moveId==='medium')).toBe(false)
    }
  })
  it('awards perfect guard only on a fresh edge, respects low guard, sweep recovery and throw tech',()=>{
    const defense=(mask:number,low=false) => {
      const c=setup();close(c)
      c.step({held:low?B.Down|B.Heavy:B.Light});run(c,low?7:2)
      return [...c.step(neutral,{held:mask}),...run(c,16,neutral,{held:mask})]
    }
    expect(defense(B.Guard).some(e=>e.type==='perfectBlock')).toBe(true)
    expect(defense(B.Guard,true).some(e=>e.type==='hit')).toBe(true)
    expect(defense(B.Guard|B.Down,true).some(e=>e.type==='perfectBlock')).toBe(true)
    const c=setup();close(c)
    c.step({held:B.Light|B.Medium});run(c,6)
    const tech=c.step(neutral,{held:B.Light|B.Medium})
    expect(tech.some(e=>e.type==='throwTech')).toBe(true)
    expect(c.state.fighters[1].hp).toBe(1050)
    run(c,30);close(c)
    c.step({held:B.Light|B.Medium}, {held:B.Guard})
    expect(attacks(run(c,15,neutral,{held:B.Guard}))[0]?.moveId).toBe('throw')
    expect(c.state.fighters[1].animation).toBe('knockdown')
    run(c,80)
    expect(c.state.fighters[1].animation).toBe('idle')
  })
  it('simulates independent projectile flight and a dodgeable, fixed-location telegraph',()=>{
    const c=setup('zeus')
    c.step({held:0,shortcut:'special1'})
    expect(run(c,16).some(e=>e.type==='projectileSpawn')).toBe(true)
    const x=c.state.projectiles[0].x;c.step();expect(c.state.projectiles[0].x).toBeGreaterThan(x)
    const hits=attacks(run(c,100))
    expect(hits.map(e=>e.moveId)).toEqual(['special1']);expect(c.state.projectiles).toHaveLength(0)
    const cast=setup('zeus')
    run(cast,40,{held:B.Right})
    cast.step({held:0,shortcut:'special4'})
    const target=cast.state.fighters[0].targetX
    run(cast,22,neutral,{held:B.Right})
    expect(cast.state.fighters[0].targetX).toBe(target)
    expect(attacks(run(cast,20,neutral,{held:B.Right}))).toHaveLength(0)
  })
  it('counter only retaliates on a valid strike; whiff has the full recovery',()=>{
    const c=setup();close(c)
    c.step({held:0,shortcut:'special5'},{held:B.Light})
    const e=run(c,25)
    expect(e.some(x=>x.type==='counter')).toBe(true)
    expect(attacks(e).map(x=>x.moveId)).toEqual(['special5'])
    const whiff=setup();whiff.step({held:0,shortcut:'special5'})
    expect(attacks(run(whiff,38))).toHaveLength(0)
    expect(whiff.state.fighters[0].moveId).toBe('special5')
    run(whiff,3);expect(whiff.state.fighters[0].moveId).toBeNull()
  })
  it('distinguishes overhead guard, startup counter-hit and throw immunity after hitstun',()=>{
    const jumpStrike=(guard:number)=>{
      const c=setup();close(c)
      c.step({held:B.Up}, {held:guard});run(c,34,neutral,{held:guard})
      return [...c.step({held:B.Heavy}, {held:guard}),...run(c,35,neutral,{held:guard})]
    }
    expect(jumpStrike(B.Guard).some(e=>e.type==='block' && e.moveId==='air')).toBe(true)
    expect(jumpStrike(B.Down|B.Guard).some(e=>e.type==='hit' && e.moveId==='air')).toBe(true)
    const c=setup();close(c)
    c.step({held:B.Light},{held:B.Heavy})
    expect(attacks(run(c,4))[0]?.damage).toBe(38)
    run(c,4+16)
    c.step({held:B.Light|B.Medium})
    expect(attacks(run(c,25)).some(e=>e.moveId==='throw')).toBe(false)
  })
  it('enforces perfect-guard cooldown on repeated fresh edges',()=>{
    const c=setup();close(c)
    function lastSecondGuard() {
      c.step({held:B.Light});run(c,3)
      return c.step(neutral,{held:B.Guard})
    }
    expect(lastSecondGuard().some(e=>e.type==='perfectBlock')).toBe(true)
    while(c.state.fighters[0].moveId)c.step()
    const again=lastSecondGuard()
    expect(again.some(e=>e.type==='block')).toBe(true)
    expect(again.find(e=>e.type==='block')?.damage).toBe(0)
  })
  it('a jumped bolt expires; an unchallenged targeted strike hits only once',()=>{
    const c=setup('zeus')
    c.step({held:0,shortcut:'special1'});run(c,25)
    c.step(neutral,{held:B.Up})
    const jumped=run(c,140)
    expect(attacks(jumped)).toHaveLength(0);expect(c.state.projectiles).toHaveLength(0)
    run(c,40,{held:B.Right})
    c.step({held:0,shortcut:'special4'})
    expect(attacks(run(c,100)).map(e=>e.moveId)).toEqual(['special4'])
  })
  it('clamps the third airborne follow-up into knockdown and protects wakeup',()=>{
    const c=setup('kdm');close(c)
    // Isolate the limiter with two prior midair follow-ups. The third strike still
    // goes through the public button, geometry, phase and damage paths.
    const target=c['actors'][1]
    target.y-=30;target.vy=-1;target.launched=true;target.juggle=2
    c.step({held:B.Light})
    expect(attacks(run(c,4))).toHaveLength(1)
    expect(c.state.fighters[1].animation).toBe('knockdown')
    const hp=target.hp
    for(let i=0;i<48;i++)c.step({held:0,pressed:i%8===0?B.Light:0})
    expect(target.hp).toBe(hp)
    expect(target.getup).toBeGreaterThan(0)
    while(target.getup)c.step()
    expect(target.immunity).toBe(15)
  })
  it('scales damage while buffed and controls training resources, dummy and reset through commands',()=>{
    const c=setup('kdm','training')
    c.configureTraining({refillHp:false,refillMeter:false})
    close(c); c.step({held:0,shortcut:'special4'});run(c,45)
    c.step({held:B.Light})
    expect(attacks(run(c,8))[0]?.damage).toBe(39)
    run(c,120);expect(c.state.fighters[1].hp).toBe(1011)
    expect(c.state.fighters[0].meter).toBe(83)
    c.configureTraining({dummy:'jump',refillHp:true,refillMeter:true})
    run(c,10)
    expect(c.state.fighters[1].y).toBeLessThan(282)
    expect(c.state.fighters[1].hp).toBe(1050)
    expect(c.history(0).length).toBeGreaterThan(0)
    c.resetTraining()
    expect(c.state.fighters.map(f=>[f.x,f.hp,f.meter])).toEqual([[205,1000,100],[435,1050,100]])
    expect(c.history(0)).toHaveLength(0)
    expect(c.state.seconds).toBe(Infinity)
    expect(c.state.result).toBeNull()
  })
  it('ends a combo after actionable recovery and awards a timeout by health fraction',()=>{
    const c=setup('kdm','versus',{roundSeconds:5,bestOf:1});close(c)
    c.step({held:B.Light});const hits=attacks(run(c,45))
    expect(hits.map(e=>e.hits)).toEqual([1])
    c.step({held:B.Light})
    expect(attacks(run(c,20)).map(e=>e.hits)).toEqual([1])
    run(c,500)
    expect(c.state.result).toEqual({matchId:'test',winner:1,rounds:[1,0],reason:'timeout'})
  })
  for(const combo of registry.combos) it('true command chain '+combo.name,()=>{
    const c=setup(combo.fighterId,'training');close(c)
    const def=registry.fighter(combo.fighterId)
    const hits:CombatEvent[]=[]
    for(const id of combo.steps) {
      const m=def.moves.find(move=>move.id===id)!
      const started=motion(m.input).flatMap(input=>c.step(input))
      let newHits=attacks(started).filter(e=>e.moveId===id)
      for(let i=0;i<140 && newHits.length<m.hitOffsets.length;i++)newHits=newHits.concat(attacks(c.step()).filter(e=>e.moveId===id))
      expect(newHits.map(h=>h.moveId)).toEqual(m.hitOffsets.map(()=>id))
      hits.push(...newHits)
    }
    expect(hits.map(e=>e.hits)).toEqual(Array.from({length:combo.expectedHits},(_,i)=>i+1))
    expect(hits.reduce((sum,h)=>sum+(h.damage??0),0)).toBe(combo.verifiedDamage)
  })
  it('draws after five tied rounds, respects HP fraction, and emits a terminal result once',()=>{
    const c=setup('kdm','versus',{roundSeconds:1})
    let n=0
    for(let i=0;i<2000;i++)n+=c.step().filter(e=>e.type==='matchEnd').length
    expect(c.state.result).toEqual({matchId:'test',winner:'draw',rounds:[0,0],reason:'timeout'})
    expect(c.state.round).toBe(5);expect(n).toBe(1)
  })
  it.each(['easy','normal','hard'] as const)('CPU on %s wins a full match using ordinary commands and replays deterministically',difficulty=>{
    const options=config('zeus','quick',{difficulty})
    const a=new CombatCore(options),b=new CombatCore(options)
    const recorder=new ReplayRecorder(options)
    let damages=0
    for(let i=0;i<30000 && !a.state.result;i++) {
      recorder.capture(neutral,neutral)
      damages+=attacks(a.step()).filter(e=>e.player===1).length
    }
    for(const frame of recorder.export().frames)run(b,frame.count,frame.p1,frame.p2)
    expect(damages).toBeGreaterThan(3);expect(a.state.result?.rounds).toEqual([0,2])
    expect(b.state.result).toEqual(a.state.result);expect(b.state.tick).toBe(a.state.tick)
  })
})
