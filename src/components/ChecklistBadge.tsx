import { ClipboardList } from 'lucide-react'
import { useChecklistProgress } from '../data/checklists'
import type { Task } from '../data/store'

/** „2/4 Unterlagen“ an Aufgaben mit Checkliste */
export function ChecklistBadge({ t }: { t: Task }) {
  const p = useChecklistProgress(t.id, t.title)
  if (!p || t.status === 'erledigt') return null
  const complete = p.done === p.total
  return (
    <span className={`cl-badge${complete ? ' full' : ''}`} title="Unterlagen">
      <ClipboardList size={13} /> {p.done}/{p.total} Unterlagen
    </span>
  )
}
