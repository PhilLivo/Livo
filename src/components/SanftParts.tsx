import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, Plus } from 'lucide-react'
import { useStore, type Task } from '../data/store'
import { addDays, daysUntil, formatDate, todayISO } from '../data/templates'
import { TaskRow } from '../screens/Screens'
import { byUrgency } from '../screens/Home'

/** Kleines Datums-Etikett rechts an einer Aufgabe: rot = heute/überfällig, orange = diese Woche */
export function DueChip({ due }: { due?: string }) {
  if (!due) return null
  const n = daysUntil(due)
  const text = n < 0 ? 'Überfällig' : n === 0 ? 'Heute' : n === 1 ? 'Morgen'
    : n <= 6 ? formatDate(due, { weekday: 'short' }).replace('.', '')
    : formatDate(due, { day: 'numeric', month: 'short' }).replace('.', '')
  return <span className={`sf-chip${n <= 0 ? ' red' : n <= 7 ? ' org' : ''}`}>{text}</span>
}

function List({ title, sub, tasks, showProject, id }: { title: ReactNode; sub?: string; tasks: Task[]; showProject?: boolean; id?: string }) {
  if (!tasks.length) return null
  return (
    <>
      <h2 className="section-title small sf-group" id={id}>{title}{sub && <small>{sub}</small>}</h2>
      <div className="task-list">{tasks.map((t) => <TaskRow key={t.id} t={t} showProject={showProject} />)}</div>
    </>
  )
}

/** Aufgaben nach Zeit gruppiert. byDay: die nächsten 7 Tage einzeln (für den Plan). */
export function SanftTaskGroups({ tasks, showProject, byDay, onAdd }: { tasks: Task[]; showProject?: boolean; byDay?: boolean; onAdd?: () => void }) {
  const [showDone, setShowDone] = useState(false)
  const today = todayISO()
  const open = tasks.filter((t) => t.status !== 'erledigt').sort(byUrgency)
  const done = tasks.filter((t) => t.status === 'erledigt')
  const overdue = open.filter((t) => t.due && t.due < today)
  const weekEnd = addDays(today, byDay ? 6 : 7)
  const near = open.filter((t) => t.due && t.due >= today && t.due <= weekEnd)
  const later = open.filter((t) => t.due && t.due > weekEnd)
  const noDue = open.filter((t) => !t.due)
  const months = new Map<string, Task[]>()
  later.forEach((t) => { const k = t.due!.slice(0, 7); months.set(k, [...(months.get(k) ?? []), t]) })
  const thisYear = today.slice(0, 4)
  const days = new Map<string, Task[]>()
  near.forEach((t) => days.set(t.due!, [...(days.get(t.due!) ?? []), t]))

  return (
    <>
      {onAdd && <button className="sf-addrow" onClick={onAdd}><Plus size={18} /> Aufgabe hinzufügen</button>}
      <List title="Überfällig" tasks={overdue} showProject={showProject} />
      {byDay
        ? [...days.entries()].map(([d, list]) => (
          <List key={d} id={`tag-${d}`} title={d === today ? 'Heute' : d === addDays(today, 1) ? 'Morgen' : formatDate(d, { weekday: 'long' })}
            sub={formatDate(d, { day: 'numeric', month: 'long' })} tasks={list} showProject={showProject} />
        ))
        : <List title="Diese Woche" tasks={near} showProject={showProject} />}
      {[...months.entries()].map(([m, list]) => (
        <List key={m} id={`monat-${m}`} title={new Date(`${m}-01T12:00:00`).toLocaleDateString('de-DE', m.startsWith(thisYear) ? { month: 'long' } : { month: 'long', year: 'numeric' })}
          tasks={list} showProject={showProject} />
      ))}
      <List title="Ohne Frist" tasks={noDue} showProject={showProject} />
      {!byDay && done.length > 0 && (
        <>
          <button className="sf-donerow" onClick={() => setShowDone(!showDone)} aria-expanded={showDone}>
            {showDone ? <ChevronUp size={16} /> : <ChevronDown size={16} />} {done.length} erledigte {showDone ? 'ausblenden' : 'anzeigen'}
          </button>
          {showDone && <div className="task-list">{done.map((t) => <TaskRow key={t.id} t={t} showProject={showProject} />)}</div>}
        </>
      )}
    </>
  )
}

/** Wochenleiste aus Glas: die nächsten 7 Tage, Punkte an Tagen mit Fristen. Antippen springt zum Tag. */
export function WeekStrip({ tasks }: { tasks: Task[] }) {
  const { projects } = useStore()
  const today = todayISO()
  const [sel, setSel] = useState(today)
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  const busy = new Set(tasks.filter((t) => t.status !== 'erledigt' && t.due).map((t) => t.due!))
  const ms = new Set(projects.map((p) => p.date).filter(Boolean) as string[])
  const go = (d: string) => {
    setSel(d)
    const el = document.getElementById(`tag-${d}`)
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' })
  }
  return (
    <div className="sf-week" role="tablist" aria-label="Diese Woche">
      {days.map((d) => (
        <button key={d} role="tab" aria-selected={d === sel} className={d === sel ? 'on' : ''} onClick={() => go(d)}
          aria-label={`${formatDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}${busy.has(d) ? ', mit Aufgaben' : ''}`}>
          <small>{formatDate(d, { weekday: 'short' }).replace('.', '').toUpperCase()}</small>
          <b>{Number(d.slice(8))}</b>
          <i className={ms.has(d) ? 'ms' : busy.has(d) ? 'y' : ''} />
        </button>
      ))}
    </div>
  )
}
