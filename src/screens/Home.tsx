import { Link, useNavigate } from 'react-router-dom'
import { Bell, ChevronRight, CalendarDays, FileText, Sparkles, FolderOpen, Users, FileSignature, Landmark, Plus, Coins, BookUser as Contact } from 'lucide-react'
import { ReminderPrompt } from '../components/Reminders'
import { AssigneeChip } from './Family'
import { useCloud } from '../data/cloud'
import { useSheets } from '../components/Sheets'
import { Avatar, Bar, HouseArt, ProgressRing, StatusPill } from '../components/ui'
import { LIFE_EVENTS, useStore, type Project, type Task, type TaskKind } from '../data/store'
import { daysUntil, dueText } from '../data/templates'
import { euro, totals } from '../data/finance'

function greeting() {
  const h = new Date().getHours()
  if (h < 11) return 'Guten Morgen'
  if (h < 18) return 'Guten Tag'
  return 'Guten Abend'
}

export const KIND_ICON: Record<TaskKind, { icon: typeof FileText; tone: string }> = {
  termin: { icon: CalendarDays, tone: 'orange' },
  dokument: { icon: FileText, tone: 'green' },
  vertrag: { icon: FileSignature, tone: 'blue' },
  behoerde: { icon: Landmark, tone: 'green' },
}


/** Offene Aufgaben nach Dringlichkeit: mit Frist zuerst (älteste zuerst), danach ohne Frist. */
export function byUrgency(a: Task, b: Task) {
  return (a.due ?? '9999').localeCompare(b.due ?? '9999')
}

export function ProjectArt({ project }: { project: Project }) {
  if (project.type === 'umzug') return <HouseArt />
  return <span className={`project-art art-${project.type}`}>{LIFE_EVENTS[project.type].emoji}</span>
}

export function TaskCard({ t }: { t: Task }) {
  const { openTask } = useSheets()
  const { icon: Icon, tone } = KIND_ICON[t.kind]
  return (
    <button className="card task-card" onClick={() => openTask(t)}>
      <span className={`task-icon tone-${tone}`}><Icon size={24} strokeWidth={1.8} /></span>
      <div className="task-body">
        <h4>{t.title}</h4>
        <p>{dueText(t.due)}</p>
      </div>
      <AssigneeChip task={t} />
      <StatusPill task={t} />
      <ChevronRight className="chev" size={22} />
    </button>
  )
}

const MORE = [
  { to: '/kontakte', label: 'Kontakte & Anlaufstellen', icon: Contact, tone: 'blue' },
  { to: '/dokumente', label: 'Dokumente', icon: FolderOpen, tone: 'green' },
  { to: '/familie', label: 'Familie & Teilen', icon: Users, tone: 'orange' },
]

/** Kurze Fristangabe für die Kachel */
function shortDue(iso?: string) {
  if (!iso) return 'Ohne Frist'
  const n = daysUntil(iso)
  if (n < 0) return 'Überfällig'
  if (n === 0) return 'Heute fällig'
  if (n === 1) return 'Morgen fällig'
  return `Bis ${new Date(iso + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })}`
}

const today = () => new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })

export default function Home() {
  const { profile, projects, tasks, expenses } = useStore()
  const { openProject, openTask } = useSheets()
  const { family } = useCloud()
  const navigate = useNavigate()

  const done = tasks.filter((t) => t.status === 'erledigt').length
  const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0
  const open = tasks.filter((t) => t.status !== 'erledigt').sort(byUrgency)
  const next = open[0]
  const urgent = open.filter((t) => t.due && daysUntil(t.due) <= 3).length
  const firstName = profile?.name.split(' ')[0] ?? ''
  const budget = projects.some((p) => p.budget != null) ? projects.reduce((a, p) => a + (p.budget ?? 0), 0) : undefined
  const money = totals(expenses ?? [], budget)
  const nextDue = next?.due ? daysUntil(next.due) : undefined

  return (
    <div className="screen home home-b">
      <header className="hb-head">
        <div className="grow">
          <h1 className="hb-hi">{greeting()}, {firstName} <span className="wave">👋</span></h1>
          <p className="hb-date">{today()}</p>
        </div>
        <button className="hb-round" aria-label={`${urgent} dringende Aufgaben`} onClick={() => navigate('/plan')}>
          <Bell size={22} strokeWidth={1.9} />
          {urgent > 0 && <span className="badge">{urgent}</span>}
        </button>
        <Link to="/profil" aria-label="Profil"><Avatar profile={profile} size={44} /></Link>
      </header>

      <div className="hb-grid">
        <button className="card hb-tile" onClick={() => navigate('/plan')}>
          <span className="hb-vis"><ProgressRing value={progress} size={42} stroke={4} /></span>
          <span className="hb-txt">
            <span className="hb-head-t">Fortschritt</span>
            <span className="hb-sm wrap">{tasks.length ? `${done} von ${tasks.length} erledigt` : 'Noch leer'}</span>
          </span>
          <ChevronRight size={16} className="hb-chev" />
        </button>

        <button className="card hb-tile" onClick={() => (next ? openTask(next) : openTask())}>
          <span className="hb-vis hb-circle"><CalendarDays size={19} /></span>
          <span className="hb-txt">
            <span className="hb-lbl">Als Nächstes</span>
            {next ? (
              <>
                <span className="hb-title">{next.title}</span>
                <span className={`hb-sm${nextDue !== undefined && nextDue < 0 ? ' red' : nextDue !== undefined && nextDue <= 1 ? ' orange' : ''}`}>{shortDue(next.due)}</span>
              </>
            ) : <span className="hb-title">{tasks.length ? 'Alles erledigt 🎉' : 'Aufgabe anlegen'}</span>}
          </span>
          <ChevronRight size={16} className="hb-chev" />
        </button>

        <button className="card hb-tile" onClick={() => navigate('/finanzen')}>
          <span className="hb-vis hb-circle"><Coins size={19} /></span>
          <span className="hb-txt">
            <span className="hb-lbl">Finanzen</span>
            <span className="hb-big">{euro(money.total)}</span>
            <span className={`hb-sm${money.over ? ' red' : ''}`}>{budget != null ? `von ${euro(budget)}` : 'Budget planen'}</span>
          </span>
          <ChevronRight size={16} className="hb-chev" />
        </button>

        <Link to={`/assistent${projects[0] ? `?q=${encodeURIComponent(`Was muss ich für ‚${projects[0].title}‘ als Nächstes tun?`)}` : ''}`} className="card hb-tile hb-ai">
          <span className="hb-vis hb-circle"><Sparkles size={19} /></span>
          <span className="hb-txt">
            <span className="hb-lbl">KI-Assistent</span>
            <span className="hb-title">Frag mich etwas</span>
          </span>
          <ChevronRight size={16} className="hb-chev" />
        </Link>
      </div>

      <ReminderPrompt onOpen={() => navigate('/einstellungen/erinnerungen')} />

      <h2 className="hb-h2">Lebensprojekte</h2>
      <div className="task-list">
        {projects.map((p) => {
          const pt = tasks.filter((t) => t.projectId === p.id)
          const openCount = pt.filter((t) => t.status !== 'erledigt').length
          const pct = pt.length ? ((pt.length - openCount) / pt.length) * 100 : 0
          return (
            <Link key={p.id} to={`/projekt/${p.id}`} className="card hb-project">
              <ProjectArt project={p} />
              <div className="grow">
                <h3>{p.title}</h3>
                <p>{p.ownerId ? `👥 ${family.names[p.ownerId] ?? 'Familie'} · ` : ''}{pt.length === 0 ? 'Noch keine Aufgaben' : openCount === 0 ? 'Alles erledigt 🎉' : `${openCount} Aufgabe${openCount === 1 ? '' : 'n'} offen`}</p>
                <Bar value={pct} />
              </div>
              <ChevronRight className="chev" size={20} />
            </Link>
          )
        })}
        <button className="card add-card hb-add" onClick={() => openProject()}>
          <Plus size={20} /> Neues Lebensprojekt
        </button>
      </div>

      <div className="card set-group hb-more">
        {MORE.map(({ to, label, icon: Icon, tone }) => (
          <Link key={to} to={to} className="set-row">
            <span className={`set-icon tone-${tone}`}><Icon size={18} /></span>
            <span className="set-label">{label}</span>
            <ChevronRight size={18} className="set-chev" />
          </Link>
        ))}
      </div>
    </div>
  )
}
