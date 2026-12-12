import { useCallback, useEffect, useRef, useState } from 'react'
import type { ArenaHandle } from '../arena'
import type { CompletedMatch, GameSettings, MatchConfig, MatchDecor, TrainingOptions } from '../contracts'

export type Panel = 'pause' | 'commands' | 'training' | 'quit' | null

const PORTRAIT_QUERY = '(orientation: portrait) and (max-width: 850px)'

/**
 * Owns one Phaser arena for a match: loading, retry, pause panels, focus loss
 * and orientation. React state changes only on these coarse events, never per tick.
 */
export function useArenaSession(config: MatchConfig, settings: GameSettings, onResult: (value: CompletedMatch) => void,
  training: TrainingOptions, decor?: MatchDecor) {
  const mount = useRef<HTMLDivElement>(null)
  const status = useRef<HTMLOutputElement>(null)
  const game = useRef<ArenaHandle | null>(null)
  const latest = useRef({ settings, onResult, training, decor })
  latest.current = { settings, onResult, training, decor }
  const [attempt, setAttempt] = useState(0)
  const [progress, setProgress] = useState(0)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState('')
  const [panel, setPanel] = useState<Panel>(null)
  const [portrait, setPortrait] = useState(false)
  const panelRef = useRef<Panel>(null)
  const rotateRef = useRef(false)

  const showPanel = useCallback((next: Panel) => {
    panelRef.current = next
    game.current?.pause(Boolean(next) || rotateRef.current)
    setPanel(next)
  }, [])

  const togglePause = useCallback(() => {
    if (rotateRef.current) return
    showPanel(panelRef.current === 'pause' ? null : 'pause')
  }, [showPanel])

  const leavePortrait = useCallback(() => {
    setPortrait(false)
    rotateRef.current = false
    showPanel('quit')
  }, [showPanel])

  useEffect(() => {
    const host = mount.current
    if (!host) return
    const controller = new AbortController()
    const signal = controller.signal
    setError('')
    setReady(false)
    setProgress(0)

    const query = window.matchMedia(PORTRAIT_QUERY)
    const orient = () => {
      rotateRef.current = query.matches
      setPortrait(query.matches)
      if (query.matches) showPanel('pause')
    }
    orient()
    query.addEventListener('change', orient, { signal })
    window.addEventListener('blur', () => showPanel('pause'), { signal })
    document.addEventListener('visibilitychange', () => { if (document.hidden) showPanel('pause') }, { signal })

    const initial = latest.current
    void import('../arena').then(({ openArena }) => openArena(host, config, initial.settings, {
      progress: setProgress,
      error: setError,
      ready: () => setReady(true),
      result: value => latest.current.onResult(value),
      pause: togglePause,
      status: line => { if (status.current) status.current.value = line },
    }, signal, initial.decor)).then(handle => {
      if (signal.aborted) {
        handle?.destroy()
        return
      }
      game.current = handle
      handle?.training(latest.current.training)
      handle?.pause(Boolean(panelRef.current) || rotateRef.current)
    }).catch((e: unknown) => {
      if (!signal.aborted) setError(e instanceof Error ? e.message : 'Arena tidak dapat dibuka')
    })

    return () => {
      controller.abort()
      game.current?.destroy()
      game.current = null
    }
    // Only a new match id or a retry opens a fresh arena; settings apply from the next match.
  }, [config.matchId, attempt, showPanel, togglePause])

  useEffect(() => { game.current?.training(training) }, [training])

  return {
    mount, status, game, ready, progress, error, panel, portrait,
    retry: () => setAttempt(n => n + 1), showPanel, togglePause, leavePortrait,
  }
}
