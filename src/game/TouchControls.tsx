import { useState, type PointerEvent } from 'react'
import { Button, isSpecialMove } from '../core'
import { registry } from '../content/registry'
import type { ArenaInput, Side } from './input'

const ATTACKS = [
  ['L', 'Serangan ringan', Button.Light], ['M', 'Serangan sedang', Button.Medium], ['H', 'Serangan berat', Button.Heavy],
  ['G', 'Tangkis', Button.Guard], ['S', 'Super', Button.Super],
] as const
/** Fraction of the pad radius treated as neutral before a direction registers. */
const DEAD_ZONE = .28

interface Props {
  side: Side
  fighterId: string
  techniqueId?: string
  /** Two half-width clusters share the screen in Local Versus. */
  compact?: boolean
  getInput: () => ArenaInput | undefined
}

function directionMask(e: PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect()
  const x = 2 * (e.clientX - r.left) / r.width - 1
  const y = 2 * (e.clientY - r.top) / r.height - 1
  let mask = 0
  if (x < -DEAD_ZONE) mask |= Button.Left
  if (x > DEAD_ZONE) mask |= Button.Right
  if (y < -DEAD_ZONE) mask |= Button.Up
  if (y > DEAD_ZONE) mask |= Button.Down
  return mask
}

/** On-screen pad, attack buttons and quick-special selector for one player. Multi-pointer safe. */
export function TouchControls({ side, fighterId, techniqueId, compact = false, getInput }: Props) {
  const specials = registry.fighterBuild(fighterId, techniqueId).moves.filter(m => isSpecialMove(m.id))
  const [selected, setSelected] = useState(specials[0]?.id ?? '')
  const suffix = side === 1 ? ' Pemain 2' : ''
  const send = (pointerId: number, mask: number) => getInput()?.touch(side, pointerId, mask)

  function grab(e: PointerEvent<HTMLButtonElement>) {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function steer(e: PointerEvent<HTMLButtonElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) send(e.pointerId, directionMask(e))
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    e.currentTarget.classList.remove('pressed')
    send(e.pointerId, 0)
  }

  const className = 'arena-touch' + (compact ? ' compact side-p' + (side + 1) : '')
  return <div className={className} aria-label={'Kontrol sentuh' + suffix}>
    <button type="button" className="arena-dpad" aria-label={'Pad arah' + suffix}
      onPointerDown={e => { grab(e); steer(e) }} onPointerMove={steer}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <span className="d-up">▲</span><span className="d-left">◀</span><span className="d-middle">◆</span>
      <span className="d-right">▶</span><span className="d-down">▼</span>
    </button>
    <div className="arena-shortcuts">
      <select value={selected} aria-label={'Pilih jurus cepat' + suffix} onChange={e => setSelected(e.target.value)}>
        {specials.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
      <button type="button" aria-label={'Lepaskan jurus pilihan' + suffix} onClick={() => getInput()?.special(side, selected)}>Jurus</button>
    </div>
    <div className="arena-attacks">
      {ATTACKS.map(([label, name, mask]) =>
        <button key={label} type="button" aria-label={name + suffix} data-button={label}
          onPointerDown={e => { grab(e); e.currentTarget.classList.add('pressed'); send(e.pointerId, mask) }}
          onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>{label}</button>)}
    </div>
  </div>
}
