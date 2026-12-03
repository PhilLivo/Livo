import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookUser, Calculator, ChevronRight, FileSignature, FileText, FolderOpen, ListChecks, Search, Settings, X } from 'lucide-react'
import { Page } from './Screens'
import { useSheets } from '../components/Sheets'
import { useStore, LIFE_EVENTS } from '../data/store'
import { LETTERS } from '../data/letters'
import { dueText } from '../data/templates'
import { EventIcon } from '../components/Icons'

/** Für die Suche vereinheitlichen: klein, ohne Akzente, ß → ss */
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss')

const PLACES = [
  { label: 'Elterngeld-Rechner', to: '/rechner/elterngeld', words: 'elterngeld rechner geld baby' },
  { label: 'Rechner', to: '/rechner', words: 'rechner berechnen' },
  { label: 'Finanzen', to: '/finanzen', words: 'finanzen budget kosten geld zuschuss' },
  { label: 'Kontakte & Anlaufstellen', to: '/kontakte', words: 'kontakte amt behoerde buergeramt standesamt anlaufstellen' },
  { label: 'Dokumente', to: '/dokumente', words: 'dokumente brief erklaeren foto' },
  { label: 'Familie & Teilen', to: '/familie', words: 'familie teilen partner einladen' },
  { label: 'Erinnerungen', to: '/einstellungen/erinnerungen', words: 'erinnerungen mitteilungen push' },
  { label: 'Darstellung', to: '/einstellungen/darstellung', words: 'darstellung farbe dunkel hell hintergrund' },
  { label: 'Livo Abo', to: '/einstellungen/abo', words: 'abo plus familie code' },
  { label: 'Datenschutz', to: '/einstellungen/datenschutz', words: 'datenschutz privatsphaere' },
  { label: 'Feedback & Problem melden', to: '/einstellungen/feedback', words: 'feedback problem fehler hilfe' },
]

interface Hit { key: string; title: string; sub?: string; icon: ReactNode; go: () => void }

/** Markiert den Suchbegriff im Text */
function Mark({ text, q }: { text: string; q: string }) {
  const i = norm(text).indexOf(norm(q))
  if (!q || i < 0) return <>{text}</>
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>
}

export function SearchScreen() {
  const { tasks, projects, documents, contacts } = useStore()
  const { openTask } = useSheets()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const query = q.trim()

  const groups = useMemo(() => {
    if (query.length < 2) return []
    const n = norm(query)
    const has = (...parts: (string | undefined)[]) => parts.some((p) => p && norm(p).includes(n))
    const projectTitle = (id: string) => projects.find((p) => p.id === id)?.title
    const out: { title: string; hits: Hit[] }[] = [
      { title: 'Aufgaben', hits: tasks.filter((t) => has(t.title, t.note)).sort((a, b) => Number(a.status === 'erledigt') - Number(b.status === 'erledigt')).slice(0, 20).map((t) => ({
        key: t.id, title: t.title, sub: `${t.status === 'erledigt' ? 'Erledigt' : dueText(t.due)}${projectTitle(t.projectId) ? ` · ${projectTitle(t.projectId)}` : ''}`,
        icon: <ListChecks size={18} />, go: () => openTask(t) })) },
      { title: 'Lebensprojekte', hits: projects.filter((p) => has(p.title, LIFE_EVENTS[p.type].label)).map((p) => ({
        key: p.id, title: p.title, sub: LIFE_EVENTS[p.type].label, icon: <EventIcon type={p.type} />, go: () => navigate(`/projekt/${p.id}`) })) },
      { title: 'Briefe', hits: documents.filter((d) => has(d.titel, d.absender, d.zusammenfassung, d.fileName)).map((d) => ({
        key: d.id, title: d.titel, sub: d.absender, icon: <FileText size={18} />, go: () => navigate(`/dokumente/${d.id}`) })) },
      { title: 'Kontakte', hits: contacts.filter((c) => has(c.name, c.role, c.note, c.email)).map((c) => ({
        key: c.id, title: c.name, sub: c.role, icon: <BookUser size={18} />, go: () => navigate('/kontakte') })) },
      { title: 'Musterbriefe', hits: LETTERS.filter((l) => has(l.title, l.sub)).map((l) => ({
        key: l.id, title: l.title, sub: l.sub, icon: <FileSignature size={18} />, go: () => navigate(`/briefe/${l.id}`) })) },
      { title: 'In Livo', hits: PLACES.filter((p) => has(p.label, p.words)).map((p) => ({
        key: p.to, title: p.label, icon: p.to.startsWith('/einstellungen') ? <Settings size={18} /> : p.to.startsWith('/rechner') ? <Calculator size={18} /> : <FolderOpen size={18} />, go: () => navigate(p.to) })) },
    ]
    return out.filter((g) => g.hits.length)
  }, [query, tasks, projects, documents, contacts, navigate, openTask])

  return (
    <Page title="Suche">
      <div className="search-field">
        <Search size={18} />
        <input id="search" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Aufgaben, Briefe, Kontakte …" enterKeyHint="search" autoComplete="off" />
        {q && <button onClick={() => setQ('')} aria-label="Suche leeren"><X size={16} /></button>}
      </div>
      {query.length >= 2 && groups.length === 0 && <p className="muted search-none">Nichts gefunden für „{query}“.</p>}
      {query.length < 2 && <p className="muted search-none">Tippe mindestens zwei Buchstaben, z. B. „Kita“, „Kündigung“ oder „Elterngeld“.</p>}
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="section-title small">{g.title} ({g.hits.length})</h2>
          <div className="card set-group">
            {g.hits.map((h) => (
              <button key={h.key} className="set-row search-hit" onClick={h.go}>
                <span className="set-icon tone-green">{h.icon}</span>
                <span className="set-label"><Mark text={h.title} q={query} />{h.sub && <small className="set-sub">{h.sub}</small>}</span>
                <ChevronRight size={18} className="set-chev" />
              </button>
            ))}
          </div>
        </section>
      ))}
    </Page>
  )
}
