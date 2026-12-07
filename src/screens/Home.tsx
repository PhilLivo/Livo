import { GeldRadarCard, VorausHint } from '../components/Proaktiv'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Coins, ChevronDown, Baby, Briefcase, ChevronRight, CalendarDays, FileText, Gem, Handshake, Home, FolderOpen, Users, FileSignature, Landmark, Plus, Sparkle, Wallet, Check, BookUser as Contact, Calculator, KeyRound, GraduationCap, Sunset, HeartHandshake, Flower2 } from 'lucide-react'
import { ReminderPrompt, usePushEnabled } from '../components/Reminders'
import { AssigneeChip } from '../components/People'
import { useCloud } from '../data/cloud'
import { useSheets } from '../components/Sheets'
import { Bar, StatusPill } from '../components/ui'
import { LIFE_EVENTS, useStore, type LifeEventType, type Project, type Task, type TaskKind } from '../data/store'
import { EventArt } from '../components/ProjectArt'
import { useComplete } from '../components/motion'
import { Page } from './Screens'
import { TaskSwipe } from '../components/TaskSwipe'
import { BackOnTrack } from '../components/BackOnTrack'
import { Tip, tipSeen } from '../components/Tip'
import { ChecklistBadge } from '../components/ChecklistBadge'
import { PullRefresh } from '../components/PullRefresh'
import { addDays, daysUntil, dueText, formatDate, todayISO } from '../data/templates'
import { Camera } from 'lucide-react'
import { DueChip } from '../components/SanftParts'
import { showToast } from '../components/Toast'
import { letterForTask } from '../data/letters'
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
  return <SanftHome />
}

function focusProject(projects: Project[], tasks: Task[]) {
  const open = (p: Project) => tasks.filter((t) => t.projectId === p.id && t.status !== 'erledigt').length
  const withTasks = projects.filter((p) => tasks.some((t) => t.projectId === p.id))
  const upcoming = withTasks.filter((p) => p.date && daysUntil(p.date) >= 0 && open(p) > 0).sort((a, b) => a.date!.localeCompare(b.date!))
  return upcoming[0] ?? [...withTasks].sort((a, b) => open(b) - open(a))[0]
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
  { to: '/briefe', label: 'Musterbriefe & Papierkram', icon: FileSignature, tone: 'sf-i-blue' },
  { to: '/finanzen', label: 'Finanzen', icon: Wallet, tone: 'sf-i-teal' },
  { to: '/rechner', label: 'Rechner', icon: Calculator, tone: 'sf-i-orange' },
  { to: '/kontakte', label: 'Kontakte & Anlaufstellen', icon: Contact, tone: 'sf-i-violet' },
  { to: '/dokumente', label: 'Dokumente', icon: FolderOpen, tone: 'sf-i-gray' },
  { to: '/familie', label: 'Familie & Teilen', icon: Users, tone: 'sf-i-pink' },
]

const HOME_PROJ_KEY = 'livo-home-projekt'
const dayTitle = (d: string) => d === todayISO() ? 'Heute' : d === addDays(todayISO(), 1) ? 'Morgen' : formatDate(d, { weekday: 'long' })

function SanftHome() {
  const { profile, projects, tasks } = useStore()
  const { openProject } = useSheets()
  const navigate = useNavigate()
  const today = todayISO()
  const [day, setDay] = useState(today)
  const [projSel, setProjSel] = useState<string>(() => { try { return localStorage.getItem(HOME_PROJ_KEY) ?? 'alle' } catch { return 'alle' } })
  const chosen = projects.length === 1 ? projects[0] : projects.find((p) => p.id === projSel)
  const pickProject = (id: string) => { setProjSel(id); try { localStorage.setItem(HOME_PROJ_KEY, id) } catch { /* egal */ } }
  const scope = chosen ? tasks.filter((t) => t.projectId === chosen.id) : tasks
  const open = scope.filter((t) => t.status !== 'erledigt').sort(byUrgency)
  const free = AREAS.filter(({ type }) => type !== 'sonstiges' && !projects.some((p) => p.type === type)).slice(0, 3)
  const firstName = profile?.name.split(' ')[0] ?? ''
  const firstOpen = useFirstSteps().open

  const onDay = open.filter((t) => t.due && (day === today ? t.due <= today : t.due === day))
  const [first, ...more] = onDay
  const upNext = !first ? open.find((t) => !t.due || t.due > day) : undefined
  const weekEnd = addDays(today, 7)
  const inWeek = open.filter((t) => t.due && t.due > day && t.due <= weekEnd && t !== upNext)
  const week = inWeek.length ? inWeek : open.filter((t) => t !== upNext && !onDay.includes(t) && (!t.due || t.due > day)).slice(0, 3)
  const n = onDay.length
  const sub = `${formatDate(day, { weekday: day === today ? 'long' : undefined, day: 'numeric', month: 'long' })} · ${n ? `${n} ${n === 1 ? 'Aufgabe' : 'Aufgaben'}` : 'nichts fällig'}`

  if (!projects.length) return (
    <div className="screen sf-home">
      <PullRefresh />
      <div className="sf-top">
        <span className="sf-eyebrow">{new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      </div>
      <h1 className="sf-hello">{greeting()}{firstName ? `, ${firstName}` : ''}.<br /><span>Womit möchtest du starten?</span></h1>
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
      <FirstSteps />
      <SanftQuick />
    </div>
  )

  return (
    <div className="screen sf-home sf-home-c">
      <PullRefresh />
      <div className="sf-top">
        <ProjectSwitch sel={chosen?.id ?? 'alle'} onPick={pickProject} />
      </div>
      <h1 className="sf-day">{dayTitle(day)}</h1>
      <p className="sf-day-sub">{sub}</p>

      <HomeWeek tasks={open} sel={day} onSel={setDay} />
      <BackOnTrack />

      {first ? <SanftFocus key={first.id} t={first} /> : (
        <>
          <div className="sf-card sf-empty-day">
            <span className="g-check on"><Check size={14} strokeWidth={3} /></span>
            <span><b>{open.length ? `${day === today ? 'Heute' : `Am ${dayTitle(day)}`} ist nichts fällig` : 'Alles erledigt – stark!'}</b>
              <small>{open.length ? 'Du kannst trotzdem schon vorarbeiten.' : 'Neue Aufgaben legst du mit dem Plus an.'}</small></span>
          </div>
          {upNext && <><p className="sf-sec">Als Nächstes</p><SanftFocus key={upNext.id} t={upNext} /></>}
        </>
      )}
      {more.length > 0 && <div className="sf-card sf-list">{more.map((t) => <SanftTask key={t.id} t={t} />)}</div>}

      <FirstSteps />
      <GeldRadarCard />
      <VorausHint />

      {week.length > 0 && (
        <>
          <p className="sf-sec">{!inWeek.length ? 'Demnächst' : day === today ? 'Diese Woche' : 'Danach'}{open.length > 1 && <Link to="/plan">Alle {open.length}</Link>}</p>
          {week.length > 1 && <Tip id="wischen">Wische eine Aufgabe <strong>nach rechts</strong>, um sie abzuhaken. <strong>Nach links</strong> kannst du sie auf morgen schieben oder löschen.</Tip>}
          <div className={`sf-card sf-list${!tipSeen('wischen') ? ' swipe-demo' : ''}`}>
            {week.slice(0, 4).map((t) => <SanftTask key={t.id} t={t} />)}
          </div>
        </>
      )}

      <SanftQuick project={chosen ?? focusProject(projects, tasks)} />

      <p className="sf-sec">Deine Projekte<Link to="/projekte">Alle</Link></p>
      <div className="sf-card sf-list">
        {projects.map((p) => {
          const pt = tasks.filter((t) => t.projectId === p.id)
          const done = pt.filter((t) => t.status === 'erledigt').length
          const d = projectDays(p)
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

      {!firstOpen && <ReminderPrompt onOpen={() => navigate('/einstellungen/erinnerungen')} />}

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


const FIRST_KEY = 'livo-erste-schritte'
/** Erste Schritte für neue Nutzer: hakt sich von selbst ab, verschwindet wenn alles erledigt oder weggeklickt */
function useFirstSteps() {
  const { projects, tasks, documents } = useStore()
  const { openProject } = useSheets()
  const navigate = useNavigate()
  const push = usePushEnabled()
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(FIRST_KEY) === 'aus' } catch { return false } })
  const steps = [
    { done: projects.length > 0, title: 'Lebensprojekt anlegen', sub: 'Livo erstellt dir den passenden Plan.', go: () => openProject() },
    { done: tasks.some((t) => t.status === 'erledigt'), title: 'Erste Aufgabe abhaken', sub: 'Tippe auf das Kästchen oder wische nach rechts.', go: () => navigate('/plan') },
    { done: documents.length > 0, title: 'Einen Brief erklären lassen', sub: 'Foto machen – Livo erklärt ihn und findet Fristen.', go: () => navigate('/dokumente') },
    { done: push, title: 'Erinnerungen einschalten', sub: 'Damit du keine Frist verpasst.', go: () => navigate('/einstellungen/erinnerungen') },
  ]
  const n = steps.filter((x) => x.done).length
  const close = () => { setHidden(true); try { localStorage.setItem(FIRST_KEY, 'aus') } catch { /* egal */ } }
  return { steps, n, open: !hidden && n < steps.length, close }
}

function FirstSteps() {
  const { steps, n, open, close } = useFirstSteps()
  if (!open) return null
  return (
    <>
      <p className="sf-sec">Erste Schritte<span className="sf-steps-n">{n} von {steps.length}</span></p>
      <div className="sf-card sf-steps">
        <div className="sf-steps-bar" aria-hidden="true"><i style={{ width: `${(n / steps.length) * 100}%` }} /></div>
        {steps.map((x) => (
          <button key={x.title} className={`sf-step${x.done ? ' done' : ''}`} onClick={x.go} disabled={x.done}>
            <span className={`g-check${x.done ? ' on' : ''}`}>{x.done && <Check size={14} strokeWidth={3} />}</span>
            <span><b>{x.title}</b>{!x.done && <small>{x.sub}</small>}</span>
            {!x.done && <ChevronRight size={18} className="chev" />}
          </button>
        ))}
        <button className="sf-steps-hide" onClick={close}>Ausblenden</button>
      </div>
    </>
  )
}

const projectDays = (p: Project) => p.date && p.type !== 'todesfall' && p.type !== 'trennung' && p.type !== 'pflege' ? daysUntil(p.date) : undefined

function MiniRing({ pct, size = 30 }: { pct: number; size?: number }) {
  const r = size / 2 - 3, c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" className="sf-mini-ring">
      <circle cx={size / 2} cy={size / 2} r={r} className="bg" />
      {pct > 0 && <circle cx={size / 2} cy={size / 2} r={r} className="fg" strokeDasharray={`${(pct / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
    </svg>
  )
}

/** Projekt-Umschalter oben links: Mini-Ring, Name, Countdown. Tippen öffnet die Auswahl. */
function ProjectSwitch({ sel, onPick }: { sel: string; onPick: (id: string) => void }) {
  const { projects, tasks } = useStore()
  const { openProject } = useSheets()
  const [open, setOpen] = useState(false)
  const pct = (ts: Task[]) => ts.length ? Math.round((ts.filter((t) => t.status === 'erledigt').length / ts.length) * 100) : 0
  const info = (p?: Project) => {
    if (!p) { const o = tasks.filter((t) => t.status !== 'erledigt').length; return { title: 'Alle Projekte', sub: `${o} offen`, pct: pct(tasks) } }
    const pt = tasks.filter((t) => t.projectId === p.id)
    const d = projectDays(p)
    const o = pt.filter((t) => t.status !== 'erledigt').length
    return { title: p.title, sub: d !== undefined && d > 0 ? `noch ${d} ${d === 1 ? 'Tag' : 'Tage'}` : d === 0 ? 'heute ist der Tag' : `${o} offen`, pct: pct(pt) }
  }
  const cur = info(projects.find((p) => p.id === sel))
  const pick = (id: string) => { onPick(id); setOpen(false) }
  return (
    <div className="sf-switch-wrap">
      <button className="sf-switch" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="listbox" aria-label={`Projekt: ${cur.title}, ${cur.sub}, ${cur.pct} Prozent erledigt. Ändern`}>
        <MiniRing pct={cur.pct} />
        <span><b>{cur.title}</b><small>{cur.sub}</small></span>
        <ChevronDown size={15} className="chev" />
      </button>
      {open && (
        <>
          <button className="sf-switch-scrim" aria-label="Schließen" onClick={() => setOpen(false)} />
          <div className="sf-switch-menu" role="listbox">
            {projects.length > 1 && (
              <button role="option" aria-selected={sel === 'alle'} className={sel === 'alle' ? 'on' : ''} onClick={() => pick('alle')}>
                <MiniRing pct={info().pct} size={26} /><span><b>Alle Projekte</b><small>{info().sub}</small></span>{sel === 'alle' && <Check size={16} />}
              </button>
            )}
            {projects.map((p) => {
              const i = info(p)
              return (
                <button key={p.id} role="option" aria-selected={sel === p.id} className={sel === p.id ? 'on' : ''} onClick={() => pick(p.id)}>
                  <MiniRing pct={i.pct} size={26} /><span><b>{i.title}</b><small>{i.sub} · {i.pct} % erledigt</small></span>{sel === p.id && <Check size={16} />}
                </button>
              )
            })}
            <button className="sf-new" onClick={() => { setOpen(false); openProject() }}><span className="sf-ico sm"><Plus size={15} /></span><span><b>Neues Lebensprojekt</b></span></button>
          </div>
        </>
      )}
    </div>
  )
}

/** Wochenleiste auf der Startseite: wählt den Tag, der darunter gezeigt wird */
function HomeWeek({ tasks, sel, onSel }: { tasks: Task[]; sel: string; onSel: (d: string) => void }) {
  const { projects } = useStore()
  const today = todayISO()
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  const busy = new Set(tasks.filter((t) => t.due).map((t) => (t.due! < today ? today : t.due!)))
  const late = tasks.some((t) => t.due && t.due < today)
  const ms = new Set(projects.map((p) => p.date).filter(Boolean) as string[])
  return (
    <div className="sf-week sf-week-home" role="tablist" aria-label="Tag wählen">
      {days.map((d) => (
        <button key={d} role="tab" aria-selected={d === sel} className={d === sel ? 'on' : ''} onClick={() => onSel(d)}
          aria-label={`${formatDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}${busy.has(d) ? ', mit Aufgaben' : ''}`}>
          <small>{formatDate(d, { weekday: 'short' }).replace('.', '').toUpperCase()}</small>
          <b>{Number(d.slice(8))}</b>
          <i className={ms.has(d) ? 'ms' : d === today && late ? 'r' : busy.has(d) ? 'y' : ''} />
        </button>
      ))}
    </div>
  )
}

/** Schnellzugriff: drei Glas-Kacheln */
function SanftQuick({ project }: { project?: Project }) {
  const navigate = useNavigate()
  return (
    <div className="sf-quick">
      <button onClick={() => navigate('/dokumente')}><span className="sf-ico sm"><Camera size={17} /></span>Scannen</button>
      <button onClick={() => navigate('/leistungen')}><span className="sf-ico sm sf-i-orange"><Coins size={17} /></span>Geld</button>
      <button onClick={() => navigate(`/assistent${project ? `?q=${encodeURIComponent(`Was muss ich für ‚${project.title}‘ als Nächstes tun?`)}` : ''}`)}><span className="sf-ico sm sf-i-violet"><Sparkle size={17} /></span>KI</button>
    </div>
  )
}

/** Die wichtigste Aufgabe des Tages, groß – mit passendem Hauptknopf und „Später“ */
function SanftFocus({ t }: { t: Task }) {
  const { complete, leaving } = useComplete()
  const { openTask } = useSheets()
  const { projects, updateTask } = useStore()
  const navigate = useNavigate()
  const type = projects.find((p) => p.id === t.projectId)?.type
  const letter = letterForTask(t.title, type)
  const note = (t.note ?? '').split(/(?<=[.!?])\s/)[0]
  const on = leaving === t.id
  const urgent = !!t.due && t.due <= todayISO()
  const later = () => {
    const before = t.due
    updateTask(t.id, { due: addDays(todayISO(), 1) })
    showToast('Auf morgen verschoben', { label: 'Rückgängig', run: () => updateTask(t.id, { due: before }) })
  }
  return (
    <div className={`sf-card sf-focus${urgent ? ' urgent' : ''}${on ? ' leaving' : ''}`}>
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
          ? <button className="sf-btn" onClick={() => navigate(`/briefe/${letter.id}`)}><FileSignature size={16} /> Brief schreiben</button>
          : <button className="sf-btn" onClick={() => complete(t)}><Check size={16} strokeWidth={2.6} /> Erledigt</button>}
        {urgent
          ? <button className="sf-btn soft grey" onClick={later}>Später</button>
          : <button className="sf-btn soft" onClick={() => openTask(t)}><FileText size={16} /> Details</button>}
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
