import { Link, useNavigate } from 'react-router-dom'
import { Bell, Check, ChevronRight, CalendarDays, FileText, Sparkles, Home as HomeIcon, FolderOpen, Users, FileSignature, Landmark, Plus } from 'lucide-react'
import { Logo } from '../components/Logo'
import { ReminderPrompt } from '../components/Reminders'
import { AssigneeChip } from './Family'
import { useCloud } from '../data/cloud'
import { useSheets } from '../components/Sheets'
import { Avatar, Bar, HouseArt, ProgressRing, StatusPill } from '../components/ui'
import { LIFE_EVENTS, useStore, type Project, type Task, type TaskKind } from '../data/store'
import { daysUntil, dueText } from '../data/templates'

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

const QUICK = [
  { to: '/', label: 'Mein Leben', icon: HomeIcon, active: true },
  { to: '/plan', label: 'Plan', icon: CalendarDays },
  { to: '/assistent', label: 'KI‑Assistent', icon: Sparkles },
  { to: '/dokumente', label: 'Dokumente', icon: FolderOpen },
  { to: '/familie', label: 'Familie', icon: Users },
]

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

export default function Home() {
  const { profile, projects, tasks } = useStore()
  const { openProject, openTask } = useSheets()
  const { family } = useCloud()
  const navigate = useNavigate()

  const done = tasks.filter((t) => t.status === 'erledigt').length
  const progress = tasks.length ? (done / tasks.length) * 100 : 0
  const open = tasks.filter((t) => t.status !== 'erledigt').sort(byUrgency)
  const urgent = open.filter((t) => t.due && daysUntil(t.due) <= 3).length
  const firstName = profile?.name.split(' ')[0] ?? ''

  return (
    <div className="screen home">
      <div className="leaf-deco" aria-hidden="true" />

      <header className="topbar">
        <Logo />
        <div className="topbar-actions">
          <button className="icon-btn" aria-label={`${urgent} dringende Aufgaben`} onClick={() => navigate('/plan')}>
            <Bell size={30} strokeWidth={1.8} />
            {urgent > 0 && <span className="badge">{urgent}</span>}
          </button>
          <Link to="/profil" aria-label="Profil"><Avatar profile={profile} /></Link>
        </div>
      </header>

      <section className="hello">
        <h1>{greeting()}, {firstName}! <span className="wave">👋</span></h1>
        <p>Was möchtest du heute erledigen?</p>
      </section>

      {tasks.length > 0 && (
        <button className="card progress-card" onClick={() => navigate('/plan')}>
          <ProgressRing value={progress} size={112} stroke={9} />
          <div className="progress-body">
            <h3>Dein Fortschritt</h3>
            <span className="chip-good"><Check size={18} strokeWidth={3} /> {progress >= 100 ? 'Alles erledigt' : progress >= 50 ? 'Gut unterwegs' : 'Los geht’s'}</span>
            <p>{done} von {tasks.length} Aufgaben erledigt</p>
            <Bar value={progress} />
          </div>
          <ChevronRight className="chev" />
        </button>
      )}

      <ReminderPrompt onOpen={() => navigate('/profil')} />

      <div className="section-row">
        <h2 className="section-title">Deine aktuellen Lebensprojekte</h2>
      </div>
      <div className="task-list">
        {projects.map((p) => {
          const pt = tasks.filter((t) => t.projectId === p.id)
          const openCount = pt.filter((t) => t.status !== 'erledigt').length
          const pct = pt.length ? ((pt.length - openCount) / pt.length) * 100 : 0
          return (
            <Link key={p.id} to={`/projekt/${p.id}`} className="card project-card">
              <ProjectArt project={p} />
              <div className="project-body">
                <h3>{p.title}</h3>
                {p.ownerId && <span className="shared-tag">👥 Geteilt von {family.names[p.ownerId] ?? 'Familie'}</span>}
                <p>{pt.length === 0 ? 'Noch keine Aufgaben' : openCount === 0 ? 'Alles erledigt 🎉' : `Noch ${openCount} Aufgabe${openCount === 1 ? '' : 'n'} offen`}</p>
                <Bar value={pct} />
              </div>
              <ChevronRight className="chev" />
            </Link>
          )
        })}
        <button className="card add-card" onClick={() => openProject()}>
          <span className="task-icon tone-green"><Plus size={24} /></span>
          <div className="task-body">
            <h4>Neues Lebensprojekt</h4>
            <p>Umzug, Geburt, Hochzeit, Jobwechsel …</p>
          </div>
        </button>
      </div>

      <h2 className="section-title">Das steht als Nächstes an</h2>
      <div className="task-list">
        {open.slice(0, 3).map((t) => <TaskCard key={t.id} t={t} />)}
        {open.length === 0 && (
          <button className="card add-card" onClick={() => openTask()}>
            <span className="task-icon tone-orange"><Plus size={24} /></span>
            <div className="task-body">
              <h4>{tasks.length ? 'Alles erledigt!' : 'Erste Aufgabe anlegen'}</h4>
              <p>Tippe hier oder auf das grüne ＋ unten.</p>
            </div>
          </button>
        )}
        {open.length > 3 && <Link to="/plan" className="more-link">Alle {open.length} offenen Aufgaben ansehen</Link>}
      </div>

      <Link to={`/assistent?q=${encodeURIComponent(projects[0] ? `Was muss ich für ‚${projects[0].title}‘ noch erledigen?` : 'Wobei kannst du mir helfen?')}`} className="ai-banner">
        <Sparkles size={34} />
        <div>
          <strong>Frag deinen KI-Assistenten</strong>
          <span>{projects[0] ? `„Was muss ich für ‚${projects[0].title}‘ noch erledigen?“` : '„Wobei kannst du mir helfen?“'}</span>
        </div>
        <span className="ai-go"><ChevronRight size={22} /></span>
      </Link>

      <nav className="quick">
        {QUICK.map(({ to, label, icon: Icon, active }) => (
          <Link key={label} to={to} className={`quick-item${active ? ' active' : ''}`}>
            <Icon size={30} strokeWidth={active ? 2.2 : 1.8} fill={active ? 'currentColor' : 'none'} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  )
}
