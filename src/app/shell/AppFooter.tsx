import { Glyph } from '../arcade'

export function AppFooter({ controlsOpen, toggleControls, openSettings }: {
  controlsOpen: boolean; toggleControls(open: boolean): void; openSettings(): void
}) {
  return <footer className="basebar">
    <div className="footer-inner">
      <span><Glyph name="keys" size={16}/><kbd>↑</kbd><kbd>↓</kbd> Navigasi <i/> <kbd>Enter</kbd> Pilih</span>
      <button aria-expanded={controlsOpen} onClick={() => toggleControls(!controlsOpen)}>
        <Glyph name="pad" size={16}/> Panduan kontrol
      </button>
    </div>
    {controlsOpen && <div className="control-help">
      <p>Gerak dan jurus dapat diubah di Pengaturan. Buka daftar jurus di arena untuk kombinasi tiap petarung.</p>
      <button className="secondary" onClick={() => { toggleControls(false); openSettings() }}>Lihat tombol</button>
      <button className="secondary" onClick={() => toggleControls(false)}>Tutup</button>
    </div>}
  </footer>
}
