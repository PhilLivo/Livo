import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, ChevronRight, Pencil, Plus, Sparkles, Users } from 'lucide-react'
import { useSheets } from '../components/Sheets'
import { Avatar, Bar, StatusPill } from '../components/ui'
import { LIFE_EVENTS, useStore, type Profile, type Project, type Task } from '../data/store'
import { daysUntil, dueText, formatDate } from '../data/templates'
import { byUrgency, ProjectArt } from './Home'
import { ProfileFields } from './Onboarding'
import { ReminderSettings } from '../components/Reminders'
import { loadTheme, saveTheme, type ThemeMode } from '../theme'
import { ProjectFinanceCard } from './Finance'
import { AssigneeChip, People } from './Family'
import { authErrorText, cloudEnabled, supabase, useCloud } from '../data/cloud'
import { MIN_PASSWORD } from './AuthScreen'
import { AlertTriangle, Cloud, CloudOff, KeyRound, Loader2, LogOut, RefreshCw } from 'lucide-react'

export function Page({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const navigate = useNavigate()
  return (
    <div className="screen">
      <header className="page-head">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Zurück"><ArrowLeft /></button>
        <h1>{title}</h1>
        {action}
      </header>
      {children}
    </div>
  )
}

export function TaskRow({ t, showProject }: { t: Task; showProject?: boolean }) {
  const { toggleTask, projects } = useStore()
  const { openTask } = useSheets()
  const done = t.status === 'erledigt'
  const project = showProject ? projects.find((p) => p.id === t.projectId) : undefined
  return (
    <div className={`card row${done ? ' done' : ''}`}>
      <button className={`check${done ? ' on' : ''}`} onClick={() => toggleTask(t.id)} aria-label={done ? 'Als offen markieren' : 'Als erledigt markieren'}>
        {done && <Check size={16} strokeWidth={3} />}
      </button>
      <button className="row-main" onClick={() => openTask(t)}>
        <div className="task-body">
          <h4>{t.title}</h4>
          <p>{done ? 'Erledigt' : dueText(t.due)}{project ? ` · ${project.title}` : ''}</p>
        </div>
        <AssigneeChip task={t} />
        {!done && <StatusPill task={t} />}
      </button>
    </div>
  )
}

function Group({ title, tasks, showProject }: { title: string; tasks: Task[]; showProject?: boolean }) {
  if (!tasks.length) return null
  return (
    <>
      <h2 className="section-title small">{title} ({tasks.length})</h2>
      <div className="task-list">{tasks.map((t) => <TaskRow key={t.id} t={t} showProject={showProject} />)}</div>
    </>
  )
}

function groupOpen(tasks: Task[]) {
  const open = tasks.filter((t) => t.status !== 'erledigt').sort(byUrgency)
  return {
    overdue: open.filter((t) => t.due && daysUntil(t.due) < 0),
    week: open.filter((t) => t.due && daysUntil(t.due) >= 0 && daysUntil(t.due) <= 7),
    later: open.filter((t) => t.due && daysUntil(t.due) > 7),
    noDue: open.filter((t) => !t.due),
  }
}

function EmptyHint({ text, onAdd }: { text: string; onAdd: () => void }) {
  return (
    <button className="card add-card" onClick={onAdd}>
      <span className="task-icon tone-green"><Plus size={24} /></span>
      <div className="task-body"><h4>Aufgabe hinzufügen</h4><p>{text}</p></div>
    </button>
  )
}

export function ProjectScreen() {
  const { id } = useParams()
  const { projects, tasks } = useStore()
  const { openTask, openProject } = useSheets()
  const navigate = useNavigate()
  const p = projects.find((x) => x.id === id)
  if (!p) return <Page title="Projekt"><p className="muted">Dieses Projekt gibt es nicht mehr.</p></Page>

  const pt = tasks.filter((t) => t.projectId === p.id)
  const done = pt.filter((t) => t.status === 'erledigt')
  const g = groupOpen(pt)
  const days = p.date ? daysUntil(p.date) : undefined

  return (
    <Page title={p.title} action={
      <button className="icon-btn head-action" onClick={() => openProject(p)} aria-label="Projekt bearbeiten"><Pencil size={20} /></button>
    }>
      <div className="card pad project-hero">
        <ProjectArt project={p} />
        <div className="project-body">
          <p className="muted">{LIFE_EVENTS[p.type].label}{p.date ? ` · ${formatDate(p.date, { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}</p>
          {days !== undefined && <p><strong>{days > 0 ? `Noch ${days} Tage` : days === 0 ? 'Heute ist der Tag!' : `Vor ${-days} Tagen`}</strong></p>}
          <p className="muted">{done.length} von {pt.length} erledigt</p>
          <Bar value={pt.length ? (done.length / pt.length) * 100 : 0} />
        </div>
      </div>

      <button className="card ai-cta" onClick={() => navigate(`/ki-plan/${p.id}`)}>
        <Sparkles size={26} />
        <div><strong>Mit KI personalisieren</strong><span>Beschreibe deine Situation, Livo ergänzt passende Aufgaben.</span></div>
        <ChevronRight size={20} />
      </button>
      <ProjectFinanceCard project={p} />
      {cloudEnabled && <ProjectPeople project={p} />}
      <button className="btn block" onClick={() => openTask(undefined, { projectId: p.id })}><Plus size={18} /> Aufgabe selbst hinzufügen</button>

      {pt.length === 0 && <div className="spacer"><EmptyHint text="Lege deine erste Aufgabe für dieses Projekt an." onAdd={() => openTask(undefined, { projectId: p.id })} /></div>}
      <Group title="Überfällig" tasks={g.overdue} />
      <Group title="Nächste 7 Tage" tasks={g.week} />
      <Group title="Später" tasks={g.later} />
      <Group title="Ohne Frist" tasks={g.noDue} />
      <Group title="Erledigt" tasks={done} />
    </Page>
  )
}

export function PlanScreen() {
  const { tasks } = useStore()
  const { openTask } = useSheets()
  const [tab, setTab] = useState<'offen' | 'erledigt'>('offen')
  const g = groupOpen(tasks)
  const done = tasks.filter((t) => t.status === 'erledigt')
  const openCount = tasks.length - done.length

  return (
    <Page title="Plan">
      <div className="seg">
        <button className={tab === 'offen' ? 'on' : ''} onClick={() => setTab('offen')}>Offen ({openCount})</button>
        <button className={tab === 'erledigt' ? 'on' : ''} onClick={() => setTab('erledigt')}>Erledigt ({done.length})</button>
      </div>
      {tab === 'offen' ? (
        <>
          {openCount === 0 && <EmptyHint text={tasks.length ? 'Alles erledigt – stark!' : 'Noch keine Aufgaben angelegt.'} onAdd={() => openTask()} />}
          <Group title="Überfällig" tasks={g.overdue} showProject />
          <Group title="Nächste 7 Tage" tasks={g.week} showProject />
          <Group title="Später" tasks={g.later} showProject />
          <Group title="Ohne Frist" tasks={g.noDue} showProject />
        </>
      ) : (
        done.length ? <div className="task-list">{done.map((t) => <TaskRow key={t.id} t={t} showProject />)}</div>
          : <p className="muted">Noch nichts erledigt.</p>
      )}
    </Page>
  )
}

export function CalendarScreen() {
  const { tasks, projects } = useStore()
  const { openTask } = useSheets()
  const items: { day: string; task?: Task; project?: Project }[] = [
    ...tasks.filter((t) => t.due && t.status !== 'erledigt').map((t) => ({ day: t.due!, task: t })),
    ...projects.filter((p) => p.date).map((p) => ({ day: p.date!, project: p })),
  ].sort((a, b) => a.day.localeCompare(b.day))
  const byDay = new Map<string, typeof items>()
  items.forEach((i) => byDay.set(i.day, [...(byDay.get(i.day) ?? []), i]))

  return (
    <Page title="Kalender">
      {byDay.size === 0 && <EmptyHint text="Aufgaben mit Frist erscheinen hier." onAdd={() => openTask()} />}
      {[...byDay].map(([day, list]) => (
        <div key={day}>
          <h2 className={`section-title small${daysUntil(day) < 0 ? ' overdue' : ''}`}>
            {formatDate(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </h2>
          <div className="task-list">
            {list.map((i) => i.task
              ? <TaskRow key={i.task.id} t={i.task} showProject />
              : <div key={i.project!.id} className="card row milestone">{LIFE_EVENTS[i.project!.type].emoji} <strong>{i.project!.title}</strong> · Stichtag</div>)}
          </div>
        </div>
      ))}
    </Page>
  )
}


export function ProfileScreen() {
  const { profile, saveProfile, tasks, projects, resetAll } = useStore()
  const [edit, setEdit] = useState(false)
  const [draft, setDraft] = useState<Omit<Profile, 'createdAt'>>({ name: profile?.name ?? '', city: profile?.city, photo: profile?.photo })
  const [error, setError] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [saved, setSaved] = useState(false)
  const done = tasks.filter((t) => t.status === 'erledigt').length

  if (edit) return (
    <Page title="Profil bearbeiten">
      <form className="card pad" onSubmit={(e) => {
        e.preventDefault()
        if (!draft.name.trim()) { setError('Bitte gib deinen Namen ein.'); return }
        saveProfile({ ...draft, name: draft.name.trim(), city: draft.city?.trim() || undefined })
        setEdit(false); setSaved(true)
      }}>
        <ProfileFields value={draft} onChange={(v) => { setDraft(v); setError('') }} />
        {error && <p className="form-error">{error}</p>}
        <button className="btn block" type="submit">Speichern</button>
        <button type="button" className="link-btn center" onClick={() => setEdit(false)}>Abbrechen</button>
      </form>
    </Page>
  )

  return (
    <Page title="Profil">
      <div className="card pad profile">
        <Avatar profile={profile} size={72} />
        <div className="grow">
          <h3>{profile?.name}</h3>
          <p className="muted">{profile?.city || 'Kein Wohnort angegeben'}</p>
        </div>
        <button className="icon-btn" onClick={() => { setDraft({ name: profile?.name ?? '', city: profile?.city, photo: profile?.photo }); setEdit(true); setSaved(false) }} aria-label="Profil bearbeiten"><Pencil size={20} /></button>
      </div>
      {saved && <p className="saved-note"><Check size={16} /> Profil gespeichert</p>}

      <div className="stats">
        <div className="card stat"><strong>{projects.length}</strong><span>Projekte</span></div>
        <div className="card stat"><strong>{tasks.length - done}</strong><span>Offen</span></div>
        <div className="card stat"><strong>{done}</strong><span>Erledigt</span></div>
      </div>

      <ReminderSettings />
      <ThemeSettings />

      {cloudEnabled ? <AccountCard /> : (
        <div className="card pad">
          <h3>Deine Daten</h3>
          <p className="muted">Alles wird derzeit nur auf diesem Gerät gespeichert. Wenn du die App oder die Website-Daten in Safari löschst, sind sie weg.</p>
          {!confirmReset ? (
            <button className="btn-danger-link" onClick={() => setConfirmReset(true)}>Alle Daten löschen und neu starten</button>
          ) : (
            <div className="confirm">
              <p>Profil, {projects.length} Projekte und {tasks.length} Aufgaben endgültig löschen?</p>
              <div className="confirm-row">
                <button className="btn ghost" onClick={() => setConfirmReset(false)}>Abbrechen</button>
                <button className="btn danger" onClick={resetAll}>Alles löschen</button>
              </div>
            </div>
          )}
        </div>
      )}
      <p className="version-note">Livo · Version vom {new Date(__BUILD_ID__).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })} Uhr</p>
    </Page>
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
function AccountCard() {
  const { session, status, lastSync, lastError, syncNow, signOut, deleteAccount } = useCloud()
  const [busy, setBusy] = useState<'' | 'out' | 'delete'>('')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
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

function ThemeSettings() {
  const [mode, setMode] = useState<ThemeMode>(loadTheme)
  const pick = (m: ThemeMode) => { setMode(m); saveTheme(m) }
  return (
    <div className="card pad reminders">
      <h3>Darstellung</h3>
      <div className="seg theme-seg">
        <button className={mode === 'auto' ? 'on' : ''} onClick={() => pick('auto')}>Automatisch</button>
        <button className={mode === 'light' ? 'on' : ''} onClick={() => pick('light')}>☀️ Hell</button>
        <button className={mode === 'dark' ? 'on' : ''} onClick={() => pick('dark')}>🌙 Dunkel</button>
      </div>
      <p className="muted small">„Automatisch“ folgt der Einstellung deines iPhones – abends dunkel, wenn du das dort so eingestellt hast.</p>
    </div>
  )
}
