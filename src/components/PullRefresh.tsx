import { useEffect, useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { cloudEnabled, useCloud } from '../data/cloud'

const TRIGGER = 72

/** Ganz oben nach unten ziehen → Daten neu laden (wie in Apple-Apps) */
export function PullRefresh() {
  const { syncNow } = useCloud()
  const [pull, setPull] = useState(0)
  const [busy, setBusy] = useState(false)
  const start = useRef<number | null>(null)
  const pullRef = useRef(0)

  useEffect(() => {
    const down = (e: TouchEvent) => {
      if (busy || window.scrollY > 0 || document.querySelector('.sheet, .legal-overlay')) { start.current = null; return }
      start.current = e.touches[0].clientY
    }
    const move = (e: TouchEvent) => {
      if (start.current === null) return
      const dy = e.touches[0].clientY - start.current
      if (dy <= 0 || window.scrollY > 0) { pullRef.current = 0; setPull(0); return }
      const v = Math.min(120, dy * 0.5)  // Widerstand wie bei iOS
      pullRef.current = v; setPull(v)
    }
    const up = async () => {
      if (start.current === null) return
      start.current = null
      if (pullRef.current >= TRIGGER) {
        setBusy(true); setPull(TRIGGER)
        try { navigator.vibrate?.(10) } catch { /* egal */ }
        const t0 = Date.now()
        try { if (cloudEnabled) await syncNow() } catch { /* offline: egal */ }
        await new Promise((r) => setTimeout(r, Math.max(0, 600 - (Date.now() - t0))))
        setBusy(false)
      }
      pullRef.current = 0; setPull(0)
    }
    window.addEventListener('touchstart', down, { passive: true })
    window.addEventListener('touchmove', move, { passive: true })
    window.addEventListener('touchend', up)
    window.addEventListener('touchcancel', up)
    return () => {
      window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up)
    }
  }, [busy, syncNow])

  if (!pull && !busy) return null
  const ready = pull >= TRIGGER
  return (
    <div className="pull" style={{ height: busy ? TRIGGER : pull }} aria-live="polite">
      <span className={`pull-icon${busy ? ' spin' : ''}${ready ? ' ready' : ''}`} style={{ transform: busy ? undefined : `rotate(${pull * 3}deg)` }}>
        <RefreshCw size={20} />
      </span>
      <span className="sr-only">{busy ? 'Wird aktualisiert' : ready ? 'Loslassen zum Aktualisieren' : ''}</span>
    </div>
  )
}
