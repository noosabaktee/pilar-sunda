import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { registry } from '../content/registry'
import type { CompletedMatch, GameSettings, MatchConfig, MatchDecor, TrainingOptions } from './contracts'
import { CommandList } from './match/CommandList'
import { TrainingPanel } from './match/TrainingPanel'
import { useArenaSession, type Panel } from './match/useArenaSession'
import { TouchControls } from './TouchControls'
import './arena.css'

interface Props {
  config: MatchConfig
  settings: GameSettings
  onResult: (value: CompletedMatch) => void
  onQuit: () => void
  /** Story fights: enemy name, tint and toolbar title. */
  decor?: MatchDecor
  /** Replaces the quit warning, which otherwise mentions forfeited coins. */
  quitNote?: string
}

const TRAINING_DEFAULTS: TrainingOptions = { dummy: 'idle', refillHp: true, refillMeter: true, debug: false }
const MODE_LABEL = { quick: 'QUICK FIGHT', versus: 'LOCAL VERSUS', training: 'TRAINING', adventure: 'ADVENTURE' } as const
const PANEL_TITLE: Record<Exclude<Panel, null>, string> = {
  pause: 'Jeda', commands: 'Daftar jurus', training: 'Pengaturan latihan', quit: 'Keluar dari arena?',
}

/** Hosts one match: toolbar, Phaser surface, touch controls and the pause/training dialogs. */
export default function MatchHost({ config, settings, onResult, onQuit, decor, quitNote }: Props) {
  const [training, setTraining] = useState(TRAINING_DEFAULTS)
  const session = useArenaSession(config, settings, onResult, training, decor)
  const { ready, panel, portrait, showPanel } = session
  const dialog = useRef<HTMLDialogElement>(null)
  const needsDialog = ready && (Boolean(panel) || portrait)

  useEffect(() => {
    const node = dialog.current
    if (needsDialog && node && !node.open) node.showModal()
    if (!needsDialog && node?.open) node.close()
  }, [needsDialog])

  const getInput = () => session.game.current?.input
  const isTraining = config.mode === 'training'
  const facing = (side: 'p1' | 'p2') => session.game.current?.facing(side) ?? (side === 'p1' ? 1 : -1)
  const title = portrait ? 'Putar perangkat' : PANEL_TITLE[panel ?? 'pause']

  return <main className={'arena-shell' + (settings.crt ? ' arena-crt' : '')} style={{ '--touch-scale': settings.touchScale } as CSSProperties}>
    <header className="arena-toolbar">
      <div><span className="arena-mode">{decor?.title ?? MODE_LABEL[config.mode]}</span><span className="arena-place">{registry.stage(config.stageId).name.split(' — ')[0]}</span></div>
      <nav aria-label="Menu pertandingan">
        {isTraining && <button disabled={!ready} onClick={() => showPanel('training')}>Latihan</button>}
        <button disabled={!ready} onClick={() => showPanel('commands')}>Jurus</button>
        <button disabled={!ready} onClick={() => showPanel('pause')}>Ⅱ Jeda</button>
      </nav>
    </header>
    <div className="arena-surface" ref={session.mount}/>
    {!ready && !session.error && <section className="arena-loader" role="status">
      <h2>Menyiapkan arena</h2><progress max={100} value={session.progress} aria-label="Progres aset"/><b>{session.progress}%</b>
    </section>}
    {session.error && <section className="arena-loader" role="alert">
      <h2>Gagal memuat arena</h2><p>{session.error}</p>
      <button onClick={session.retry}>Coba lagi</button><button onClick={onQuit}>Menu utama</button>
    </section>}
    <output className="arena-sr" ref={session.status} aria-label="Status pertarungan" aria-live="off"/>
    {ready && (config.mode === 'versus'
      ? <>
        <TouchControls compact side={0} fighterId={config.p1.fighterId} techniqueId={config.p1.techniqueId} getInput={getInput}/>
        <TouchControls compact side={1} fighterId={config.p2.fighterId} techniqueId={config.p2.techniqueId} getInput={getInput}/>
      </>
      : <TouchControls side={0} fighterId={config.p1.fighterId} techniqueId={config.p1.techniqueId} getInput={getInput}/>)}
    <dialog ref={dialog} className="arena-dialog" aria-labelledby="arena-dialog-title" onCancel={e => { e.preventDefault(); session.togglePause() }}>
      <h2 id="arena-dialog-title">{title}</h2>
      {portrait
        ? <><p>Mainkan dalam posisi lanskap. Pertarungan dijeda.</p><button onClick={session.leavePortrait}>Keluar ke menu</button></>
        : panel === 'commands'
          ? <><CommandList config={config} settings={settings} facing={facing}/><button onClick={() => showPanel(null)}>Kembali bertarung</button></>
          : panel === 'training'
            ? <TrainingPanel options={training} onChange={setTraining}
              onReset={() => { session.game.current?.reset(); showPanel(null) }} onClose={() => showPanel(null)}/>
            : panel === 'quit'
              ? <><p>{quitNote ?? 'Pertandingan ini berakhir tanpa hadiah.'}</p><button onClick={() => showPanel('pause')}>Batal</button><button onClick={onQuit}>Ya, keluar</button></>
              : <PauseMenu training={isTraining} show={showPanel}/>}
    </dialog>
  </main>
}

function PauseMenu({ training, show }: { training: boolean; show(panel: Panel): void }) {
  return <>
    <button onClick={() => show(null)}>Lanjutkan</button>
    <button onClick={() => show('commands')}>Daftar jurus</button>
    {training && <button onClick={() => show('training')}>Pengaturan latihan</button>}
    <button onClick={() => show('quit')}>Keluar ke menu</button>
  </>
}
