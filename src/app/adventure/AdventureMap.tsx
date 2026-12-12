import { useEffect, useRef, useState } from 'react'
import { chapterOpen, describeCondition, isFight, nextNode, nodeOpen, starCount, BONUS_REWARD, type AdventureProgress } from '../../adventure/progress'
import { adventure, type Chapter, type NodeKind, type StoryNode } from '../../content/adventure'
import { assetUrl } from '../../game/contracts'
import { Back, Coin, ItemIcon, Portrait } from '../arcade'
import { commit, repository, useProfile } from '../profileStore'
import { testTools } from '../testTools'
import { Stars } from './Stars'

const KIND_LABEL: Record<NodeKind, string> = { lembur: 'Lembur', tarung: 'Tarung', ujian: 'Ujian', rentetan: 'Rentetan', bos: 'Bos' }
const KIND_ICON: Record<NodeKind, string | null> = { lembur: null, tarung: 'sword', ujian: 'shield', rentetan: 'bolt', bos: 'maung' }
/** Painted by tools/generate_adventure_map.py; nodes and signs are placed on it in percent. */
const MAP_ART = 'ui/adventure-map.png'
const MAP_DESCRIPTION = 'Peta Tatar Pasundan: Karaton Pakuan Pasir dan alun-alunnya di barat, Leuweung Sagara di selatannya, '
  + 'Kota Kembang Anyar di cekungan tengah yang dikelilingi gunung, Gunung Batu Rengat di utara.'
const at = (point: { x: number; y: number }) => ({ left: point.x + '%', top: point.y + '%' })

interface Props { start(nodeId: string): void; back(): void }

/** The story map: a painted Tatar Pasundan with each chapter's route of nodes, chapter signs, relics and the fiction notice. */
export function AdventureMap({ start, back }: Props) {
  const progress = useProfile(s => s.profile.adventure)
  const [selected, select] = useState<string | null>(null)
  const next = nextNode(adventure, progress)
  const relics = adventure.chapters.flatMap(c => c.relic && progress.relics.includes(c.relic.id) ? [c.relic] : [])

  return <section className="inner-page adventure-map">
    <Back onClick={back}/>
    <div className="page-head">
      <div><p className="overline">Adventure</p><h1>Lima Pilar</h1></div>
      {next && <button className="primary" onClick={() => select(next.node.id)}>Lanjutkan: {next.node.name}</button>}
    </div>
    <p className="adventure-premise">Lima Pilar menopang Tatar Pasundan: cageur, bageur, bener, pinter, singer. Sang Kala, wujud keserakahan, mulai meretakkannya.</p>
    <div className="world-map">
      <img className="world-map-art" src={assetUrl(MAP_ART)} alt={MAP_DESCRIPTION}/>
      <Routes progress={progress}/>
      {adventure.chapters.map(chapter => <ChapterSign key={chapter.id} chapter={chapter}/>)}
      {adventure.chapters.flatMap(chapter => chapter.nodes.map(node =>
        <NodeMarker key={node.id} chapter={chapter} node={node} next={next?.node.id === node.id} select={select}/>))}
    </div>
    <section className="relics" aria-labelledby="relics-title">
      <h2 id="relics-title">Pusaka</h2>
      {relics.length ? <ul>{relics.map(r => <li key={r.id}><b>{r.name}</b> · {r.detail}</li>)}</ul> : <p>Belum ada pusaka. Selesaikan satu babak untuk mendapatkannya.</p>}
    </section>
    {selected && <NodePanel nodeId={selected} close={() => select(null)} start={() => start(selected)}/>}
    {!progress.introSeen && <Notice/>}
  </section>
}

/** Each chapter's path from node to node: walked (gold), next step (dashed) or still closed. */
function Routes({ progress }: { progress: AdventureProgress }) {
  return <svg className="map-routes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {adventure.chapters.flatMap(chapter => chapter.nodes.slice(1).map((node, i) => {
      const from = chapter.nodes[i].map
      const state = progress.nodes[node.id]?.clear ? 'walked' : nodeOpen(adventure, progress, node.id) ? 'open' : 'closed'
      return <line key={node.id} className={'route ' + state} x1={from.x} y1={from.y} x2={node.map.x} y2={node.map.y}/>
    }))}
  </svg>
}

function ChapterSign({ chapter }: { chapter: Chapter }) {
  const progress = useProfile(s => s.profile.adventure)
  const open = chapterOpen(adventure, progress, chapter.id) || (testTools.unlockAll && chapter.available)
  const fights = chapter.nodes.filter(isFight)
  const stars = fights.reduce((total, n) => total + starCount(progress.nodes[n.id]), 0)
  const status = !chapter.available ? 'Segera hadir' : open ? `${stars}/${fights.length * 3} bintang` : 'Terkunci'
  return <section className={'map-sign' + (open ? '' : ' locked')} style={at(chapter.map)} aria-labelledby={'chapter-' + chapter.id}>
    <p className="overline">{chapter.era}</p>
    <h2 id={'chapter-' + chapter.id}>{chapter.title}</h2>
    <p className="map-sign-subtitle">{chapter.subtitle}</p>
    <p className="chapter-status">{status}</p>
  </section>
}

function NodeMarker({ chapter, node, next, select }: { chapter: Chapter; node: StoryNode; next: boolean; select(id: string): void }) {
  const profile = useProfile(s => s.profile)
  const record = profile.adventure.nodes[node.id]
  const reachable = nodeOpen(adventure, profile.adventure, node.id) || testTools.unlockAll
  const icon = reachable ? KIND_ICON[node.kind] : 'lock'
  return <button className={'map-node ' + node.kind + (record?.clear ? ' cleared' : '') + (next ? ' next' : '')} style={at(node.map)}
    disabled={!reachable} onClick={() => select(node.id)} aria-label={`${KIND_LABEL[node.kind]}: ${node.name}${reachable ? '' : ' (terkunci)'}`}>
    {next && <span className="map-hero" aria-hidden="true"><Portrait skinId={profile.equippedSkinByFighter[chapter.heroId]}/></span>}
    <span className="map-node-badge">{icon ? <ItemIcon name={icon} size={18}/> : <b aria-hidden="true">⌂</b>}</span>
    <span className="map-node-label">
      <span className="map-node-name">{node.name}</span>
      {reachable && (isFight(node) ? <Stars count={starCount(record)}/> : record?.clear && <span className="map-node-done">✓</span>)}
    </span>
  </button>
}

function NodePanel({ nodeId, close, start }: { nodeId: string; close(): void; start(): void }) {
  const { chapter, node } = adventure.node(nodeId)
  const record = useProfile(s => s.profile.adventure.nodes[nodeId])
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close() }, [])
  return <dialog ref={ref} className="confirm-panel node-panel" aria-labelledby="node-title" onCancel={e => { e.preventDefault(); close() }}>
    <p className="overline">{chapter.title} · {KIND_LABEL[node.kind]} · {node.place}</p>
    <h2 id="node-title">{node.name}</h2>
    <p>{node.summary}</p>
    <NodeDetails node={node}/>
    <p className="node-reward">
      {record?.clear ? 'Hadiah pertama sudah diterima.' : <>Hadiah pertama <Coin value={node.reward}/></>}
      {node.bonus && !record?.bonus && <> · bintang ketiga <Coin value={BONUS_REWARD}/></>}
    </p>
    <div className="action-row"><button className="secondary" onClick={close}>Batal</button><button className="primary" autoFocus onClick={start}>{record?.clear ? 'Main lagi' : 'Mulai'}</button></div>
  </dialog>
}

function NodeDetails({ node }: { node: StoryNode }) {
  if (!isFight(node)) return <p className="node-hint">Jelajahi dengan berjalan, bicara dengan warga, lalu menuju ujung jalan.</p>
  const names = node.opponents.map(id => adventure.enemy(id).name)
  const placeholder = node.opponents.some(id => adventure.enemy(id).art === 'placeholder')
  return <dl className="node-details">
    <div><dt>Lawan</dt><dd>{names.join(', ')}{node.kind === 'rentetan' && ' · HP tidak pulih di antara lawan'}</dd></div>
    {node.requirement && <div><dt>Syarat lulus</dt><dd>{describeCondition(node.requirement)}</dd></div>}
    <div><dt>Bintang</dt><dd>★ menang · ★★ tanpa mengulang{node.bonus && <> · ★★★ {describeCondition(node.bonus)}</>}</dd></div>
    {placeholder && <div><dt>Catatan</dt><dd>Lawan sementara memakai sprite petarung lain berwarna bayangan sampai gambar khususnya selesai.</dd></div>}
  </dl>
}

/** Shown on the first visit: the story is fiction and has no political affiliation. */
function Notice() {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close() }, [])
  const accept = () => void commit(repository.markAdventureIntroSeen())
  return <dialog ref={ref} className="confirm-panel" aria-labelledby="notice-title" onCancel={e => { e.preventDefault(); accept() }}>
    <h2 id="notice-title">Sebelum memulai</h2>
    <p>{adventure.disclaimer}</p>
    <div className="action-row"><button className="primary" autoFocus onClick={accept}>Saya mengerti</button></div>
  </dialog>
}
