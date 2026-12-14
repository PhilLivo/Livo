import { ArrowDown, ArrowUp, Minus, Plus, RotateCcw } from 'lucide-react'
import { Page } from './Screens'
import { DEFAULT_WIDGETS, FESTE, NICHT_WAEHLBAR, WIDGETS, useWidgets, type WidgetId } from '../data/widgets'

const info = (id: WidgetId) => WIDGETS.find((w) => w.id === id)!

/** „Startseite anpassen“: Kacheln ein- und ausblenden und sortieren */
export function StartseiteScreen() {
  const [list, save] = useWidgets()
  const hidden = WIDGETS.filter((w) => !list.includes(w.id) && !NICHT_WAEHLBAR.has(w.id))
  const move = (i: number, d: -1 | 1) => {
    const next = [...list]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    save(next)
  }
  const same = list.join() === DEFAULT_WIDGETS.join()

  return (
    <Page title="Startseite anpassen">
      <p className="muted fam-intro">Wähle, welche Kacheln du auf „Heute“ unter <strong>Lebensprojekte</strong> sehen willst, und bring sie in deine Reihenfolge. Dein Alltag hat oben seine eigene Ansicht.</p>

      <h2 className="section-title small">Angezeigt</h2>
      <div className="card wg-edit-list">
        {list.length === 0 && <p className="muted wg-edit-empty">Keine Kacheln – füge unten welche hinzu.</p>}
        {list.map((id, i) => (
          <div key={id} className="wg-edit-row">
            {FESTE.has(id) ? <span className="wg-edit-btn fest" aria-hidden="true" /> : <button className="wg-edit-btn remove" onClick={() => save(list.filter((x) => x !== id))} aria-label={`${info(id).label} ausblenden`}><Minus size={16} strokeWidth={3} /></button>}
            <span><b>{info(id).label}</b><small>{info(id).desc}</small></span>
            <button className="wg-edit-btn" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`${info(id).label} nach oben`}><ArrowUp size={17} /></button>
            <button className="wg-edit-btn" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label={`${info(id).label} nach unten`}><ArrowDown size={17} /></button>
          </div>
        ))}
      </div>

      {hidden.length > 0 && (
        <>
          <h2 className="section-title small">Weitere Kacheln</h2>
          <div className="card wg-edit-list">
            {hidden.map((w) => (
              <button key={w.id} className="wg-edit-row" onClick={() => save([...list, w.id])} aria-label={`${w.label} hinzufügen`}>
                <span className="wg-edit-btn add"><Plus size={16} strokeWidth={3} /></span>
                <span><b>{w.label}</b><small>{w.desc}</small></span>
              </button>
            ))}
          </div>
        </>
      )}

      {!same && <button className="link-btn center" onClick={() => save(DEFAULT_WIDGETS)}><RotateCcw size={15} /> Standard wiederherstellen</button>}
      <p className="privacy">Deine Auswahl wird mit deinem Konto gespeichert und gilt auf allen Geräten.</p>
    </Page>
  )
}
