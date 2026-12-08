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
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sanft ? (isDark ? '#000000' : '#f2f2f6') : (isDark ? '#040706' : '#f3f6f4'))
}

export function saveTheme(mode: ThemeMode) {
  try { localStorage.setItem(KEY, mode) } catch { /* egal */ }
  applyTheme(mode)
}

/** Beim Start anwenden und auf Wechsel des Geräts (z. B. abends automatisch dunkel) reagieren. */
export function initTheme() {
  applyTheme(loadTheme())
  applyBackground(loadBackground())
  applyAccent(loadAccent())
  applyLook()
  dark().addEventListener?.('change', () => { if (loadTheme() === 'auto') applyTheme('auto') })
}

// ---------- Hintergrund ----------
// Eigener Speicher-Schlüssel, damit alte Einstellungen aus dem früheren Design nicht ungewollt greifen
export type Background = 'pur' | 'wald' | 'aurora' | 'duene' | 'abend' | 'meer'
export const BACKGROUNDS: { id: Background; label: string }[] = [
  { id: 'pur', label: 'Pur' },
  { id: 'wald', label: 'Wald' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'duene', label: 'Düne' },
  { id: 'abend', label: 'Abend' },
  { id: 'meer', label: 'Meer' },
]
const BG_KEY = 'livo-hintergrund'
export const isBackground = (v: unknown): v is Background => v === 'pur' || v === 'wald' || v === 'aurora' || v === 'duene' || v === 'abend' || v === 'meer'

export function loadBackground(): Background {
  try { const v = localStorage.getItem(BG_KEY); if (isBackground(v)) return v } catch { /* egal */ }
  return 'pur'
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
export type Accent = 'nachtblau' | 'blau' | 'pink' | 'burgund' | 'schwarz'
export const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'nachtblau', label: 'Nachtblau', color: 'linear-gradient(135deg, #3d4c7c, #1b2340)' },
  { id: 'blau', label: 'Blau', color: 'linear-gradient(135deg, #8aa6cf, #42659a)' },
  { id: 'pink', label: 'Pink', color: 'linear-gradient(135deg, #d495ab, #a1566f)' },
  { id: 'burgund', label: 'Burgunder', color: 'linear-gradient(135deg, #a8566a, #5e1f2e)' },
  { id: 'schwarz', label: 'Schwarz', color: 'linear-gradient(135deg, #5b625e, #000000)' },
]
const ACCENT_KEY = 'livo-accent'

export function loadAccent(): Accent {
  try { const v = localStorage.getItem(ACCENT_KEY); if (v === 'blau' || v === 'pink' || v === 'burgund' || v === 'schwarz') return v } catch { /* egal */ }
  return 'nachtblau' // Standard (früher Grün – wer Grün hatte, bekommt jetzt Nachtblau)
}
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
