import { useState } from 'react'
import { Check, ChevronRight, Minus, Plus, SlidersHorizontal } from 'lucide-react'
import { addDays, QUESTIONS, TEMPLATES, templateFor, type Answers } from '../data/templates'
import { useStore, type LifeEventType, type Project } from '../data/store'
import { markSettingsChanged } from '../data/settingsEvents'

/** Kurze Ja/Nein-Fragen, damit die vorgeschlagenen Aufgaben zur Situation passen. */
export function SituationQuestions({ type, value, onChange, bare }: { type: LifeEventType; value: Answers; onChange: (a: Answers) => void; bare?: boolean }) {
  const qs = QUESTIONS[type]
  if (!qs.length) return null
  const set = (id: string, v: boolean) => onChange({ ...value, [id]: value[id] === v ? undefined : v })
  return (
    <div className="situation">
      {!bare && <p className="situation-title">Kurz zu deiner Situation <span className="opt">(optional)</span></p>}
      <div className="situation-list">
        {qs.map((q) => (
          <div key={q.id} className="situation-row">
            <span>{q.text}</span>
            <span className="yn" role="group" aria-label={q.text}>
              <button type="button" className={value[q.id] === true ? 'on' : ''} aria-pressed={value[q.id] === true} onClick={() => set(q.id, true)}>Ja</button>
              <button type="button" className={value[q.id] === false ? 'on' : ''} aria-pressed={value[q.id] === false} onClick={() => set(q.id, false)}>Nein</button>
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

const keyFor = (id: string) => `livo-situation-${id}`
export function loadAnswers(projectId: string): Answers {
  try { return JSON.parse(localStorage.getItem(keyFor(projectId)) || '{}') } catch { return {} }
}
export function saveAnswers(projectId: string, a: Answers) {
  try { localStorage.setItem(keyFor(projectId), JSON.stringify(a)) } catch { /* egal */ }
  markSettingsChanged()
}

/** Karte in der Projektansicht: Situation nachträglich anpassen, Aufgaben ergänzen oder entfernen. */
export function SituationCard({ project }: { project: Project }) {
  const { tasks, addTasks, deleteTask } = useStore()
  const [open, setOpen] = useState(false)
  const [answers, setAnswers] = useState<Answers>(() => loadAnswers(project.id))
  const [done, setDone] = useState('')
  if (!QUESTIONS[project.type].length || project.ownerId) return null

  const pt = tasks.filter((t) => t.projectId === project.id)
  const is = (t: { title: string; was?: string }, title: string) => t.title === title || t.was === title
  const wanted = templateFor(project.type, answers)
  const toAdd = wanted.filter((w) => !pt.some((t) => is(w, t.title)))
  const toRemove = pt.filter((t) => t.status === 'offen'
    && TEMPLATES[project.type].some((x) => is(x, t.title)) && !wanted.some((w) => is(w, t.title)))

  const apply = () => {
    addTasks(toAdd.map((t) => ({
      projectId: project.id, title: t.title, note: t.note, kind: t.kind, status: 'offen' as const,
      due: project.date && t.offset !== undefined ? addDays(project.date, t.offset) : undefined,
    })))
    toRemove.forEach((t) => deleteTask(t.id))
    saveAnswers(project.id, answers)
    const parts = [toAdd.length && `${toAdd.length} ergänzt`, toRemove.length && `${toRemove.length} entfernt`].filter(Boolean)
    setDone(parts.length ? `Aufgaben angepasst: ${parts.join(', ')}.` : 'Deine Liste passt bereits.')
    setOpen(false)
  }

  if (!open) return (
    <>
      <button className="card row calc-cta" onClick={() => { setOpen(true); setDone('') }}>
        <span className="set-icon tone-green"><SlidersHorizontal size={18} /></span>
        <div className="task-body"><h4>Situation anpassen</h4><p>Ein paar Fragen, damit die Aufgaben zu dir passen</p></div>
        <ChevronRight size={18} />
      </button>
      {done && <p className="saved-note"><Check size={16} /> {done}</p>}
    </>
  )

  return (
    <section className="card pad situation-card">
      <SituationQuestions type={project.type} value={answers} onChange={setAnswers} />
      {(toAdd.length > 0 || toRemove.length > 0) && (
        <div className="situation-diff">
          {toAdd.map((t) => <p key={'+' + t.title} className="diff-add"><Plus size={14} /> {t.title}</p>)}
          {toRemove.map((t) => <p key={'-' + t.id} className="diff-remove"><Minus size={14} /> {t.title}</p>)}
        </div>
      )}
      <div className="rem-actions">
        <button className="btn ghost" onClick={() => { setOpen(false); setAnswers(loadAnswers(project.id)) }}>Abbrechen</button>
        <button className="btn" onClick={apply}>{toAdd.length || toRemove.length ? 'Übernehmen' : 'Fertig'}</button>
      </div>
      <p className="privacy">Entfernt werden nur offene Aufgaben aus der Vorlage. Eigene und erledigte Aufgaben bleiben.</p>
    </section>
  )
}
