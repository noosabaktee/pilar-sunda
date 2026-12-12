import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { registry } from '../../content/registry'
import { assetUrl, type GameSettings } from '../contracts'
import { REVEAL_MS_PER_CHAR, type DialogueLine } from './dialogue'
import type { StoryHandle, StoryMode, StoryPlan } from './openStory'
import '../arena.css'
import './story.css'

interface Props {
  /** Toolbar heading, e.g. the chapter and node name. */
  title: string
  plan: StoryPlan
  settings: GameSettings
  onComplete(): void
  onQuit(): void
  /** A scene's music cue; see StoryCallbacks.music. */
  onMusic(track: string, skipped: boolean): void
}
type Line = DialogueLine & { revealed: boolean }

/** Hosts one story screen: the Phaser stage, dialogue overlay, walk prompt and touch controls. */
export default function StoryHost({ title, plan, settings, onComplete, onQuit, onMusic }: Props) {
  const mount = useRef<HTMLDivElement>(null)
  const handle = useRef<StoryHandle | null>(null)
  const done = useRef(onComplete)
  done.current = onComplete
  const cue = useRef(onMusic)
  cue.current = onMusic
  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState<StoryMode>('loading')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [line, setLine] = useState<Line | null>(null)
  const [prompt, setPrompt] = useState<string | null>(null)

  useEffect(() => {
    const host = mount.current
    if (!host) return
    const controller = new AbortController()
    setError('')
    setMode('loading')
    void import('./openStory').then(({ openStory }) => openStory(host, plan, settings, {
      progress: setProgress, error: setError, mode: setMode, line: setLine, prompt: setPrompt,
      music: (track, skipped) => cue.current(track, skipped),
      complete: () => done.current(),
    }, controller.signal)).then(story => {
      if (controller.signal.aborted) story?.destroy()
      else handle.current = story
    }).catch((e: unknown) => {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Adegan tidak dapat dibuka')
    })
    return () => {
      controller.abort()
      handle.current?.destroy()
      handle.current = null
    }
    // A plan is fixed for the lifetime of this screen; only a retry reopens it.
  }, [attempt])

  const steer = (direction: -1 | 0 | 1) => (e: PointerEvent) => {
    e.preventDefault()
    handle.current?.steer(direction)
  }
  const confirm = () => handle.current?.confirm()

  return <main className={'arena-shell story-shell' + (settings.crt ? ' arena-crt' : '')} style={{ '--touch-scale': settings.touchScale } as CSSProperties}>
    <header className="arena-toolbar">
      <div><span className="arena-mode">ADVENTURE</span><span className="arena-place">{title}</span></div>
      <nav aria-label="Menu cerita">
        {mode === 'scene' && <button onClick={() => handle.current?.skip()}>Lewati ⏭</button>}
        <button onClick={onQuit}>Keluar</button>
      </nav>
    </header>
    <div className="arena-surface" ref={mount}/>
    {mode === 'loading' && !error && <section className="arena-loader" role="status">
      <h2>Menyiapkan adegan</h2><progress max={100} value={progress} aria-label="Progres aset"/><b>{progress}%</b>
    </section>}
    {error && <section className="arena-loader" role="alert">
      <h2>Adegan gagal dimuat</h2><p>{error}</p>
      <button onClick={() => setAttempt(n => n + 1)}>Coba lagi</button><button onClick={onQuit}>Kembali ke peta</button>
    </section>}
    {line && <DialogueBox line={line} reduced={settings.reducedMotion} onContinue={confirm}/>}
    {mode === 'walk' && !line && <>
      <p className="story-prompt" role="status">{prompt ?? 'Berjalanlah dengan ← → atau A/D.'}</p>
      <div className="story-pad" aria-label="Kontrol jalan">
        <button aria-label="Jalan ke kiri" onPointerDown={steer(-1)} onPointerUp={steer(0)} onPointerCancel={steer(0)} onPointerLeave={steer(0)}>◀</button>
        <button aria-label="Jalan ke kanan" onPointerDown={steer(1)} onPointerUp={steer(0)} onPointerCancel={steer(0)} onPointerLeave={steer(0)}>▶</button>
        <button className="story-talk" disabled={!prompt?.startsWith('Bicara')} onClick={confirm}>Bicara</button>
      </div>
    </>}
  </main>
}

/**
 * A subtitle line with the speaker's portrait. Characters fade in by CSS delay
 * alone, so the reveal needs no React render per character.
 */
function DialogueBox({ line, reduced, onContinue }: { line: Line; reduced: boolean; onContinue(): void }) {
  const skin = line.skinId ? registry.skin(line.skinId) : null
  const portrait = skin ? assetUrl(skin.assetFolder + '/selection.png') : null
  const instant = line.revealed || reduced
  return <section className={'story-line' + (line.narration ? ' narration' : '')} aria-live="polite" onClick={onContinue}>
    {portrait && <span className="story-portrait">
      <img src={portrait} alt=""/>
      {line.tint && <i style={{ background: line.tint, maskImage: `url("${portrait}")`, WebkitMaskImage: `url("${portrait}")` }}/>}
    </span>}
    <div className="story-text">
      {!line.narration && <b>{line.speaker}</b>}
      <p key={line.id + (instant ? '-shown' : '')} aria-label={line.text}>
        {instant ? line.text : Array.from(line.text, (char, i) =>
          <span key={i} aria-hidden="true" style={{ animationDelay: i * REVEAL_MS_PER_CHAR + 'ms' }}>{char}</span>)}
      </p>
      <small>Lanjut ▸ Enter / Spasi / klik</small>
    </div>
  </section>
}
