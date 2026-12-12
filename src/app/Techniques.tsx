import { useRef, useState } from 'react'
import { registry, type Technique } from '../content/registry'
import { techniqueDamage } from '../content/damage'
import { keyboardCommand } from '../game/bindings'
import { ItemIcon, SpritePreview } from './arcade'
import { commit, repository, useProfile } from './profileStore'

export function TechniqueArt({ technique, skinId }: { technique:Technique; skinId:string }) {
  const fighter = registry.fighter(technique.fighterId)
  return <div className="technique-art" aria-label={'Gerakan '+technique.name}>{technique.sequence.map((id,i)=>{
    const move = fighter.moves.find(m=>m.id===id)!
    return <SpritePreview key={i} skinId={skinId} animation={move.animation}
      still={technique.sequence.length>1} label={move.name}/>
  })}</div>
}

export function TechniqueStats({ technique }: { technique:Technique }) {
  return <span className="technique-stats">
    <b>{techniqueDamage(technique)} DMG</b> · {technique.hitOffsets.length} hit
    {technique.meterCost > 0 && <> · <span className="technique-cost">{technique.meterCost} tenaga</span></>}
  </span>
}

export function TechniquePicker({ selected, role, side, skinId, onPick }: {
  selected:string; role:string; side:'p1'|'p2'; skinId:string; onPick(id:string):void
}) {
  const profile = useProfile(s=>s.profile)
  const dialog = useRef<HTMLDialogElement>(null)
  const [message,report] = useState('')
  const current = registry.technique(selected)
  const options = registry.techniques.filter(t=>t.fighterId===current.fighterId)
  async function choose(t:Technique) {
    const result = await commit(repository.equipTechnique(t.fighterId,t.id))
    if (!result.ok) {report(result.message); return}
    onPick(t.id)
    dialog.current?.close()
  }
  return <section className="technique-picker" aria-label={'Pilihan jurus '+role}>
    <button type="button" className="technique-launch" aria-haspopup="dialog" aria-label={'Pilih jurus '+role}
      onClick={e=>{
        report('')
        e.currentTarget.focus()
        dialog.current?.showModal()
        dialog.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
      }}>
      <span><strong>{current.name}</strong><TechniqueStats technique={current}/></span><b>Pilih jurus</b>
    </button>
    <dialog ref={dialog} className="confirm-panel technique-dialog" aria-label={'Pilih jurus '+role}>
      <div className="technique-heading"><div><small>{role} · {registry.fighter(current.fighterId).name}</small><h2>Pilih jurus</h2></div>
        <button type="button" className="secondary" onClick={()=>dialog.current?.close()}>Tutup</button></div>
      <kbd>{keyboardCommand('214+H',side,profile.settings.bindings,side==='p1'?1:-1)}</kbd>
    <div className="technique-cards">{options.map(t=>{
      const owned=profile.ownedTechniqueIds.includes(t.id)
      const active=t.id===selected
      return <button type="button" key={t.id} className="technique-card" aria-pressed={active} disabled={!owned}
        onClick={()=>{if (active) dialog.current?.close(); else void choose(t)}}>
        <TechniqueArt technique={t} skinId={skinId}/>
        <strong>{t.name}</strong><TechniqueStats technique={t}/>
        <small>{!owned && <ItemIcon name="lock" size={12}/>}
          {active?'✓ Dipakai':owned?'Pilih':t.price+' koin di toko'}</small>
      </button>
    })}</div>
    {message && <p role="alert">{message}</p>}
    </dialog>
  </section>
}
