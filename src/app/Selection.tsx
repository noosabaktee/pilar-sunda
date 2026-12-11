import { useEffect, useRef, useState } from 'react'
import { registry } from '../content/registry'
import { assetUrl, type MatchConfig } from '../game/contracts'
import { Back, Glyph, ItemIcon, Portrait } from './arcade'
import { defaultBindings, keyLabel } from '../game/bindings'
import { modes } from '../modes'
import { TechniquePicker } from './Techniques'
import { useProfile } from './profileStore'

type SelectionProps = { config: MatchConfig; update(value: MatchConfig): void; next(): void; back(): void }
export function Fighters({ config: draft, update, next, back }: SelectionProps) {
  const profile = useProfile(s => s.profile)
  function ownedPick(pick:MatchConfig['p1']) {
    return pick.techniqueId && profile.ownedTechniqueIds.includes(pick.techniqueId)
      ? pick : {...pick, techniqueId:profile.equippedTechniqueByFighter[pick.fighterId]}
  }
  const config = {...draft, p1:ownedPick(draft.p1), p2:ownedPick(draft.p2)}
  const [customRival, setCustomRival] = useState(false)
  const [preview, setPreview] = useState({p1:'',p2:''})
  const roster = registry.fighters.filter(f => f.unlocked)
  const backdrop = [...registry.stage(config.stageId).layers].reverse().map(layer=>'url("'+assetUrl(layer.file)+'")').join(',')
  const bindings = { ...defaultBindings, ...profile.settings.bindings }
  const label = (id:keyof typeof defaultBindings)=>keyLabel(bindings[id])
  function selectFighter(side:'p1'|'p2', fighterId:string) {
    if (side==='p2') setCustomRival(true)
    const pick = (id:string)=>({ fighterId:id, skinId:profile.equippedSkinByFighter[id], techniqueId:profile.equippedTechniqueByFighter[id] })
    const updated = { ...config, [side]:pick(fighterId) }
    if (side==='p1' && config.mode==='quick' && !customRival && updated.p2.fighterId===fighterId) {
      const rival = roster.find(f=>f.id!==fighterId)
      if (rival) updated.p2=pick(rival.id)
    }
    setPreview(current=>({...current,[side]:'',...(updated.p2.fighterId!==config.p2.fighterId?{p2:''}:{})}))
    update(updated)
  }
  return <section className="inner-page selection-room">
    <div className="draft-head"><div><p className="overline">{modes[config.mode].name}</p><h1>Pilih petarung</h1></div><Back onClick={back}/></div>
    <div className="matchup">
      {(['p1','p2'] as const).map((side,index)=>{
        const pick=config[side], fighter=registry.fighter(pick.fighterId)
        const shown=registry.skin(preview[side] || pick.skinId)
        const role=side==='p1'?'Pemain 1':modes[config.mode].rival
        const cycle=(step:number)=>selectFighter(side,roster[(roster.findIndex(f=>f.id===fighter.id)+step+roster.length)%roster.length].id)
        return <section className={'entry-panel side-'+side} key={side} aria-label={role}>
          <div className="entry-illustration" style={{backgroundImage:backdrop}}>
            <div className="entry-figure"><Portrait skinId={shown.id}/></div>
            <div className="entry-info"><b className="role-tag">{role}</b><p>{fighter.title}</p><span>{fighter.moves.some(m=>m.projectile)?'Petir · Jarak jauh':'Silat · Jarak dekat'}</span><small>{fighter.hp} HP</small></div>
          </div>
          <div className="entry-picker">
            <button aria-label={'Petarung sebelumnya untuk '+role} onClick={()=>cycle(-1)}>‹</button>
            <span className="fighter-name" aria-live="polite">{fighter.name}</span>
            <button aria-label={'Petarung berikutnya untuk '+role} onClick={()=>cycle(1)}>›</button>
          </div>
          <div className="swatches" role="group" aria-label={'Kostum '+role}>{registry.skins.filter(s=>s.fighterId===fighter.id).map(s=>{
            const owned=profile.ownedSkinIds.includes(s.id)
            return <button key={s.id} aria-label={s.name} aria-pressed={shown.id===s.id} title={owned?s.name:'Pratinjau · '+s.price+' koin'} onClick={()=>{
              setPreview(current=>({...current,[side]:owned?'':s.id}))
              if (owned) update({...config,[side]:{...pick,skinId:s.id}})
            }}>
              <Portrait skinId={s.id}/><span>{s.name}</span>{!owned && <ItemIcon name="lock" size={13}/>}
            </button>
          })}</div>
          {preview[side] && <p className="preview-note" role="status">{shown.name} · {shown.price} koin di Toko. Pilih kostum milikmu untuk bertarung.</p>}
          <TechniquePicker key={fighter.id} role={role} skinId={shown.id} side={side}
            selected={pick.techniqueId ?? profile.equippedTechniqueByFighter[fighter.id]}
            onPick={techniqueId => update({...config,[side]:{...pick,techniqueId}})}/>
          {index===0 && <strong className="matchup-vs" aria-hidden="true">VS</strong>}
        </section>
      })}
    </div>
    <div className="draft-bottom"><div>
      {config.mode==='versus' && <p className="assist">Gunakan satu keyboard atau dua gamepad. Pemain kedua di ponsel memakai kontrol eksternal.</p>}
      <p className="assist controls-keyboard">P1 · Gerak {label('p1.left')}/{label('p1.right')} · Serang {label('p1.light')}/{label('p1.medium')}/{label('p1.heavy')} · Tangkis {label('p1.guard')} · Super {label('p1.super')}</p>
      <p className="assist controls-touch">Pad arah dan tombol serang dapat disentuh bersamaan.</p>
    </div><button className="primary" disabled={!!(preview.p1 || preview.p2)} onClick={()=>{update(config); next()}}>Lanjut <Glyph name="chevron"/></button></div>
  </section>
}
export function Stages({ config, update, next, back }: SelectionProps) {
  const stage = registry.stage(config.stageId)
  const available = registry.stages.filter(s=>s.unlocked)
  const index = available.findIndex(s=>s.id===stage.id)
  const [direction,setDirection] = useState(1)
  const swipe = useRef<[number,number] | null>(null)
  function slide(step:number) {
    setDirection(step)
    update({...config,stageId:available[(index+step+available.length)%available.length].id})
  }
  return <section className="inner-page"><Back onClick={back}/><div className="page-head"><div><p className="overline">{modes[config.mode].name}</p><h1>Pilih arena</h1></div><span className="phase-title">Petarung <b>›</b> Arena <b>›</b> Duel</span></div>
    <section className="venue-slider" aria-label="Pilihan arena" aria-roledescription="karusel" tabIndex={0}
      onKeyDown={e=>{
        if (e.key==='ArrowLeft' || e.key==='ArrowRight') {e.preventDefault(); slide(e.key==='ArrowLeft'?-1:1)}
      }}
      onTouchStart={e=>{const t=e.touches[0]; swipe.current=e.touches.length===1?[t.clientX,t.clientY]:null}}
      onTouchCancel={()=>{swipe.current=null}}
      onTouchEnd={e=>{
        const from=swipe.current
        swipe.current=null
        if (!from) return
        const dx=e.changedTouches[0].clientX-from[0], dy=e.changedTouches[0].clientY-from[1]
        if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.5) slide(dx<0?1:-1)
      }}>
      <div className={'venue-slide '+(direction<0?'slide-back':'')} key={stage.id}>
        {stage.layers.map(layer=><img key={layer.file} alt="" src={assetUrl(layer.file)}/>)}
      </div>
      <div className="venue-caption" aria-live="polite" aria-atomic="true"><small>Arena {index+1} / {available.length}</small><h2>{stage.name}</h2></div>
      {available.length>1 && <><button className="venue-prev" aria-label="Arena sebelumnya" onClick={()=>slide(-1)}>‹</button><button className="venue-next" aria-label="Arena berikutnya" onClick={()=>slide(1)}>›</button></>}
    </section>
    <div className="stage-actions">{config.mode==='quick' && <fieldset className="levels"><legend>Kesulitan CPU</legend>{([['easy','Mudah','Reaksi santai'],['normal','Normal','Reaksi sigap'],['hard','Sulit','Reaksi cepat']] as const).map(([id,name,title],i)=><button key={id} aria-label={name} aria-pressed={config.difficulty===id} onClick={()=>update({...config,difficulty:id})}><span aria-hidden="true">{'◆'.repeat(i+1)}</span><strong>{name}</strong><small>{title}</small></button>)}</fieldset>}
    <button className="primary" onClick={next}>Masuk arena <Glyph name="chevron"/></button></div>
  </section>
}
export function Versus({ config, next, back }: Omit<SelectionProps,'update'>) {
  const begin = useRef(next)
  begin.current = next
  useEffect(() => { const timer = window.setTimeout(() => begin.current(), 3500); return () => clearTimeout(timer) }, [config.matchId])
  return <section className="inner-page"><Back onClick={back}/><p className="overline versus-caption">{modes[config.mode].name} · {registry.stage(config.stageId).name}</p><div className="duel-poster">{([config.p1, config.p2]).map((p,i) => <div key={i} className={'contender contender-' + i}><small>{i === 0 ? 'Pemain 1' : config.mode === 'quick' ? 'CPU' : config.mode === 'training' ? 'Dummy' : 'Pemain 2'}</small><Portrait skinId={p.skinId}/><h1>{registry.fighter(p.fighterId).name}</h1><p>{registry.skin(p.skinId).name}</p></div>)}<strong className="vs-mark">VS</strong></div><div className="action-row poster-action"><button className="primary" onClick={next}><ItemIcon name="sword" size={20}/> Mulai sekarang</button></div></section>
}
