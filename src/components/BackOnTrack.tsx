import { useState } from 'react'
import { CalendarRange, Check } from 'lucide-react'
import { useStore, type Task } from '../data/store'
import { addDays, parseDate, todayISO } from '../data/templates'
import { showToast } from './Toast'

/** Überfällige Aufgaben sinnvoll auf die nächsten Tage verteilen: höchstens 2 pro Tag, keine Sonntage, Wichtiges zuerst */
export function planBackOnTrack(overdue: Task[], perDay = 2): { id: string; due: string }[] {
  const order: Record<string, number> = { behoerde: 0, vertrag: 1, dokument: 2, termin: 3 }
  const sorted = [...overdue].sort((a, b) => (a.due ?? '').localeCompare(b.due ?? '') || (order[a.kind] ?? 9) - (order[b.kind] ?? 9))
  const out: { id: string; due: string }[] = []
  let day = todayISO(), used = 0
  for (const t of sorted) {
    if (used >= perDay || parseDate(day).getDay() === 0) {
      do { day = addDays(day, 1) } while (parseDate(day).getDay() === 0)
      used = 0
    }
    out.push({ id: t.id, due: day }); used++
  }
  return out
}

/** Karte „Wieder auf Kurs“, sobald Aufgaben überfällig sind */
export function BackOnTrack({ projectId }: { projectId?: string }) {
  const { tasks, updateTask } = useStore()
  const [done, setDone] = useState(false)
  const today = todayISO()
  const overdue = tasks.filter((t) => t.status !== 'erledigt' && t.due && t.due < today && (!projectId || t.projectId === projectId))
  if (done) return <p className="saved-note back-done"><Check size={16} /> Neu geplant. Du schaffst das Schritt für Schritt.</p>
  if (!overdue.length) return null

  const plan = planBackOnTrack(overdue)
  const last = plan[plan.length - 1]?.due
  const apply = () => {
    const before = overdue.map((t) => ({ id: t.id, due: t.due }))
    plan.forEach(({ id, due }) => updateTask(id, { due }))
    setDone(true)
    showToast(`${plan.length} Aufgabe${plan.length === 1 ? '' : 'n'} neu verteilt`, { label: 'Rückgängig', run: () => { before.forEach(({ id, due }) => updateTask(id, { due })); setDone(false) } })
  }
  const days = Math.max(1, Math.round((parseDate(last).getTime() - parseDate(today).getTime()) / 86400000) + 1)

  return (
    <div className="card back-on-track">
      <span className="back-icon"><CalendarRange size={20} /></span>
      <div className="back-text">
        <strong>Wieder auf Kurs kommen</strong>
        <p>{overdue.length === 1 ? 'Eine Aufgabe ist liegen geblieben.' : `${overdue.length} Aufgaben sind liegen geblieben.`} Das ist normal – Livoja verteilt {overdue.length === 1 ? 'sie' : 'sie in Ruhe'} auf {days === 1 ? 'heute' : `die nächsten ${days} Tage`}, höchstens zwei pro Tag.</p>
        <button className="btn" onClick={apply}>Neu planen</button>
      </div>
    </div>
  )
}
