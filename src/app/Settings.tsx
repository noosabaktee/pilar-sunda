import { useEffect, useState } from 'react'
import { defaultBindings, fallbackBindings, keyLabel } from '../game/bindings'
import type { GameSettings } from '../game/contracts'
import { reservedKeys } from '../repositories/profile'
import { Back, Confirm } from './arcade'
import { commit, repository, useProfile } from './profileStore'

const actions: Record<string,string> = { left:'Kiri', right:'Kanan', up:'Lompat', down:'Jongkok', light:'Ringan', medium:'Sedang', heavy:'Berat', guard:'Tangkis', super:'Super' }
export function Settings({ back }: { back(): void }) {
  const { settings } = useProfile(s => s.profile)
  const [resetting, setResetting] = useState(false)
  const [binding, rebind] = useState('')
  const [message, report] = useState('')
  const [player, setPlayer] = useState('p1')
  const update = (patch: Partial<GameSettings>) => void commit(repository.updateSettings(patch)).then(r => { if (!r.ok) report(r.message) })
  useEffect(() => {
    if (!binding) return
    const handle = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopImmediatePropagation()
      if (e.repeat) return
      if (e.code === 'Escape') { rebind(''); report(''); return }
      if (reservedKeys.has(e.code) || e.ctrlKey || e.altKey || e.metaKey || !/^[A-Za-z0-9]+$/.test(e.code)) { report('Tombol ini digunakan untuk navigasi. Pilih tombol lain.'); return }
      if (Object.entries({ ...defaultBindings, ...settings.bindings }).some(([id, key]) => key === e.code && id !== binding)) { report('Tombol sudah dipakai. Pilih tombol lain.'); return }
      void commit(repository.updateSettings({ bindings: { ...settings.bindings, [binding]: e.code } })).then(r => {
        report(r.ok ? 'Tombol diperbarui.' : r.message)
      })
      rebind('')
    }
    window.addEventListener('keydown', handle, true)
    return () => window.removeEventListener('keydown', handle, true)
  }, [binding, settings.bindings])
  return <section className="inner-page"><Back onClick={back}/><div className="page-head"><h1>Pengaturan</h1></div><div className="settings-layout">
    <div><section className="setting-panel"><h2>Audio</h2>
      {([['master','Utama'],['music','Musik'],['sfx','Efek suara']] as const).map(([k,name]) => <label className="range-field" key={k}>{name}<input aria-label={'Volume ' + name.toLowerCase()} type="range" min="0" max="1" step=".05" value={settings[k]} onChange={e => update({[k]:Number(e.target.value)})}/><output>{Math.round(settings[k] * 100)}%</output></label>)}
      <label className="check-field"><input type="checkbox" checked={settings.mute} onChange={e => update({mute:e.target.checked})}/> Senyapkan audio</label>
    </section><section className="setting-panel"><h2>Tampilan & sentuhan</h2>
      <label className="check-field"><input type="checkbox" checked={settings.reducedMotion} onChange={e => update({reducedMotion:e.target.checked})}/> Kurangi gerakan dan efek</label>
      <label className="check-field"><input type="checkbox" checked={settings.crt} onChange={e => update({crt:e.target.checked})}/> Efek layar CRT</label>
      <label className="range-field">Kontrol sentuh<input aria-label="Ukuran kontrol sentuh" type="range" min=".75" max="1.25" step=".05" value={settings.touchScale} onChange={e => update({touchScale:Number(e.target.value)})}/><output>{Math.round(settings.touchScale*100)}%</output></label>
    </section></div>
    <section className="setting-panel"><h2>Tombol keyboard</h2><div className="filter-row">{['p1','p2'].map((p,i) => <button key={p} aria-pressed={player === p} onClick={() => {setPlayer(p); rebind(''); report('')}}>Pemain {i+1}</button>)}</div>
      <div className="key-grid">{Object.entries(defaultBindings).filter(([id]) => id.startsWith(player+'.')).map(([id,code]) => {
        const alt = fallbackBindings[id as keyof typeof fallbackBindings]
        const used: string[] = Object.values({...defaultBindings,...settings.bindings})
        const available = alt && !used.includes(alt) && (!settings.bindings[id] || settings.bindings[id] === code)
        return <button key={id} aria-label={'Ubah tombol ' + actions[id.split('.')[1]]} aria-pressed={binding===id} onClick={() => { rebind(id); report('Tekan tombol baru atau Esc untuk batal.') }}><span>{actions[id.split('.')[1]]}</span><kbd>{binding === id ? '…' : keyLabel(settings.bindings[id] ?? code) + (available ? ' / ' + keyLabel(alt) : '')}</kbd></button>
      })}</div><p className="assist">Lempar dengan ringan + sedang. Esc membuka jeda.</p><p role="status">{message}</p>
    </section>
    </div><button className="secondary reset-profile" onClick={() => setResetting(true)}>Reset simpanan</button>
    {resetting && <Confirm title="Reset semua progres?" label="Ya, reset simpanan" cancel={() => setResetting(false)} confirm={() => { void commit(repository.reset()).then(r => {setResetting(false); report(r.durable ? 'Simpanan direset.' : r.warning)}) }}><p>Saldo, kostum, rekor, dan pengaturan akan kembali ke kondisi awal.</p></Confirm>}
  </section>
}
