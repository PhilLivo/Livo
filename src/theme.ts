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
  applyLook(loadLook())
  // Statusleiste: Weichzeichner erst, wenn gescrollt wurde
  const onScroll = () => document.documentElement.toggleAttribute('data-scrolled', window.scrollY > 4)
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll()
  dark().addEventListener?.('change', () => { if (loadTheme() === 'auto') applyTheme('auto') })
}

// ---------- Hintergrund ----------
// Eigener Speicher-Schlüssel, damit alte Einstellungen aus dem früheren Design nicht ungewollt greifen
export type Background = 'pur' | 'wald' | 'aurora'
export const BACKGROUNDS: { id: Background; label: string }[] = [
  { id: 'pur', label: 'Pur' },
  { id: 'wald', label: 'Wald' },
  { id: 'aurora', label: 'Aurora' },
]
const BG_KEY = 'livo-hintergrund'
export const isBackground = (v: unknown): v is Background => v === 'pur' || v === 'wald' || v === 'aurora'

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
export type Accent = 'gruen' | 'blau' | 'pink' | 'schwarz'
export const ACCENTS: { id: Accent; label: string; color: string }[] = [
  { id: 'gruen', label: 'Grün', color: 'linear-gradient(135deg, #5ee6a8, #17845a)' },
  { id: 'blau', label: 'Blau', color: 'linear-gradient(135deg, #7db8ff, #1d5fc4)' },
  { id: 'pink', label: 'Pink', color: 'linear-gradient(135deg, #ff8fc0, #b8236a)' },
  { id: 'schwarz', label: 'Schwarz', color: 'linear-gradient(135deg, #5b625e, #000000)' },
]
const ACCENT_KEY = 'livo-accent'

export function loadAccent(): Accent {
  try { const v = localStorage.getItem(ACCENT_KEY); if (v === 'blau' || v === 'pink' || v === 'schwarz') return v } catch { /* egal */ }
  return 'gruen'
}
export function applyAccent(a: Accent) {
  if (a === 'gruen') document.documentElement.removeAttribute('data-accent')
  else document.documentElement.setAttribute('data-accent', a)
}
export function saveAccent(a: Accent) {
  try { localStorage.setItem(ACCENT_KEY, a) } catch { /* egal */ }
  applyAccent(a)
  markSettingsChanged()
}

// ---------- Design: „Sanft“ (neu, ruhig und hell wie Apple-Apps) oder „Klassisch“ (Glas-Look) ----------
export type Look = 'sanft' | 'klassisch'
export const LOOK_EVENT = 'livo-look'

/** Das Design „Sanft“ ist final – „Klassisch“ ist nicht mehr wählbar. */
export function loadLook(): Look {
  return 'sanft'
}
export function applyLook(_l?: Look) {
  document.documentElement.setAttribute('data-look', 'sanft')
  applyTheme(loadTheme()) // Farbe der Statusleiste passt sich an
}
