import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CalendarClock, Check, Trash2 } from 'lucide-react'

const OPEN = 152          // Breite der Knöpfe links
const DONE_AT = 96        // ab hier gilt Wischen nach rechts als „erledigt“
const CLOSE_OTHERS = 'livo-swipe-open'

/**
 * Aufgabe wischen wie in Apples Erinnerungen-App:
 * nach rechts = erledigt, nach links = Knöpfe „Morgen“ und „Löschen“.
 */
export function SwipeRow({ id, children, onComplete, onTomorrow, onDelete }: {
  id: string; children: ReactNode; onComplete: () => void; onTomorrow: () => void; onDelete: () => void
}) {
  const [x, setX] = useState(0)
  const [drag, setDrag] = useState(false)
  const start = useRef<{ x: number; y: number; base: number; axis?: 'x' | 'y' } | null>(null)
  const moved = useRef(false)

  // Nur eine Zeile gleichzeitig offen
  useEffect(() => {
    const on = (e: Event) => { if ((e as CustomEvent<string>).detail !== id) setX(0) }
    window.addEventListener(CLOSE_OTHERS, on)
    return () => window.removeEventListener(CLOSE_OTHERS, on)
  }, [id])

  const down = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    start.current = { x: e.clientX, y: e.clientY, base: x }
    moved.current = false
  }
  const move = (e: React.PointerEvent) => {
    const s = start.current
    if (!s) return
    const dx = e.clientX - s.x, dy = e.clientY - s.y
    if (!s.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      s.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (s.axis === 'x') { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setDrag(true); window.dispatchEvent(new CustomEvent(CLOSE_OTHERS, { detail: id })) }
    }
    if (s.axis !== 'x') return
    moved.current = true
    const next = Math.max(-OPEN - 30, Math.min(DONE_AT + 40, s.base + dx))
    setX(next)
  }
  const up = () => {
    const s = start.current
    start.current = null
    setDrag(false)
    if (!s || s.axis !== 'x') return
    if (x >= DONE_AT) { setX(0); onComplete(); try { navigator.vibrate?.(12) } catch { /* egal */ } return }
    setX(x < -OPEN / 2 ? -OPEN : 0)
  }
  // Nach dem Wischen keinen Klick auf die Aufgabe auslösen
  const click = (e: React.MouseEvent) => { if (moved.current) { e.preventDefault(); e.stopPropagation(); moved.current = false } }

  return (
    <div className={`swipe${drag ? ' dragging' : ''}`}>
      <div className="swipe-done" style={{ opacity: x > 8 ? 1 : 0 }} aria-hidden="true">
        <span className={x >= DONE_AT ? 'ready' : ''}><Check size={22} strokeWidth={2.6} /> Erledigt</span>
      </div>
      <div className="swipe-actions" style={{ opacity: x < -8 ? 1 : 0 }}>
        <button className="swipe-later" tabIndex={x === -OPEN ? 0 : -1} onClick={() => { setX(0); onTomorrow() }}><CalendarClock size={20} />Morgen</button>
        <button className="swipe-delete" tabIndex={x === -OPEN ? 0 : -1} onClick={() => { setX(0); onDelete() }}><Trash2 size={20} />Löschen</button>
      </div>
      <div className="swipe-content" style={{ transform: `translateX(${x}px)` }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={click}>
        {children}
      </div>
    </div>
  )
}
