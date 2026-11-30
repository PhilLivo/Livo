import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Baby, Briefcase, ChevronRight, CalendarDays, FileText, Gem, Handshake, Home, FolderOpen, Users, FileSignature, Landmark, Plus, Sparkle, BookUser as Contact } from 'lucide-react'
import { ReminderPrompt } from '../components/Reminders'
import { AssigneeChip } from './Family'
import { useCloud } from '../data/cloud'
import { useSheets } from '../components/Sheets'
import { Avatar, Bar, HouseArt, ProgressRing, StatusPill } from '../components/ui'
import { LIFE_EVENTS, useStore, type LifeEventType, type Project, type Task, type TaskKind } from '../data/store'
import { LogoMark } from '../components/Logo'
import { Page } from './Screens'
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
  { to: '/kontakte', label: 'Kontakte & Anlaufstellen', icon: Contact },
  { to: '/dokumente', label: 'Dokumente', icon: FolderOpen },
  { to: '/familie', label: 'Familie & Teilen', icon: Users },
]

const AREAS: { type: LifeEventType; icon: typeof Home }[] = [
  { type: 'umzug', icon: Home },
  { type: 'geburt', icon: Baby },
  { type: 'hochzeit', icon: Gem },
  { type: 'jobwechsel', icon: Briefcase },
  { type: 'trennung', icon: Handshake },
  { type: 'sonstiges', icon: Sparkle },
]

export default function HomeScreen() {
  const { profile, projects, tasks } = useStore()
  const { openProject, openTask } = useSheets()
  const navigate = useNavigate()

  const done = tasks.filter((t) => t.status === 'erledigt').length
  const progress = tasks.length ? Math.round((done / tasks.length) * 100) : 0
  const open = tasks.filter((t) => t.status !== 'erledigt').sort(byUrgency)
  const firstName = profile?.name.split(' ')[0] ?? ''
  const todayCount = open.filter((t) => t.due && daysUntil(t.due) <= 0).length

  return (
    <div className="screen home-g">
      <header className="g-top">
        <div className="g-brand"><LogoMark size={44} /><span className="g-word">LIVO</span></div>
        <Link to="/profil" aria-label="Profil" className="g-avatar"><Avatar profile={profile} size={52} /></Link>
      </header>

      <section className="g-hello">
        <h1>{greeting()}, <span className="g-name">{firstName}</span></h1>
        <p>Dein Leben. Dein Plan.</p>
        <span className="g-rule" />
      </section>

      <button className="card g-progress" onClick={() => navigate('/plan')}>
        <ProgressRing value={progress} size={92} stroke={8} />
        <span className="g-progress-txt">
          <strong>Dein Fortschritt</strong>
          <span>{tasks.length ? `${done} von ${tasks.length} Aufgaben` : 'Noch keine Aufgaben'}</span>
        </span>
        <ChevronRight size={22} className="g-chev" />
      </button>

      <div className="g-h2"><h2>Deine Lebensbereiche</h2><Link to="/projekte">Alle anzeigen <ChevronRight size={16} /></Link></div>
      {projects.length === 0 && <p className="g-empty">Womit möchtest du starten? Livo erstellt dir direkt einen passenden Plan.</p>}
      <div className="task-list">
        {projects.map((p) => <AreaHero key={p.id} project={p} />)}
      </div>
      <div className="g-chips">
        {AREAS.filter(({ type }) => type === 'sonstiges' || !projects.some((p) => p.type === type)).map(({ type, icon: Icon }) => (
          <button key={type} className="chip g-chip" onClick={() => openProject(undefined, type)}>
            {projects.length === 0 ? <Icon size={16} /> : <Plus size={15} />} {LIFE_EVENTS[type].label}
          </button>
        ))}
      </div>

      <div className="g-h2"><h2>Deine nächsten Aufgaben</h2><Link to="/plan"><i className="g-live" />{todayCount ? 'Heute' : 'Alle'} <ChevronRight size={16} /></Link></div>
      <div className="task-list">
        {open.slice(0, 3).map((t) => <NextTask key={t.id} t={t} />)}
        {open.length === 0 && (
          <button className="card g-task" onClick={() => openTask()}>
            <span className="g-check"><Plus size={16} /></span>
            <span className="g-task-txt"><strong>{tasks.length ? 'Alles erledigt 🎉' : 'Erste Aufgabe anlegen'}</strong><span>Tippe auf das grüne ＋</span></span>
          </button>
        )}
      </div>

      <Link to={`/assistent${projects[0] ? `?q=${encodeURIComponent(`Was muss ich für ‚${projects[0].title}‘ als Nächstes tun?`)}` : ''}`} className="g-ai">
        <Sparkle size={30} className="g-ai-star" fill="currentColor" />
        <span className="g-ai-txt"><strong>KI-Assistent</strong><span>Fragen. Planen. Erledigen.</span></span>
        <span className="g-ai-go"><ArrowRight size={20} /></span>
      </Link>

      <ReminderPrompt onOpen={() => navigate('/einstellungen/erinnerungen')} />

      <div className="card set-group g-more">
        {MORE.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="set-row">
            <span className="set-icon tone-green"><Icon size={18} /></span>
            <span className="set-label">{label}</span>
            <ChevronRight size={18} className="set-chev" />
          </Link>
        ))}
      </div>
    </div>
  )
}

/** Aktives Lebensprojekt groß, mit Countdown zum Stichtag */
function AreaHero({ project: p }: { project: Project }) {
  const { tasks } = useStore()
  const { family } = useCloud()
  const Icon = AREAS.find((a) => a.type === p.type)?.icon ?? Sparkle
  const openCount = tasks.filter((t) => t.projectId === p.id && t.status !== 'erledigt').length
  const days = p.date ? daysUntil(p.date) : undefined
  let big: string, unit: string
  if (days !== undefined && days > 0) { big = String(days); unit = days === 1 ? 'Tag' : 'Tage' }
  else if (days === 0) { big = 'Heute'; unit = 'ist der Tag' }
  else { big = String(openCount); unit = 'offen' }
  return (
    <Link to={`/projekt/${p.id}`} className="card g-hero">
      <span className="g-hero-ic"><Icon size={26} strokeWidth={1.7} /></span>
      <span className="g-hero-txt">
        <span className="g-hero-lbl">{p.ownerId ? `👥 ${family.names[p.ownerId] ?? 'Familie'}` : 'Aktiv'} · {LIFE_EVENTS[p.type].label}</span>
        <strong>{p.title}</strong>
        <span className="g-hero-sub">{openCount === 0 ? 'Alles erledigt 🎉' : `${openCount} Aufgabe${openCount === 1 ? '' : 'n'} offen`}</span>
      </span>
      <span className="g-hero-count"><b className={big.length > 3 ? 'small' : ''}>{big}</b><span>{unit}</span></span>
    </Link>
  )
}

function NextTask({ t }: { t: Task }) {
  const { toggleTask } = useStore()
  const { openTask } = useSheets()
  const n = t.due ? daysUntil(t.due) : undefined
  const when = n === undefined ? 'Ohne Frist' : n < 0 ? 'Überfällig' : n === 0 ? 'Heute' : n === 1 ? 'Morgen' : dueText(t.due)
  return (
    <div className="card g-task">
      <button className="g-check" onClick={() => toggleTask(t.id)} aria-label="Als erledigt markieren" />
      <button className="g-task-txt" onClick={() => openTask(t)}>
        <strong>{t.title}</strong>
        <span className={n !== undefined && n < 0 ? 'red' : ''}><CalendarDays size={15} /> {when}</span>
      </button>
      <button className="g-task-go" onClick={() => openTask(t)} aria-label="Öffnen"><ChevronRight size={20} /></button>
    </div>
  )
}

/** Alle Lebensprojekte (optional nach Art gefiltert) */
export function ProjectsScreen() {
  const { projects, tasks } = useStore()
  const { openProject } = useSheets()
  const { family } = useCloud()
  const [params] = useSearchParams()
  const art = params.get('art') as LifeEventType | null
  const list = art ? projects.filter((p) => p.type === art) : projects
  return (
    <Page title={art ? LIFE_EVENTS[art].label : 'Lebensprojekte'}>
      <div className="task-list">
        {list.map((p) => {
          const pt = tasks.filter((t) => t.projectId === p.id)
          const openCount = pt.filter((t) => t.status !== 'erledigt').length
          return (
            <Link key={p.id} to={`/projekt/${p.id}`} className="card hb-project">
              <ProjectArt project={p} />
              <div className="grow">
                <h3>{p.title}</h3>
                <p>{p.ownerId ? `👥 ${family.names[p.ownerId] ?? 'Familie'} · ` : ''}{pt.length === 0 ? 'Noch keine Aufgaben' : openCount === 0 ? 'Alles erledigt 🎉' : `${openCount} Aufgabe${openCount === 1 ? '' : 'n'} offen`}</p>
                <Bar value={pt.length ? ((pt.length - openCount) / pt.length) * 100 : 0} />
              </div>
              <ChevronRight className="chev" size={20} />
            </Link>
          )
        })}
        <button className="card add-card hb-add" onClick={() => openProject(undefined, art ?? undefined)}><Plus size={20} /> Neues Lebensprojekt</button>
      </div>
    </Page>
  )
}
