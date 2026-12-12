import { useState } from 'react'
import { registry, type Move } from '../../content/registry'
import { frameSummary } from '../../core'
import { defaultBindings, fallbackBindings, keyboardCommand, keyLabel, touchCommand } from '../bindings'
import type { GameSettings, MatchConfig } from '../contracts'

type Side = 'p1' | 'p2'
const CONTROLS = [
  ['left', 'Kiri'], ['right', 'Kanan'], ['up', 'Lompat'], ['down', 'Jongkok'], ['light', 'Ringan'],
  ['medium', 'Sedang'], ['heavy', 'Berat'], ['guard', 'Tangkis'], ['super', 'Super'],
] as const

const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n)

function BindingSummary({ side, settings }: { side: Side; settings: GameSettings }) {
  const keys: Record<string, string> = { ...defaultBindings, ...settings.bindings }
  return <div className="arena-bindings">{CONTROLS.map(([action, label]) => {
    const id = side + '.' + action
    const alt = fallbackBindings[id as keyof typeof fallbackBindings]
    const remapped = settings.bindings[id] && settings.bindings[id] !== defaultBindings[id as keyof typeof defaultBindings]
    const showAlt = alt && !Object.values(keys).includes(alt) && !remapped
    return <span key={action}><b>{label}</b> {keyLabel(keys[id])}{showAlt ? '/' + keyLabel(alt) : ''}</span>
  })}</div>
}

/** Startup/active/recovery and, for strikes, the advantage when the last hit is guarded. */
function FrameCell({ move }: { move: Move }) {
  const f = frameSummary(move)
  const onBlock = f.onBlock === undefined ? '' : ' · ' + signed(f.onBlock)
  return <em className="arena-frames" title="Awal/aktif/pulih · keuntungan saat ditangkis">{f.startup}/{f.active}/{f.recovery}{onBlock}</em>
}

interface Props { config: MatchConfig; settings: GameSettings; facing(side: Side): 1 | -1 }

/** Move list for either side using the current bindings or touch symbols, oriented to current facing. */
export function CommandList({ config, settings, facing }: Props) {
  const [side, setSide] = useState<Side>('p1')
  const [touchGuide, setTouchGuide] = useState(() => window.matchMedia('(pointer: coarse)').matches)
  const fighter = registry.fighterBuild(config[side].fighterId, config[side].techniqueId)
  const command = (input: string) => touchGuide
    ? touchCommand(input, facing(side))
    : keyboardCommand(input, side, settings.bindings, facing(side))
  const commandFor = (id: string) => command(fighter.moves.find(m => m.id === id)!.input)
  return <>
    <div className="arena-tabs">{(['p1', 'p2'] as const).map(p =>
      <button key={p} aria-pressed={side === p} onClick={() => setSide(p)}>{p.toUpperCase()} · {registry.fighter(config[p].fighterId).name}</button>)}
    </div>
    <BindingSummary side={side} settings={settings}/>
    <label>Tampilkan perintah <select value={touchGuide ? 'touch' : 'keys'} onChange={e => setTouchGuide(e.target.value === 'touch')}>
      <option value="keys">Keyboard</option><option value="touch">Pad sentuh</option>
    </select></label>
    <p>Petarung menghadap {facing(side) === 1 ? 'kanan' : 'kiri'}. Ikuti urutannya. Tekan tombol yang dihubungkan tanda + bersamaan.</p>
    <p>Angka frame: awal/aktif/pulih, lalu keuntungan saat ditangkis. Plus berarti kamu bergerak lebih dulu.</p>
    <div className="arena-moves">{fighter.moves.map(move =>
      <div key={move.id}>
        <kbd>{command(move.input)}</kbd><span>{move.name}</span><FrameCell move={move}/>
        {move.meterCost > 0 && <small>{move.meterCost} tenaga</small>}
      </div>)}
    </div>
    <h3>Kombo</h3>
    {registry.combos.filter(c => c.fighterId === fighter.id).map(c =>
      <div className="arena-combo" key={c.name}>
        <strong>{c.name}</strong>
        <span>{c.steps.map(commandFor).join(' → ')} · {c.expectedHits} hit · {c.verifiedDamage} DMG</span>
      </div>)}
    <p>Gamepad standar · stik/pad arah, A ringan, X sedang, B berat, LB tangkis, Y super, Start jeda.</p>
  </>
}
