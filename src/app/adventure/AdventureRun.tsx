import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { conditionProgress, describeCondition, fightWon, isFight, judge, nodeOpen, starCount, type Verdict } from '../../adventure/progress'
import { adventure, NO_MUSIC, type ScreenMusic } from '../../content/adventure'
import { playSting } from '../../game/audio'
import { defaultBindings, keyLabel } from '../../game/bindings'
import type { CompletedMatch, GameSettings } from '../../game/contracts'
import type { AdventureReceipt } from '../../repositories/profile'
import { loadMatchHost, matchIds } from '../matchSetup'
import { commit, repository, useProfile } from '../profileStore'
import { testTools } from '../testTools'
import { Stars } from './Stars'
import { heroSelection, storyFight, storyPlan } from './storyFights'

const MatchHost = lazy(loadMatchHost)
const StoryHost = lazy(() => import('../../game/story/StoryHost'))

/** What follows a cleared node, in order; stages without content are skipped. */
const AFTER_CLEAR = ['closing', 'fact', 'chapterEnd', 'summary'] as const
type AfterClear = typeof AFTER_CLEAR[number]

/** Where an attempt at a node stands. Each stage renders one full screen. */
type Stage =
  | { at: 'opening' }
  | { at: 'tutorial' }
  | { at: 'fight'; index: number; ids: { matchId: string; seed: number } }
  | { at: 'failed'; verdict: Verdict | null }
  | { at: AfterClear }

interface Props {
  nodeId: string
  settings: GameSettings
  /** Back to the map. */
  exit(): void
  /** Plays the chapter's next node straight away, so a chapter is played through without the map. */
  proceed(nodeId: string): void
  /** The background track to loop (a file under public/assets), or null for silence and during duels. */
  music(file: string | null): void
}

const newRunId = () => 'adventure-' + matchIds().matchId
const loading = <main className="boot"><h1>Memuat…</h1></main>
const fightStage = (index: number): Stage => ({ at: 'fight', index, ids: matchIds() })

/**
 * Plays one story node from its opening to the reward summary:
 * scenes (and the lembur walk) → tutorial → fights → verdict → closing scene →
 * fact card → chapter ending → summary. A lost fight or a missed Ujian
 * requirement offers a retry, which forfeits the "without retry" star.
 */
export function AdventureRun({ nodeId, settings, exit, proceed, music }: Props) {
  const { chapter, node, index } = adventure.node(nodeId)
  const profile = useProfile(s => s.profile)
  const hero = useMemo(() => heroSelection(chapter, profile), [chapter, profile])
  const lastNode = index === chapter.nodes.length - 1
  const [openingScenes] = useState(() => {
    if (testTools.skipScenes) return []
    const firstVisit = !profile.adventure.nodes[nodeId]?.clear
    return [...(index === 0 && firstVisit && chapter.intro ? [chapter.intro] : []), ...(node.intro ? [node.intro] : [])]
  })
  const [stage, setStage] = useState<Stage>(() =>
    openingScenes.length || !isFight(node) ? { at: 'opening' } : node.tutorial ? { at: 'tutorial' } : fightStage(0))
  const [receipt, setReceipt] = useState<AdventureReceipt | null>(null)
  const [settleError, setSettleError] = useState('')
  /** Test mode played a node the save has not opened yet; its result is not stored. */
  const [unsaved, setUnsaved] = useState(false)
  const run = useRef({ id: newRunId(), retried: false, fights: [] as CompletedMatch[], verdict: null as Verdict | null })

  // Scenes pick the mood; menu-style screens have their own track; the arena plays its stage music.
  const [sceneTrack, setSceneTrack] = useState<string | null>(null)
  const screenTrack = stage.at in adventure.screenMusic ? adventure.screenMusic[stage.at as keyof ScreenMusic] : undefined
  const track = stage.at === 'fight' ? null : screenTrack ?? sceneTrack
  useEffect(() => { music(track ? adventure.track(track).file : null) }, [track, music])
  useEffect(() => () => music(null), [music])
  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const cue = useCallback((id: string, skipped: boolean) => {
    if (id === NO_MUSIC) return setSceneTrack(null)
    const next = adventure.track(id)
    if (next.loop) setSceneTrack(next.id)
    else if (!skipped) playSting(next.file, settingsRef.current)
  }, [])

  const settle = (verdict: Verdict) => {
    setSettleError('')
    if (testTools.unlockAll && !nodeOpen(adventure, useProfile.getState().profile.adventure, nodeId)) return setUnsaved(true)
    void commit(repository.settleAdventure(nodeId, run.current.id, verdict.record)).then(r => {
      if (r.ok && r.value) setReceipt(r.value)
      else setSettleError(r.message)
    })
  }

  const afterClear = (after?: AfterClear) => {
    const wanted: Record<AfterClear, boolean> = {
      closing: Boolean(node.outro) && !testTools.skipScenes, fact: Boolean(node.factCard),
      chapterEnd: lastNode && Boolean(chapter.outro) && !testTools.skipScenes, summary: true,
    }
    const start = after ? AFTER_CLEAR.indexOf(after) + 1 : 0
    setStage({ at: AFTER_CLEAR.slice(start).find(at => wanted[at]) ?? 'summary' })
  }

  const clear = (verdict: Verdict) => {
    run.current.verdict = verdict
    settle(verdict)
    afterClear()
  }

  const finishOpening = () => {
    if (!isFight(node)) return clear(judge(node, [], false))
    setStage(node.tutorial ? { at: 'tutorial' } : fightStage(0))
  }

  const fightOver = (fightIndex: number) => (result: CompletedMatch) => {
    const current = run.current
    current.fights = [...current.fights, result]
    const lost = !fightWon(node, result)
    if (!lost && fightIndex + 1 < node.opponents.length) return setStage(fightStage(fightIndex + 1))
    const verdict = judge(node, current.fights, current.retried)
    if (verdict.cleared) return clear(verdict)
    setStage({ at: 'failed', verdict: lost ? null : verdict })
  }

  const retry = () => {
    run.current = { ...run.current, retried: true, fights: [], verdict: null }
    setStage(fightStage(0))
  }

  const title = `${chapter.title} · ${node.name}`
  switch (stage.at) {
    case 'opening':
      return <Suspense fallback={loading}>
        <StoryHost key="opening" title={title} settings={settings} onQuit={exit} onComplete={finishOpening} onMusic={cue}
          plan={storyPlan(chapter, node, hero.skinId, openingScenes, !isFight(node))}/>
      </Suspense>
    case 'fight': {
      const previous = run.current.fights[stage.index - 1]
      const carried = stage.index > 0 && previous?.stats ? previous.stats.hp[0] : undefined
      const story = storyFight(chapter, node, stage.index, hero, stage.ids, carried)
      const { decor } = story
      const config = testTools.enemyHp ? { ...story.config, bestOf: 1, startHp: { ...story.config.startHp, p2: testTools.enemyHp } } : story.config
      return <Suspense fallback={loading}>
        <MatchHost key={stage.ids.matchId} config={config} decor={decor} settings={settings} onResult={fightOver(stage.index)}
          onQuit={exit} quitNote="Kemajuan titik ini tidak disimpan."/>
      </Suspense>
    }
    case 'closing': case 'chapterEnd': {
      const scene = stage.at === 'closing' ? node.outro! : chapter.outro!
      const next = stage.at
      return <Suspense fallback={loading}>
        <StoryHost key={next} title={title} settings={settings} onQuit={() => setStage({ at: 'summary' })} onMusic={cue}
          onComplete={() => afterClear(next)} plan={storyPlan(chapter, node, hero.skinId, [scene], false)}/>
      </Suspense>
    }
    default: break
  }
  return <main className="adventure-run">
    {stage.at === 'tutorial' && <Tutorial bindings={settings.bindings} start={() => setStage(fightStage(0))} exit={exit}/>}
    {stage.at === 'failed' && <section className="adventure-card" aria-labelledby="run-title">
      <p className="overline">{title}</p>
      <h1 id="run-title">{stage.verdict ? 'Ujian belum lulus' : 'Kalah bertarung'}</h1>
      {stage.verdict?.summary && node.requirement
        ? <p>Syarat: {describeCondition(node.requirement)}. Hasilmu: {conditionProgress(node.requirement, stage.verdict.summary)}.</p>
        : <p>Bangkit lagi. Mengulang tetap bisa menyelesaikan titik ini, tetapi bintang kedua hanya untuk kemenangan tanpa mengulang.</p>}
      <div className="action-row"><button className="primary" autoFocus onClick={retry}>Coba lagi</button><button className="secondary" onClick={exit}>Kembali ke peta</button></div>
    </section>}
    {stage.at === 'fact' && node.factCard && <FactCardView id={node.factCard} next={() => afterClear('fact')}/>}
    {stage.at === 'summary' && <Summary nodeId={nodeId} verdict={run.current.verdict} receipt={receipt} error={settleError}
      retrySettle={() => { if (run.current.verdict) settle(run.current.verdict) }} exit={exit} proceed={proceed} unsaved={unsaved}/>}
  </main>
}

function Tutorial({ bindings, start, exit }: { bindings: Record<string, string>; start(): void; exit(): void }) {
  const keys: Record<string, string> = { ...defaultBindings, ...bindings }
  const key = (action: string) => keyLabel(keys['p1.' + action])
  const rows: [string, string][] = [
    ['Jalan', `${key('left')} / ${key('right')}`],
    ['Lompat · jongkok', `${key('up')} · ${key('down')}`],
    ['Pukulan ringan · sedang · berat', `${key('light')} · ${key('medium')} · ${key('heavy')}`],
    ['Tangkis', `${key('guard')}, tekan tepat saat serangan datang untuk tangkis sempurna`],
    ['Jurus pamungkas', `${key('super')} saat tenaga penuh`],
  ]
  return <section className="adventure-card" aria-labelledby="tutorial-title">
    <p className="overline">Tutorial</p>
    <h1 id="tutorial-title">Dasar bertarung</h1>
    <dl className="tutorial-keys">{rows.map(([what, how]) => <div key={what}><dt>{what}</dt><dd>{how}</dd></div>)}</dl>
    <p>Di layar sentuh, pakai tombol arah di kiri dan tombol serangan di kanan. Daftar jurus lengkap ada di menu <b>Jurus</b> selama bertarung.</p>
    <div className="action-row"><button className="primary" autoFocus onClick={start}>Mulai bertarung</button><button className="secondary" onClick={exit}>Kembali ke peta</button></div>
  </section>
}

function FactCardView({ id, next }: { id: string; next(): void }) {
  const card = adventure.factCard(id)
  return <section className="adventure-card fact-card" aria-labelledby="fact-title">
    <p className="overline">Kartu fakta</p>
    <h1 id="fact-title">{card.title}</h1>
    <p className="fact">{card.fact}</p>
    <p className="fact-source">Sumber: {card.source}{!card.verified && <em> · angka draf, diverifikasi ulang sebelum rilis</em>}</p>
    <p className="fact-action">{card.action}</p>
    <div className="action-row"><button className="primary" autoFocus onClick={next}>Lanjut</button></div>
  </section>
}

function Summary({ nodeId, verdict, receipt, error, retrySettle, exit, proceed, unsaved }: {
  nodeId: string; verdict: Verdict | null; receipt: AdventureReceipt | null; error: string; retrySettle(): void; exit(): void
  proceed(nodeId: string): void; unsaved: boolean
}) {
  const { chapter, node, index } = adventure.node(nodeId)
  // The next node opens once this clear is saved; the chapter's last node leads back to the map.
  const following = receipt || unsaved ? chapter.nodes[index + 1] : undefined
  return <section className="adventure-card" aria-labelledby="summary-title">
    <p className="overline">{node.place}</p>
    <h1 id="summary-title">{node.name} selesai</h1>
    {isFight(node) && verdict && <>
      <Stars count={starCount(verdict.record)}/>
      <ul className="star-list">
        <li className={verdict.record.clear ? 'met' : ''}>Menang</li>
        <li className={verdict.record.noRetry ? 'met' : ''}>Tanpa mengulang</li>
        {node.bonus && <li className={verdict.record.bonus ? 'met' : ''}>
          {describeCondition(node.bonus)}{verdict.summary && ` (${conditionProgress(node.bonus, verdict.summary)})`}
        </li>}
      </ul>
    </>}
    {receipt && (receipt.coinsAwarded > 0
      ? <p className="award">Hadiah <b>+{receipt.coinsAwarded} Koin Pasundan</b></p>
      : <p>Hadiah titik ini sudah pernah diterima.</p>)}
    {receipt?.relic && <p className="relic-award">Pusaka baru: <b>{receipt.relic.name}</b>. {receipt.relic.detail}</p>}
    {error && <p role="alert">{error} <button className="secondary" onClick={retrySettle}>Simpan ulang</button></p>}
    {unsaved && <p className="test-note">Mode uji: titik ini belum terbuka di simpanan, jadi kemajuan dan hadiahnya tidak disimpan.</p>}
    {!receipt && !error && !unsaved && <p role="status">Menyimpan kemajuan…</p>}
    {(receipt || unsaved) && !following && <p className="chapter-done">{chapter.title} · {chapter.subtitle} selesai.</p>}
    <div className="action-row">
      {following
        ? <><button className="primary" autoFocus onClick={() => proceed(following.id)}>Lanjut: {following.name}</button>
          <button className="secondary" onClick={exit}>Kembali ke peta</button></>
        : <button className="primary" autoFocus onClick={exit}>Kembali ke peta</button>}
    </div>
  </section>
}
