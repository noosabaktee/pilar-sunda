import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

/** Public files the boot screen loads before the menu (see src/app/useBoot.ts and index.html). */
const BOOT_ASSETS = [
  'assets/stages/tatar-pasundan/title.png',
  ...['coin', 'sword', 'bolt', 'shield', 'maung', 'lock'].map(name => `assets/ui/${name}.png`),
]

/**
 * Emits dist/sw.js: precaches the app shell, every bundle file and the boot
 * images, and caches other assets (sprites, stages, audio) the first time they
 * load. The cache name is derived from the precache list, so each release with
 * new bundle hashes replaces the previous cache.
 */
export function serviceWorker(): Plugin {
  return {
    name: 'pilar-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const built = Object.keys(bundle).filter(file => !file.endsWith('.map') && file !== 'index.html')
      const precache = ['./', ...[...built, ...BOOT_ASSETS].sort().map(file => './' + file)]
      const version = createHash('sha256').update(precache.join('\n')).digest('hex').slice(0, 12)
      const template = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')
      const source = template.replace('__PRECACHE__', JSON.stringify(precache)).replace('__CACHE_VERSION__', version)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}
