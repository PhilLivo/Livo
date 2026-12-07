/** Bausteine für „Mein Alltag“, die auch Startseite und Plan nutzen */
import { useNavigate } from 'react-router-dom'
import { Check, Repeat } from 'lucide-react'
import { aufgabeErledigen, alleText, AUFGABE_KEY, BEREICHE, useList, VORLAGEN, wannText, type AlltagAufgabe } from '../data/alltag'
import { addDays, formatDate, todayISO } from '../data/templates'
import { showToast } from './Toast'
import { KARTEN_ICON } from './AlltagIcons'

/** Abhaken mit „Rückgängig“ – Wiederkehrendes springt zum nächsten Termin */
export function useErledigen(list: AlltagAufgabe[], save: (l: AlltagAufgabe[]) => boolean) {
  return (a: AlltagAufgabe) => {
    const before = list
    const next = aufgabeErledigen(a)
    save(list.map((x) => (x.id === a.id ? next : x)))
    showToast(a.alle ? `Erledigt – nächster Termin ${formatDate(next.due, { day: 'numeric', month: 'long', year: 'numeric' })}` : 'Erledigt', { label: 'Rückgängig', run: () => save(before) })
  }
}

export function AufgabeZeile({ a, onCheck, onOpen, open, sub }: { a: AlltagAufgabe; onCheck: () => void; onOpen: () => void; open?: boolean; sub?: string }) {
  const late = !a.done && a.due < todayISO()
  const info = sub ?? ([alleText(a.alle), a.wer ? `👤 ${a.wer}` : '', a.done ? `erledigt ${formatDate(a.done, { day: 'numeric', month: 'short' })}` : ''].filter(Boolean).join(' · ') || 'einmalig')
  return (
    <div className={`al-task${open ? ' open' : ''}${a.done ? ' done' : ''}`}>
      <button className={`g-check${a.done ? ' on' : ''}`} onClick={onCheck} aria-label={a.done ? 'Wieder öffnen' : 'Als erledigt markieren'}>{a.done && <Check size={14} strokeWidth={3} />}</button>
      <button className="al-task-txt" onClick={onOpen}>
        <b>{a.title}</b>
        <small>{a.alle ? <Repeat size={12} className="al-rep" aria-label="wiederkehrend" /> : null}{info}</small>
      </button>
      {!a.done && <span className={`al-task-when${late ? ' late' : ''}`}>{wannText(a.due)}</span>}
    </div>
  )
}

/** Offene Alltags-Aufgaben bis zu einem Datum, nach Fälligkeit */
export function useAlltagBald(bis: string) {
  const [list, save] = useList<AlltagAufgabe>(AUFGABE_KEY)
  const bald = list.filter((a) => !a.done && a.due && a.due <= bis).sort((x, y) => x.due.localeCompare(y.due))
  return { list, save, bald }
}

/** Plan: Alltags-Aufgaben der nächsten 14 Tage */
export function AlltagImPlan() {
  const navigate = useNavigate()
  const { list, save, bald } = useAlltagBald(addDays(todayISO(), 14))
  const erledigen = useErledigen(list, save)
  if (!bald.length) return null
  return (
    <section className="al-plan">
      <p className="sf-sec">Mein Alltag<button onClick={() => navigate('/alltag')}>Alle</button></p>
      <div className="sf-card al-list">
        {bald.map((a) => <AufgabeZeile key={a.id} a={a} onCheck={() => erledigen(a)} onOpen={() => navigate(`/alltag/${a.bereich}?a=${a.id}`)} sub={BEREICHE[a.bereich].label + (a.alle ? ` · ${alleText(a.alle)}` : '')} />)}
      </div>
    </section>
  )
}

/** Startseite: große Kachel, wenn eine Alltags-Aufgabe heute fällig oder überfällig ist */
export function AlltagFocus({ a }: { a: AlltagAufgabe }) {
  const navigate = useNavigate()
  const [list, save] = useList<AlltagAufgabe>(AUFGABE_KEY)
  const erledigen = useErledigen(list, save)
  const Icon = KARTEN_ICON[a.bereich]
  const how = VORLAGEN[a.bereich].find((v) => v.id === a.vorlage)?.note
  const late = a.due < todayISO()
  return (
    <div className="wg wg-wide wg-focus">
      <small className="wg-label"><Icon size={13} /> Mein Alltag · {late ? 'überfällig' : 'heute fällig'}</small>
      <button className="wg-check g-check" onClick={() => erledigen(a)} aria-label="Als erledigt markieren" />
      <button className="wg-focus-txt" onClick={() => navigate(`/alltag/${a.bereich}?a=${a.id}`)}>
        <b className="wg-title">{a.title}</b>
        <span>{(how ?? a.note ?? '').split(/(?<=[.!?])\s/)[0] || (a.alle ? `Kommt ${alleText(a.alle)} wieder.` : BEREICHE[a.bereich].label)}</span>
      </button>
      <div className="wg-actions">
        <button className="wg-btn" onClick={() => erledigen(a)}><Check size={16} strokeWidth={2.6} /> Erledigt</button>
        <button className="wg-btn ghost" onClick={() => navigate(`/alltag/${a.bereich}?a=${a.id}`)}>So geht’s</button>
      </div>
    </div>
  )
}
