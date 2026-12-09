import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Coins, ExternalLink, Plus } from 'lucide-react'
import { Page } from './Screens'
import { useStore } from '../data/store'
import { LEISTUNG_QUESTIONS, LEISTUNG_KEY as KEY, LEISTUNGEN, euro, geldRadar, readAntworten, type Antworten, type Q } from '../data/leistungen'

/** „Geld, das dir zusteht“ – ein paar Fragen, dann die passenden Leistungen mit Antrag als Aufgabe */
export function LeistungenScreen() {
  const { projects, tasks, addTask } = useStore()
  const navigate = useNavigate()
  const [a, setA] = useState<Antworten>(() => readAntworten(projects).a)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* egal */ } }, [a])

  const set = (id: Q, v: boolean) => setA({ ...a, [id]: a[id] === v ? undefined : v })
  const answered = LEISTUNG_QUESTIONS.filter((q) => a[q.id] !== undefined).length
  const { hits, sum } = geldRadar(a)
  const planned = hits.filter((l) => tasks.some((t) => t.title === l.task)).length
  const hasTask = (title: string) => tasks.some((t) => t.title === title)
  const add = (l: (typeof LEISTUNGEN)[number]) => {
    const project = projects.find((p) => l.events.includes(p.type) && !p.ownerId)
    addTask({ projectId: project?.id ?? '', title: l.task, note: `${l.value} ${l.how}`, kind: 'behoerde', status: 'offen' })
  }

  return (
    <Page title="Geld, das dir zusteht">
      {hits.length > 0 ? (
        <section className="card radar-hero" aria-live="polite">
          <span className="radar-eyebrow"><Coins size={16} /> Geld-Radar</span>
          <p className="radar-lead">Fristo hat für dich gefunden:</p>
          <p className="radar-sum">ca. {euro(sum)}<small> pro Jahr</small></p>
          <p className="radar-sub">{hits.length} {hits.length === 1 ? 'Leistung' : 'Leistungen'}, die du wahrscheinlich bekommen kannst{planned ? ` · ${planned} schon in deinen Aufgaben` : ''}.</p>
        </section>
      ) : (
        <section className="card pad money-head">
          <span className="money-icon"><Coins size={24} /></span>
          <div>
            <h3>{answered === 0 ? 'Finde heraus, was dir zusteht' : 'Noch nichts Passendes'}</h3>
            <p className="muted">Viele Menschen verschenken jedes Jahr Geld, weil sie Leistungen nicht kennen. Beantworte ein paar Fragen – Fristo zeigt dir, was du beantragen kannst.</p>
          </div>
        </section>
      )}

      <div className="situation">
        <div className="situation-list">
          {LEISTUNG_QUESTIONS.map((q) => (
            <div key={q.id} className="situation-row">
              <span>{q.text}{q.hint && <small className="money-hint">{q.hint}</small>}</span>
              <span className="yn" role="group" aria-label={q.text}>
                <button type="button" className={a[q.id] === true ? 'on' : ''} aria-pressed={a[q.id] === true} onClick={() => set(q.id, true)}>Ja</button>
                <button type="button" className={a[q.id] === false ? 'on' : ''} aria-pressed={a[q.id] === false} onClick={() => set(q.id, false)}>Nein</button>
              </span>
            </div>
          ))}
        </div>
      </div>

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
