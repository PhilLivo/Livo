import { Link } from 'react-router-dom'
import { ChevronRight, Wallet } from 'lucide-react'
import { useStore, type Project } from '../data/store'
import { BENEFITS, euro, projectExpenses, totals } from '../data/finance'

/** Kleine Finanz-Karte für die Projektseite */
export function ProjectFinanceCard({ project }: { project: Project }) {
  const { expenses } = useStore()
  const t = totals(projectExpenses(expenses, project), project.budget)
  const open = BENEFITS[project.type].filter((b) => !project.benefits?.[b.id]).length
  return (
    <Link to={`/finanzen/${project.id}`} className="card fin-mini">
      <span className="task-icon tone-blue"><Wallet size={22} /></span>
      <div className="task-body">
        <h4>Finanzen</h4>
        <p>{project.budget != null ? `${euro(t.total)} von ${euro(project.budget)} verplant` : t.total ? `${euro(t.total)} Kosten erfasst` : 'Budget & Kosten planen'}{open ? ` · ${open} Zuschuss-Tipps` : ''}</p>
      </div>
      <ChevronRight className="chev" size={20} />
    </Link>
  )
}
