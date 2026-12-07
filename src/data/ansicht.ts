/** Welche Ansicht gerade gewählt ist: Lebensprojekte oder Alltag (gilt für Heute und Plan) */
import { useRef, useSyncExternalStore } from 'react'

export type Ansicht = 'projekte' | 'alltag'
const KEY = 'livo-home-ansicht'
const subs = new Set<() => void>()

function lesen(): Ansicht {
  try { return localStorage.getItem(KEY) === 'alltag' ? 'alltag' : 'projekte' } catch { return 'projekte' }
}
let aktuell = lesen()

export const getAnsicht = () => aktuell
export function setAnsicht(a: Ansicht) {
  aktuell = a
  try { localStorage.setItem(KEY, a) } catch { /* egal */ }
  subs.forEach((f) => f())
}

export function useAnsicht() {
  const v = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, getAnsicht)
  return [v, setAnsicht] as const
}

/** Wischen nach links/rechts wechselt die Ansicht (nicht auf Zeilen, die selbst wischen) */
export function useWischen() {
  const ref = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart: (e: React.TouchEvent) => {
      const el = e.target as HTMLElement
      ref.current = el.closest('.swipe, input, textarea, select, .sf-chips, .al-chipwrap, .wg-cats, .cal') ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY }
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const start = ref.current
      if (!start) return
      const dx = e.changedTouches[0].clientX - start.x
      const dy = e.changedTouches[0].clientY - start.y
      ref.current = null
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2) return
      setAnsicht(dx < 0 ? 'alltag' : 'projekte')
    },
  }
}
