import { registry } from '../../content/registry'
import type { CompletedMatch, MatchConfig } from '../../game/contracts'
import { modes } from '../../modes'
import type { MatchReceipt } from '../../repositories/profile'
import { Portrait } from '../arcade'

interface ResultProps {
  config: MatchConfig
  finished: CompletedMatch
  receipt: MatchReceipt | null
  settlementError: string
  retrySettlement(): void
  rematch(): void
  changeFighters(): void
  home(): void
}

function headline(config: MatchConfig, finished: CompletedMatch) {
  if (finished.winner === 'draw') return 'Pertarungan seri'
  if (config.mode === 'quick') return finished.winner === 1 ? 'Kemenangan!' : 'Kalah bertarung'
  return 'Pemain ' + finished.winner + ' menang!'
}

export function ResultScreen({ config, finished, receipt, settlementError, retrySettlement, rematch, changeFighters, home }: ResultProps) {
  const winner = finished.winner === 2 ? config.p2 : config.p1
  const fighter = registry.fighter(winner.fighterId)
  return <section className="inner-page result">
    <p className="overline">{modes[config.mode].name} · Hasil pertandingan</p>
    <h1>{headline(config, finished)}</h1>
    <div className="result-body">
      <div className="result-art">
        {finished.winner === 'draw'
          ? <><Portrait skinId={config.p1.skinId}/><Portrait skinId={config.p2.skinId}/></>
          : <Portrait skinId={winner.skinId}/>}
      </div>
      <div className="result-details">
        {finished.winner !== 'draw' && <><h2>{fighter.name}</h2><p>{fighter.victory}</p></>}
        <div className="scoreline">
          <span>P1 <b>{finished.rounds[0]}</b></span>
          <em>{finished.reason === 'ko' ? 'K.O.' : 'Waktu habis'}</em>
          <span><b>{finished.rounds[1]}</b> P2</span>
        </div>
        {receipt && <p className="award">Hadiah pertandingan <b>+{receipt.coinsAwarded} Koin Pasundan</b></p>}
      </div>
    </div>
    {settlementError && <p role="alert">{settlementError} <button className="secondary" onClick={retrySettlement}>Hitung ulang</button></p>}
    <div className="action-row">
      <button className="primary" onClick={rematch}>Tanding ulang</button>
      <button className="secondary" onClick={changeFighters}>Ganti petarung</button>
      <button className="secondary" onClick={home}>Menu utama</button>
    </div>
  </section>
}
