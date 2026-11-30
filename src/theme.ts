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
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0c0b1a' : '#f5f5fb')
}

export function saveTheme(mode: ThemeMode) {
  try { localStorage.setItem(KEY, mode) } catch { /* egal */ }
  applyTheme(mode)
}

/** Beim Start anwenden und auf Wechsel des Geräts (z. B. abends automatisch dunkel) reagieren. */
export function initTheme() {
  applyTheme(loadTheme())
  applyBackground(loadBackground())
  dark().addEventListener?.('change', () => { if (loadTheme() === 'auto') applyTheme('auto') })
}

// ---------- Hintergrund ----------
export type Background = 'salbei' | 'sand' | 'ozean'
export const BACKGROUNDS: { id: Background; label: string }[] = [
  { id: 'salbei', label: 'Indigo' },
  { id: 'sand', label: 'Koralle' },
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
}
