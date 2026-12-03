import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { officeForTask } from '../data/contacts'
import { OfficeIcon } from './Icons'

/** Knopf an Behörden-Aufgaben: führt direkt zur passenden Stelle vor Ort */
export function OfficeLink({ title, onGo }: { title: string; onGo?: () => void }) {
  const navigate = useNavigate()
  const office = officeForTask(title)
  if (!office) return null
  return (
    <button type="button" className="office-link" onClick={() => { onGo?.(); navigate(`/kontakte?stelle=${office.id}`) }}>
      <OfficeIcon id={office.id} /> Zuständiges {office.label === 'Bürgeramt' ? 'Bürgeramt' : `Amt (${office.label})`} finden <ChevronRight size={16} />
    </button>
  )
}
