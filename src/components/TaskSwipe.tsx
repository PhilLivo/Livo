import type { ReactNode } from 'react'
import { SwipeRow } from './SwipeRow'
import { showToast } from './Toast'
import { useStore, type Task } from '../data/store'
import { addDays, todayISO } from '../data/templates'

/** Wisch-Aktionen für eine Aufgabe: erledigen, auf morgen, löschen (mit Rückgängig) */
export function TaskSwipe({ t, onComplete, children }: { t: Task; onComplete: () => void; children: ReactNode }) {
  const { updateTask, deleteTask, addTask } = useStore()
  if (t.status === 'erledigt') return <>{children}</>
  const tomorrow = () => {
    const before = t.due
    updateTask(t.id, { due: addDays(todayISO(), 1) })
    showToast('Auf morgen verschoben', { label: 'Rückgängig', run: () => updateTask(t.id, { due: before }) })
  }
  const remove = () => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id: _id, updatedAt: _u, ...copy } = t
    deleteTask(t.id)
    showToast('Aufgabe gelöscht', { label: 'Rückgängig', run: () => addTask(copy) })
  }
  return <SwipeRow id={t.id} onComplete={onComplete} onTomorrow={tomorrow} onDelete={remove}>{children}</SwipeRow>
}
