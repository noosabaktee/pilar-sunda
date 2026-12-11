import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { registry } from '../content/registry'
import { assetUrl } from '../game/contracts'
import type { Mode } from '../core'
import { modes } from '../modes'

export function ItemIcon({ name, size = 24 }: { name: string; size?: number }) {
  return <img className="item-icon" alt="" width={size} height={size} src={assetUrl('ui/' + name + '.png')} />
}
type GlyphName = 'volume'|'mute'|'settings'|'chevron'|'back'|'location'|'wardrobe'|'shop'|'pad'|'keys'|'check'
const paths: Record<GlyphName, ReactNode> = {
  volume: <><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 8c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/></>,
  mute: <><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="m16 9 5 6m0-6-5 6"/></>,
  settings: <><path d="m9 3-.6 2.4-2 .9L4 5.7l-2 3.5 1.8 1.7v2.2L2 14.8l2 3.5 2.4-.6 2 .9L9 21h5l.7-2.4 2-.9 2.4.6 2-3.5-1.8-1.7v-2.2l1.8-1.7-2-3.5-2.4.6-2-.9L14 3Z"/><circle cx="11.6" cy="12" r="3"/></>,
  chevron: <path d="m8 5 7 7-7 7"/>, back: <path d="m12 5-7 7 7 7M5 12h15"/>,
  location: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/></>,
  wardrobe: <path d="m8 3 1 2h6l1-2 6 3-3 6-2-1v10H7V11l-2 1-3-6Z"/>,
  shop: <><path d="M3 10h18l-2-6H5zM5 11v9h14v-9M9 20v-6h6v6"/></>,
  pad: <><path d="M7 7h10c2 0 3 2 4 7l.4 2.8c0 1.7-1.8 2.8-3 1.5l-3.2-3H9l-3.2 3c-1.2 1.3-3 .2-3-1.5l.4-2.8C4 9 5 7 7 7Z"/><path d="M7 9.5v4M5 11.5h4M15 11.5h.5m2.5 1.5h.5"/></>,
  keys: <><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h2m2 0h2m2 0h2m2 0h2M5 12h2m2 0h2m2 0h2m2 0h2M8 15h8"/></>,
  check: <path d="m4 12 5 5L20 6"/>,
}
export function Glyph({ name, size = 18 }: { name: GlyphName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="miter" strokeLinecap="square">{paths[name]}</svg>
}
export function Coin({ value }: { value: number }) {
  return <span className="coin-amount" aria-label={value + ' Koin Pasundan'}><ItemIcon name="coin" size={21}/>{value.toLocaleString('id-ID')}</span>
}
export function Back({ onClick }: { onClick(): void }) {
  return <button className="back-control" onClick={onClick}><Glyph name="back" size={16}/> Kembali</button>
}
export function Portrait({ skinId, className = '' }: { skinId: string; className?: string }) {
  const skin = registry.skin(skinId)
  return <img className={'portrait ' + className} src={assetUrl(skin.assetFolder + '/selection.png')} alt={registry.fighter(skin.fighterId).name + ' · ' + skin.name}/>
}
const metadata = import.meta.glob<{ default: Record<string, { frames: number; fps: number; phases?: {impact:number} }> }>('/public/assets/characters/*/*/animations.json', { eager: true })
export function Idle({ skinId }: { skinId: string }) {
  return <SpritePreview skinId={skinId} animation="idle" label={'Posisi siap · ' + registry.skin(skinId).name}/>
}
export function SpritePreview({ skinId, animation, label, still=false }: { skinId:string; animation:string; label:string; still?:boolean }) {
  const folder = registry.skin(skinId).assetFolder
  const strip = metadata['/public/assets/' + folder + '/animations.json'].default[animation]
  const style = {
    backgroundImage: 'url("' + assetUrl(folder + '/' + animation + '.png') + '")',
    '--frames': strip.frames, '--duration': strip.frames / strip.fps + 's',
    '--impact': 100*(strip.phases?.impact ?? 0)/Math.max(1,strip.frames-1)+'%',
  } as CSSProperties
  return <div className={'idle-strip'+(still?' pose-still':'')} style={style} role="img" aria-label={label}/>
}
export function Confirm({ title, children, cancel, confirm, label }: {title: string; children: ReactNode; cancel(): void; confirm(): void; label: string}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close() }, [])
  return <dialog className="confirm-panel" aria-label={title} ref={ref} onCancel={e => { e.preventDefault(); cancel() }}>
    <h2>{title}</h2><div>{children}</div><div className="action-row"><button className="secondary" autoFocus onClick={cancel}>Batal</button><button className="primary" onClick={confirm}>{label}</button></div>
  </dialog>
}

export function Home({ play }: { play(mode: Mode): void }) {
  return <>
    <section className="title-scene" style={{backgroundImage:'url("' + assetUrl('stages/tatar-pasundan/title.png') + '")'}}>
      <div className="hero-shade"/>
      <div className="hero-copy">
        <div className="title-kicker"><span/> THE LEGEND OF PASUNDAN</div>
        <h1 className="wordmark" aria-label="Pilar Sunda"><span>PILAR</span><strong>SUNDA</strong></h1>
        <button className="play-cta" onClick={() => play('quick')}><span aria-hidden="true">▶</span> Mulai bertarung <Glyph name="chevron"/></button>
      </div>
      <div className="hero-location"><Glyph name="location" size={14}/> Tatar Pasundan</div>
      <i className="view-corner tl"/><i className="view-corner tr"/><i className="view-corner bl"/><i className="view-corner br"/>
    </section>
    <section className="mode-section">
      <div className="section-label"><i/> <h2>Mode permainan</h2><div className="ruling"/></div>
      <div className="mode-grid">{Object.values(modes).map(mode => {
        return <button key={mode.id} className={'mode-card ' + mode.id} disabled={!mode.enabled} onClick={() => { if (mode.enabled) play(mode.id) }}>
          <span className="card-top"><span className="mode-icon"><ItemIcon name={mode.icon} size={28}/></span><span className="mode-key">{mode.key}</span></span>
          <span className="mode-name">{mode.name}</span><span className="mode-detail">{mode.detail}</span>
          {mode.enabled && <span className="card-arrow"><Glyph name="chevron" size={14}/></span>}
        </button>
      })}</div>
    </section>
  </>
}
