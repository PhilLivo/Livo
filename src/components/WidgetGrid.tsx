/** Kacheln der Startseite – lange drücken zum Bearbeiten: verschieben, entfernen, hinzufügen */
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { Minus, Plus } from 'lucide-react'
import { WIDGETS, type WidgetId } from '../data/widgets'

const BREIT = new Set<WidgetId>(['aufgabe', 'naechstes', 'projekte', 'werkzeuge'])
const HALTEN_MS = 500
const label = (id: WidgetId) => WIDGETS.find((w) => w.id === id)?.label ?? id

export function WidgetGrid({ ids, tiles, save, edit, setEdit }: {
  ids: WidgetId[]; tiles: Record<WidgetId, ReactNode>; save: (l: WidgetId[]) => void; edit: boolean; setEdit: (b: boolean) => void
}) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const gehalten = useRef(false)
  const [zieht, setZieht] = useState<WidgetId | null>(null)
  const ziehtRef = useRef<WidgetId | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const [liste, setListe] = useState(ids)
  useEffect(() => { if (!zieht) setListe(ids) }, [ids, zieht])

  const stopp = () => { window.clearTimeout(timer.current); timer.current = undefined }
  useEffect(() => stopp, [])
  // Während des Ziehens scrollt die Seite nicht mit (sonst darf man im Bearbeiten-Modus normal scrollen)
  useEffect(() => {
    const el = gridRef.current
    if (!el) return
    const block = (e: TouchEvent) => { if (ziehtRef.current) e.preventDefault() }
    el.addEventListener('touchmove', block, { passive: false })
    return () => el.removeEventListener('touchmove', block)
  }, [])

  const down = (id: WidgetId) => (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.wg-x')) return
    start.current = { x: e.clientX, y: e.clientY }
    gehalten.current = false
    stopp()
    if (edit) {
      // Kurz halten, dann ziehen – so bleibt Scrollen möglich
      const el = e.currentTarget as HTMLElement
      const pid = e.pointerId
      timer.current = window.setTimeout(() => {
        ziehtRef.current = id; setZieht(id)
        try { el.setPointerCapture(pid) } catch { /* egal */ }
        navigator.vibrate?.(8)
      }, 200)
      return
    }
    timer.current = window.setTimeout(() => {
      gehalten.current = true
      navigator.vibrate?.(12)
      setEdit(true)
    }, HALTEN_MS)
  }
  const move = (e: React.PointerEvent) => {
    if (!start.current) return
    if (!ziehtRef.current) {
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) stopp()
      return
    }
    const zieht = ziehtRef.current
    const ziel = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('.wg-slot')?.dataset.id as WidgetId | undefined
    if (!ziel || ziel === zieht) return
    const n = liste.filter((x) => x !== zieht)
    n.splice(liste.indexOf(ziel), 0, zieht)
    setListe(n)
  }
  const up = () => {
    stopp()
    start.current = null
    if (ziehtRef.current) { ziehtRef.current = null; setZieht(null); if (liste.join() !== ids.join()) save(liste) }
  }
  // Nach dem langen Drücken und im Bearbeiten-Modus öffnet ein Tippen nichts
  const click = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.wg-x')) return
    if (edit || gehalten.current) { e.preventDefault(); e.stopPropagation(); gehalten.current = false }
  }

  const versteckt = WIDGETS.filter((w) => w.id !== 'alltag' && !ids.includes(w.id))

  return (
    <>
      {edit && (
        <div className="wg-editbar">
          <span>Ziehen zum Verschieben</span>
          <button className="wg-fertig" onClick={() => setEdit(false)}>Fertig</button>
        </div>
      )}
      <div ref={gridRef} className={`wg-grid${edit ? ' editing' : ''}`}>
        {liste.map((id) => {
          const inhalt = tiles[id]
          if (!inhalt && !edit) return <Fragment key={id} />
          return (
            <div key={id} data-id={id} className={`wg-slot${BREIT.has(id) ? ' breit' : ''}${zieht === id ? ' zieht' : ''}`}
              onPointerDown={down(id)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={click}
              onContextMenu={(e) => e.preventDefault()}>
              {inhalt || <div className="wg wg-ghost"><b>{label(id)}</b><small>gerade leer</small></div>}
              {edit && <button className="wg-x" onClick={() => save(ids.filter((x) => x !== id))} aria-label={`${label(id)} entfernen`}><Minus size={14} strokeWidth={3} /></button>}
            </div>
          )
        })}
      </div>
      {edit && versteckt.length > 0 && (
        <>
          <p className="sf-sec">Hinzufügen</p>
          <div className="wg-addlist">
            {versteckt.map((w) => (
              <button key={w.id} onClick={() => save([...ids, w.id])} aria-label={`${w.label} hinzufügen`}>
                <Plus size={16} /><span><b>{w.label}</b><small>{w.desc}</small></span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}
