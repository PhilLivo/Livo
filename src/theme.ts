import { markSettingsChanged } from './data/settingsEvents'
/** Darstellung: automatisch (wie das Gerät), hell oder dunkel. Pro Gerät gespeichert. */
export type ThemeMode = 'auto' | 'light' | 'dark'
const KEY = 'livo-theme'

export function loadTheme(): ThemeMode {
  try { const v = localStorage.getItem(KEY); if (v === 'light' || v === 'dark') return v } catch { /* egal */ }
  return 'auto'
}

const dark = () => window.matchMedia('(prefers-color-scheme: dark)')

export function applyTheme(mode: ThemeMode) {
  const root = document.documentElement
  if (mode === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', mode)
  const isDark = mode === 'dark' || (mode === 'auto' && dark().matches)
  // Farbe der iPhone-Statusleiste / Browserleiste
  const sanft = root.getAttribute('data-look') !== 'klassisch'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sanft ? (isDark ? '#0c0d0e' : '#f7f6f3') : (isDark ? '#040706' : '#f3f6f4'))
}

export function saveTheme(mode: ThemeMode) {
  try { localStorage.setItem(KEY, mode) } catch { /* egal */ }
  applyTheme(mode)
}

/** Beim Start anwenden und auf Wechsel des Geräts (z. B. abends automatisch dunkel) reagieren. */
export function initTheme() {
  farbenUmstellen()
  applyTheme(loadTheme())
  applyBackground(loadBackground())
  applyAccent(loadAccent())
  applyLook()
  applyTageszeit()
  setInterval(applyTageszeit, 5 * 60 * 1000)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) applyTageszeit() })
  dark().addEventListener?.('change', () => { if (loadTheme() === 'auto') applyTheme('auto') })
}

// ---------- Hintergrund ----------
// Eigener Speicher-Schlüssel, damit alte Einstellungen aus dem früheren Design nicht ungewollt greifen
export type Background = 'himmel' | 'pur' | 'aurora' | 'duene' | 'abend' | 'meer'
export const BACKGROUNDS: { id: Background; label: string }[] = [
  { id: 'himmel', label: 'Himmel' },
  { id: 'pur', label: 'Pur' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'duene', label: 'Düne' },
  { id: 'abend', label: 'Abend' },
  { id: 'meer', label: 'Meer' },
]
const BG_KEY = 'livo-hintergrund'
/** Diese Hintergründe gibt es ohne Abo */
export const FREIE_HINTERGRUENDE: Background[] = ['himmel', 'pur']
export const isBackground = (v: unknown): v is Background => v === 'himmel' || v === 'pur' || v === 'aurora' || v === 'duene' || v === 'abend' || v === 'meer'

export function loadBackground(): Background {
  try { const v = localStorage.getItem(BG_KEY); if (isBackground(v)) return v } catch { /* egal */ }
  return 'himmel' // Standard: Himmel, der mit der Tageszeit geht
}

/** Tageszeit für den Himmel: morgens, mittags, abends, nachts */
export type Tageszeit = 'morgen' | 'mittag' | 'abend' | 'nacht'
export function tageszeit(h = new Date().getHours()): Tageszeit {
  if (h >= 5 && h < 11) return 'morgen'
  if (h >= 11 && h < 17) return 'mittag'
  if (h >= 17 && h < 21) return 'abend'
  return 'nacht'
}
export function applyTageszeit() {
  document.documentElement.setAttribute('data-tageszeit', tageszeit())
}
export function applyBackground(bg: Background) {
  document.documentElement.setAttribute('data-bg', bg)
}
export function saveBackground(bg: Background) {
  try { localStorage.setItem(BG_KEY, bg) } catch { /* egal */ }
  applyBackground(bg)
  markSettingsChanged()
}

// ---------- Akzentfarbe ----------
export type Accent = 'koralle' | 'nachtblau' | 'pink' | 'lila' | 'schwarz'
export const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'koralle', label: 'Koralle', color: 'linear-gradient(135deg, #f08a63, #d9552e)' },
  { id: 'nachtblau', label: 'Nachtblau', color: 'linear-gradient(135deg, #3d4c7c, #1b2340)' },
  { id: 'pink', label: 'Pink', color: 'linear-gradient(135deg, #d495ab, #a1566f)' },
  { id: 'lila', label: 'Lila', color: 'linear-gradient(135deg, #9d88d6, #553e8c)' },
  { id: 'schwarz', label: 'Schwarz', color: 'linear-gradient(135deg, #5b625e, #000000)' },
]
const ACCENT_KEY = 'livo-accent'

export function loadAccent(): Accent {
  try {
    const v = localStorage.getItem(ACCENT_KEY)
    if (v === 'nachtblau' || v === 'pink' || v === 'lila' || v === 'schwarz') return v
    if (v === 'burgund') return 'lila' // Burgunder gibt es nicht mehr
  } catch { /* egal */ }
  return 'koralle' // Standard: warme Koralle für „heute wichtig“
}
/** Diese Farben gibt es ohne Abo */
export const FREIE_FARBEN: Accent[] = ['koralle', 'nachtblau', 'schwarz']
export function applyAccent(a: Accent) {
  if (a === 'nachtblau') document.documentElement.removeAttribute('data-accent')
  else document.documentElement.setAttribute('data-accent', a)
}
export function saveAccent(a: Accent) {
  try { localStorage.setItem(ACCENT_KEY, a) } catch { /* egal */ }
  applyAccent(a)
  markSettingsChanged()
}

// ---------- Design ----------
// Es gibt nur noch das Design „Sanft“. Das Attribut bleibt, weil die Gestaltung (sanft.css) darauf aufbaut.
export function applyLook() {
  document.documentElement.setAttribute('data-look', 'sanft')
  applyTheme(loadTheme()) // Farbe der Statusleiste passt sich an
}

/** Einmalig: Wer noch den alten Standard hatte (Nachtblau, Pur), bekommt die neuen Farben (Koralle, Himmel). */
function farbenUmstellen() {
  try {
    if (localStorage.getItem('livo-farben-v2')) return
    let geaendert = false
    if (localStorage.getItem(ACCENT_KEY) === 'nachtblau') { localStorage.removeItem(ACCENT_KEY); geaendert = true }
    if (localStorage.getItem(BG_KEY) === 'pur') { localStorage.removeItem(BG_KEY); geaendert = true }
    localStorage.setItem('livo-farben-v2', '1')
    // Nur wenn wirklich etwas umgestellt wurde – ein neues Gerät soll das Konto nicht überschreiben
    if (geaendert) setTimeout(markSettingsChanged, 0)
  } catch { /* egal */ }
}
