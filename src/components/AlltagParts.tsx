/** Bausteine für „Mein Alltag“, die auch Startseite und Plan nutzen */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Repeat } from 'lucide-react'
import { alltagKarten, anzahl, aufgabeErledigen, alleText, AUFGABE_KEY, BEREICHE, FRAG_BEREICHE, useList, VORLAGEN, wannText, type AlltagAufgabe, type Bereich, type Karte } from '../data/alltag'
import { daysUntil, formatDate, todayISO } from '../data/templates'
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
      <small className="wg-label"><Icon size={13} /> {late ? 'Überfällig' : 'Heute fällig'}</small>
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



/** Welche Bereiche passen? (beim ersten Mal und über „Anpassen“) */
export function PasstZuDir({ aus, onDone }: { aus: Bereich[]; onDone: (aus: Bereich[]) => void }) {
  const [an, setAn] = useState<Set<Bereich>>(() => new Set(FRAG_BEREICHE.filter((b) => !aus.includes(b))))
  const toggle = (b: Bereich) => { const n = new Set(an); if (n.has(b)) n.delete(b); else n.add(b); setAn(n) }
  return (
    <section className="sf-card al-form al-fit">
      <h3>Was gehört zu deinem Alltag?</h3>
      <p className="al-help">Dann zeigt Livoja nur, was zu dir passt. Gesundheit, Wohnung und Geld sind immer dabei.</p>
      <div className="al-chips">
        {FRAG_BEREICHE.map((b) => {
          const Icon = KARTEN_ICON[b]
          return <button key={b} type="button" role="checkbox" aria-checked={an.has(b)} className={an.has(b) ? 'on' : ''} onClick={() => toggle(b)}><Icon size={15} /> {b === 'auto' ? 'Ich habe ein Auto' : b === 'kinder' ? 'Ich habe Kinder' : b === 'haustier' ? 'Ich habe ein Haustier' : 'Ich bin angestellt'}</button>
        })}
      </div>
      <button className="btn" onClick={() => onDone(FRAG_BEREICHE.filter((b) => !an.has(b)))}>Fertig</button>
    </section>
  )
}

/** Plan, Ansicht „Alltag“: alle offenen Alltags-Aufgaben nach Monat */
export function AlltagPlanListe({ erledigt }: { erledigt?: boolean }) {
  const navigate = useNavigate()
  const [list, save] = useList<AlltagAufgabe>(AUFGABE_KEY)
  const erledigen = useErledigen(list, save)
  const zeigen = erledigt
    ? list.filter((a) => a.done).sort((x, y) => y.done!.localeCompare(x.done!))
    : list.filter((a) => !a.done).sort((x, y) => x.due.localeCompare(y.due))
  if (!zeigen.length) return (
    <div className="sf-card hs-fokus hs-leer">
      <b>{erledigt ? 'Noch nichts erledigt' : 'Noch nichts eingetragen'}</b>
      <span>{erledigt ? 'Einmalige Alltags-Aufgaben, die du abhakst, sammeln sich hier. Wiederkehrende springen zum nächsten Termin.' : 'Tippe unten auf „+“ und schreib z. B. „Zahnarzt im März“.'}</span>
    </div>
  )
  const gruppen: { titel: string; list: AlltagAufgabe[] }[] = []
  for (const a of zeigen) {
    const d = erledigt ? a.done! : a.due
    const titel = !erledigt && d < todayISO() ? 'Überfällig' : formatDate(d, d.slice(0, 4) === todayISO().slice(0, 4) ? { month: 'long' } : { month: 'long', year: 'numeric' })
    if (gruppen.at(-1)?.titel === titel) gruppen.at(-1)!.list.push(a)
    else gruppen.push({ titel, list: [a] })
  }
  return (
    <div className="al-planliste">
      {gruppen.map((g) => (
        <section key={g.titel}>
          <p className={`sf-sec${g.titel === 'Überfällig' ? ' late' : ''}`}>{g.titel}</p>
          <div className="sf-card al-list">
            {g.list.map((a) => <AufgabeZeile key={a.id} a={a} onCheck={() => (erledigt ? save(list.map((x) => (x.id === a.id ? { ...x, done: undefined } : x))) : erledigen(a))} onOpen={() => navigate(`/alltag/${a.bereich}?a=${a.id}`)} sub={BEREICHE[a.bereich].label + (a.alle ? ` · ${alleText(a.alle)}` : '')} />)}
          </div>
        </section>
      ))}
    </div>
  )
}


/** Kacheln aller Bereiche (Ausweise, Verträge, Auto, Gesundheit …) – auf „Mein Alltag“ */
export function BereicheGrid() {
  const navigate = useNavigate()
  const list = useList<AlltagAufgabe>(AUFGABE_KEY)[0]
  const karten = alltagKarten()
  // Kurze Info unter jeder Bereich-Kachel
  const info = (k: Karte) => {
    if (k.leer && k.ampel === 'ok') return 'eintragen'
    if (k.id === 'ausweise') return k.ampel === 'weg' ? 'abgelaufen' : k.ampel === 'bald' ? 'läuft bald ab' : 'alle gültig'
    if (k.id === 'vertraege') { const n = anzahl(k.id); return k.ampel === 'bald' ? 'Frist bald' : `${n} ${n === 1 ? 'Vertrag' : 'Verträge'}` }
    const next = list.filter((a) => !a.done && a.bereich === k.id).sort((x, y) => x.due.localeCompare(y.due))[0]
    if (!next) return 'eintragen'
    const t = daysUntil(next.due)
    return t < 0 ? 'überfällig' : t === 0 ? 'heute' : t === 1 ? 'morgen' : t <= 30 ? `in ${t} Tagen` : formatDate(next.due, { day: 'numeric', month: 'short' })
  }
  return (
    <div className="al-grid hs-grid">
      {karten.map((k) => {
        const Icon = KARTEN_ICON[k.id]
        const n = anzahl(k.id)
        const leer = k.leer && k.ampel === 'ok'
        return (
          <button key={k.id} className={`al-tile${leer ? ' leer' : ''}`} onClick={() => navigate(k.to)}>
            <Icon size={20} />
            <span>{k.label.split(' & ')[0]}</span>
            <small className="al-tile-info">{info(k)}</small>
            {k.ampel !== 'ok' ? <b className="al-badge bald">!</b> : n > 0 ? <b className="al-badge">{n}</b> : null}
          </button>
        )
      })}
    </div>
  )
}
