import { ItemIcon } from '../arcade'
import type { BootStatus } from '../useBoot'

export function StartupScreen({ boot }: { boot: BootStatus }) {
  return <main className="startup-screen" aria-busy={!boot.error}>
    <ItemIcon name="maung" size={56}/>
    <h1>PILAR SUNDA</h1>
    {boot.error
      ? <>
        <p role="alert">{boot.error}</p>
        <button className="primary" onClick={boot.retry}>Coba lagi</button>
      </>
      : <>
        <p role="status">Menyiapkan permainan…</p>
        <progress max={boot.total} value={boot.loaded} aria-label="Memuat permainan"/>
      </>}
  </main>
}
