import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { registry } from '../content/registry'
import type { Mode } from '../core'
import { setMenuMusic, uiSound, unlockAudio } from '../game/audio'
import { assetUrl, type CompletedMatch, type MatchConfig } from '../game/contracts'
import { PROFILE_KEY, type MatchReceipt } from '../repositories/profile'
import { Coin, Glyph, Home, ItemIcon, Portrait } from './arcade'
import { modes } from '../modes'
import { Inventory } from './Inventory'
import { Fighters, Stages, Versus } from './Selection'
import { Settings } from './Settings'
import { commit, refreshProfile, repository, useProfile } from './profileStore'

const MatchHost = lazy(() => import('../game/MatchHost'))
type Screen = 'home'|'fighters'|'stage'|'vs'|'fight'|'result'|'collection'|'shop'|'settings'
const titleArt = 'stages/tatar-pasundan/title.png'
function nextMatch(config: MatchConfig): MatchConfig {
  const numbers = crypto.getRandomValues(new Uint32Array(4))
  return { ...config, matchId: Array.from(numbers, n => n.toString(16).padStart(8,'0')).join(''), seed: numbers[0] }
}
function defaultMatch(mode: Mode): MatchConfig {
  const [first,second] = registry.fighters.filter(f => f.unlocked)
  const { equippedSkinByFighter, equippedTechniqueByFighter } = useProfile.getState().profile
  return nextMatch({ mode, stageId: registry.stages.find(s => s.unlocked)!.id, matchId: '', seed: 0, difficulty:'normal',
    p1: { fighterId:first.id,skinId:equippedSkinByFighter[first.id],techniqueId:equippedTechniqueByFighter[first.id] }, p2: { fighterId:second.id,skinId:equippedSkinByFighter[second.id],techniqueId:equippedTechniqueByFighter[second.id] } })
}
function useBoot() {
  const [attempt, retry] = useState(0)
  const [status, set] = useState({ loaded:0,total:1,error:'' })
  useEffect(() => {
    let active = true
    const files = [titleArt, ...['coin','sword','bolt','shield','maung','lock'].map(name=>'ui/'+name+'.png')]
    const total = files.length + 1
    set({loaded:0,total,error:''})
    const count = () => { if (active) set(v => ({...v,loaded:v.loaded+1})) }
    void refreshProfile().then(count)
    const images = files.map(file => {
      const img = new Image()
      img.onload = count
      img.onerror = () => { if (active) set(v => ({...v,error:'Gagal memuat ' + file})) }
      img.src = assetUrl(file)
      return img
    })
    return () => { active = false; images.forEach(img => {img.onload=null; img.onerror=null}) }
  }, [attempt])
  return {...status, retry:()=>retry(n=>n+1)}
}

export default function App() {
  const { profile, warning, pending } = useProfile()
  const { settings } = profile
  const [screen, navigate] = useState<Screen>('home')
  const [config, configure] = useState<MatchConfig>(() => defaultMatch('quick'))
  const [finished, finish] = useState<CompletedMatch | null>(null)
  const [receipt, setReceipt] = useState<MatchReceipt | null>(null)
  const [settlementError, setSettlementError] = useState('')
  const [retryMessage, setRetryMessage] = useState('')
  const [controls, showControls] = useState(false)
  const boot = useBoot()
  const body = useRef<HTMLDivElement>(null)
  const ready = boot.loaded === boot.total && !boot.error
  const goHome = useCallback(() => navigate('home'), [])
  const back = useCallback(() => navigate(s => s === 'vs' ? 'stage' : s === 'stage' ? 'fighters' : 'home'), [])

  useEffect(() => {
    const key = (e: StorageEvent) => { if (!e.key || e.key === PROFILE_KEY) void refreshProfile() }
    window.addEventListener('storage',key)
    window.addEventListener('pointerdown',unlockAudio)
    window.addEventListener('keydown',unlockAudio)
    return () => { window.removeEventListener('storage',key); window.removeEventListener('pointerdown',unlockAudio); window.removeEventListener('keydown',unlockAudio) }
  }, [])
  useEffect(() => {
    setMenuMusic(ready && screen!=='fight',settings)
  }, [screen,ready,settings])
  useEffect(() => () => setMenuMusic(false,useProfile.getState().profile.settings), [])
  useEffect(() => {
    if (screen==='fight') return
    body.current?.focus({preventScroll:true})
    window.scrollTo(0,0)
    const handle = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return
      const el = e.target as HTMLElement
      if (e.key==='Escape') { if (controls) showControls(false); else back(); return }
      if (el.matches('input,select,textarea') || !['ArrowDown','ArrowRight','ArrowUp','ArrowLeft','Enter'].includes(e.key)) return
      if (e.key==='Enter') {
        if (el===body.current || el===document.body) { e.preventDefault(); body.current?.querySelector<HTMLButtonElement>('main button:not(:disabled)')?.click() }
        return
      }
      const visible = Array.from(document.querySelectorAll<HTMLButtonElement>('.shell button:not(:disabled), .shell select')).filter(b=>b.offsetWidth>0)
      if (!visible.length) return
      const idx = visible.indexOf(document.activeElement as HTMLButtonElement)
      const step = e.key==='ArrowDown' || e.key==='ArrowRight' ? 1 : -1
      e.preventDefault()
      visible[(idx+step+visible.length)%visible.length].focus()
      uiSound('ui_move',useProfile.getState().profile.settings)
    }
    window.addEventListener('keydown',handle)
    return () => window.removeEventListener('keydown',handle)
  }, [screen,controls,back,ready])

  const play = (mode: Mode) => { showControls(false); configure(defaultMatch(mode)); navigate('fighters') }
  const complete = useCallback((outcome: CompletedMatch) => {
    finish(outcome); setReceipt(null); setSettlementError(''); navigate('result')
    void commit(repository.settleMatch(outcome)).then(r => {
      if (r.ok && r.value) setReceipt(r.value)
      else setSettlementError(r.message)
    })
  }, [])
  const retrySave = () => void commit(repository.retrySave()).then(r => setRetryMessage(r.ok ? '' : r.message))
  if (!ready) return <main className="startup-screen" aria-busy={!boot.error}><ItemIcon name="maung" size={56}/><h1>PILAR SUNDA</h1>{boot.error ? <><p role="alert">{boot.error}</p><button className="primary" onClick={boot.retry}>Coba lagi</button></> : <><p role="status">Menyiapkan permainan…</p><progress max={boot.total} value={boot.loaded} aria-label="Memuat permainan"/></>}</main>
  if (screen==='fight') return <Suspense fallback={<main className="boot"><h1>Memuat arena…</h1></main>}><MatchHost key={config.matchId} config={config} settings={settings} onResult={complete} onQuit={goHome}/></Suspense>
  const selectProps = {config,update:configure,back}
  const winner = finished?.winner === 2 ? config.p2 : config.p1
  return <div className={'shell' + (settings.crt?' crt-shell':'') + (settings.reducedMotion?' reduced':'')} ref={body} tabIndex={-1}
    onClickCapture={e => { const button=(e.target as HTMLElement).closest('button:not(:disabled)'); if (button) {unlockAudio();uiSound(button.matches('.back-control')?'ui_back':'ui_confirm',settings)} }}>
    <header className="mast"><div className="mast-inner">
      <button className="brand" onClick={goHome} aria-label="Pilar Sunda · Menu utama"><span className="brand-mark"><ItemIcon name="maung" size={31}/></span><span>PILAR <b>SUNDA</b></span></button>
      <nav className="mast-nav" aria-label="Navigasi utama">{([['home','Arena','pad'],['collection','Koleksi','wardrobe'],['shop','Toko','shop']] as const).map(([to,label,icon]) =>
        <button key={to} aria-current={screen===to?'page':undefined} onClick={() => navigate(to)}><Glyph name={icon} size={16}/>{label}</button>)}</nav>
      <div className="mast-tools"><Coin value={profile.coins}/><span className="tool-divider"/><button className="icon-button" aria-label={settings.mute ? 'Aktifkan audio' : 'Senyapkan audio'} title={settings.mute ? 'Aktifkan audio' : 'Senyapkan audio'} onClick={() => void commit(repository.updateSettings({mute:!settings.mute}))}><Glyph name={settings.mute?'mute':'volume'}/></button><button className="icon-button" aria-label="Pengaturan" aria-current={screen==='settings'?'page':undefined} title="Pengaturan" onClick={() => navigate('settings')}><Glyph name="settings"/></button></div>
    </div></header>
    <main className="page-body">
      {warning && <aside role="alert" className="save-warning">{warning} {pending && <button onClick={retrySave}>Coba simpan lagi</button>} {retryMessage!==warning && retryMessage}</aside>}
      {screen==='home' && <Home play={play}/>}
      {screen==='fighters' && <Fighters {...selectProps} next={() => navigate('stage')}/>}
      {screen==='stage' && <Stages {...selectProps} next={() => navigate('vs')}/>}
      {screen==='vs' && <Versus {...selectProps} next={() => navigate('fight')}/>}
      {(screen==='shop'||screen==='collection') && <Inventory key={screen} shop={screen==='shop'} back={back}/>}
      {screen==='settings' && <Settings back={back}/>}
      {screen==='result' && finished && <section className="inner-page result"><p className="overline">{modes[config.mode].name} · Hasil pertandingan</p>
        <h1>{finished.winner==='draw'?'Pertarungan seri':config.mode==='quick'?(finished.winner===1?'Kemenangan!':'Kalah bertarung'):'Pemain '+finished.winner+' menang!'}</h1>
        <div className="result-body"><div className="result-art">{finished.winner==='draw' ? <><Portrait skinId={config.p1.skinId}/><Portrait skinId={config.p2.skinId}/></> : <Portrait skinId={winner.skinId}/>}</div><div className="result-details">
        {finished.winner!=='draw' && <><h2>{registry.fighter(winner.fighterId).name}</h2><p>{registry.fighter(winner.fighterId).victory}</p></>}
        <div className="scoreline"><span>P1 <b>{finished.rounds[0]}</b></span><em>{finished.reason==='ko'?'K.O.':'Waktu habis'}</em><span><b>{finished.rounds[1]}</b> P2</span></div>
        {receipt && <p className="award">Hadiah pertandingan <b>+{receipt.coinsAwarded} Koin Pasundan</b></p>}
        </div></div>
        {settlementError && <p role="alert">{settlementError} <button className="secondary" onClick={() => complete(finished)}>Hitung ulang</button></p>}
        <div className="action-row"><button className="primary" onClick={() => {configure(nextMatch(config)); navigate('vs')}}>Tanding ulang</button><button className="secondary" onClick={() => {configure(nextMatch(config)); navigate('fighters')}}>Ganti petarung</button><button className="secondary" onClick={goHome}>Menu utama</button></div>
      </section>}
    </main>
    <footer className="basebar"><div className="footer-inner"><span><Glyph name="keys" size={16}/><kbd>↑</kbd><kbd>↓</kbd> Navigasi <i/> <kbd>Enter</kbd> Pilih</span>
      <button aria-expanded={controls} onClick={() => showControls(!controls)}><Glyph name="pad" size={16}/> Panduan kontrol</button></div>
      {controls && <div className="control-help"><p>Gerak dan jurus dapat diubah di Pengaturan. Buka daftar jurus di arena untuk kombinasi tiap petarung.</p><button className="secondary" onClick={() => {showControls(false);navigate('settings')}}>Lihat tombol</button><button className="secondary" onClick={() => showControls(false)}>Tutup</button></div>}
    </footer>
  </div>
}
