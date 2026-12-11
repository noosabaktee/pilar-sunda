import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { registry } from '../content/registry'
import type { ArenaHandle } from './arena'
import { defaultBindings, fallbackBindings, keyboardCommand, keyLabel, touchCommand } from './bindings'
import type { CompletedMatch, GameSettings, MatchConfig, TrainingOptions } from './contracts'
import { TouchControls } from './TouchControls'
import './arena.css'

type Panel = 'pause' | 'commands' | 'training' | 'quit' | null
interface Props { config: MatchConfig; settings: GameSettings; onResult: (value: CompletedMatch) => void; onQuit: () => void }
const trainingDefaults: TrainingOptions = { dummy: 'idle', refillHp: true, refillMeter: true, debug: false }

function Commands({ config, settings, facing }: Pick<Props, 'config' | 'settings'> & {facing(side:'p1'|'p2'):1|-1}) {
  const [side, setSide] = useState<'p1'|'p2'>('p1')
  const fighter = registry.fighterBuild(config[side].fighterId,config[side].techniqueId)
  const keys = { ...defaultBindings, ...settings.bindings } as Record<string, string>
  const controls = ['left','right','up','down','light','medium','heavy','guard','super']
  const labels = ['Kiri','Kanan','Lompat','Jongkok','Ringan','Sedang','Berat','Tangkis','Super']
  const [touchGuide,setTouchGuide]=useState(()=>window.matchMedia('(pointer: coarse)').matches)
  const command=(input:string)=>touchGuide?touchCommand(input,facing(side)):keyboardCommand(input,side,settings.bindings,facing(side))
  return <>
    <div className="arena-tabs">{(['p1','p2'] as const).map(p => <button key={p} aria-pressed={side === p} onClick={() => setSide(p)}>{p.toUpperCase()} · {registry.fighter(config[p].fighterId).name}</button>)}</div>
    <div className="arena-bindings">{controls.map((action, i) => {
      const key = side + '.' + action
      const alt = fallbackBindings[key as keyof typeof fallbackBindings]
      const usableAlt = alt && !Object.values(keys).includes(alt) && (!settings.bindings[key] || settings.bindings[key] === defaultBindings[key as keyof typeof defaultBindings])
      return <span key={action}><b>{labels[i]}</b> {keyLabel(keys[key])}{usableAlt ? '/' + keyLabel(alt) : ''}</span>
    })}</div>
    <label>Tampilkan perintah <select value={touchGuide?'touch':'keys'} onChange={e=>setTouchGuide(e.target.value==='touch')}><option value="keys">Keyboard</option><option value="touch">Pad sentuh</option></select></label>
    <p>Petarung menghadap {facing(side)===1?'kanan':'kiri'}. Ikuti urutannya. Tekan tombol yang dihubungkan tanda + bersamaan.</p>
    <div className="arena-moves">{fighter.moves.map(move => <div key={move.id}><kbd>{command(move.input)}</kbd><span>{move.name}</span>{move.meterCost > 0 && <small>{move.meterCost} tenaga</small>}</div>)}</div>
    <h3>Kombo</h3>{registry.combos.filter(c => c.fighterId === fighter.id).map(c => <div className="arena-combo" key={c.name}><strong>{c.name}</strong><span>{c.steps.map(id => command(fighter.moves.find(m => m.id === id)!.input)).join(' → ')} · {c.expectedHits} hit · {c.verifiedDamage} DMG</span></div>)}
    <p>Gamepad standar · stik/pad arah, A ringan, X sedang, B berat, LB tangkis, Y super, Start jeda.</p>
  </>
}

export default function MatchHost({ config, settings, onResult, onQuit }: Props) {
  const mount = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const status = useRef<HTMLOutputElement>(null)
  const game = useRef<ArenaHandle | null>(null)
  const props = useRef({ config, settings, onResult })
  props.current = { config, settings, onResult }
  const [attempt, retry] = useState(0)
  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [panel, setPanel] = useState<Panel>(null)
  const [portrait, setPortrait] = useState(false)
  const [training, setTraining] = useState(trainingDefaults)
  const trainingRef = useRef(training)
  trainingRef.current = training
  const panelRef = useRef<Panel>(panel)
  const rotateRef = useRef(false)
  const updatePanel = (next: Panel) => {
    panelRef.current = next
    game.current?.pause(Boolean(next) || rotateRef.current)
    setPanel(next)
  }
  const esc = () => {
    if (rotateRef.current) return
    const current = panelRef.current
    updatePanel(current === 'pause' ? null : 'pause')
  }
  const escRef = useRef(esc)
  escRef.current = esc
  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    setError(''); setReady(false); setProgress(0)
    const host = mount.current
    if (!host) return
    const freeze = () => { if (document.hidden) updatePanel('pause') }
    const blur = () => updatePanel('pause')
    const query = window.matchMedia('(orientation: portrait) and (max-width: 850px)')
    const orient = () => {
      rotateRef.current = query.matches
      setPortrait(query.matches)
      if (query.matches) updatePanel('pause')
    }
    orient()
    query.addEventListener('change', orient, { signal })
    window.addEventListener('blur', blur, { signal })
    document.addEventListener('visibilitychange', freeze, { signal })
    const initial = props.current
    void import('./arena').then(({ openArena }) => openArena(host, initial.config, initial.settings, {
      progress: setProgress, error: setError,
      ready: () => { setReady(true) },
      result: value => props.current.onResult(value), pause: () => escRef.current(),
      status: line => { if (status.current) status.current.value = line },
    }, signal)).then(handle => {
      if (signal.aborted) { handle?.destroy(); return }
      game.current = handle
      handle?.training(trainingRef.current)
      handle?.pause(Boolean(panelRef.current) || rotateRef.current)
    }).catch((e: unknown) => { if (!signal.aborted) setError(e instanceof Error ? e.message : 'Arena tidak dapat dibuka') })
    return () => {
      controller.abort()
      game.current?.destroy()
      game.current = null
    }
  }, [config.matchId, attempt])
  useEffect(() => { game.current?.training(training) }, [training])
  const needsDialog = ready && (Boolean(panel) || portrait)
  useEffect(() => {
    const node = dialog.current
    if (needsDialog && node && !node.open) node.showModal()
    if (!needsDialog && node?.open) node.close()
  }, [needsDialog])
  const title = portrait ? 'Putar perangkat' : panel === 'commands' ? 'Daftar jurus' : panel === 'training' ? 'Pengaturan latihan' : panel === 'quit' ? 'Keluar dari arena?' : 'Jeda'
  return <main className={'arena-shell' + (settings.crt ? ' arena-crt' : '')} style={{ '--touch-scale': settings.touchScale } as CSSProperties}>
    <header className="arena-toolbar"><div><span className="arena-mode">{config.mode === 'quick' ? 'QUICK FIGHT' : config.mode === 'versus' ? 'LOCAL VERSUS' : 'TRAINING'}</span><span className="arena-place">{registry.stage(config.stageId).name.split(' — ')[0]}</span></div>
      <nav aria-label="Menu pertandingan">
        {config.mode === 'training' && <button disabled={!ready} onClick={() => updatePanel('training')}>Latihan</button>}
        <button disabled={!ready} onClick={() => updatePanel('commands')}>Jurus</button>
        <button disabled={!ready} onClick={() => updatePanel('pause')}>Ⅱ Jeda</button>
      </nav>
    </header>
    <div className="arena-surface" ref={mount} />
    {!ready && !error && <section className="arena-loader" role="status"><h2>Menyiapkan arena</h2><progress max={100} value={progress} aria-label="Progres aset"/><b>{progress}%</b></section>}
    {error && <section className="arena-loader" role="alert"><h2>Gagal memuat arena</h2><p>{error}</p><button onClick={() => retry(n => n + 1)}>Coba lagi</button><button onClick={onQuit}>Menu utama</button></section>}
    <output className="arena-sr" ref={status} aria-label="Status pertarungan" aria-live="off" />
    {ready && config.mode !== 'versus' && <TouchControls fighterId={config.p1.fighterId} techniqueId={config.p1.techniqueId} getInput={() => game.current?.input}/>}
    <dialog ref={dialog} className="arena-dialog" aria-labelledby="arena-dialog-title" onCancel={e => { e.preventDefault(); esc() }}>
      <h2 id="arena-dialog-title">{title}</h2>
      {portrait ? <><p>Mainkan dalam posisi lanskap. Pertarungan dijeda.</p><button onClick={() => { setPortrait(false); rotateRef.current = false; updatePanel('quit') }}>Keluar ke menu</button></> :
        panel === 'commands' ? <><Commands config={config} settings={settings} facing={side=>game.current?.facing(side) ?? (side==='p1'?1:-1)}/><button onClick={() => updatePanel(null)}>Kembali bertarung</button></> :
        panel === 'training' ? <><label>Lawan latihan<select value={training.dummy} onChange={e => setTraining(t => ({...t, dummy: e.target.value as TrainingOptions['dummy']}))}>
          <option value="idle">Diam</option><option value="guard">Tangkis</option><option value="jump">Lompat</option></select></label>
          {([['refillHp', 'Pulihkan HP'], ['refillMeter', 'Isi tenaga'], ['debug', 'Tampilkan hitbox']] as const).map(([key,label]) =>
            <label key={key}><input type="checkbox" checked={training[key]} onChange={e => setTraining(t => ({...t,[key]:e.target.checked}))}/>{label}</label>)}
          <button onClick={() => { game.current?.reset(); updatePanel(null) }}>Reset posisi</button><button onClick={() => updatePanel(null)}>Kembali bertarung</button></> :
        panel === 'quit' ? <><p>Pertandingan ini berakhir tanpa hadiah.</p><button onClick={() => updatePanel('pause')}>Batal</button><button onClick={onQuit}>Ya, keluar</button></> :
        <><button onClick={() => updatePanel(null)}>Lanjutkan</button><button onClick={() => updatePanel('commands')}>Daftar jurus</button>
          {config.mode === 'training' && <button onClick={() => updatePanel('training')}>Pengaturan latihan</button>}
          <button onClick={() => updatePanel('quit')}>Keluar ke menu</button></>}
    </dialog>
  </main>
}
