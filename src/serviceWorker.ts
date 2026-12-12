/**
 * Registers the offline cache built by tools/vite-service-worker.ts. Production
 * builds only: the dev server has no sw.js and must always serve fresh modules.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    // Offline support is optional; a failed registration leaves the game working online.
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => undefined)
  }, { once: true })
}
