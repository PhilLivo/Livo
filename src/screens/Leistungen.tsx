import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Check, Coins, ExternalLink, Pencil, Plus } from 'lucide-react'
import { Page } from './Screens'
import { useStore } from '../data/store'
import { LEISTUNG_QUESTIONS, LEISTUNG_KEY as KEY, LEISTUNGEN, euro, geldRadar, readAntworten, type Antworten, type Q } from '../data/leistungen'

/** „Geld, das dir zusteht“ – ein paar Fragen, dann die passenden Leistungen mit Antrag als Aufgabe */
export function LeistungenScreen() {
  const { projects, tasks, addTask } = useStore()
  const navigate = useNavigate()
  const [a, setA] = useState<Antworten>(() => readAntworten(projects).a)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* egal */ } }, [a])

  // Fragen einzeln nacheinander. „Alleinerziehend“ nur, wenn es Kinder gibt oder ein Baby kommt.
  const fragen = LEISTUNG_QUESTIONS.filter((q) => q.id !== 'alleinerziehend' || a.kinder === true || a.baby === true)
  const answered = fragen.filter((q) => a[q.id] !== undefined).length
  const answeredStart = answered
  const [schritt, setSchritt] = useState<number | null>(() => {
    // Fragen zeigen, solange noch weniger als die Hälfte beantwortet ist – sonst gleich das Ergebnis
    const offen = fragen.findIndex((q) => a[q.id] === undefined)
    return offen < 0 || answeredStart * 2 >= fragen.length ? null : offen
  })
  const antworten = (id: Q, v: boolean | undefined) => {
    const neu = { ...a, [id]: v }
    if (id === 'kinder' || id === 'baby') { if (!neu.kinder && !neu.baby) delete neu.alleinerziehend }
    setA(neu)
    // nächste Frage (mit den neuen Antworten neu berechnet)
    const liste = LEISTUNG_QUESTIONS.filter((q) => q.id !== 'alleinerziehend' || neu.kinder === true || neu.baby === true)
    const i = liste.findIndex((q) => q.id === id)
    setSchritt(i + 1 < liste.length ? i + 1 : null)
    window.scrollTo({ top: 0 })
  }
  const { hits, sum } = geldRadar(a)
  const planned = hits.filter((l) => tasks.some((t) => t.title === l.task)).length
  const hasTask = (title: string) => tasks.some((t) => t.title === title)
  const add = (l: (typeof LEISTUNGEN)[number]) => {
    const project = projects.find((p) => l.events.includes(p.type) && !p.ownerId)
    addTask({ projectId: project?.id ?? '', title: l.task, note: `${l.value} ${l.how}`, kind: 'behoerde', status: 'offen' })
  }

  if (schritt !== null && fragen[schritt]) {
    const q = fragen[schritt]
    return (
      <Page title="Geld, das dir zusteht">
        <div className="gz-fortschritt" aria-label={`Frage ${schritt + 1} von ${fragen.length}`}>
          <div className="gz-balken"><span style={{ width: `${((schritt) / fragen.length) * 100}%` }} /></div>
          <span className="gz-zahl">Frage {schritt + 1} von {fragen.length}</span>
        </div>
        <section className="card gz-frage" key={q.id}>
          <h2>{q.text}</h2>
          {q.hint && <p className="muted">{q.hint}</p>}
          <div className="gz-knoepfe">
            <button type="button" className={`gz-ja${a[q.id] === true ? ' on' : ''}`} onClick={() => antworten(q.id, true)}>Ja</button>
            <button type="button" className={`gz-nein${a[q.id] === false ? ' on' : ''}`} onClick={() => antworten(q.id, false)}>Nein</button>
          </div>
          <button type="button" className="link-btn center gz-skip" onClick={() => antworten(q.id, undefined)}>Weiß nicht – überspringen</button>
        </section>
        <div className="gz-unten">
          {schritt > 0
            ? <button type="button" className="gz-zurueck" onClick={() => setSchritt(schritt - 1)}><ArrowLeft size={16} /> Zurück</button>
            : <span />}
          {sum > 0 && <span className="gz-live" aria-live="polite"><Coins size={15} /> Bisher: ca. {euro(sum)} / Jahr</span>}
        </div>
        <p className="privacy">Deine Antworten bleiben auf diesem Gerät.</p>
      </Page>
    )
  }

  return (
    <Page title="Geld, das dir zusteht">
      {hits.length > 0 ? (
        <section className="card radar-hero" aria-live="polite">
          <span className="radar-eyebrow"><Coins size={16} /> Geld-Radar</span>
          <p className="radar-lead">Livoja hat für dich gefunden:</p>
          <p className="radar-sum">ca. {euro(sum)}<small> pro Jahr</small></p>
          <p className="radar-sub">{hits.length} {hits.length === 1 ? 'Leistung' : 'Leistungen'}, die du wahrscheinlich bekommen kannst{planned ? ` · ${planned} schon in deinen Aufgaben` : ''}.</p>
        </section>
      ) : (
        <section className="card pad money-head">
          <span className="money-icon"><Coins size={24} /></span>
          <div>
            <h3>{answered === 0 ? 'Finde heraus, was dir zusteht' : 'Gerade nichts Passendes'}</h3>
            <p className="muted">{answered === 0
              ? 'Viele Menschen verschenken jedes Jahr Geld, weil sie Leistungen nicht kennen. Beantworte ein paar Fragen – Livoja zeigt dir, was du beantragen kannst.'
              : 'Nach deinen Antworten passt gerade keine Leistung. Ändert sich etwas – Baby, Umzug, Ausbildung –, schau gern wieder vorbei.'}</p>
          </div>
        </section>
      )}
      <button type="button" className="gz-aendern" onClick={() => setSchritt(0)}><Pencil size={15} /> {answered === 0 ? 'Fragen starten' : 'Antworten ändern'}</button>

      {hits.length > 0 && <h2 className="section-title small">Das kannst du beantragen</h2>}
      <div className="task-list">
        {hits.map((l) => {
          const done = hasTask(l.task)
          return (
            <section key={l.id} className="card pad money-card">
              <div className="money-card-head">
                <h3>{l.title}</h3>
                <span className={`pill ${l.sicher ? 'pill-erledigt' : 'pill-geplant'}`}>{l.sicher ? 'Sehr wahrscheinlich' : 'Prüfen lohnt sich'}</span>
              </div>
              <p className="money-amount">ca. {euro(l.jahr)} im Jahr</p>
              <p className="money-value">{l.value}</p>
              <p className="muted">{l.how}</p>
              <div className="money-actions">
                {done
                  ? <span className="saved-note"><Check size={16} /> In deinen Aufgaben</span>
                  : <button className="btn" onClick={() => add(l)}><Plus size={18} /> Als Aufgabe anlegen</button>}
                {l.link && (l.link.url.startsWith('#')
                  ? <button className="btn ghost" onClick={() => navigate(l.link!.url.slice(1))}>{l.link.label}</button>
                  : <a className="btn ghost" href={l.link.url} target="_blank" rel="noreferrer"><ExternalLink size={16} /> {l.link.label}</a>)}
              </div>
            </section>
          )
        })}
      </div>

      <p className="privacy">Die Summe ist eine vorsichtige Schätzung ohne Gewähr – ob und wie viel du bekommst, entscheidet die zuständige Stelle. Beträge ändern sich jährlich. Deine Antworten bleiben auf diesem Gerät.</p>
    </Page>
  )
}
