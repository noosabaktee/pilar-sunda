import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './app/styles.css'
import { registerServiceWorker } from './serviceWorker'

class StartupBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed:false}
  static getDerivedStateFromError() { return {failed:true} }
  render() { return this.state.failed ? <Failure/> : this.props.children }
}
function Failure() {
  return <main className="boot"><h1>Permainan gagal dimuat</h1><p>Periksa berkas permainan, lalu coba lagi.</p><button className="primary" onClick={() => location.reload()}>Coba lagi</button></main>
}
registerServiceWorker()
const root = createRoot(document.getElementById('root')!)
void Promise.all([import('./app/App'), import('./app/TestBadge')]).then(([{default: App}, {default: TestBadge}]) => {
  root.render(<StrictMode><StartupBoundary><App/><TestBadge/></StartupBoundary></StrictMode>)
}).catch(() => root.render(<Failure/>))
