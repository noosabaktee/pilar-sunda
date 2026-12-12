import { RECORDING_CAPACITY, type DummyMode } from '../../core'
import type { TrainingOptions } from '../contracts'

const DUMMY_MODES: readonly (readonly [DummyMode, string])[] = [
  ['idle', 'Diam'], ['guard', 'Tangkis'], ['jump', 'Lompat'], ['cpu', 'CPU'],
  ['record', 'Rekam gerakan lawan'], ['playback', 'Putar rekaman'],
]
const TOGGLES = [['refillHp', 'Pulihkan HP'], ['refillMeter', 'Isi tenaga'], ['debug', 'Tampilkan hitbox']] as const

const HINTS: Partial<Record<DummyMode, string>> = {
  record: `Kontrolmu kini menggerakkan lawan. Lakukan serangan atau gerakan hingga ${RECORDING_CAPACITY / 60} detik, lalu pilih Putar rekaman.`,
  playback: 'Lawan mengulang rekaman terus-menerus. Latih tangkisan dan balasanmu. Arah rekaman mengikuti posisi hadap lawan.',
  cpu: 'Lawan bertarung dengan CPU tingkat Normal tanpa hadiah.',
}

interface Props {
  options: TrainingOptions
  onChange(next: TrainingOptions): void
  onReset(): void
  onClose(): void
}

export function TrainingPanel({ options, onChange, onReset, onClose }: Props) {
  const hint = HINTS[options.dummy]
  return <>
    <label>Lawan latihan
      <select value={options.dummy} onChange={e => onChange({ ...options, dummy: e.target.value as DummyMode })}>
        {DUMMY_MODES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
    {hint && <p role="note">{hint}</p>}
    {TOGGLES.map(([key, label]) =>
      <label key={key}><input type="checkbox" checked={options[key]} onChange={e => onChange({ ...options, [key]: e.target.checked })}/>{label}</label>)}
    <button onClick={onReset}>Reset posisi</button>
    <button onClick={onClose}>Kembali bertarung</button>
  </>
}
