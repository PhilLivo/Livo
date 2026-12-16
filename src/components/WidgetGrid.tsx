/** Kacheln der Startseite – lange drücken zum Bearbeiten: verschieben, entfernen, hinzufügen */
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Minus, Plus, RotateCcw } from 'lucide-react'
import { DEFAULT_WIDGETS, FESTE, NICHT_WAEHLBAR, WIDGETS, type WidgetId } from '../data/widgets'
import { showToast } from './Toast'

const BREIT = new Set<WidgetId>(['fortschritt', 'fristen', 'aufgabe', 'kennzahlen', 'naechstes', 'projekte', 'werkzeuge'])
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
  const listeRef = useRef(ids)
  listeRef.current = liste
  // Ziehen: Startpunkt des Fingers, Startlage der Kachel, letzter Tausch (gegen Hin-und-her-Springen)
  const drag = useRef<{ el: HTMLElement; px: number; py: number; ox: number; oy: number; lx: number; ly: number; x: number; y: number } | null>(null)
  const vorher = useRef<Map<string, DOMRect> | null>(null)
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

  /** Gezogene Kachel genau unter den Finger setzen */
  const folgen = () => {
    const d = drag.current
    if (!d) return
    d.el.style.transform = `translate(${d.ox + d.x - d.px - d.el.offsetLeft}px, ${d.oy + d.y - d.py - d.el.offsetTop}px) scale(1.04)`
  }

  // Nach dem Umsortieren: andere Kacheln gleiten von der alten an die neue Stelle (statt zu springen)
  useLayoutEffect(() => {
    const alt = vorher.current
    vorher.current = null
    const grid = gridRef.current
    if (!alt || !grid) { folgen(); return }
    grid.querySelectorAll<HTMLElement>('.wg-slot').forEach((el) => {
      const r = alt.get(el.dataset.id!)
      if (!r || el.dataset.id === ziehtRef.current) return
      const n = el.getBoundingClientRect()
      const dx = r.left - n.left, dy = r.top - n.top
      if (!dx && !dy) return
      el.style.transition = 'none'
      el.style.transform = `translate(${dx}px, ${dy}px)`
      void el.offsetWidth // Lage sofort übernehmen, dann gleiten
      requestAnimationFrame(() => { el.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)'; el.style.transform = '' })
    })
    folgen()
  }, [liste])

  const down = (id: WidgetId) => (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('.wg-x')) return
    start.current = { x: e.clientX, y: e.clientY }
    gehalten.current = false
    stopp()
    if (edit) {
      // Kurz halten, dann ziehen – so bleibt Scrollen möglich
      const el = e.currentTarget as HTMLElement
      const pid = e.pointerId
      const px = e.clientX, py = e.clientY
      timer.current = window.setTimeout(() => {
        drag.current = { el, px, py, ox: el.offsetLeft, oy: el.offsetTop, lx: px, ly: py, x: px, y: py }
        ziehtRef.current = id; setZieht(id)
        try { el.setPointerCapture(pid) } catch { /* egal */ }
        navigator.vibrate?.(8)
        folgen()
      }, 180)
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
    const d = drag.current
    const zieht = ziehtRef.current
    if (!d || !zieht) {
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 8) stopp()
      return
    }
    d.x = e.clientX; d.y = e.clientY
    folgen()
    // Erst nach etwas Bewegung seit dem letzten Tausch wieder tauschen
    if (Math.hypot(d.x - d.lx, d.y - d.ly) < 24) return
    const grid = gridRef.current!
    const g = grid.getBoundingClientRect()
    const x = d.x - g.left, y = d.y - g.top
    let ziel: WidgetId | undefined
    grid.querySelectorAll<HTMLElement>('.wg-slot').forEach((el) => {
      if (el.dataset.id === zieht) return
      if (x >= el.offsetLeft && x <= el.offsetLeft + el.offsetWidth && y >= el.offsetTop && y <= el.offsetTop + el.offsetHeight) ziel = el.dataset.id as WidgetId
    })
    if (!ziel) return
    const l = listeRef.current
    const n = l.filter((v) => v !== zieht)
    n.splice(l.indexOf(ziel), 0, zieht)
    // Lage aller Kacheln merken, damit sie nach dem Tausch hinübergleiten
    vorher.current = new Map([...grid.querySelectorAll<HTMLElement>('.wg-slot')].map((el) => [el.dataset.id!, el.getBoundingClientRect()]))
    d.lx = d.x; d.ly = d.y
    setListe(n)
  }
  const up = () => {
    stopp()
    start.current = null
    const d = drag.current
    if (d && ziehtRef.current) {
      // Sanft an den neuen Platz zurückgleiten lassen
      d.el.style.transition = 'transform .2s cubic-bezier(.2,.8,.2,1)'
      d.el.style.transform = ''
      const el = d.el
      window.setTimeout(() => { el.style.transition = '' }, 220)
      drag.current = null
      ziehtRef.current = null; setZieht(null)
      if (listeRef.current.join() !== ids.join()) save(listeRef.current)
    }
  }
  // Nach dem langen Drücken und im Bearbeiten-Modus öffnet ein Tippen nichts
  const click = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('.wg-x')) return
    if (edit || gehalten.current) { e.preventDefault(); e.stopPropagation(); gehalten.current = false }
  }

  const versteckt = WIDGETS.filter((w) => !NICHT_WAEHLBAR.has(w.id) && !ids.includes(w.id))

  return (
    <>
      {edit && (
        <div className="wg-editbar">
          <span>Ziehen zum Verschieben</span>
          <button className="wg-fertig" onClick={() => setEdit(false)}>Fertig</button>
        </div>
      )}
      <div ref={gridRef} className={`wg-grid${edit ? ' editing' : ''}${zieht ? ' dragging' : ''}`}>
        {liste.map((id) => {
          const inhalt = tiles[id]
          if (!inhalt && !edit) return <Fragment key={id} />
          return (
            <div key={id} data-id={id} className={`wg-slot${BREIT.has(id) ? ' breit' : ''}${zieht === id ? ' zieht' : ''}`}
              onPointerDown={down(id)} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={click}
              onContextMenu={(e) => e.preventDefault()}>
              {inhalt || <div className="wg wg-ghost"><b>{label(id)}</b><small>gerade leer</small></div>}
              {edit && !FESTE.has(id) && <button className="wg-x" onClick={() => save(ids.filter((x) => x !== id))} aria-label={`${label(id)} entfernen`}><Minus size={14} strokeWidth={3} /></button>}
            </div>
          )
        })}
      </div>
      {edit && ids.join() !== DEFAULT_WIDGETS.join() && (
        <button className="wg-reset" onClick={() => {
          const vorher = ids
          save([...DEFAULT_WIDGETS])
          showToast('Kacheln wie am Anfang', { label: 'Rückgängig', run: () => save(vorher) })
        }}><RotateCcw size={15} /> Wie am Anfang</button>
      )}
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
