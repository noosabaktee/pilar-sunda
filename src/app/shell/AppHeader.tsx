import { Coin, Glyph, ItemIcon } from '../arcade'
import { commit, repository, useProfile } from '../profileStore'
import type { Screen } from './screens'

const NAV_ITEMS = [
  ['home', 'Arena', 'pad'],
  ['adventure', 'Adventure', 'location'],
  ['collection', 'Koleksi', 'wardrobe'],
  ['shop', 'Toko', 'shop'],
] as const

export function AppHeader({ screen, navigate }: { screen: Screen; navigate(to: Screen): void }) {
  const { coins, settings } = useProfile(s => s.profile)
  const audioLabel = settings.mute ? 'Aktifkan audio' : 'Senyapkan audio'
  return <header className="mast"><div className="mast-inner">
    <button className="brand" onClick={() => navigate('home')} aria-label="Pilar Sunda · Menu utama">
      <span className="brand-mark"><ItemIcon name="maung" size={31}/></span><span>PILAR <b>SUNDA</b></span>
    </button>
    <nav className="mast-nav" aria-label="Navigasi utama">
      {NAV_ITEMS.map(([to, label, icon]) =>
        <button key={to} aria-current={screen === to ? 'page' : undefined} onClick={() => navigate(to)}>
          <Glyph name={icon} size={16}/>{label}
        </button>)}
    </nav>
    <div className="mast-tools">
      <Coin value={coins}/>
      <span className="tool-divider"/>
      <button className="icon-button" aria-label={audioLabel} title={audioLabel}
        onClick={() => void commit(repository.updateSettings({ mute: !settings.mute }))}>
        <Glyph name={settings.mute ? 'mute' : 'volume'}/>
      </button>
      <button className="icon-button" aria-label="Pengaturan" aria-current={screen === 'settings' ? 'page' : undefined}
        title="Pengaturan" onClick={() => navigate('settings')}>
        <Glyph name="settings"/>
      </button>
    </div>
  </div></header>
}
