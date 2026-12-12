import { lazy, Suspense, useCallback, useEffect, useRef, useState, type MouseEvent } from 'react'
import { setMenuMusic, uiSound, unlockAudio } from '../game/audio'
import type { CompletedMatch, MatchConfig } from '../game/contracts'
import { PROFILE_KEY, type MatchReceipt } from '../repositories/profile'
import type { Mode } from '../core'
import { Home } from './arcade'
import { Inventory } from './Inventory'
import { defaultMatch, loadMatchHost, nextMatch, prefetchArena } from './matchSetup'
import { commit, refreshProfile, repository, useProfile } from './profileStore'
import { Fighters, Stages, Versus } from './Selection'
import { Settings } from './Settings'
import { AppFooter } from './shell/AppFooter'
import { AppHeader } from './shell/AppHeader'
import { ResultScreen } from './shell/ResultScreen'
import { previousScreen, type Screen } from './shell/screens'
import { StartupScreen } from './shell/StartupScreen'
import { useBoot } from './useBoot'
import { useMenuKeyboard } from './useMenuKeyboard'

const MatchHost = lazy(loadMatchHost)

/** Keeps the profile in sync with other tabs and unlocks audio on the first gesture. */
function useWindowListeners() {
  useEffect(() => {
    const storage = (e: StorageEvent) => { if (!e.key || e.key === PROFILE_KEY) void refreshProfile() }
    window.addEventListener('storage', storage)
    window.addEventListener('pointerdown', unlockAudio)
    window.addEventListener('keydown', unlockAudio)
    return () => {
      window.removeEventListener('storage', storage)
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
    }
  }, [])
}

/** Plays the menu theme outside fights; stops it on unmount. */
function useMenuMusic(playing: boolean) {
  const settings = useProfile(s => s.profile.settings)
  useEffect(() => { setMenuMusic(playing, settings) }, [playing, settings])
  useEffect(() => () => setMenuMusic(false, useProfile.getState().profile.settings), [])
}

/** Settles a finished match once and remembers the receipt or error for the result screen. */
function useSettlement() {
  const [finished, finish] = useState<CompletedMatch | null>(null)
  const [receipt, setReceipt] = useState<MatchReceipt | null>(null)
  const [error, setError] = useState('')
  const settle = useCallback((outcome: CompletedMatch) => {
    finish(outcome)
    setReceipt(null)
    setError('')
    void commit(repository.settleMatch(outcome)).then(r => {
      if (r.ok && r.value) setReceipt(r.value)
      else setError(r.message)
    })
  }, [])
  return { finished, receipt, error, settle }
}

export default function App() {
  const { profile, warning, pending } = useProfile()
  const { settings } = profile
  const [screen, navigate] = useState<Screen>('home')
  const [config, configure] = useState<MatchConfig>(() => defaultMatch('quick'))
  const [controlsOpen, showControls] = useState(false)
  const [retryMessage, setRetryMessage] = useState('')
  const settlement = useSettlement()
  const boot = useBoot()
  const body = useRef<HTMLDivElement>(null)

  const goHome = useCallback(() => navigate('home'), [])
  const back = useCallback(() => navigate(previousScreen), [])
  const closeControls = useCallback(() => showControls(false), [])

  useWindowListeners()
  useMenuMusic(boot.ready && screen !== 'fight')
  useMenuKeyboard({
    enabled: screen !== 'fight', body, page: screen + boot.ready,
    overlayOpen: controlsOpen, closeOverlay: closeControls, back,
  })
  useEffect(() => { if (screen === 'fighters') prefetchArena() }, [screen])

  const { settle } = settlement
  const complete = useCallback((outcome: CompletedMatch) => {
    settle(outcome)
    navigate('result')
  }, [settle])
  const play = (mode: Mode) => {
    showControls(false)
    configure(defaultMatch(mode))
    navigate('fighters')
  }
  const restart = (to: Screen) => {
    configure(nextMatch(config))
    navigate(to)
  }
  const retrySave = () => void commit(repository.retrySave()).then(r => setRetryMessage(r.ok ? '' : r.message))
  const clickSound = (e: MouseEvent) => {
    const button = (e.target as HTMLElement).closest('button:not(:disabled)')
    if (!button) return
    unlockAudio()
    uiSound(button.matches('.back-control') ? 'ui_back' : 'ui_confirm', settings)
  }

  if (!boot.ready) return <StartupScreen boot={boot}/>
  if (screen === 'fight') {
    return <Suspense fallback={<main className="boot"><h1>Memuat arena…</h1></main>}>
      <MatchHost key={config.matchId} config={config} settings={settings} onResult={complete} onQuit={goHome}/>
    </Suspense>
  }

  const selectProps = { config, update: configure, back }
  const shellClass = 'shell' + (settings.crt ? ' crt-shell' : '') + (settings.reducedMotion ? ' reduced' : '')
  const { finished } = settlement
  return <div className={shellClass} ref={body} tabIndex={-1} onClickCapture={clickSound}>
    <AppHeader screen={screen} navigate={navigate}/>
    <main className="page-body">
      {warning && <aside role="alert" className="save-warning">
        {warning} {pending && <button onClick={retrySave}>Coba simpan lagi</button>} {retryMessage !== warning && retryMessage}
      </aside>}
      {screen === 'home' && <Home play={play}/>}
      {screen === 'fighters' && <Fighters {...selectProps} next={() => navigate('stage')}/>}
      {screen === 'stage' && <Stages {...selectProps} next={() => navigate('vs')}/>}
      {screen === 'vs' && <Versus {...selectProps} next={() => navigate('fight')}/>}
      {(screen === 'shop' || screen === 'collection') && <Inventory key={screen} shop={screen === 'shop'} back={back}/>}
      {screen === 'settings' && <Settings back={back}/>}
      {screen === 'result' && finished && <ResultScreen config={config} finished={finished}
        receipt={settlement.receipt} settlementError={settlement.error} retrySettlement={() => complete(finished)}
        rematch={() => restart('vs')} changeFighters={() => restart('fighters')} home={goHome}/>}
    </main>
    <AppFooter controlsOpen={controlsOpen} toggleControls={showControls} openSettings={() => navigate('settings')}/>
  </div>
}
