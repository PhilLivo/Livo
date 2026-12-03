import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Coins, ArrowRight, Baby, Briefcase, ChevronRight, CalendarDays, FileText, Gem, Handshake, Home, FolderOpen, Users, FileSignature, Landmark, Plus, Sparkle, Wallet, Check, BookUser as Contact, Calculator, KeyRound, GraduationCap, Sunset, HeartHandshake, Flower2 } from 'lucide-react'
import { ReminderPrompt } from '../components/Reminders'
import { AssigneeChip } from '../components/People'
import { useCloud } from '../data/cloud'
import { useSheets } from '../components/Sheets'
import { Avatar, Bar, StatusPill } from '../components/ui'
import { LIFE_EVENTS, useStore, type LifeEventType, type Project, type Task, type TaskKind } from '../data/store'
import { LogoMark } from '../components/Logo'
import { EventArt } from '../components/ProjectArt'
import { CountUp, useComplete, useScrollProgress } from '../components/motion'
import { Page } from './Screens'
import { TaskSwipe } from '../components/TaskSwipe'
import { BackOnTrack } from '../components/BackOnTrack'
import { Tip, tipSeen } from '../components/Tip'
import { ChecklistBadge } from '../components/ChecklistBadge'
import { PullRefresh } from '../components/PullRefresh'
import { addDays, daysUntil, dueText, formatDate, todayISO } from '../data/templates'
import { AlertCircle, AlertTriangle, CheckCheck, Hourglass, TrendingUp, Camera } from 'lucide-react'
import { DueChip } from '../components/SanftParts'
import { letterForTask } from '../data/letters'
import { useLook } from '../components/useLook'
import { EventIcon } from '../components/Icons'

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
  return <EventArt type={project.type} />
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
  { to: '/leistungen', label: 'Geld, das dir zusteht', icon: Coins },
  { to: '/finanzen', label: 'Finanzen', icon: Wallet },
  { to: '/rechner', label: 'Rechner', icon: Calculator },
  { to: '/briefe', label: 'Musterbriefe', icon: FileSignature },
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
  { type: 'hauskauf', icon: KeyRound },
  { type: 'ausbildung', icon: GraduationCap },
  { type: 'rente', icon: Sunset },
  { type: 'pflege', icon: HeartHandshake },
  { type: 'todesfall', icon: Flower2 },
  { type: 'sonstiges', icon: Sparkle },
]

export default function HomeScreen() {
  const look = useLook()
  return look === 'sanft' ? <SanftHome /> : <ClassicHome />
}

function ClassicHome() {
  const { profile, projects, tasks } = useStore()
  const { openProject, openTask } = useSheets()
  const navigate = useNavigate()

  const open = tasks.filter((t) => t.status !== 'erledigt').sort(byUrgency)
  const firstName = profile?.name.split(' ')[0] ?? ''
  const scrollP = useScrollProgress(60, 80)
  const todayCount = open.filter((t) => t.due && daysUntil(t.due) <= 0).length

  return (
    <div className="screen home-g">
      <PullRefresh />
      <div className={`nav-compact home${scrollP > 0.98 ? ' solid' : ''}`} style={{ ['--p' as string]: scrollP }} aria-hidden={scrollP < 0.5} inert={scrollP < 0.5}>
        <LogoMark size={26} />
        <span className="nav-title">{greeting()}, {firstName}</span>
        <Link to="/profil" aria-label="Profil" className="nav-action"><Avatar profile={profile} size={32} /></Link>
      </div>
      <header className="g-top">
        <div className="g-brand"><LogoMark size={44} /><span className="g-word">LIVO</span></div>
        <Link to="/profil" aria-label="Profil" className="g-avatar"><Avatar profile={profile} size={52} /></Link>
      </header>

      <section className="g-hello" style={{ ['--p' as string]: scrollP }}>
        <h1>{greeting()}, <span className="g-name">{firstName}</span></h1>
        <p>Dein Leben. Dein Plan.</p>
        <span className="g-rule" />
      </section>

      <PlanStatus />
      <BackOnTrack />

      <div className="g-h2"><h2>Deine Lebensbereiche</h2><Link to="/projekte">Alle<span className="hide-xs"> anzeigen</span> <ChevronRight size={16} /></Link></div>
      {projects.length === 0 && <p className="g-empty">Womit möchtest du starten? Livo erstellt dir direkt einen passenden Plan.</p>}
      {projects.length > 0 && (
        <div className="card g-hero-group">
          {projects.map((p) => <AreaHero key={p.id} project={p} />)}
        </div>
      )}
      <div className="g-chips">
        {AREAS.filter(({ type }) => type !== 'sonstiges' && !projects.some((p) => p.type === type)).slice(0, 4).map(({ type }) => (
          <button key={type} className="chip g-chip" onClick={() => openProject(undefined, type)}>
            <Plus size={14} /> {LIFE_EVENTS[type].label}
          </button>
        ))}
        <button className="chip g-chip" onClick={() => openProject(undefined)}><Plus size={14} /> Weitere</button>
      </div>

      <div className="g-h2"><h2>Deine nächsten Aufgaben</h2><Link to="/plan"><i className="g-live" />{todayCount ? 'Heute' : 'Alle'} <ChevronRight size={16} /></Link></div>
      {open.length > 0 && <Tip id="wischen">Wische eine Aufgabe <strong>nach rechts</strong>, um sie abzuhaken. <strong>Nach links</strong> kannst du sie auf morgen schieben oder löschen.</Tip>}
      <div className={`task-list${open.length > 0 && !tipSeen('wischen') ? ' swipe-demo' : ''}`}>
        {open.slice(0, 3).map((t) => <NextTask key={t.id} t={t} />)}
        {open.length === 0 && (
          <button className="card g-task" onClick={() => openTask()}>
            <span className="g-check"><Plus size={16} /></span>
            <span className="g-task-txt"><strong>{tasks.length ? 'Alles erledigt' : 'Erste Aufgabe anlegen'}</strong><span>Tippe auf das grüne ＋</span></span>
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

/** Welches Projekt steht im Fokus? Das mit dem nächsten Stichtag, sonst das mit den meisten offenen Aufgaben. */
function focusProject(projects: Project[], tasks: Task[]) {
  const open = (p: Project) => tasks.filter((t) => t.projectId === p.id && t.status !== 'erledigt').length
  const withTasks = projects.filter((p) => tasks.some((t) => t.projectId === p.id))
  const upcoming = withTasks.filter((p) => p.date && daysUntil(p.date) >= 0 && open(p) > 0).sort((a, b) => a.date!.localeCompare(b.date!))
  return upcoming[0] ?? [...withTasks].sort((a, b) => open(b) - open(a))[0]
}

/** Fortschritt als „Bist du im Plan?“ – Soll: was bis heute fällig war, Ist: was erledigt ist */
function PlanStatus() {
  const { projects, tasks } = useStore()
  const { openProject } = useSheets()
  const navigate = useNavigate()
  const p = focusProject(projects, tasks)

  if (!p) return (
    <button className="card g-plan" onClick={() => openProject()}>
      <div className="g-plan-head"><span className="g-plan-st"><i>＋</i>Noch kein Plan</span></div>
      <small className="g-plan-sub">Lege ein Lebensprojekt an – Livo zeigt dir dann, ob du im Plan bist.</small>
    </button>
  )

  const today = todayISO()
  const pt = tasks.filter((t) => t.projectId === p.id)
  const done = pt.filter((t) => t.status === 'erledigt').length
  const open = pt.length - done
  const overdue = pt.filter((t) => t.status !== 'erledigt' && t.due && t.due < today).length
  const soll = pt.length ? Math.round((pt.filter((t) => t.due && t.due < today).length / pt.length) * 100) : 0
  const ist = pt.length ? Math.round((done / pt.length) * 100) : 0
  const days = p.date ? daysUntil(p.date) : undefined

  // Todesfall: kein „Soll/Ist“, keine Warnfarben – nur ruhig zeigen, was als Nächstes wichtig ist
  if (p.type === 'todesfall') {
    const soon = addDays(today, 7)
    const urgent = pt.filter((t) => t.status !== 'erledigt' && t.due && t.due <= soon).length
    return (
      <button className="card g-plan calm" onClick={() => navigate(`/projekt/${p.id}`)}>
        <div className="g-plan-head">
          <span className="g-plan-st"><i><Flower2 size={16} /></i>{open === 0 ? 'Alles erledigt' : `Noch ${open} Aufgabe${open === 1 ? '' : 'n'}`}</span>
          <small>{p.title}</small>
        </div>
        <p className="g-calm-text">{open === 0 ? 'Du hast alles Organisatorische geschafft.' : urgent > 0 ? `${urgent} davon sind in den nächsten Tagen wichtig.` : 'Gerade ist nichts dringend. Nimm dir Zeit.'}</p>
        <div className="g-calm-bar"><span style={{ width: `${ist}%` }} /></div>
        <div className="g-plan-chips"><span><Check size={14} /> {done} erledigt</span><span><Hourglass size={14} /> {open} offen</span></div>
      </button>
    )
  }

  const state = open === 0 ? 'fertig' : overdue > 0 ? 'hinterher' : ist >= soll + 15 ? 'vorne' : 'imPlan'
  const STATE = {
    fertig: { icon: <CheckCheck size={16} />, text: 'Alles geschafft', cls: '' },
    vorne: { icon: <TrendingUp size={16} />, text: 'Vorne dran', cls: '' },
    imPlan: { icon: <Check size={16} />, text: 'Im Plan', cls: '' },
    hinterher: { icon: <AlertCircle size={16} />, text: `${overdue} hinterher`, cls: ' warn' },
  }[state]
  // Bei Trennung und Pflege ist das Datum der Beginn, nicht das Ziel: Ziel ist die letzte Frist
  const startEvent = p.type === 'trennung' || p.type === 'pflege'
  const lastDue = pt.map((t) => t.due).filter((d): d is string => !!d).sort().pop()
  const goal = startEvent ? lastDue ?? p.date : p.date
  const when = startEvent && days !== undefined
    ? (days < 0 ? `seit ${-days} Tag${days === -1 ? '' : 'en'}` : days === 0 ? 'ab heute' : `beginnt in ${days} Tag${days === 1 ? '' : 'en'}`)
    : days === undefined ? 'ohne Stichtag' : days > 1 ? `noch ${days} Tage` : days === 1 ? 'morgen' : days === 0 ? 'heute' : 'Stichtag vorbei'

  return (
    <button className={`card g-plan${STATE.cls}`} onClick={() => navigate(`/projekt/${p.id}`)}>
      <div className="g-plan-head">
        <span className="g-plan-st"><i>{STATE.icon}</i>{STATE.text}</span>
        <small>{LIFE_EVENTS[p.type].label} · {when}</small>
      </div>
      <div className="g-tl">
        {soll > 0 && soll < 100 && <span className="g-soll" style={{ left: `${soll}%` }}>Soll {soll} %</span>}
        <div className="g-ist" style={{ width: `${ist}%` }} />
        <div className="g-dot" style={{ left: `${Math.max(ist, 1.5)}%`, ['--to' as string]: `${Math.max(ist, 1.5)}%` }} />
      </div>
      <div className="g-tlx"><span>Start</span><span>Du: <CountUp value={ist} /> %</span><span>{goal ? formatDate(goal, { day: 'numeric', month: 'short' }) : 'Ziel'}</span></div>
      <div className="g-plan-chips">
        <span><Check size={14} /> {done} erledigt</span><span><Hourglass size={14} /> {open} offen</span>{overdue > 0 && <span className="red"><AlertTriangle size={14} /> {overdue} überfällig</span>}
      </div>
    </button>
  )
}

/** Aktives Lebensprojekt groß, mit Countdown zum Stichtag */
function AreaHero({ project: p }: { project: Project }) {
  const { tasks } = useStore()
  const { family } = useCloud()
  const pt = tasks.filter((t) => t.projectId === p.id)
  const openCount = pt.filter((t) => t.status !== 'erledigt').length
  const days = p.date ? daysUntil(p.date) : undefined
  let big: string, unit: string
  if (days !== undefined && days > 0) { big = String(days); unit = days === 1 ? 'Tag' : 'Tage' }
  else if (days === 0 && p.type !== 'todesfall') { big = 'Heute'; unit = 'ist der Tag' }
  else { big = String(openCount); unit = 'offen' }
  return (
    <Link to={`/projekt/${p.id}`} className="g-hero">
      <EventArt type={p.type} size={44} />
      <span className="g-hero-txt">
        <strong>{p.title}</strong>
        <span className="g-hero-sub">{p.ownerId ? <><Users size={13} /> {family.names[p.ownerId] ?? 'Familie'} · </> : ''}{pt.length === 0 ? 'Noch keine Aufgaben' : openCount === 0 ? 'Alles erledigt' : `${openCount} offen`}</span>
      </span>
      <span className="g-hero-count"><b className={big.length > 3 ? 'small' : ''}>{/^\d+$/.test(big) ? <CountUp value={Number(big)} /> : big}</b><span>{unit}</span></span>
    </Link>
  )
}

function NextTask({ t }: { t: Task }) {
  const { complete, leaving } = useComplete()
  const { openTask } = useSheets()
  const n = t.due ? daysUntil(t.due) : undefined
  const when = n === undefined ? 'Ohne Frist' : n < 0 ? 'Überfällig' : n === 0 ? 'Heute' : n === 1 ? 'Morgen' : dueText(t.due)
  return (
    <TaskSwipe t={t} onComplete={() => complete(t)}>
    <div className={`card g-task${leaving === t.id ? ' leaving' : ''}`}>
      <button className={`g-check${leaving === t.id ? ' on' : ''}`} onClick={() => complete(t)} aria-label="Als erledigt markieren">{leaving === t.id && <Check size={16} strokeWidth={3} />}</button>
      <button className="g-task-txt" onClick={() => openTask(t)}>
        <strong>{t.title}</strong>
        <span className={n !== undefined && n < 0 ? 'red' : ''}><CalendarDays size={15} /> {when}</span>
        <ChecklistBadge t={t} />
      </button>
      <button className="g-task-go" onClick={() => openTask(t)} aria-label="Öffnen"><ChevronRight size={20} /></button>
    </div>
    </TaskSwipe>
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
                <p>{p.ownerId ? <><Users size={13} /> {family.names[p.ownerId] ?? 'Familie'} · </> : ''}{pt.length === 0 ? 'Noch keine Aufgaben' : openCount === 0 ? 'Alles erledigt' : `${openCount} Aufgabe${openCount === 1 ? '' : 'n'} offen`}</p>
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

/* =====================================================================
   DESIGN „SANFT“: Startseite „Heute“
   ===================================================================== */
const SF_MORE = [
  { to: '/briefe', label: 'Musterbriefe', icon: FileSignature, tone: 'sf-i-blue' },
  { to: '/finanzen', label: 'Finanzen', icon: Wallet, tone: 'sf-i-teal' },
  { to: '/rechner', label: 'Rechner', icon: Calculator, tone: 'sf-i-orange' },
  { to: '/kontakte', label: 'Kontakte & Anlaufstellen', icon: Contact, tone: 'sf-i-violet' },
  { to: '/dokumente', label: 'Dokumente', icon: FolderOpen, tone: 'sf-i-gray' },
  { to: '/familie', label: 'Familie & Teilen', icon: Users, tone: 'sf-i-pink' },
]

function SanftHome() {
  const { profile, projects, tasks } = useStore()
  const { openProject, openTask } = useSheets()
  const navigate = useNavigate()
  const open = tasks.filter((t) => t.status !== 'erledigt').sort(byUrgency)
  const firstName = profile?.name.split(' ')[0] ?? ''
  const focus = focusProject(projects, tasks)
  const today = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
  const late = open.filter((t) => t.due && daysUntil(t.due) < 0).length
  const dueToday = open.filter((t) => t.due && daysUntil(t.due) === 0).length
  const lead = !projects.length ? 'Womit möchtest du starten?'
    : late ? `${late === 1 ? 'Eine Sache ist' : `${late} Sachen sind`} überfällig.`
    : dueToday ? `${dueToday === 1 ? 'Eine Sache ist' : `${dueToday} Sachen sind`} heute dran.`
    : open.length ? 'Heute ist nichts fällig.' : 'Alles erledigt.'
  const free = AREAS.filter(({ type }) => type !== 'sonstiges' && !projects.some((p) => p.type === type)).slice(0, 3)
  const [next, ...rest] = open

  return (
    <div className="screen sf-home">
      <PullRefresh />
      <div className="sf-top">
        <span className="sf-eyebrow">{today}</span>
        <Link to="/profil" aria-label="Profil" className="sf-av"><Avatar profile={profile} size={40} /></Link>
      </div>
      <h1 className="sf-hello">{greeting()}{firstName ? `, ${firstName}` : ''}.<br /><span>{lead}</span></h1>

      {focus ? <SanftHero p={focus} /> : (
        <>
          <button className="sf-card sf-hero" onClick={() => openProject()}>
            <div className="sf-hero-head">
              <span className="sf-ico"><Plus size={18} /></span>
              <span className="sf-hero-title"><b>Lebensprojekt anlegen</b><small>Livo erstellt dir direkt einen passenden Plan.</small></span>
            </div>
          </button>
          <div className="sf-chips">
            {free.map(({ type }) => <button key={type} onClick={() => openProject(undefined, type)}><Plus size={14} /> {LIFE_EVENTS[type].label}</button>)}
            <button onClick={() => openProject(undefined)}><Plus size={14} /> Weitere</button>
          </div>
        </>
      )}
      <BackOnTrack />

      {next ? (
        <>
          <p className="sf-sec">Dein nächster Schritt{open.length > 1 && <Link to="/plan">Alle {open.length}</Link>}</p>
          <SanftFocus t={next} />
          {rest.length > 0 && <Tip id="wischen">Wische eine Aufgabe <strong>nach rechts</strong>, um sie abzuhaken. <strong>Nach links</strong> kannst du sie auf morgen schieben oder löschen.</Tip>}
          {rest.length > 0 && (
            <div className={`sf-card sf-list${!tipSeen('wischen') ? ' swipe-demo' : ''}`}>
              {rest.slice(0, 3).map((t) => <SanftTask key={t.id} t={t} />)}
            </div>
          )}
        </>
      ) : projects.length > 0 && (
        <button className="sf-card sf-task sf-alldone" onClick={() => openTask()}>
          <span className="g-check on"><Check size={14} strokeWidth={3} /></span>
          <span className="sf-task-txt"><strong>{tasks.length ? 'Alles erledigt – stark!' : 'Erste Aufgabe anlegen'}</strong><small>Neue Aufgaben legst du mit dem Plus an.</small></span>
        </button>
      )}

      <p className="sf-sec">Schnell erledigt</p>
      <div className="sf-bento">
        <button className="sf-bt big" onClick={() => navigate('/dokumente')}>
          <span className="sf-ico"><Camera size={18} /></span>
          <span><b>Brief fotografieren</b><small>Livo erklärt ihn und findet Fristen</small></span>
        </button>
        <button className="sf-bt" onClick={() => navigate('/leistungen')}>
          <span className="sf-ico sm sf-i-orange"><Coins size={16} /></span>
          <span><b>Geld-Check</b><small>Was dir zusteht</small></span>
        </button>
        <button className="sf-bt" onClick={() => navigate(`/assistent${focus ? `?q=${encodeURIComponent(`Was muss ich für ‚${focus.title}‘ als Nächstes tun?`)}` : ''}`)}>
          <span className="sf-ico sm sf-i-violet"><Sparkle size={16} /></span>
          <span><b>KI fragen</b><small>Livo hilft weiter</small></span>
        </button>
      </div>

      {projects.length > 0 && (
        <>
          <p className="sf-sec">Deine Projekte<Link to="/projekte">Alle</Link></p>
          <div className="sf-card sf-list">
            {projects.map((p) => {
              const pt = tasks.filter((t) => t.projectId === p.id)
              const done = pt.filter((t) => t.status === 'erledigt').length
              const d = p.date && p.type !== 'todesfall' && p.type !== 'trennung' && p.type !== 'pflege' ? daysUntil(p.date) : undefined
              return (
                <Link key={p.id} to={`/projekt/${p.id}`} className="sf-row">
                  <span className="sf-ico sm"><EventIcon type={p.type} size={16} /></span>
                  <span><b>{p.title}</b><small>{p.ownerId ? 'Geteilt · ' : ''}{pt.length ? `${done} von ${pt.length}` : 'Noch keine Aufgaben'}{d !== undefined && d > 0 ? ` · noch ${d} ${d === 1 ? 'Tag' : 'Tage'}` : ''}</small></span>
                  <ChevronRight size={18} className="chev" />
                </Link>
              )
            })}
            <button className="sf-row add" onClick={() => openProject()}>
              <span className="sf-ico sm"><Plus size={16} /></span>
              <span><b>Neues Lebensprojekt</b></span>
            </button>
          </div>
        </>
      )}

      <ReminderPrompt onOpen={() => navigate('/einstellungen/erinnerungen')} />

      <p className="sf-sec">Mehr</p>
      <div className="sf-card sf-list">
        {SF_MORE.map(({ to, label, icon: Icon, tone }) => (
          <Link key={to} to={to} className="sf-row">
            <span className={`sf-ico sm ${tone}`}><Icon size={16} /></span>
            <span><b>{label}</b></span>
            <ChevronRight size={18} className="chev" />
          </Link>
        ))}
      </div>
    </div>
  )
}

/** Hauptkarte: Countdown groß, Ring für den Fortschritt, Zeitstrahl bis zum Stichtag */
function SanftHero({ p }: { p: Project }) {
  const { tasks } = useStore()
  const navigate = useNavigate()
  const today = todayISO()
  const pt = tasks.filter((t) => t.projectId === p.id)
  const done = pt.filter((t) => t.status === 'erledigt').length
  const open = pt.length - done
  const overdue = pt.filter((t) => t.status !== 'erledigt' && t.due && t.due < today).length
  const soll = pt.length ? (pt.filter((t) => t.due && t.due < today).length / pt.length) * 100 : 0
  const ist = pt.length ? (done / pt.length) * 100 : 0
  const days = p.date ? daysUntil(p.date) : undefined
  const calm = p.type === 'todesfall'
  const startEvent = p.type === 'trennung' || p.type === 'pflege'

  const pill = calm ? null : open === 0 ? { t: 'Geschafft', w: false } : overdue ? { t: `${overdue} überfällig`, w: true } : ist >= soll + 15 ? { t: 'Vorne dran', w: false } : { t: 'Im Plan', w: false }
  let big: string, unit: string
  if (!calm && !startEvent && days !== undefined && days > 0) { big = String(days); unit = `${days === 1 ? 'Tag' : 'Tage'} bis zum ${LIFE_EVENTS[p.type].label === 'Umzug' ? 'Umzug' : 'Stichtag'}` }
  else if (!calm && !startEvent && days === 0) { big = 'Heute'; unit = 'ist der große Tag' }
  else { big = String(open); unit = open === 1 ? 'Aufgabe offen' : 'Aufgaben offen' }

  // Zeitstrahl: vom ersten Termin bis zum Ziel; Punkte = Aufgaben mit Frist, großer Punkt = heute
  const dues = pt.map((t) => t.due).filter((d): d is string => !!d).sort()
  const goal = startEvent ? dues[dues.length - 1] : p.date ?? dues[dues.length - 1]
  const start = [dues[0], today].filter(Boolean).sort()[0]
  const span = goal && start ? Math.max(1, daysUntil(goal) - daysUntil(start)) : 0
  const pos = (d: string) => Math.min(100, Math.max(0, ((daysUntil(d) - daysUntil(start)) / span) * 100))
  const marks = span ? [...new Map(pt.filter((t) => t.due).map((t) => [Math.round(pos(t.due!) / 4), t])).values()].slice(0, 12) : []
  const now = span ? pos(today) : 0
  const R = 37, C = 2 * Math.PI * R

  return (
    <button className="sf-card sf-hero" onClick={() => navigate(`/projekt/${p.id}`)}>
      <div className="sf-hero-head">
        <span className="sf-ico"><EventIcon type={p.type} size={18} /></span>
        <span className="sf-hero-title"><b>{p.title}</b><small>{p.date ? formatDate(p.date) : LIFE_EVENTS[p.type].label}</small></span>
        {pill && <span className={`sf-pill${pill.w ? ' warn' : ''}`}><i />{pill.t}</span>}
      </div>
      <div className="sf-big">
        <b>{/^\d+$/.test(big) ? <CountUp value={Number(big)} /> : big}<small>{unit}</small></b>
        <span className="sf-ring" aria-label={`${Math.round(ist)} Prozent erledigt`}>
          <svg width="86" height="86" viewBox="0 0 86 86" aria-hidden="true">
            <circle cx="43" cy="43" r={R} className="sf-ring-bg" />
            {ist > 0 && <circle cx="43" cy="43" r={R} className="sf-ring-fg" strokeDasharray={`${(ist / 100) * C} ${C}`} transform="rotate(-90 43 43)" />}
          </svg>
          <span><strong><CountUp value={Math.round(ist)} />%</strong><small>erledigt</small></span>
        </span>
      </div>
      {span > 0 && !calm && (
        <div className="sf-tl" aria-hidden="true">
          <i className="track" /><i className="fill" style={{ width: `${now}%` }} />
          {marks.map((t) => <i key={t.id} className={`ms${t.status === 'erledigt' ? ' done' : t.due! < today ? ' late' : ''}`} style={{ left: `${pos(t.due!)}%` }} />)}
          <i className="now" style={{ left: `${now}%` }} />
        </div>
      )}
      {calm && <p className="sf-calm">{open === 0 ? 'Du hast alles Organisatorische geschafft.' : 'Nimm dir Zeit. Livo zeigt dir, was als Nächstes wichtig ist.'}</p>}
    </button>
  )
}

/** Der eine nächste Schritt, groß – mit passendem Knopf (z. B. Musterbrief) */
function SanftFocus({ t }: { t: Task }) {
  const { complete, leaving } = useComplete()
  const { openTask } = useSheets()
  const { projects } = useStore()
  const navigate = useNavigate()
  const type = projects.find((p) => p.id === t.projectId)?.type
  const letter = letterForTask(t.title, type)
  const note = (t.note ?? '').split(/(?<=[.!?])\s/)[0]
  const on = leaving === t.id
  return (
    <div className={`sf-card sf-focus${on ? ' leaving' : ''}`}>
      <div className="sf-focus-head">
        <button className={`g-check${on ? ' on' : ''}`} onClick={() => complete(t)} aria-label="Als erledigt markieren">{on && <Check size={14} strokeWidth={3} />}</button>
        <button className="sf-focus-txt" onClick={() => openTask(t)}>
          <strong>{t.title}</strong>
          {note && <span>{note}</span>}
          <ChecklistBadge t={t} />
        </button>
        <DueChip due={t.due} />
      </div>
      <div className="sf-focus-actions">
        {letter
          ? <button className="sf-btn soft" onClick={() => navigate(`/briefe/${letter.id}`)}><FileSignature size={16} /> Brief schreiben</button>
          : <button className="sf-btn soft" onClick={() => openTask(t)}><FileText size={16} /> Details</button>}
        <button className="sf-btn" onClick={() => complete(t)}><Check size={16} strokeWidth={2.6} /> Erledigt</button>
      </div>
    </div>
  )
}

function SanftTask({ t }: { t: Task }) {
  const { complete, leaving } = useComplete()
  const { openTask } = useSheets()
  const on = leaving === t.id
  return (
    <TaskSwipe t={t} onComplete={() => complete(t)}>
      <div className={`sf-task${on ? ' leaving' : ''}`}>
        <button className={`g-check${on ? ' on' : ''}`} onClick={() => complete(t)} aria-label="Als erledigt markieren">{on && <Check size={14} strokeWidth={3} />}</button>
        <button className="sf-task-txt" onClick={() => openTask(t)}>
          <strong>{t.title}</strong>
          {!t.due && <small>Ohne Frist</small>}
          <ChecklistBadge t={t} />
        </button>
        <DueChip due={t.due} />
      </div>
    </TaskSwipe>
  )
}
