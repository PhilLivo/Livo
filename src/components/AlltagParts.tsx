/** Bausteine für „Mein Alltag“, die auch Startseite und Plan nutzen */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronRight, Plus, Repeat } from 'lucide-react'
import { alltagKarten, anzahl, aufgabeErledigen, alleText, AUFGABE_KEY, AUS_KEY, BEREICHE, demnaechst, FRAG_BEREICHE, useList, VORLAGEN, wannText, type AlltagAufgabe, type Bereich, type Karte } from '../data/alltag'
import { setAnsicht, type Ansicht } from '../data/ansicht'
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

/** Ist im Alltag bald etwas dran? (Punkt am Umschalter auf der Startseite) */
export function alltagBaldDran() {
  return demnaechst().some((t) => t.bald && daysUntil(t.date) <= 14)
}

/** Startseite, Ansicht „Alltag“: das Nächste groß, dann Demnächst und die Bereiche */
export function AlltagStart() {
  const navigate = useNavigate()
  const [list, save] = useList<AlltagAufgabe>(AUFGABE_KEY)
  const erledigen = useErledigen(list, save)
  const termine = demnaechst()
  const erste = termine.find((t) => t.aufgabe)
  const heute = erste?.aufgabe && erste.date <= todayISO() ? erste.aufgabe : undefined
  const rest = termine.filter((t) => t !== erste).slice(0, 4)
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
  const [, saveAus] = useList<Bereich>(AUS_KEY)
  const [gefragt, setGefragt] = useState(() => { try { return localStorage.getItem(AUS_KEY) !== null } catch { return true } })

  let fokus = null
  if (heute) fokus = <AlltagFocus key={heute.id} a={heute} />
  else if (erste?.aufgabe) {
    const a = erste.aufgabe
    const t = daysUntil(a.due)
    const Icon = KARTEN_ICON[a.bereich]
    const how = VORLAGEN[a.bereich].find((v) => v.id === a.vorlage)?.note
    fokus = (
      <div className="sf-card hs-fokus hs-streifen">
        <button className="hs-check g-check" onClick={() => erledigen(a)} aria-label="Als erledigt markieren" />
        <small className="hs-label"><Icon size={13} /> {t <= 14 ? 'Bald dran' : 'Als Nächstes'} · {t === 1 ? 'morgen' : `in ${t} Tagen`}</small>
        <button className="hs-fokus-txt" onClick={() => navigate(erste.to)}>
          <b>{a.title}</b>
          <span>{(a.note || how || '').split(/(?<=[.!?])\s/)[0] || BEREICHE[a.bereich].label}</span>
        </button>
        <div className="hs-actions">
          <button className="hs-btn" onClick={() => erledigen(a)}><Check size={16} strokeWidth={2.6} /> Erledigt</button>
          <button className="hs-btn ghost" onClick={() => navigate(erste.to)}>Ansehen</button>
        </div>
      </div>
    )
  } else fokus = (
    <button className="sf-card hs-fokus hs-leer" onClick={() => navigate('/alltag')}>
      <small className="hs-label"><Repeat size={13} /> Mein Alltag</small>
      <b>Nichts Dringendes</b>
      <span>Trag ein, was regelmäßig ansteht – Fristo erinnert dich.</span>
    </button>
  )

  return (
    <div className="hs-alltag">
      {!gefragt && <PasstZuDir aus={FRAG_BEREICHE} onDone={(l) => { saveAus(l); setGefragt(true) }} />}
      {(gefragt || termine.length > 0) && fokus}

      {rest.length > 0 && <>
        <p className="sf-sec">Demnächst<button onClick={() => navigate('/alltag')}>Alle Termine</button></p>
        <div className="sf-card al-termine hs-termine">
          {rest.map((t) => (
            <button key={t.key} className={`al-termin${t.bald ? ' bald' : ''}`} onClick={() => navigate(t.to)}>
              <i /><span>{t.title}</span><small>{t.date < todayISO() ? 'überfällig' : formatDate(t.date, { day: 'numeric', month: 'short' })}</small>
            </button>
          ))}
        </div>
      </>}

      <p className="sf-sec">Bereiche<button onClick={() => navigate('/alltag?anpassen=1')}>Anpassen</button></p>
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

      <button className="hs-neu" onClick={() => navigate('/alltag?neu=1')}><Plus size={16} /> Etwas Neues eintragen<ChevronRight size={16} /></button>
    </div>
  )
}

/** Umschalter oben auf „Heute“ und im „Plan“: Lebensprojekte oder Alltag – immer nur eins zu sehen */
export function AnsichtSeg({ v, set }: { v: Ansicht; set: (n: Ansicht) => void }) {
  const dot = v !== 'alltag' && alltagBaldDran()
  return (
    <div className="seg home-seg" role="tablist" aria-label="Ansicht">
      <button role="tab" aria-selected={v === 'projekte'} className={v === 'projekte' ? 'on' : ''} onClick={() => set('projekte')}>Lebensprojekte</button>
      <button role="tab" aria-selected={v === 'alltag'} className={v === 'alltag' ? 'on' : ''} onClick={() => set('alltag')}>Alltag{dot && <i className="home-seg-dot" aria-label="bald etwas dran" />}</button>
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
      <p className="al-help">Dann zeigt Fristo nur, was zu dir passt. Gesundheit, Wohnung und Geld sind immer dabei.</p>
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

/** In der Projekt-Ansicht: kleiner Hinweis, wenn im Alltag heute etwas fällig oder überfällig ist */
export function AlltagHinweis() {
  const heute = todayISO()
  const faellig = demnaechst().filter((t) => t.date <= heute)
  if (!faellig.length) return null
  const t = faellig[0]
  const spaet = faellig.some((x) => x.date < heute || (x.aufgabe ? x.aufgabe.due < heute : false))
  return (
    <button className={`al-hinweis${spaet ? ' late' : ''}`} onClick={() => { setAnsicht('alltag'); window.scrollTo({ top: 0 }) }}>
      <i />
      <span><b>Im Alltag:</b> {t.title}{faellig.length > 1 ? ` +${faellig.length - 1}` : ''}</span>
      <small>{spaet ? 'überfällig' : 'heute'}</small>
      <ChevronRight size={16} />
    </button>
  )
}
