import { useNavigate } from 'react-router-dom'
import { ChevronRight, FileSignature } from 'lucide-react'
import { letterForTask } from '../data/letters'
import type { LifeEventType } from '../data/store'

/** Knopf in einer Aufgabe: passenden Musterbrief öffnen */
export function LetterLink({ title, type, onGo }: { title: string; type?: LifeEventType; onGo?: () => void }) {
  const navigate = useNavigate()
  const l = letterForTask(title, type)
  if (!l) return null
  return (
    <button type="button" className="office-link" onClick={() => { onGo?.(); navigate(`/briefe/${l.id}`) }}>
      <FileSignature size={16} /> Musterbrief: {l.title} <ChevronRight size={16} />
    </button>
  )
}
