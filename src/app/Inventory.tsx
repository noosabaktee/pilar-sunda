import { useState } from 'react'
import { registry, type Skin, type Technique } from '../content/registry'
import { uiSound } from '../game/audio'
import { Back, Coin, Confirm, Glyph, Idle, ItemIcon, Portrait } from './arcade'
import { commit, repository, useProfile } from './profileStore'
import { TechniqueArt, TechniqueStats } from './Techniques'

type Category = 'skin' | 'technique'
type Transaction = { kind: 'buySkin' | 'equipSkin' | 'buyTechnique'; id: string }

/** Label for a buy button that may be short of coins. */
function priceLabel(shortfall: number, buy: string) {
  return shortfall > 0 ? 'Kurang ' + shortfall + ' koin' : buy
}

// -----------------------------------------------------------------------------
// Shop cards
// -----------------------------------------------------------------------------

function ShopSkinCard({ skin, busy, buy, equip }: { skin: Skin; busy: boolean; buy(): void; equip(): void }) {
  const profile = useProfile(s => s.profile)
  const owned = profile.ownedSkinIds.includes(skin.id)
  const worn = profile.equippedSkinByFighter[skin.fighterId] === skin.id
  const shortfall = skin.price - profile.coins
  const label = worn ? 'Sedang dipakai' : owned ? 'Pakai kostum' : priceLabel(shortfall, 'Beli kostum')
  return <article className={'market-item theme-' + skin.fighterId}>
    <div className="costume-art"><Idle skinId={skin.id}/></div>
    <div className="market-details">
      <small>{registry.fighter(skin.fighterId).name}</small>
      <h2>{skin.name}</h2>
      <p>{owned ? 'Dimiliki' : <Coin value={skin.price}/>}</p>
      <button className={owned ? 'secondary' : 'primary'} disabled={busy || worn || (!owned && shortfall > 0)}
        onClick={owned ? equip : buy}>{label}</button>
    </div>
  </article>
}

function ShopTechniqueCard({ technique: t, busy, buy }: { technique: Technique; busy: boolean; buy(): void }) {
  const profile = useProfile(s => s.profile)
  const owned = profile.ownedTechniqueIds.includes(t.id)
  const shortfall = t.price - profile.coins
  return <article className={'market-item technique-item theme-' + t.fighterId}>
    <div className="costume-art"><TechniqueArt technique={t} skinId={profile.equippedSkinByFighter[t.fighterId]}/></div>
    <div className="market-details">
      <small>{registry.fighter(t.fighterId).name} · {t.kind}</small>
      <h2>{t.name}</h2>
      <TechniqueStats technique={t}/>
      <p><Coin value={t.price}/></p>
      <button className={owned ? 'secondary' : 'primary'} disabled={busy || owned || shortfall > 0} onClick={buy}>
        {owned ? 'Dimiliki' : priceLabel(shortfall, 'Beli ' + t.kind)}
      </button>
    </div>
  </article>
}

function Shop({ busy, transact, askToBuy, category, setCategory }: {
  busy: boolean; transact(t: Transaction): void; askToBuy(id: string): void
  category: Category; setCategory(category: Category): void
}) {
  const [filter, setFilter] = useState('')
  const matches = (fighterId: string) => !filter || fighterId === filter
  const filters = [{ id: '', name: 'Semua' }, ...registry.fighters]
  return <>
    <div className="store-categories" role="group" aria-label="Kategori toko">
      <button aria-label="Kostum" title="Kostum" aria-pressed={category === 'skin'} onClick={() => setCategory('skin')}>
        <Glyph name="wardrobe" size={23}/>
      </button>
      <button aria-label="Jurus &amp; kombo" title="Jurus &amp; kombo" aria-pressed={category === 'technique'}
        onClick={() => setCategory('technique')}>
        <ItemIcon name="sword" size={26}/>
      </button>
    </div>
    <div className="filter-row" role="group" aria-label="Filter petarung">
      {filters.map(f => <button key={f.id} aria-pressed={f.id === filter} onClick={() => setFilter(f.id)}>{f.name}</button>)}
    </div>
    <div className="market-grid">
      {category === 'skin'
        ? registry.skins.filter(s => s.price > 0 && matches(s.fighterId)).map(s =>
          <ShopSkinCard key={s.id} skin={s} busy={busy} buy={() => askToBuy(s.id)}
            equip={() => transact({ kind: 'equipSkin', id: s.id })}/>)
        : registry.techniques.filter(t => t.price > 0 && matches(t.fighterId)).map(t =>
          <ShopTechniqueCard key={t.id} technique={t} busy={busy} buy={() => askToBuy(t.id)}/>)}
    </div>
  </>
}

// -----------------------------------------------------------------------------
// Collection
// -----------------------------------------------------------------------------

function Loadout({ fighterId, busy, equip }: { fighterId: string; busy: boolean; equip(skinId: string): void }) {
  const profile = useProfile(s => s.profile)
  const fighter = registry.fighter(fighterId)
  const worn = registry.skin(profile.equippedSkinByFighter[fighterId])
  const owned = registry.skins.filter(s => s.fighterId === fighterId && profile.ownedSkinIds.includes(s.id))
  return <article className={'loadout theme-' + fighterId}>
    <div className="loadout-hero">
      <Portrait skinId={worn.id}/>
      <div><small>Kostum aktif</small><h2>{fighter.name}</h2><strong>{worn.name}</strong></div>
    </div>
    <div className="swatches" aria-label={'Lemari ' + fighter.name}>
      {owned.map(s => <button key={s.id} disabled={busy} aria-label={'Pakai ' + s.name} aria-pressed={s.id === worn.id}
        onClick={() => { if (s.id !== worn.id) equip(s.id) }}>
        <Portrait skinId={s.id}/><span>{s.name}</span>
      </button>)}
    </div>
  </article>
}

function Collection({ busy, equip }: { busy: boolean; equip(skinId: string): void }) {
  const { stats } = useProfile(s => s.profile)
  const record = [['Menang', stats.wins], ['Kalah', stats.losses], ['Seri', stats.draws]] as const
  return <>
    <div className="loadouts">{registry.fighters.map(f => <Loadout key={f.id} fighterId={f.id} busy={busy} equip={equip}/>)}</div>
    <div className="record"><h3>Rekor Quick Fight</h3>
      <div>{record.map(([name, value]) => <span key={name}><b>{value}</b>{name}</span>)}</div>
    </div>
  </>
}

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

function run({ kind, id }: Transaction) {
  switch (kind) {
    case 'buySkin': return repository.purchaseSkin(id)
    case 'equipSkin': return repository.equipSkin(id)
    case 'buyTechnique': return repository.purchaseTechnique(id)
  }
}

export function Inventory({ shop, back }: { shop: boolean; back(): void }) {
  const profile = useProfile(s => s.profile)
  const [category, setCategory] = useState<Category>('skin')
  const [buyId, setBuyId] = useState('')
  const [message, report] = useState('')
  const [busy, setBusy] = useState(false)

  async function transact(transaction: Transaction) {
    if (busy) return
    setBusy(true)
    setBuyId('')
    try {
      const buying = transaction.kind !== 'equipSkin'
      const item = transaction.kind === 'buyTechnique' ? registry.technique(transaction.id) : registry.skin(transaction.id)
      const r = await commit(run(transaction))
      if (!r.ok) { report(r.message); return }
      uiSound(buying ? 'coin' : 'ui_confirm', profile.settings)
      report(item.name + (buying ? ' dibeli' : ' dipakai') + (r.durable ? '.' : ' untuk sesi ini.'))
    } finally { setBusy(false) }
  }
  const start = (t: Transaction) => void transact(t)

  const purchase = buyId ? (category === 'technique' ? registry.technique(buyId) : registry.skin(buyId)) : undefined
  return <section className="inner-page wardrobe">
    <Back onClick={back}/>
    <div className="page-head">
      <h1>{shop ? 'Toko' : 'Koleksi'}</h1>
      {shop ? <Coin value={profile.coins}/> : <span>{profile.ownedSkinIds.length} / {registry.skins.length} kostum</span>}
    </div>
    {shop
      ? <Shop busy={busy} transact={start} askToBuy={setBuyId} category={category}
        setCategory={c => { setCategory(c); report('') }}/>
      : <Collection busy={busy} equip={id => start({ kind: 'equipSkin', id })}/>}
    <p role="status" className="feedback">{message}</p>
    {purchase && <Confirm title={'Beli ' + purchase.name + '?'} label="Konfirmasi pembelian" cancel={() => setBuyId('')}
      confirm={() => start({ kind: category === 'technique' ? 'buyTechnique' : 'buySkin', id: purchase.id })}>
      <p>Gunakan {purchase.price} Koin Pasundan. Sisa saldo setelah pembelian {profile.coins - purchase.price} koin.</p>
    </Confirm>}
  </section>
}
