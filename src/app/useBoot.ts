import { useEffect, useState } from 'react'
import { assetUrl } from '../game/contracts'
import { refreshProfile } from './profileStore'

export const TITLE_ART = 'stages/tatar-pasundan/title.png'
const BOOT_ICONS = ['coin', 'sword', 'bolt', 'shield', 'maung', 'lock']

export interface BootStatus { loaded: number; total: number; error: string; ready: boolean; retry(): void }

/** Loads the profile and the menu images needed before the first screen. */
export function useBoot(): BootStatus {
  const [attempt, retry] = useState(0)
  const [status, set] = useState({ loaded: 0, total: 1, error: '' })
  useEffect(() => {
    let active = true
    const files = [TITLE_ART, ...BOOT_ICONS.map(name => 'ui/' + name + '.png')]
    set({ loaded: 0, total: files.length + 1, error: '' })
    const count = () => { if (active) set(v => ({ ...v, loaded: v.loaded + 1 })) }
    void refreshProfile().then(count)
    const images = files.map(file => {
      const img = new Image()
      img.onload = count
      img.onerror = () => { if (active) set(v => ({ ...v, error: 'Gagal memuat ' + file })) }
      img.src = assetUrl(file)
      return img
    })
    return () => {
      active = false
      images.forEach(img => { img.onload = null; img.onerror = null })
    }
  }, [attempt])
  const ready = status.loaded === status.total && !status.error
  return { ...status, ready, retry: () => retry(n => n + 1) }
}
