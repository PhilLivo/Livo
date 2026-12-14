import { AlltagPlanListe, AufgabeZeile, useAlltagBald, useErledigen } from '../components/AlltagParts'
import { BEREICHE, type AlltagAufgabe } from '../data/alltag'
import { PapierkramCard, VorausTimeline } from '../components/Proaktiv'
import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { FileText } from 'lucide-react'
import { checklistFor, loadChecks, saveChecks } from '../data/checklists'
import { ArrowLeft, Baby, Moon, Sun, Check, ChevronLeft, ChevronRight, Pencil, Plus, Search, Sparkles, Users } from 'lucide-react'
import { useSheets } from '../components/Sheets'
import { LIFE_EVENTS, useStore, type Task } from '../data/store'
import { daysUntil, formatDate } from '../data/templates'
import { byUrgency } from './Home'
import { ACCENTS, BACKGROUNDS, FREIE_FARBEN, FREIE_HINTERGRUENDE, loadAccent, saveAccent, type Accent, loadBackground, loadTheme, saveBackground, saveTheme, type Background, type ThemeMode } from '../theme'
import { ProjectFinanceCard } from '../components/ProjectFinanceCard'
import { useComplete, useScrollProgress } from '../components/motion'
import { SituationCard } from '../components/Situation'
import { CalendarExport } from '../components/CalendarExport'
import { EmptyState } from '../components/EmptyState'
import { TaskSwipe } from '../components/TaskSwipe'
import { BackOnTrack } from '../components/BackOnTrack'
import { Tip } from '../components/Tip'
import { ChecklistBadge } from '../components/ChecklistBadge'
import { PullRefresh } from '../components/PullRefresh'
import { usePlan } from '../data/plan'
import { AssigneeChip, People } from '../components/People'
import { authErrorText, cloudEnabled, MIN_PASSWORD, supabase, useCloud } from '../data/cloud'
import { AlertTriangle, Cloud, CloudOff, KeyRound, Loader2, LogOut, RefreshCw } from 'lucide-react'
import { EventIcon } from '../components/Icons'
import { DueChip, SanftTaskGroups, WeekStrip } from '../components/SanftParts'

/** tab: Hauptseite aus der unteren Leiste – ohne Zurück-Pfeil */
export function Page({ title, action, children, icon, subtitle, tab }: { title: string; action?: ReactNode; children: ReactNode; icon?: ReactNode; subtitle?: string; tab?: boolean }) {
  const navigate = useNavigate()
  const p = useScrollProgress(4, 44)
  const back = tab ? <span /> : <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Zurück"><ArrowLeft /></button>
  return (
    <div className={`screen${tab ? ' tab-page' : ''}`}>
      {/* Kompakte Leiste, die beim Scrollen erscheint (wie in Apple-Apps) */}
      <div className="nav-compact pinned" style={{ ['--p' as string]: p }}>
        {back}
        <span className="nav-title" aria-hidden={p < 0.6}>{title}</span>
        <span className="nav-action">{action}</span>
      </div>
      <header className={`page-head large${icon ? ' with-icon' : ''}`} style={{ ['--p' as string]: p }}>
        {icon && <span className="page-icon">{icon}</span>}
        <div className="page-titles"><h1>{title}</h1>{subtitle && <p className="page-sub">{subtitle}</p>}</div>
      </header>
      {children}
    </div>
  )
}

export function TaskRow({ t, showProject }: { t: Task; showProject?: boolean }) {
  const { projects } = useStore()
  const { complete, leaving } = useComplete()
  const { openTask } = useSheets()
  const done = t.status === 'erledigt' || leaving === t.id
  const project = showProject ? projects.find((p) => p.id === t.projectId) : undefined
  const sub = done ? (project?.title ?? '') : [!t.due ? 'Ohne Frist' : '', project?.title ?? ''].filter(Boolean).join(' · ')
  return (
    <TaskSwipe t={t} onComplete={() => complete(t)}>
    <div className={`card row${done ? ' done' : ''}${leaving === t.id ? ' leaving' : ''}`}>
      <button className={`check${done ? ' on' : ''}`} onClick={() => complete(t)} aria-label={done ? 'Als offen markieren' : 'Als erledigt markieren'}>
        {done && <Check size={16} strokeWidth={3} />}
      </button>
      <button className="row-main" onClick={() => openTask(t)}>
        <div className="task-body">
          <h4>{t.title}</h4>
          {sub && <p>{sub}</p>}
          <ChecklistBadge t={t} />
        </div>
        <AssigneeChip task={t} />
        {!done && <DueChip due={t.due} />}
      </button>
    </div>
    </TaskSwipe>
  )
}

function EmptyHint({ text, onAdd, title = 'Noch nichts zu tun' }: { text: string; onAdd: () => void; title?: string }) {
  return <EmptyState art="aufgaben" title={title} text={text} action="Aufgabe hinzufügen" onAction={onAdd} />
}

export function ProjectScreen() {
  const { id } = useParams()
  const { projects } = useStore()
  const p = projects.find((x) => x.id === id)
  if (!p) return <Page title="Projekt"><p className="muted">Dieses Projekt gibt es nicht mehr.</p></Page>
  return <SanftProject p={p} />
}

export function PlanScreen() {
  const { tasks } = useStore()
  const navigate = useNavigate()
  const { openTask } = useSheets()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('ansicht') as 'offen' | 'kalender' | 'erledigt' | null) ?? 'offen'
  const setTab = (t: 'offen' | 'kalender' | 'erledigt') => setParams(t === 'offen' ? {} : { ansicht: t }, { replace: true })
  const done = tasks.filter((t) => t.status === 'erledigt')
  // Ein Blick für alles: Aufgaben aus Projekten und Briefen, darunter der Alltag – kein Umschalter mehr
  const alltag = useAlltagBald('9999-12-31')
  const alltagFertig = alltag.list.filter((a) => a.done).length
  const openCount = alltag.bald.length + tasks.length - done.length
  const doneCount = alltagFertig + done.length

  return (
    <Page tab title="Fristen" action={<span className="head-actions">
      <button className="icon-btn head-action" onClick={() => navigate('/suche')} aria-label="Suchen"><Search size={20} /></button>
      <button className="icon-btn head-action" onClick={() => openTask()} aria-label="Aufgabe hinzufügen"><Plus size={21} /></button>
    </span>}>
      <PullRefresh />
      <Tip id="plan">Mit der <strong>Lupe</strong> oben rechts findest du alles. Ziehst du ganz oben <strong>nach unten</strong>, lädt Livoja die neuesten Daten.</Tip>
      <div>
      <div className="plan-tabs" role="tablist" aria-label="Was zeigen?">
        <button role="tab" aria-selected={tab === 'offen'} className={tab === 'offen' ? 'on' : ''} onClick={() => setTab('offen')}>Offen ({openCount})</button>
        <button role="tab" aria-selected={tab === 'kalender'} className={tab === 'kalender' ? 'on' : ''} onClick={() => setTab('kalender')}>Kalender</button>
        <button role="tab" aria-selected={tab === 'erledigt'} className={tab === 'erledigt' ? 'on' : ''} onClick={() => setTab('erledigt')}>Erledigt ({doneCount})</button>
      </div>
      {tab === 'kalender' ? <CalendarList nur="alle" /> : tab === 'offen' ? (
        <>
          {openCount === 0 && <EmptyHint title={tasks.length ? 'Alles erledigt – stark!' : 'Noch keine Fristen'} text={tasks.length ? 'Gönn dir eine Pause. Neue Aufgaben kannst du jederzeit anlegen.' : 'Fotografier einen Brief – Livoja findet die Fristen. Oder leg selbst eine Aufgabe an.'} onAdd={() => openTask()} />}
          <BackOnTrack />
          {tasks.length - done.length > 0 && <><WeekStrip tasks={tasks} /><SanftTaskGroups tasks={tasks} showProject byDay /></>}
          {alltag.bald.length > 0 && <><h2 className="section-title small plan-alltag-titel">Mein Alltag</h2><AlltagPlanListe /></>}
        </>
      ) : (
        doneCount ? <>
          {done.length > 0 && <div className="task-list">{done.map((t) => <TaskRow key={t.id} t={t} showProject />)}</div>}
          {alltagFertig > 0 && <><h2 className="section-title small plan-alltag-titel">Mein Alltag</h2><AlltagPlanListe erledigt /></>}
        </>
          : <EmptyState art="aufgaben" title="Noch nichts erledigt" text="Hake Aufgaben ab, dann sammeln sie sich hier – gut, um zu sehen, was du schon geschafft hast." />
      )}
      </div>
    </Page>
  )
}

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Monatskalender mit Punkten an Tagen mit Fristen; darunter die Aufgaben des gewählten Tages */
function CalendarList({ nur }: { nur: 'projekte' | 'alltag' | 'alle' }) {
  const store = useStore()
  const tasks = nur === 'alltag' ? [] : store.tasks
  const projects = nur === 'alltag' ? [] : store.projects
  const { openTask } = useSheets()
  const navigate = useNavigate()
  const alltag = useAlltagBald('9999-12-31')
  const erledigen = useErledigen(alltag.list, alltag.save)
  const today = isoOf(new Date())
  const open = tasks.filter((t) => t.due && t.status !== 'erledigt')
  const byDay = new Map<string, Task[]>()
  open.forEach((t) => byDay.set(t.due!, [...(byDay.get(t.due!) ?? []), t]))
  const milestones = new Map(projects.filter((p) => p.date).map((p) => [p.date!, p]))
  // Start: heute, falls dort etwas ist, sonst der nächste Tag mit Fristen
  const firstBusy = [...byDay.keys()].filter((d) => d >= today).sort()[0]
  const [selected, setSelected] = useState(byDay.has(today) || !firstBusy ? today : firstBusy)
  const [month, setMonth] = useState(() => { const d = new Date(`${selected}T12:00:00`); return new Date(d.getFullYear(), d.getMonth(), 1) })

  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const offset = (first.getDay() + 6) % 7 // Montag zuerst
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cells: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => isoOf(new Date(month.getFullYear(), month.getMonth(), i + 1)))]
  while (cells.length % 7) cells.push(null)
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1))
  const list = byDay.get(selected) ?? []
  const ms = milestones.get(selected)
  const alltagAm = new Map<string, AlltagAufgabe[]>()
  if (nur !== 'projekte') alltag.list.filter((a) => !a.done && a.due).forEach((a) => alltagAm.set(a.due, [...(alltagAm.get(a.due) ?? []), a]))
  const alltagHeute = alltagAm.get(selected) ?? []
  const overdue = open.filter((t) => t.due! < today)

  return (
    <>
      <div className="card cal">
        <div className="cal-head">
          <button className="icon-btn" onClick={() => shift(-1)} aria-label="Voriger Monat"><ChevronLeft size={20} /></button>
          <strong>{month.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</strong>
          <button className="icon-btn" onClick={() => shift(1)} aria-label="Nächster Monat"><ChevronRight size={20} /></button>
        </div>
        <div className="cal-grid" role="grid">
          {WEEKDAYS.map((w) => <span key={w} className="cal-wd">{w}</span>)}
          {cells.map((d, i) => d ? (
            <button key={d} role="gridcell" aria-selected={d === selected} aria-label={`${formatDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}${byDay.get(d) ? `, ${byDay.get(d)!.length} Aufgaben` : ''}`}
              className={`cal-day${d === today ? ' today' : ''}${d === selected ? ' sel' : ''}${d < today ? ' past' : ''}`} onClick={() => setSelected(d)}>
              <span>{Number(d.slice(8))}</span>
              <i className="cal-dots">
                {byDay.get(d)?.slice(0, 3).map((t) => <b key={t.id} className={d < today ? 'late' : ''} />)}
                {milestones.has(d) && <b className="ms" />}
                {alltagAm.has(d) && <b className="al" />}
              </i>
            </button>
          ) : <span key={`x${i}`} />)}
        </div>
        {month.getMonth() !== new Date().getMonth() || month.getFullYear() !== new Date().getFullYear()
          ? <button className="link-btn center cal-today" onClick={() => { const n = new Date(); setMonth(new Date(n.getFullYear(), n.getMonth(), 1)); setSelected(today) }}>Heute</button> : null}
      </div>

      <h2 className={`section-title small${selected < today && list.length ? ' overdue' : ''}`}>
        {selected === today ? 'Heute' : formatDate(selected, { weekday: 'long', day: 'numeric', month: 'long' })}
      </h2>
      <div className="task-list">
        {ms && <div className="card row milestone"><EventIcon type={ms.type} /> <strong>{ms.title}</strong> · Stichtag</div>}
        {list.map((t) => <TaskRow key={t.id} t={t} showProject />)}
        {alltagHeute.length > 0 && <div className="sf-card al-list al-cal">{alltagHeute.map((a) => <AufgabeZeile key={a.id} a={a} onCheck={() => erledigen(a)} onOpen={() => navigate(`/alltag/${a.bereich}?a=${a.id}`)} sub={`Mein Alltag · ${BEREICHE[a.bereich].label}`} />)}</div>}
        {!list.length && !ms && !alltagHeute.length && <p className="muted cal-none">Keine Fristen an diesem Tag.</p>}
      </div>
      {overdue.length > 0 && selected >= today && (
        <>
          <h2 className="section-title small overdue">Überfällig ({overdue.length})</h2>
          <div className="task-list">{overdue.map((t) => <TaskRow key={t.id} t={t} showProject />)}</div>
        </>
      )}
 {open.length === 0 && nur === 'projekte' && <EmptyHint title="Keine Termine" text="Aufgaben mit Frist erscheinen hier im Kalender." onAdd={() => openTask()} />}
    </>
  )
}

function syncText(status: ReturnType<typeof useCloud>['status'], last: Date | null) {
  if (status === 'syncing') return 'Wird gespeichert …'
  if (status === 'offline') return 'Offline – wird gespeichert, sobald du wieder online bist'
  if (status === 'error') return 'Speichern hat nicht geklappt – wird erneut versucht'
  if (!last) return 'Gespeichert in der Cloud'
  const min = Math.round((Date.now() - last.getTime()) / 60000)
  return `Gespeichert in der Cloud · ${min < 1 ? 'gerade eben' : `vor ${min} Min.`}`
}

/** Konto: Status des Online-Speichers, Abmelden, Konto löschen. */
export function AccountCard() {
  const { session, status, lastSync, lastError, syncNow, signOut, deleteAccount } = useCloud()
  const [busy, setBusy] = useState<'' | 'out' | 'delete'>('')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const plan = usePlan()
  const paidAbo = plan.source === 'stripe' && plan.isPlus
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t) }, [])
  const problem = status === 'error' || status === 'offline'

  return (
    <div className="card pad account">
      <h3>Dein Konto</h3>
      <p className="muted">Angemeldet als <strong>{session?.user.email}</strong></p>
      <button className={`sync-row${problem ? ' warn' : ''}`} onClick={() => syncNow()} aria-label="Jetzt speichern">
        {status === 'syncing' ? <Loader2 size={18} className="spin" /> : problem ? <CloudOff size={18} /> : <Cloud size={18} />}
        <span>{syncText(status, lastSync)}</span>
        <RefreshCw size={16} />
      </button>
      {status === 'error' && lastError && (/expenses|budget_cents|benefits|PGRST20[45]|42P01/.test(lastError)
        ? <p className="error-detail"><strong>Datenbank-Update nötig:</strong> Bitte in Supabase im SQL Editor die Datei <code>supabase/update-2-finanzen.sql</code> ausführen. Bis dahin bleiben deine Daten sicher auf diesem Gerät. <br />({lastError})</p>
        : <p className="error-detail">Fehler: {lastError}</p>)}
      <p className="muted small">Deine Daten liegen verschlüsselt auf Servern in der EU und sind auf allen Geräten verfügbar, auf denen du dich anmeldest.</p>

      <PasswordChange />

      <button className="btn ghost block" disabled={!!busy} onClick={async () => { setBusy('out'); await signOut(); }}>
        {busy === 'out' ? <Loader2 size={18} className="spin" /> : <LogOut size={18} />} Abmelden
      </button>

      {!confirm ? (
        <button className="btn-danger-link" onClick={() => setConfirm(true)}>Konto löschen</button>
      ) : (
        <div className="confirm">
          {paidAbo && (
            <p className="form-error"><AlertTriangle size={16} /> Du hast ein bezahltes <strong>Livoja Plus</strong>. Kündige es bitte zuerst, sonst wird es weiter abgebucht.{' '}
              <button className="link-btn" onClick={() => plan.portal()}>Abo kündigen</button></p>
          )}
          <p><AlertTriangle size={16} /> Dein Konto und <strong>alle</strong> Daten (Profil, Projekte, Aufgaben, Dokumente) werden endgültig gelöscht. Das kann nicht rückgängig gemacht werden.</p>
          <div className="confirm-row">
            <button className="btn ghost" onClick={() => { setConfirm(false); setError('') }} disabled={!!busy}>Abbrechen</button>
            <button className="btn danger" disabled={!!busy} onClick={async () => {
              setBusy('delete'); setError('')
              try { await deleteAccount() } catch { setError('Das Konto konnte nicht gelöscht werden. Bitte prüfe deine Internetverbindung.'); setBusy('') }
            }}>{busy === 'delete' ? <Loader2 size={18} className="spin" /> : null} Endgültig löschen</button>
          </div>
          {error && <p className="form-error">{error}</p>}
        </div>
      )}
    </div>
  )
}

function PasswordChange() {
  const [open, setOpen] = useState(false)
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  if (!open) return (
    <>
      <button className="btn ghost block" onClick={() => { setOpen(true); setMsg(null) }}><KeyRound size={18} /> Passwort ändern</button>
      {msg?.ok && <p className="saved-note">{msg.text}</p>}
    </>
  )
  return (
    <form className="pw-change" onSubmit={async (e) => {
      e.preventDefault()
      if (pw.length < MIN_PASSWORD) { setMsg({ ok: false, text: `Mindestens ${MIN_PASSWORD} Zeichen.` }); return }
      setBusy(true)
      const { error } = await supabase!.auth.updateUser({ password: pw })
      setBusy(false)
      if (error) setMsg({ ok: false, text: authErrorText(error) })
      else { setMsg({ ok: true, text: 'Passwort geändert.' }); setPw(''); setOpen(false) }
    }}>
      <label className="field">Neues Passwort
        <input id="new-password" type="password" autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.target.value); setMsg(null) }} />
      </label>
      <div className="rem-actions">
        <button type="button" className="btn ghost" onClick={() => { setOpen(false); setPw('') }}>Abbrechen</button>
        <button className="btn" disabled={busy}>{busy ? <Loader2 size={18} className="spin" /> : null} Speichern</button>
      </div>
      {msg && <p className={msg.ok ? 'saved-note' : 'form-error'}>{msg.text}</p>}
    </form>
  )
}

function ProjectPeople({ project }: { project: import('../data/store').Project }) {
  const { participants } = useCloud()
  const navigate = useNavigate()
  const people = participants(project)
  const owner = people.find((x) => x.isOwner)
  return (
    <button className="card fin-mini" onClick={() => navigate('/familie')}>
      <span className="task-icon tone-orange"><Users size={22} /></span>
      <div className="task-body">
        <h4>{people.length > 1 ? 'Gemeinsam geplant' : 'Gemeinsam planen'}</h4>
        <p>{project.ownerId ? `Geteilt von ${owner?.name ?? 'jemandem'}` : people.length > 1 ? `Mit ${people.filter((x) => !x.isMe).map((x) => x.name).join(', ')}` : 'Partner:in oder Familie einladen'}</p>
      </div>
      {people.length > 1 ? <People people={people} /> : <ChevronRight className="chev" size={20} />}
    </button>
  )
}

export function ThemeSettings() {
  const [mode, setMode] = useState<ThemeMode>(loadTheme)
  const pick = (m: ThemeMode) => { setMode(m); saveTheme(m) }
  return (
    <div className="card pad reminders">
      <h3>Hell oder dunkel</h3>
      <div className="seg theme-seg">
        <button className={mode === 'auto' ? 'on' : ''} onClick={() => pick('auto')}>Automatisch</button>
        <button className={mode === 'light' ? 'on' : ''} onClick={() => pick('light')}><Sun size={16} /> Hell</button>
        <button className={mode === 'dark' ? 'on' : ''} onClick={() => pick('dark')}><Moon size={16} /> Dunkel</button>
      </div>
      <p className="muted small">„Automatisch“ folgt der Einstellung deines iPhones – abends dunkel, wenn du das dort so eingestellt hast.</p>
      <AccentPicker />
      <BackgroundPicker />
    </div>
  )
}

function AccentPicker() {
  const plan = usePlan()
  const [accent, setAccent] = useState<Accent>(loadAccent)
  return (
    <>
      <h3 className="bg-title">Farbe</h3>
      <div className="accent-picks" role="radiogroup" aria-label="Farbe">
        {ACCENTS.map((a) => (
          <button key={a.id} role="radio" aria-checked={accent === a.id} className={`accent-pick${accent === a.id ? ' on' : ''}`}
            onClick={() => { if (!FREIE_FARBEN.includes(a.id) && !plan.require('design')) return; setAccent(a.id); saveAccent(a.id) }}>
            <span className="accent-dot" style={{ background: a.color }}>{accent === a.id && <Check size={18} strokeWidth={3} />}</span>
            <span className="accent-name">{a.label}</span>
          </button>
        ))}
      </div>
    </>
  )
}

function BackgroundPicker() {
  const plan = usePlan()
  const [bg, setBg] = useState<Background>(loadBackground)
  return (
    <>
      <h3 className="bg-title">Hintergrund</h3>
      <div className="bg-tiles" role="radiogroup" aria-label="Hintergrund">
        {BACKGROUNDS.map((b) => (
          <button key={b.id} role="radio" aria-checked={bg === b.id} className={`bg-pick${bg === b.id ? ' on' : ''}`}
            onClick={() => { if (!FREIE_HINTERGRUENDE.includes(b.id) && !plan.require('design')) return; setBg(b.id); saveBackground(b.id) }}>
            <span className="bg-tile" data-bg={b.id}><span className="bg-tile-card" /><span className="bg-tile-card short" /></span>
            <span className="bg-name">{bg === b.id && <Check size={14} strokeWidth={3} />} {b.label}</span>
          </button>
        ))}
      </div>
      {bg === 'himmel' && <p className="muted small">Der Himmel ändert sich mit der Tageszeit – morgens, mittags, abends und nachts.</p>}
    </>
  )
}

/** Alte Adresse /kalender führt zur Kalender-Ansicht im Plan */
export function CalendarScreen() {
  return <Navigate to="/plan?ansicht=kalender" replace />
}

/** Projekt im Design „Sanft“: großer Kopf, drei Zahlen, Aufgaben nach Zeit, Erledigtes eingeklappt */
function SanftProject({ p }: { p: import('../data/store').Project }) {
  const { tasks } = useStore()
  const { openTask, openProject } = useSheets()
  const navigate = useNavigate()
  const pt = tasks.filter((t) => t.projectId === p.id)
  const done = pt.filter((t) => t.status === 'erledigt')
  const open = pt.filter((t) => t.status !== 'erledigt')
  const week = open.filter((t) => t.due && daysUntil(t.due) <= 7).length
  const days = p.date ? daysUntil(p.date) : undefined
  const calm = p.type === 'todesfall'
  const sub = `${LIFE_EVENTS[p.type].label}${p.date ? ` · ${formatDate(p.date, { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}`
  const first = !calm && days !== undefined && days >= 0
    ? { n: days, l: days === 1 ? 'Tag' : 'Tage' } : { n: open.length, l: 'offen' }
  const [tab, setTab] = useState<'aufgaben' | 'checkliste' | 'dokumente'>('aufgaben')
  return (
    <Page title={p.title} subtitle={sub} icon={<EventIcon type={p.type} size={26} />} action={
      <span className="head-actions">
        <button className="icon-btn head-action" onClick={() => openProject(p)} aria-label="Projekt bearbeiten"><Pencil size={20} /></button>
        <button className="icon-btn head-action" onClick={() => openTask(undefined, { projectId: p.id })} aria-label="Aufgabe hinzufügen"><Plus size={21} /></button>
      </span>
    }>
      <div className="card sf-stats">
        <div><b>{first.n}</b><small>{first.l}</small></div>
        <div><b>{done.length}</b><small>erledigt</small></div>
        <div><b className={week && !calm ? 'warn' : ''}>{week}</b><small>diese Woche</small></div>
      </div>
      <div className="seg seg3 sf-tabs" role="tablist">
        {(['aufgaben', 'checkliste', 'dokumente'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{k === 'aufgaben' ? 'Aufgaben' : k === 'checkliste' ? 'Checkliste' : 'Dokumente'}</button>
        ))}
      </div>
      {tab === 'checkliste' ? <ProjectChecklist tasks={pt} /> : tab === 'dokumente' ? <ProjectDocuments p={p} /> : <>
      {pt.length === 0 && <div className="spacer"><EmptyHint title="Noch keine Aufgaben" text="Lege deine erste Aufgabe an oder lass dir mit der KI einen Plan erstellen." onAdd={() => openTask(undefined, { projectId: p.id })} /></div>}
      <BackOnTrack projectId={p.id} />
      <SanftTaskGroups tasks={pt} />
      {pt.length > 0 && <div className="sf-tip-slim"><Tip id="projekt">Tippe auf eine Aufgabe für Details – bei Behördengängen auch, <strong>was du mitbringen musst</strong>.</Tip></div>}
      <VorausTimeline p={p} />

      <h2 className="section-title small proj-tools-title">Werkzeuge</h2>
      <button className="card ai-cta" onClick={() => navigate(`/ki-plan/${p.id}`)}>
        <Sparkles size={26} />
        <div><strong>Mit KI personalisieren</strong><span>Beschreibe deine Situation, Livoja ergänzt passende Aufgaben.</span></div>
        <ChevronRight size={20} />
      </button>
      <SituationCard project={p} />
      {(p.type === 'umzug' || p.type === 'hochzeit') && <PapierkramCard art={p.type === 'umzug' ? 'adresse' : 'name'} />}
      <CalendarExport project={p} />
      {p.type === 'geburt' && (
        <button className="card row calc-cta" onClick={() => navigate('/rechner/elterngeld')}>
          <span className="set-icon tone-green"><Baby size={18} /></span>
          <div className="task-body"><h4>Elterngeld berechnen</h4><p>Wie viel bekommst du im Monat?</p></div>
          <ChevronRight size={18} />
        </button>
      )}
      <ProjectFinanceCard project={p} />
      {cloudEnabled && <ProjectPeople project={p} />}
      </>}
    </Page>
  )
}

/** Alle Unterlagen eines Projekts zum Abhaken, nach Aufgaben sortiert */
function ProjectChecklist({ tasks }: { tasks: Task[] }) {
  const [, tick] = useState(0)
  const lists = tasks.map((t) => ({ t, items: checklistFor(t.title) ?? [] })).filter((x) => x.items.length)
    .sort((a, b) => Number(a.t.status === 'erledigt') - Number(b.t.status === 'erledigt') || byUrgency(a.t, b.t))
  if (!lists.length) return <EmptyState art="aufgaben" title="Keine Unterlagen nötig" text="Für die Aufgaben in diesem Projekt gibt es keine Listen mit Unterlagen." />
  const total = lists.reduce((a, x) => a + x.items.length, 0)
  const have = lists.reduce((a, x) => a + loadChecks(x.t.id).filter((i) => x.items.includes(i)).length, 0)
  return (
    <>
      <p className="muted sf-check-sum">{have} von {total} Unterlagen beisammen</p>
      {lists.map(({ t, items }) => {
        const done = loadChecks(t.id)
        const toggle = (i: string) => { saveChecks(t.id, done.includes(i) ? done.filter((x) => x !== i) : [...done, i]); tick((n) => n + 1) }
        return (
          <div key={t.id}>
            <h2 className="section-title small sf-group">{t.title}<small>{done.filter((i) => items.includes(i)).length}/{items.length}</small></h2>
            <div className="card set-group sf-checklist">
              {items.map((i) => (
                <button key={i} className="set-row" onClick={() => toggle(i)} aria-pressed={done.includes(i)}>
                  <span className={`check${done.includes(i) ? ' on' : ''}`}>{done.includes(i) && <Check size={14} strokeWidth={3} />}</span>
                  <span className={`set-label${done.includes(i) ? ' struck' : ''}`}>{i}</span>
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </>
  )
}

/** Briefe und Dokumente, die Livoja diesem Lebensbereich zugeordnet hat */
function ProjectDocuments({ p }: { p: import('../data/store').Project }) {
  const { documents } = useStore()
  const navigate = useNavigate()
  const list = documents.filter((d) => d.lebensbereich === p.type)
  return (
    <>
      {list.length === 0
        ? <EmptyState art="brief" title="Noch keine Briefe" text={`Fotografiere einen Brief – Livoja erklärt ihn dir, findet Fristen und legt ihn automatisch zu „${p.title}“.`} action="Brief fotografieren" onAction={() => navigate('/dokumente')} />
        : (<>
          <button className="sf-addrow" onClick={() => navigate('/dokumente')}><Plus size={18} /> Brief fotografieren oder hochladen</button>
          <div className="card set-group" style={{ marginTop: 14 }}>
            {list.map((d) => (
              <button key={d.id} className="set-row" onClick={() => navigate(`/dokumente/${d.id}`)}>
                <span className="set-icon tone-blue"><FileText size={17} /></span>
                <span className="set-label">{d.titel}<small className="set-sub">{d.absender || 'Unbekannter Absender'} · {formatDate(d.createdAt.slice(0, 10), { day: 'numeric', month: 'short' })}</small></span>
                <ChevronRight size={18} className="set-chev" />
              </button>
            ))}
          </div>
        </>)}
    </>
  )
}
