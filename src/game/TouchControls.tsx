import { useState, type PointerEvent } from 'react'
import { Button } from '../core'
import { registry } from '../content/registry'
import type { ArenaInput } from './input'

const attacks = [
  ['L', 'Serangan ringan', Button.Light], ['M', 'Serangan sedang', Button.Medium], ['H', 'Serangan berat', Button.Heavy],
  ['G', 'Tangkis', Button.Guard], ['S', 'Super', Button.Super],
] as const

export function TouchControls({ fighterId, techniqueId, getInput }: { fighterId: string; techniqueId?:string; getInput: () => ArenaInput | undefined }) {
  const specials = registry.fighterBuild(fighterId,techniqueId).moves.filter(m => m.id.startsWith('special'))
  const [selected, setSelected] = useState(specials[0]?.id ?? '')
  function steer(e: PointerEvent<HTMLButtonElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = 2 * (e.clientX - r.left) / r.width - 1
    const y = 2 * (e.clientY - r.top) / r.height - 1
    let mask = 0
    if (x < -.28) mask |= Button.Left
    if (x > .28) mask |= Button.Right
    if (y < -.28) mask |= Button.Up
    if (y > .28) mask |= Button.Down
    getInput()?.touch(e.pointerId, mask)
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    e.currentTarget.classList.remove('pressed')
    getInput()?.touch(e.pointerId, 0)
  }
  return <div className="arena-touch" aria-label="Kontrol sentuh">
    <button type="button" className="arena-dpad" aria-label="Pad arah" onPointerDown={e => {
      e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); steer(e)
    }} onPointerMove={steer} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <span className="d-up">▲</span><span className="d-left">◀</span><span className="d-middle">◆</span><span className="d-right">▶</span><span className="d-down">▼</span>
    </button>
    <div className="arena-shortcuts">
      <select value={selected} aria-label="Pilih jurus cepat" onChange={e => setSelected(e.target.value)}>
        {specials.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
      <button type="button" aria-label="Lepaskan jurus pilihan" onClick={() => getInput()?.special(selected)}>Jurus</button>
    </div>
    <div className="arena-attacks">
      {attacks.map(([label, name, mask]) => <button key={label} type="button" aria-label={name} data-button={label}
        onPointerDown={e => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.classList.add('pressed'); getInput()?.touch(e.pointerId, mask) }}
        onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>{label}</button>)}
    </div>
  </div>
}
