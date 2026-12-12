import { useEffect, type RefObject } from 'react'
import { uiSound } from '../game/audio'
import { useProfile } from './profileStore'

const NAVIGATION_KEYS = ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Enter']

interface MenuKeyboard {
  /** Off during a fight: the arena owns the keyboard. */
  enabled: boolean
  body: RefObject<HTMLDivElement | null>
  /** Changes whenever focus should return to the top of the page (new screen, boot finished). */
  page: string
  /** Escape closes this first when open. */
  overlayOpen: boolean
  closeOverlay(): void
  back(): void
}

/**
 * Arrow keys move focus through the visible menu controls, Enter activates the
 * first main button when nothing is focused, and Escape goes back.
 */
export function useMenuKeyboard({ enabled, body, page, overlayOpen, closeOverlay, back }: MenuKeyboard) {
  useEffect(() => {
    if (!enabled) return
    body.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    const handle = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return
      const el = e.target as HTMLElement
      if (e.key === 'Escape') {
        if (overlayOpen) closeOverlay()
        else back()
        return
      }
      if (el.matches('input,select,textarea') || !NAVIGATION_KEYS.includes(e.key)) return
      if (e.key === 'Enter') {
        if (el === body.current || el === document.body) {
          e.preventDefault()
          body.current?.querySelector<HTMLButtonElement>('main button:not(:disabled)')?.click()
        }
        return
      }
      const visible = Array.from(document.querySelectorAll<HTMLElement>('.shell button:not(:disabled), .shell select'))
        .filter(b => b.offsetWidth > 0)
      if (!visible.length) return
      const index = visible.indexOf(document.activeElement as HTMLElement)
      const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1
      e.preventDefault()
      visible[(index + step + visible.length) % visible.length].focus()
      uiSound('ui_move', useProfile.getState().profile.settings)
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [enabled, body, page, overlayOpen, closeOverlay, back])
}
