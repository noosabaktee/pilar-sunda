import { useState } from 'react'
import { registry } from '../content/registry'
import { TechniqueArt, TechniqueStats } from './Techniques'
import { uiSound } from '../game/audio'
import { Back, Coin, Confirm, Glyph, Idle, ItemIcon, Portrait } from './arcade'
import { commit, repository, useProfile } from './profileStore'

export function Inventory({ shop, back }: { shop: boolean; back(): void }) {
  const profile = useProfile(s => s.profile)
  const [filter, setFilter] = useState('')
  const [category,setCategory] = useState<'skin'|'technique'>('skin')
  const [buyId, setBuyId] = useState('')
  const [message, report] = useState('')
  const [busy, setBusy] = useState(false)
  async function transact(id: string, buy: boolean, technique = false) {
    if (busy) return
    setBusy(true)
    setBuyId('')
    try {
      const item = technique ? registry.technique(id) : registry.skin(id)
      const action = technique ? repository.purchaseTechnique(id) : buy ? repository.purchaseSkin(id) : repository.equipSkin(id)
      const r = await commit(action)
      if (!r.ok) { report(r.message); return }
      uiSound(buy ? 'coin' : 'ui_confirm', profile.settings)
      report(item.name + (buy ? ' dibeli' : ' dipakai') + (r.durable ? '.' : ' untuk sesi ini.'))
    } finally { setBusy(false) }
  }
  const purchase = buyId ? (category==='technique' ? registry.technique(buyId) : registry.skin(buyId)) : undefined
  return <section className="inner-page wardrobe"><Back onClick={back}/>
    <div className="page-head"><h1>{shop ? 'Toko' : 'Koleksi'}</h1>{shop ? <Coin value={profile.coins}/> : <span>{profile.ownedSkinIds.length} / {registry.skins.length} kostum</span>}</div>
    {shop ? <>
      <div className="store-categories" role="group" aria-label="Kategori toko">
        <button aria-label="Kostum" title="Kostum" aria-pressed={category==='skin'} onClick={()=>{setCategory('skin'); report('')}}><Glyph name="wardrobe" size={23}/></button>
        <button aria-label="Jurus &amp; kombo" title="Jurus &amp; kombo" aria-pressed={category==='technique'} onClick={()=>{setCategory('technique'); report('')}}><ItemIcon name="sword" size={26}/></button>
      </div>
      <div className="filter-row" role="group" aria-label="Filter petarung">{[{id:'',name:'Semua'},...registry.fighters].map(f=><button key={f.id} aria-pressed={f.id===filter} onClick={()=>setFilter(f.id)}>{f.name}</button>)}</div>
      <div className="market-grid">{category==='skin' ? registry.skins.filter(s=>s.price>0 && (!filter || s.fighterId===filter)).map(s=>{
        const owned=profile.ownedSkinIds.includes(s.id), worn=profile.equippedSkinByFighter[s.fighterId]===s.id
        const shortfall=s.price-profile.coins
        return <article className={'market-item theme-'+s.fighterId} key={s.id}>
          <div className="costume-art"><Idle skinId={s.id}/></div>
          <div className="market-details"><small>{registry.fighter(s.fighterId).name}</small><h2>{s.name}</h2>
          <p>{owned?'Dimiliki':<Coin value={s.price}/>}</p><button className={owned?'secondary':'primary'} disabled={busy || worn || (!owned && shortfall>0)} onClick={()=>owned?void transact(s.id,false):setBuyId(s.id)}>{worn?'Sedang dipakai':owned?'Pakai kostum':shortfall>0?'Kurang '+shortfall+' koin':'Beli kostum'}</button></div>
        </article>
      }) : registry.techniques.filter(t=>t.price>0 && (!filter || t.fighterId===filter)).map(t=>{
        const owned=profile.ownedTechniqueIds.includes(t.id), shortfall=t.price-profile.coins
        return <article className={'market-item technique-item theme-'+t.fighterId} key={t.id}>
          <div className="costume-art"><TechniqueArt technique={t} skinId={profile.equippedSkinByFighter[t.fighterId]}/></div>
          <div className="market-details"><small>{registry.fighter(t.fighterId).name} · {t.kind}</small><h2>{t.name}</h2>
          <TechniqueStats technique={t}/><p><Coin value={t.price}/></p>
          <button className={owned?'secondary':'primary'} disabled={busy || owned || shortfall>0} onClick={()=>setBuyId(t.id)}>
            {owned?'Dimiliki':shortfall>0?'Kurang '+shortfall+' koin':'Beli '+t.kind}</button></div>
        </article>
      })}</div></> : <>
      <div className="loadouts">{registry.fighters.map(f=>{
        const worn=registry.skin(profile.equippedSkinByFighter[f.id])
        return <article className={'loadout theme-'+f.id} key={f.id}>
          <div className="loadout-hero"><Portrait skinId={worn.id}/><div><small>Kostum aktif</small><h2>{f.name}</h2><strong>{worn.name}</strong></div></div>
          <div className="swatches" aria-label={'Lemari '+f.name}>{registry.skins.filter(s=>s.fighterId===f.id && profile.ownedSkinIds.includes(s.id)).map(s=><button key={s.id} disabled={busy} aria-label={'Pakai '+s.name} aria-pressed={s.id===worn.id} onClick={()=>{if(s.id!==worn.id) void transact(s.id,false)}}><Portrait skinId={s.id}/><span>{s.name}</span></button>)}</div>
        </article>
      })}</div>
      <div className="record"><h3>Rekor Quick Fight</h3><div>{[['Menang',profile.stats.wins],['Kalah',profile.stats.losses],['Seri',profile.stats.draws]].map(([name,value])=><span key={name}><b>{value}</b>{name}</span>)}</div></div></>}
    <p role="status" className="feedback">{message}</p>
    {purchase && <Confirm title={'Beli '+purchase.name+'?'} label="Konfirmasi pembelian" cancel={()=>setBuyId('')} confirm={()=>void transact(purchase.id,true,category==='technique')}><p>Gunakan {purchase.price} Koin Pasundan. Sisa saldo setelah pembelian {profile.coins-purchase.price} koin.</p></Confirm>}
  </section>
}
