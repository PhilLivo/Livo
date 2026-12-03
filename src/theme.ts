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
  dark().addEventListener?.('change', () => { if (loadTheme() === 'auto') applyTheme('auto') })
}

// ---------- Hintergrund ----------
export type Background = 'salbei' | 'sand' | 'ozean'
export const BACKGROUNDS: { id: Background; label: string }[] = [
  { id: 'salbei', label: 'Wald' },
  { id: 'sand', label: 'Aurora' },
  { id: 'ozean', label: 'Pur' },
]
const BG_KEY = 'livo-background'

export function loadBackground(): Background {
  try { const v = localStorage.getItem(BG_KEY); if (v === 'sand' || v === 'ozean') return v } catch { /* egal */ }
  return 'salbei'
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
const LOOK_KEY = 'livo-look'
export const LOOK_EVENT = 'livo-look'

export function loadLook(): Look {
  try { if (localStorage.getItem(LOOK_KEY) === 'klassisch') return 'klassisch' } catch { /* egal */ }
  return 'sanft'
}
export function applyLook(l: Look) {
  document.documentElement.setAttribute('data-look', l)
  applyTheme(loadTheme()) // Farbe der Statusleiste passt sich an
}
export function saveLook(l: Look) {
  try { localStorage.setItem(LOOK_KEY, l) } catch { /* egal */ }
  applyLook(l)
  window.dispatchEvent(new Event(LOOK_EVENT))
  markSettingsChanged()
}
