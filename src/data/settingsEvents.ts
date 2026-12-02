/** Meldet, dass sich eine Einstellung geändert hat, die im Konto gespeichert wird. */
export const SETTINGS_EVENT = 'livo-settings-changed'
export const SETTINGS_TIME_KEY = 'livo-settings-updated'

export function markSettingsChanged() {
  try { localStorage.setItem(SETTINGS_TIME_KEY, new Date().toISOString()) } catch { /* egal */ }
  window.dispatchEvent(new Event(SETTINGS_EVENT))
}
