/** Persönlicher Startbildschirm (Profilbild), aufgebaut in index.html. Hier: merken und ausblenden. */
import { initials } from './components/ui'

const KEY = 'livo-boot'
const MIN_MS = 900 // so lange bleibt das Bild mindestens stehen, damit es nicht nur aufblitzt
let fertig = false

/** Profilbild für den nächsten Start merken (oder vergessen, wenn niemand angemeldet ist). */
export function merkeStartbild(profile: { name: string; photo?: string } | null) {
  try {
    if (!profile) { localStorage.removeItem(KEY); return }
    const wert = JSON.stringify({ p: profile.photo ?? '', i: initials(profile.name) })
    if (localStorage.getItem(KEY) !== wert) localStorage.setItem(KEY, wert)
  } catch { /* Speicher voll oder gesperrt: dann eben ohne Startbild */ }
}

/** Startbild weich ausblenden, sobald die App bereit ist. */
export function halloAus() {
  if (fertig) return
  fertig = true
  const el = document.getElementById('hallo')
  if (!el) return
  const rest = Math.max(0, MIN_MS - performance.now())
  setTimeout(() => {
    el.classList.add('weg')
    document.documentElement.classList.remove('hallo-an')
    const meta = document.querySelector('meta[name="theme-color"]')
    const dunkel = el.classList.contains('dunkel')
    if (meta) meta.setAttribute('content', dunkel ? '#0c0d0e' : '#f7f6f3')
    setTimeout(() => el.remove(), 400)
  }, rest)
}
