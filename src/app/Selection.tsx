import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { registry } from '../content/registry'
import type { Difficulty } from '../core'
import { defaultBindings, keyLabel } from '../game/bindings'
import { assetUrl, type MatchConfig } from '../game/contracts'
import { modes } from '../modes'
import { Back, Glyph, ItemIcon, Portrait } from './arcade'
import { useProfile } from './profileStore'
import { TechniquePicker } from './Techniques'

type SelectionProps = { config: MatchConfig; update(value: MatchConfig): void; next(): void; back(): void }
type Side = 'p1' | 'p2'
type Pick = MatchConfig['p1']

const SIDES: readonly Side[] = ['p1', 'p2']
const SWIPE_DISTANCE = 45
const VERSUS_POSTER_MS = 3500

// -----------------------------------------------------------------------------
// Fighter selection
// -----------------------------------------------------------------------------

function fighterStyle(fighterId: string) {
  return registry.fighter(fighterId).moves.some(m => m.projectile) ? 'Petir · Jarak jauh' : 'Silat · Jarak dekat'
}

interface FighterPanelProps {
  side: Side
  role: string
  pick: Pick
  /** Locked skin being previewed, or '' to show the picked one. */
  preview: string
  backdrop: string
  showVs: boolean
  cycle(step: number): void
  setPreview(skinId: string): void
  update(pick: Pick): void
}

function FighterPanel({ side, role, pick, preview, backdrop, showVs, cycle, setPreview, update }: FighterPanelProps) {
  const profile = useProfile(s => s.profile)
  const fighter = registry.fighter(pick.fighterId)
  const shown = registry.skin(preview || pick.skinId)
  const skins = registry.skins.filter(s => s.fighterId === fighter.id)
  return <section className={'entry-panel side-' + side} aria-label={role}>
    <div className="entry-illustration" style={{ backgroundImage: backdrop }}>
      <div className="entry-figure"><Portrait skinId={shown.id}/></div>
      <div className="entry-info">
        <b className="role-tag">{role}</b><p>{fighter.title}</p><span>{fighterStyle(fighter.id)}</span><small>{fighter.hp} HP</small>
      </div>
    </div>
    <div className="entry-picker">
      <button aria-label={'Petarung sebelumnya untuk ' + role} onClick={() => cycle(-1)}>‹</button>
      <span className="fighter-name" aria-live="polite">{fighter.name}</span>
      <button aria-label={'Petarung berikutnya untuk ' + role} onClick={() => cycle(1)}>›</button>
    </div>
    <div className="swatches" role="group" aria-label={'Kostum ' + role}>
      {skins.map(s => {
        const owned = profile.ownedSkinIds.includes(s.id)
        return <button key={s.id} aria-label={s.name} aria-pressed={shown.id === s.id}
          title={owned ? s.name : 'Pratinjau · ' + s.price + ' koin'}
          onClick={() => {
            setPreview(owned ? '' : s.id)
            if (owned) update({ ...pick, skinId: s.id })
          }}>
          <Portrait skinId={s.id}/><span>{s.name}</span>{!owned && <ItemIcon name="lock" size={13}/>}
        </button>
      })}
    </div>
    {preview && <p className="preview-note" role="status">
      {shown.name} · {shown.price} koin di Toko. Pilih kostum milikmu untuk bertarung.
    </p>}
    <TechniquePicker key={fighter.id} role={role} skinId={shown.id} side={side}
      selected={pick.techniqueId ?? profile.equippedTechniqueByFighter[fighter.id]}
      onPick={techniqueId => update({ ...pick, techniqueId })}/>
    {showVs && <strong className="matchup-vs" aria-hidden="true">VS</strong>}
  </section>
}

export function Fighters({ config: draft, update, next, back }: SelectionProps) {
  const profile = useProfile(s => s.profile)
  const [preview, setPreview] = useState<Record<Side, string>>({ p1: '', p2: '' })
  // A technique that is no longer owned falls back to the equipped one.
  const owned = (pick: Pick): Pick => pick.techniqueId && profile.ownedTechniqueIds.includes(pick.techniqueId)
    ? pick : { ...pick, techniqueId: profile.equippedTechniqueByFighter[pick.fighterId] }
  const config = { ...draft, p1: owned(draft.p1), p2: owned(draft.p2) }
  const roster = registry.fighters.filter(f => f.unlocked)
  const backdrop = [...registry.stage(config.stageId).layers].reverse().map(layer => 'url("' + assetUrl(layer.file) + '")').join(',')
  const bindings = { ...defaultBindings, ...profile.settings.bindings }
  const label = (id: keyof typeof defaultBindings) => keyLabel(bindings[id])
  const previewing = !!(preview.p1 || preview.p2)

  function selectFighter(side: Side, fighterId: string) {
    update({ ...config, [side]: {
      fighterId,
      skinId: profile.equippedSkinByFighter[fighterId],
      techniqueId: profile.equippedTechniqueByFighter[fighterId],
    } })
    setPreview(current => ({ ...current, [side]: '' }))
  }
  function cycle(side: Side, step: number) {
    const index = roster.findIndex(f => f.id === config[side].fighterId)
    selectFighter(side, roster[(index + step + roster.length) % roster.length].id)
  }

  return <section className="inner-page selection-room">
    <div className="draft-head">
      <div><p className="overline">{modes[config.mode].name}</p><h1>Pilih petarung</h1></div>
      <Back onClick={back}/>
    </div>
    <div className="matchup">
      {SIDES.map((side, index) => <FighterPanel key={side} side={side} pick={config[side]} preview={preview[side]}
        role={side === 'p1' ? 'Pemain 1' : modes[config.mode].rival} backdrop={backdrop} showVs={index === 0}
        cycle={step => cycle(side, step)}
        setPreview={skinId => setPreview(current => ({ ...current, [side]: skinId }))}
        update={pick => update({ ...config, [side]: pick })}/>)}
    </div>
    <div className="draft-bottom">
      <div>
        {config.mode === 'versus' && <p className="assist">
          Gunakan satu keyboard, dua gamepad, atau bagi layar sentuh: Pemain 1 di kiri, Pemain 2 di kanan.
        </p>}
        <p className="assist controls-keyboard">
          P1 · Gerak {label('p1.left')}/{label('p1.right')} · Serang {label('p1.light')}/{label('p1.medium')}/{label('p1.heavy')} · Tangkis {label('p1.guard')} · Super {label('p1.super')}
        </p>
        <p className="assist controls-touch">Pad arah dan tombol serang dapat disentuh bersamaan.</p>
      </div>
      <button className="primary" disabled={previewing} onClick={() => { update(config); next() }}>
        Lanjut <Glyph name="chevron"/>
      </button>
    </div>
  </section>
}

// -----------------------------------------------------------------------------
// Stage selection
// -----------------------------------------------------------------------------

const DIFFICULTIES: readonly (readonly [Difficulty, string, string])[] = [
  ['easy', 'Mudah', 'Reaksi santai'],
  ['normal', 'Normal', 'Reaksi sigap'],
  ['hard', 'Sulit', 'Reaksi cepat'],
]

function DifficultyPicker({ value, change }: { value: Difficulty; change(level: Difficulty): void }) {
  return <fieldset className="levels"><legend>Kesulitan CPU</legend>
    {DIFFICULTIES.map(([id, name, title], i) =>
      <button key={id} aria-label={name} aria-pressed={value === id} onClick={() => change(id)}>
        <span aria-hidden="true">{'◆'.repeat(i + 1)}</span><strong>{name}</strong><small>{title}</small>
      </button>)}
  </fieldset>
}

/** Horizontal swipe on touch screens; vertical drags still scroll the page. */
function useSwipe(slide: (step: number) => void) {
  const start = useRef<[number, number] | null>(null)
  return {
    onTouchStart(e: TouchEvent) {
      const t = e.touches[0]
      start.current = e.touches.length === 1 ? [t.clientX, t.clientY] : null
    },
    onTouchCancel() { start.current = null },
    onTouchEnd(e: TouchEvent) {
      const from = start.current
      start.current = null
      if (!from) return
      const dx = e.changedTouches[0].clientX - from[0], dy = e.changedTouches[0].clientY - from[1]
      if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) slide(dx < 0 ? 1 : -1)
    },
  }
}

export function Stages({ config, update, next, back }: SelectionProps) {
  const stage = registry.stage(config.stageId)
  const available = registry.stages.filter(s => s.unlocked)
  const index = available.findIndex(s => s.id === stage.id)
  const [direction, setDirection] = useState(1)
  function slide(step: number) {
    setDirection(step)
    update({ ...config, stageId: available[(index + step + available.length) % available.length].id })
  }
  const swipe = useSwipe(slide)
  return <section className="inner-page">
    <Back onClick={back}/>
    <div className="page-head">
      <div><p className="overline">{modes[config.mode].name}</p><h1>Pilih arena</h1></div>
      <span className="phase-title">Petarung <b>›</b> Arena <b>›</b> Duel</span>
    </div>
    <section className="venue-slider" aria-label="Pilihan arena" aria-roledescription="karusel" tabIndex={0} {...swipe}
      onKeyDown={e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        slide(e.key === 'ArrowLeft' ? -1 : 1)
      }}>
      <div className={'venue-slide ' + (direction < 0 ? 'slide-back' : '')} key={stage.id}>
        {stage.layers.map(layer => <img key={layer.file} alt="" src={assetUrl(layer.file)}/>)}
      </div>
      <div className="venue-caption" aria-live="polite" aria-atomic="true">
        <small>Arena {index + 1} / {available.length}</small><h2>{stage.name}</h2>
      </div>
      {available.length > 1 && <>
        <button className="venue-prev" aria-label="Arena sebelumnya" onClick={() => slide(-1)}>‹</button>
        <button className="venue-next" aria-label="Arena berikutnya" onClick={() => slide(1)}>›</button>
      </>}
    </section>
    <div className="stage-actions">
      {config.mode === 'quick' && <DifficultyPicker value={config.difficulty} change={difficulty => update({ ...config, difficulty })}/>}
      <button className="primary" onClick={next}>Masuk arena <Glyph name="chevron"/></button>
    </div>
  </section>
}

// -----------------------------------------------------------------------------
// Versus poster
// -----------------------------------------------------------------------------

function contenderRole(mode: MatchConfig['mode'], index: number) {
  if (index === 0) return 'Pemain 1'
  return mode === 'quick' ? 'CPU' : mode === 'training' ? 'Dummy' : 'Pemain 2'
}

export function Versus({ config, next, back }: Omit<SelectionProps, 'update'>) {
  const begin = useRef(next)
  begin.current = next
  useEffect(() => {
    const timer = window.setTimeout(() => begin.current(), VERSUS_POSTER_MS)
    return () => clearTimeout(timer)
  }, [config.matchId])
  return <section className="inner-page">
    <Back onClick={back}/>
    <p className="overline versus-caption">{modes[config.mode].name} · {registry.stage(config.stageId).name}</p>
    <div className="duel-poster">
      {[config.p1, config.p2].map((p, i) => <div key={i} className={'contender contender-' + i}>
        <small>{contenderRole(config.mode, i)}</small>
        <Portrait skinId={p.skinId}/>
        <h1>{registry.fighter(p.fighterId).name}</h1>
        <p>{registry.skin(p.skinId).name}</p>
      </div>)}
      <strong className="vs-mark">VS</strong>
    </div>
    <div className="action-row poster-action">
      <button className="primary" onClick={next}><ItemIcon name="sword" size={20}/> Mulai sekarang</button>
    </div>
  </section>
}
