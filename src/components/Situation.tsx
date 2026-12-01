import { QUESTIONS, type Answers } from '../data/templates'
import type { LifeEventType } from '../data/store'

/** Kurze Ja/Nein-Fragen, damit die vorgeschlagenen Aufgaben zur Situation passen. */
export function SituationQuestions({ type, value, onChange }: { type: LifeEventType; value: Answers; onChange: (a: Answers) => void }) {
  const qs = QUESTIONS[type]
  if (!qs.length) return null
  const set = (id: string, v: boolean) => onChange({ ...value, [id]: value[id] === v ? undefined : v })
  return (
    <div className="situation">
      <p className="situation-title">Kurz zu deiner Situation <span className="opt">(optional)</span></p>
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
