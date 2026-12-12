import { useCallback, useEffect, useState } from 'react'
import { defaultBindings, fallbackBindings, keyLabel } from '../game/bindings'
import type { GameSettings } from '../game/contracts'
import { reservedKeys } from '../repositories/profile'
import { Back, Confirm } from './arcade'
import { commit, repository, useProfile } from './profileStore'

type BindingId = keyof typeof defaultBindings
type UpdateSettings = (patch: Partial<GameSettings>) => void

const ACTIONS: Record<string, string> = {
  left: 'Kiri', right: 'Kanan', up: 'Lompat', down: 'Jongkok', light: 'Ringan', medium: 'Sedang', heavy: 'Berat', guard: 'Tangkis', super: 'Super',
}
const VOLUMES = [['master', 'Utama'], ['music', 'Musik'], ['sfx', 'Efek suara']] as const
const PLAYERS = ['p1', 'p2'] as const
const actionName = (id: string) => ACTIONS[id.split('.')[1]]

// -----------------------------------------------------------------------------
// Panels
// -----------------------------------------------------------------------------

function AudioPanel({ settings, update }: { settings: GameSettings; update: UpdateSettings }) {
  return <section className="setting-panel"><h2>Audio</h2>
    {VOLUMES.map(([key, name]) => <label className="range-field" key={key}>{name}
      <input aria-label={'Volume ' + name.toLowerCase()} type="range" min="0" max="1" step=".05" value={settings[key]}
        onChange={e => update({ [key]: Number(e.target.value) })}/>
      <output>{Math.round(settings[key] * 100)}%</output>
    </label>)}
    <label className="check-field">
      <input type="checkbox" checked={settings.mute} onChange={e => update({ mute: e.target.checked })}/> Senyapkan audio
    </label>
  </section>
}

function DisplayPanel({ settings, update }: { settings: GameSettings; update: UpdateSettings }) {
  return <section className="setting-panel"><h2>Tampilan & sentuhan</h2>
    <label className="check-field">
      <input type="checkbox" checked={settings.reducedMotion} onChange={e => update({ reducedMotion: e.target.checked })}/> Kurangi gerakan dan efek
    </label>
    <label className="check-field">
      <input type="checkbox" checked={settings.crt} onChange={e => update({ crt: e.target.checked })}/> Efek layar CRT
    </label>
    <label className="range-field">Kontrol sentuh
      <input aria-label="Ukuran kontrol sentuh" type="range" min=".75" max="1.25" step=".05" value={settings.touchScale}
        onChange={e => update({ touchScale: Number(e.target.value) })}/>
      <output>{Math.round(settings.touchScale * 100)}%</output>
    </label>
  </section>
}

/** While a binding is selected, the next allowed key press becomes its new key. */
function useKeyCapture(binding: string, bindings: GameSettings['bindings'], done: (message: string) => void, report: (message: string) => void) {
  useEffect(() => {
    if (!binding) return
    const handle = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.repeat) return
      if (e.code === 'Escape') { done(''); return }
      if (reservedKeys.has(e.code) || e.ctrlKey || e.altKey || e.metaKey || !/^[A-Za-z0-9]+$/.test(e.code)) {
        report('Tombol ini digunakan untuk navigasi. Pilih tombol lain.')
        return
      }
      const taken = Object.entries({ ...defaultBindings, ...bindings }).some(([id, key]) => key === e.code && id !== binding)
      if (taken) { report('Tombol sudah dipakai. Pilih tombol lain.'); return }
      void commit(repository.updateSettings({ bindings: { ...bindings, [binding]: e.code } }))
        .then(r => report(r.ok ? 'Tombol diperbarui.' : r.message))
      done('')
    }
    window.addEventListener('keydown', handle, true)
    return () => window.removeEventListener('keydown', handle, true)
  }, [binding, bindings, done, report])
}

function KeyBindingsPanel({ settings }: { settings: GameSettings }) {
  const [player, setPlayer] = useState<typeof PLAYERS[number]>('p1')
  const [binding, rebind] = useState('')
  const [message, report] = useState('')
  const finish = useCallback((text: string) => { rebind(''); report(text) }, [])
  useKeyCapture(binding, settings.bindings, finish, report)

  const used: string[] = Object.values({ ...defaultBindings, ...settings.bindings })
  const keys = (Object.entries(defaultBindings) as [BindingId, string][]).filter(([id]) => id.startsWith(player + '.'))
  const label = (id: BindingId, code: string) => {
    if (binding === id) return '…'
    // The fallback key also works while the default key is in use and the fallback is free.
    const alt = fallbackBindings[id as keyof typeof fallbackBindings]
    const showAlt = alt && !used.includes(alt) && (!settings.bindings[id] || settings.bindings[id] === code)
    return keyLabel(settings.bindings[id] ?? code) + (showAlt ? ' / ' + keyLabel(alt) : '')
  }
  return <section className="setting-panel"><h2>Tombol keyboard</h2>
    <div className="filter-row">
      {PLAYERS.map((p, i) => <button key={p} aria-pressed={player === p} onClick={() => { setPlayer(p); finish('') }}>
        Pemain {i + 1}
      </button>)}
    </div>
    <div className="key-grid">
      {keys.map(([id, code]) => <button key={id} aria-label={'Ubah tombol ' + actionName(id)} aria-pressed={binding === id}
        onClick={() => { rebind(id); report('Tekan tombol baru atau Esc untuk batal.') }}>
        <span>{actionName(id)}</span><kbd>{label(id, code)}</kbd>
      </button>)}
    </div>
    <p className="assist">Lempar dengan ringan + sedang. Esc membuka jeda.</p>
    <p role="status">{message}</p>
  </section>
}

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

export function Settings({ back }: { back(): void }) {
  const { settings } = useProfile(s => s.profile)
  const [resetting, setResetting] = useState(false)
  const [message, report] = useState('')
  const update: UpdateSettings = patch => void commit(repository.updateSettings(patch)).then(r => { if (!r.ok) report(r.message) })
  const reset = () => void commit(repository.reset()).then(r => {
    setResetting(false)
    report(r.durable ? 'Simpanan direset.' : r.warning)
  })
  return <section className="inner-page">
    <Back onClick={back}/>
    <div className="page-head"><h1>Pengaturan</h1></div>
    <div className="settings-layout">
      <div>
        <AudioPanel settings={settings} update={update}/>
        <DisplayPanel settings={settings} update={update}/>
      </div>
      <KeyBindingsPanel settings={settings}/>
    </div>
    {message && <p role="status">{message}</p>}
    <button className="secondary reset-profile" onClick={() => setResetting(true)}>Reset simpanan</button>
    {resetting && <Confirm title="Reset semua progres?" label="Ya, reset simpanan" cancel={() => setResetting(false)} confirm={reset}>
      <p>Saldo, kostum, rekor, dan pengaturan akan kembali ke kondisi awal.</p>
    </Confirm>}
  </section>
}
