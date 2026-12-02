import { useCloud, type Participant } from '../data/cloud'
import { useStore, type Task } from '../data/store'
import { initials } from './ui'

/** Kleine runde Namenskürzel der Beteiligten */
export function People({ people, max = 4 }: { people: Participant[]; max?: number }) {
  return (
    <span className="people">
      {people.slice(0, max).map((p) => <span key={p.id} className={`person${p.isMe ? ' me' : ''}`} title={p.name}>{initials(p.name)}</span>)}
      {people.length > max && <span className="person more">+{people.length - max}</span>}
    </span>
  )
}

/** Kürzel der zuständigen Person an einer Aufgabe */
export function AssigneeChip({ task }: { task: Task }) {
  const { session, family } = useCloud()
  const { profile } = useStore()
  if (!task.assignee) return null
  const me = task.assignee === session?.user.id
  const name = me ? profile?.name ?? 'Ich' : family.names[task.assignee] ?? '?'
  return <span className={`person small${me ? ' me' : ''}`} title={me ? 'Du kümmerst dich' : `${name} kümmert sich`}>{initials(name)}</span>
}
