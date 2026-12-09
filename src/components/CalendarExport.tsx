import { useState } from 'react'
import { CalendarPlus, Check, ChevronRight, Loader2 } from 'lucide-react'
import { buildIcs, downloadIcs, icsLink } from '../data/ics'
import { useStore, type Project } from '../data/store'

const mobile = () => /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** „Fristen in den Kalender“ für ein Projekt */
export function CalendarExport({ project }: { project: Project }) {
  const { tasks } = useStore()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const due = tasks.filter((t) => t.projectId === project.id && t.due && t.status !== 'erledigt')
  if (!due.length) return null

  const go = async () => {
    setBusy(true)
    try {
      const ics = buildIcs(project, due)
      if (mobile()) {
        const url = await icsLink(ics, `Fristo – ${project.title}`)
        // Eigenes Fenster: auf dem iPhone öffnet Safari den Dialog „Alle hinzufügen“
        if (!window.open(url, '_blank')) location.href = url
      } else downloadIcs(ics, `Fristo – ${project.title}`)
      setDone(true)
    } finally { setBusy(false) }
  }

  return (
    <>
      <button className="card row calc-cta" onClick={go} disabled={busy}>
        <span className="set-icon tone-green">{busy ? <Loader2 size={18} className="spin" /> : <CalendarPlus size={18} />}</span>
        <div className="task-body"><h4>Fristen in den Kalender</h4><p>{due.length} Termin{due.length === 1 ? '' : 'e'} mit Erinnerung am Vortag</p></div>
        <ChevronRight size={18} />
      </button>
      {done && <p className="saved-note"><Check size={16} /> Tippe im Kalender auf „Alle hinzufügen“.</p>}
    </>
  )
}
