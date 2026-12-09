import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, Check, ChevronRight, Mail, Telescope } from 'lucide-react'
import { useStore, type Project } from '../data/store'
import { vorausFor, wannText, type VorausItem } from '../data/voraus'
import { formatDate } from '../data/templates'
import { showToast } from './Toast'

function useAddVoraus(p?: Project) {
  const { addTasks, deleteTask } = useStore()
  return (items: VorausItem[]) => {
    if (!p) return
    const ids = addTasks(items.map((v) => ({ projectId: p.id, title: v.title, note: v.note, due: v.date, kind: v.kind, status: 'offen' as const })))
    showToast(items.length === 1 ? 'In deinen Plan übernommen' : `${items.length} Schritte in deinen Plan übernommen`, {
      label: 'Rückgängig', run: () => ids.forEach((id) => deleteTask(id)),
    })
  }
}

/** Zeitleiste im Projekt: was in Monaten und Jahren noch kommt */
export function VorausTimeline({ p }: { p: Project }) {
  const { tasks } = useStore()
  const add = useAddVoraus(p)
  const [all, setAll] = useState(false)
  const items = vorausFor(p, tasks)
  if (!items.length) return null
  const open = items.filter((v) => !v.planned)
  const shown = all ? items : items.slice(0, 4)
  return (
    <>
      <h2 className="section-title small">Livoja denkt voraus</h2>
      <section className="sf-card voraus">
        <p className="voraus-intro"><Telescope size={16} /> Was nach {p.type === 'geburt' ? 'der Geburt' : p.type === 'todesfall' ? 'dem Abschied' : 'dem Stichtag'} noch kommt – damit du keine Frist verpasst.</p>
        <ol className="voraus-list">
          {shown.map((v) => (
            <li key={v.id} className={v.planned ? 'planned' : ''}>
              <span className="voraus-dot" />
              <div className="voraus-body">
                <small>{wannText(v.date)} · {formatDate(v.date, { day: 'numeric', month: 'short', year: 'numeric' })}{v.yearly ? ' · jährlich' : ''}</small>
                <b>{v.title}</b>
                <p>{v.note}</p>
              </div>
              {v.planned
                ? <span className="voraus-ok" aria-label="Im Plan"><Check size={16} strokeWidth={3} /></span>
                : <button className="voraus-add" onClick={() => add([v])} aria-label={`${v.title} in den Plan`}><CalendarPlus size={18} /></button>}
            </li>
          ))}
        </ol>
        {items.length > 4 && <button className="voraus-more" onClick={() => setAll(!all)}>{all ? 'Weniger anzeigen' : `Alle ${items.length} anzeigen`}</button>}
        {open.length > 1 && <button className="sf-btn soft voraus-all" onClick={() => add(open)}><CalendarPlus size={18} /> Alle {open.length} in den Plan</button>}
      </section>
    </>
  )
}

/** Hinweis auf den Papierkram-Assistenten */
export function PapierkramCard({ art }: { art: 'adresse' | 'name' }) {
  return (
    <Link to={`/mitteilen/${art}`} className="card row calc-cta">
      <span className="set-icon tone-green"><Mail size={18} /></span>
      <div className="task-body"><h4>{art === 'adresse' ? 'Neue Adresse überall mitteilen' : 'Neuen Namen überall mitteilen'}</h4><p>Einmal eintippen – Livoja schreibt die Briefe für Bank, Versicherungen und mehr.</p></div>
      <ChevronRight size={18} />
    </Link>
  )
}
