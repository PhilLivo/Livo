/**
 * Automatische Updates: Beim Start und immer wenn die App wieder in den
 * Vordergrund kommt, wird version.json vom Server geprüft. Gibt es eine neue
 * Version, lädt die App sich neu. Deine Daten bleiben dabei erhalten.
 */
const KEY = 'livo-reloaded-for'

function isBusy() {
  // Nicht neu laden, während ein Formular offen ist oder getippt wird.
  const el = document.activeElement
  return !!document.querySelector('.sheet') || el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
}

async function check() {
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return
    const { build } = (await res.json()) as { build?: string }
    if (!build || build === __BUILD_ID__) return
    // Schutz vor Endlosschleife, falls der Server kurz noch alte Dateien liefert.
    if (sessionStorage.getItem(KEY) === build) return
    if (isBusy()) return
    sessionStorage.setItem(KEY, build)
    const reg = await navigator.serviceWorker?.getRegistration()
    await reg?.update().catch(() => {})
    location.reload()
  } catch { /* offline oder Speicher gesperrt: später erneut */ }
}

export function startAutoUpdate() {
  if (!import.meta.env.PROD) return
  check()
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
  setInterval(check, 30 * 60 * 1000) // zusätzlich alle 30 Minuten
}
