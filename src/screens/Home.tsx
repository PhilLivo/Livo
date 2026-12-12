import { LogoMark } from '../components/Logo'
import { euro, geldRadar, readAntworten } from '../data/leistungen'
import { vorausFor } from '../data/voraus'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Coins, Baby, Briefcase, ChevronRight, CalendarDays, FileText, Gem, Handshake, Home, FolderOpen, Users, FileSignature, Landmark, Plus, Sparkle, Wallet, Check, BookUser as Contact, Calculator, KeyRound, GraduationCap, Sunset, HeartHandshake, Flower2 } from 'lucide-react'
import { ReminderPrompt, usePushEnabled } from '../components/Reminders'
import { AssigneeChip } from '../components/People'
import { useCloud } from '../data/cloud'
import { useSheets } from '../components/Sheets'
import { Bar, StatusPill } from '../components/ui'
import { LIFE_EVENTS, useStore, type LifeEventType, type Project, type Task, type TaskKind } from '../data/store'
import { EventArt } from '../components/ProjectArt'
import { useComplete } from '../components/motion'
import { Page } from './Screens'
import { BackOnTrack } from '../components/BackOnTrack'
import { PullRefresh } from '../components/PullRefresh'
import { addDays, daysUntil, dueText, formatDate, todayISO } from '../data/templates'
import { Camera, Hourglass, LayoutGrid, Receipt, ScrollText, Search } from 'lucide-react'
import { BELEG_KEY, demnaechst, eur, loadList, monatlich, useAlltagVersion, VERTRAG_KEY, type Beleg, type Vertrag } from '../data/alltag'
import { setPendingDocs } from '../data/pendingDocs'
import { IdCard, PiggyBank } from 'lucide-react'
import { useWidgets, type WidgetId } from '../data/widgets'
import { WidgetGrid } from '../components/WidgetGrid'
import { AlltagHinweis, AlltagStart, AnsichtSeg } from '../components/AlltagParts'
import { useAnsicht, useWischen } from '../data/ansicht'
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
const TOOLS = [
  { to: '/dokumente', label: 'Scannen', icon: Camera },
  { to: '/briefe', label: 'Briefe', icon: FileSignature },
  { to: '/finanzen', label: 'Finanzen', icon: Wallet },
  { to: '/rechner', label: 'Rechner', icon: Calculator },
  { to: '/kontakte', label: 'Kontakte', icon: Contact },
  { to: '/familie', label: 'Familie', icon: Users },
  { to: '/vertraege', label: 'Verträge', icon: ScrollText },
  { to: '/suche', label: 'Suche', icon: Search },
]

/** Fortschritt im Papierkram-Assistenten (Adresse oder Name) */
function papierkram(): { art: 'adresse' | 'name'; done: number; total: number } {
  for (const art of ['adresse', 'name'] as const) {
    try {
      const st = JSON.parse(localStorage.getItem(`livo-mitteilen-${art}`) ?? 'null')
      if (st?.neu?.trim() && st.picked?.length) return { art, done: st.done.filter((id: string) => st.picked.includes(id)).length, total: st.picked.length }
    } catch { /* egal */ }
  }
  return { art: 'adresse', done: 0, total: 0 }
}

/** kurze Zeitangabe für große Zahlen: „5 Tage“, „3 Wochen“, „4 Monate“ */
function kurz(iso: string) {
  const n = daysUntil(iso)
  if (n <= 0) return { n: 'Jetzt', u: '' }
  if (n < 14) return { n: String(n), u: n === 1 ? 'Tag' : 'Tage' }
  if (n < 60) return { n: String(Math.round(n / 7)), u: 'Wochen' }
  return { n: String(Math.round(n / 30.4)), u: 'Monate' }
}

/** Großer Knopf „Fotografieren“: öffnet direkt Kamera bzw. Fotos, die Seite „Fotografieren“ wertet aus */
function ScanKarte() {
  const navigate = useNavigate()
  return (
    <label className="scan-karte" aria-label="Fotografieren">
      <span className="scan-cam"><Camera size={30} /></span>
      <span className="scan-txt"><b>Fotografieren</b><small>Brief, Vertrag oder Ausweis – Livoja erkennt selbst, was es ist.</small></span>
      <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (f) { setPendingDocs([f]); navigate('/scannen') }
      }} />
    </label>
  )
}

/** Wann? „heute“, „morgen“, „Mi“, „18. Dez.“ */
function wann(iso: string) {
  const t = daysUntil(iso)
  if (t < 0) return 'überfällig'
  if (t === 0) return 'heute'
  if (t === 1) return 'morgen'
  if (t < 7) return formatDate(iso, { weekday: 'short' }).replace('.', '')
  return formatDate(iso, t > 300 ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' })
}

/** Kachel „Bald fällig“: alle Fristen an einem Ort – Aufgaben, Alltag, Verträge, Ausweise */
function BaldFaellig({ tasks }: { tasks: Task[] }) {
  const navigate = useNavigate()
  const offen = tasks.filter((t) => t.status !== 'erledigt' && t.due)
  type Eintrag = { key: string; date: string; task?: Task; title?: string; to?: string; icon?: ReactNode }
  const liste: Eintrag[] = [
    ...offen.map((t) => ({ key: t.id, date: t.due!, task: t })),
    ...demnaechst().map((d) => ({
      key: d.key, date: d.date, title: d.title, to: d.to,
      icon: d.to === '/ausweise' ? <IdCard size={15} /> : d.to === '/vertraege' ? <ScrollText size={15} /> : <Hourglass size={15} />,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const zeigen = liste.slice(0, 4)
  return (
    <div className="wg wg-wide wg-list wg-fristen">
      <small className="wg-label">Bald fällig{liste.length > 0 && <Link to="/plan">Alle {liste.length}</Link>}</small>
      {zeigen.length === 0 && <p className="wg-leer">Keine Fristen in Sicht. Fotografier einen Brief oder Vertrag – Livoja findet die Fristen für dich.</p>}
      {zeigen.map((e) => e.task
        ? <WidgetTask key={e.key} t={e.task} />
        : (
          <div key={e.key} className="wg-row">
            <span className="wg-row-ico">{e.icon}</span>
            <button className="wg-row-txt" onClick={() => navigate(e.to!)}>{e.title}</button>
            <small className={daysUntil(e.date) < 0 ? 'late' : daysUntil(e.date) <= 7 ? 'bald' : ''}>{wann(e.date)}</small>
          </div>
        ))}
    </div>
  )
}

/** Kopf der Startseite: Datum, Begrüßung, Profilbild */
function Kopf({ name }: { name: string }) {
  return (
    <div className="wg-top">
      <div>
        <span className="sf-eyebrow wg-date">{new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        <h1 className="wg-hello">{greeting()}{name ? `, ${name}` : ''}</h1>
      </div>
      <span className="wg-top-logo"><LogoMark size={28} nurWeg /></span>
    </div>
  )
}

/** Ein Satz, wie es im Alltag steht */
function AlltagSatz() {
  const heute = todayISO()
  const termine = demnaechst()
  const spaet = termine.filter((t) => t.date < heute || (t.aufgabe && t.aufgabe.due < heute)).length
  const naechst = termine.find((t) => t.date >= heute && !(t.aufgabe && t.aufgabe.due < heute))
  const tage = naechst ? daysUntil(naechst.date) : 0
  return <>
    {spaet ? <><b>{spaet} {spaet === 1 ? 'Sache ist' : 'Sachen sind'} überfällig</b>.</> : <>Im Alltag ist <b>nichts überfällig</b>.</>}
    {naechst && <> Als Nächstes: {naechst.title} {tage === 0 ? 'heute' : tage === 1 ? 'morgen' : `in ${tage} Tagen`}.</>}
  </>
}

/** Startseite „Widgets“: Kachel-Raster mit großen Zahlen, die wichtigste Aufgabe oben */
function SanftHome() {
  const { profile, projects, tasks, documents, expenses } = useStore()
  const { openProject } = useSheets()
  const navigate = useNavigate()
  const [widgets, saveWidgets] = useWidgets()
  const [bearbeiten, setBearbeiten] = useState(false)
  const [alleTools, setAlleTools] = useState(false)
  const [tippGesehen, setTippGesehen] = useState(() => { try { return !!localStorage.getItem('livo-kachel-tipp') } catch { return true } })
  const startBearbeiten = (b: boolean) => { setBearbeiten(b); if (b && !tippGesehen) { setTippGesehen(true); try { localStorage.setItem('livo-kachel-tipp', '1') } catch { /* egal */ } } }
  useAlltagVersion() // vor jedem frühen return, sonst stürzt die Seite beim ersten Projekt ab
  const free = AREAS.filter(({ type }) => type !== 'sonstiges' && !projects.some((p) => p.type === type)).slice(0, 3)
  const firstName = profile?.name.split(' ')[0] ?? ''
  const firstOpen = useFirstSteps().open
  const [gewaehlt, setAnsicht] = useAnsicht()
  // Ohne Lebensprojekt gibt es nur den Alltag – kein Umschalter nötig
  const ansicht = projects.length ? gewaehlt : 'alltag'
  const wischen = useWischen()

  if (ansicht === 'alltag') return (
    <div className="screen sf-home wg-home" {...wischen}>
      <PullRefresh />
      <Kopf name={firstName} />
      <p className="wg-sum"><AlltagSatz /></p>
      <ScanKarte />
      {projects.length > 0 && <AnsichtSeg v={ansicht} set={setAnsicht} />}
      <AlltagStart />
      {!projects.length && (
        <section className="sf-card hs-gross">
          <b>Steht etwas Großes an?</b>
          <span>Umzug, Hochzeit, Baby … Livoja macht dir einen Plan mit allen Schritten.</span>
          <div className="sf-chips">
            {free.map(({ type }) => <button key={type} onClick={() => openProject(undefined, type)}><Plus size={14} /> {LIFE_EVENTS[type].label}</button>)}
            <button onClick={() => openProject(undefined)}><Plus size={14} /> Weitere</button>
          </div>
        </section>
      )}
      {!projects.length && <FirstSteps />}
    </div>
  )

  const today = todayISO()
  const open = tasks.filter((t) => t.status !== 'erledigt').sort(byUrgency)
  const focus = open.find((t) => t.due && t.due <= today) ?? open[0]
  const next = open.filter((t) => t !== focus).slice(0, 3)
  const done = tasks.filter((t) => t.status === 'erledigt').length

  const countdown = projects.filter((p) => (projectDays(p) ?? -1) >= 0).sort((x, y) => x.date!.localeCompare(y.date!))[0]
  const cp = countdown ?? focusProject(projects, tasks) ?? projects[0]
  const cpTasks = tasks.filter((t) => t.projectId === cp.id)
  const cpDone = cpTasks.filter((t) => t.status === 'erledigt').length
  const cpOpen = cpTasks.length - cpDone
  const faellig = open.filter((t) => t.due && t.due <= today).length
  const tage = countdown ? projectDays(countdown) : undefined
  const projektSatz = <>
    {faellig ? <><b>{faellig} {faellig === 1 ? 'Aufgabe ist' : 'Aufgaben sind'}</b> heute fällig.</> : <>Heute ist <b>nichts fällig</b>.</>}
    {countdown && tage !== undefined && tage > 0 && <> Noch <b>{tage} {tage === 1 ? 'Tag' : 'Tage'}</b> bis „{countdown.title}“.</>}
  </>

  const { a, stored } = readAntworten(projects)
  const radar = geldRadar(a)
  const frist = projects.filter((p) => !p.ownerId)
    .flatMap((p) => vorausFor(p, tasks).filter((v) => !v.planned && v.date >= today).map((v) => ({ v, p })))
    .sort((x, y) => x.v.date.localeCompare(y.v.date))[0]

  const spent = expenses.reduce((n, e) => n + e.amount, 0)
  const budget = projects.reduce((n, p) => n + (p.budget ?? 0), 0)
  const paper = papierkram()
  const alleVertraege = loadList<Vertrag>(VERTRAG_KEY)
  const vertraege = alleVertraege.filter((v) => !v.gekuendigt)
  // Gespart: was gekündigte Verträge im Jahr gekostet hätten
  const gespart = Math.round(alleVertraege.filter((v) => v.gekuendigt).reduce((n, v) => n + monatlich(v) * 12, 0))
  const jahr = String(new Date().getFullYear())
  const belege = loadList<Beleg>(BELEG_KEY).filter((b) => b.datum.startsWith(jahr))

  const tiles: Record<WidgetId, ReactNode> = {
    fristen: <BaldFaellig tasks={tasks} />,
    aufgabe: focus ? <WidgetFocus key={focus.id} t={focus} /> : (
      <div className="wg wg-wide wg-focus">
        <small className="wg-label">Alles erledigt</small>
        <b className="wg-title">Stark – nichts mehr offen!</b>
        <div className="wg-actions"><button className="wg-btn" onClick={() => openProject()}><Plus size={16} /> Neues Projekt</button></div>
      </div>
    ),
    kennzahlen: (
      <div className="wg wg-wide wg-kz">
        <Link to={`/projekt/${cp.id}`}>
          <small>{LIFE_EVENTS[cp.type].label}</small>
          {countdown && (projectDays(countdown) ?? 0) > 0
            ? <><b>{projectDays(countdown)}<span>{projectDays(countdown) === 1 ? 'Tag' : 'Tage'}</span></b><em>{formatDate(countdown.date!, { day: 'numeric', month: 'long' })}</em></>
            : <><b>{cpOpen}<span>offen</span></b><em>{cpOpen === 1 ? 'Aufgabe' : 'Aufgaben'}</em></>}
        </Link>
        <Link to="/vertraege">
          {gespart > 0
            ? <><small><PiggyBank size={13} /> Gespart</small><b>{euro(Math.round(gespart / 100)).replace(/\s?€/, '')}<span>€</span></b><em>pro Jahr</em></>
            : vertraege.length
              ? <><small>Verträge</small><b>{euro(Math.round(vertraege.reduce((n, v) => n + monatlich(v), 0) / 100)).replace(/\s?€/, '')}<span>€</span></b><em>im Monat</em></>
              : <><small>Verträge</small><b className="kz-go">Eintragen<ChevronRight size={18} strokeWidth={2.4} /></b><em>und sparen</em></>}
        </Link>
        <Link to="/leistungen">
          <small>Geld-Radar</small>
          {radar.hits.length
            ? <><b>{euro(radar.sum).replace(/\s?€/, '')}<span>€</span></b><em>pro Jahr</em></>
            : <><b className="kz-go">{stored ? 'Ergänzen' : 'Prüfen'}<ChevronRight size={18} strokeWidth={2.4} /></b><em>{stored ? 'noch nichts gefunden' : 'in 2 Minuten'}</em></>}
        </Link>
      </div>
    ),
    countdown: (
      <Link to={`/projekt/${cp.id}`} className="wg">
        <small className="wg-label"><EventIcon type={cp.type} size={14} /> {LIFE_EVENTS[cp.type].label}</small>
        {countdown
          ? <><b className="wg-num">{projectDays(countdown) === 0 ? 'Heute' : projectDays(countdown)}</b><span className="wg-sub">{projectDays(countdown) === 0 ? 'ist der große Tag' : `${projectDays(countdown) === 1 ? 'Tag' : 'Tage'} · ${formatDate(countdown.date!, { day: 'numeric', month: 'short' })}`}</span></>
          : <><b className="wg-num">{cpOpen}</b><span className="wg-sub">{cpOpen === 1 ? 'Aufgabe offen' : 'Aufgaben offen'}</span></>}
      </Link>
    ),
    geld: (
      <Link to="/leistungen" className="wg">
        <small className="wg-label"><Coins size={14} /> Geld-Radar</small>
        {radar.hits.length
          ? <><b className="wg-num sm">{euro(radar.sum)}</b><span className="wg-sub">im Jahr für dich</span></>
          : <><b className="wg-txt">{stored ? 'Noch nichts gefunden' : 'Steht dir Geld zu?'}</b><span className="wg-go">{stored ? 'Antworten ergänzen' : 'In 2 Min. prüfen'}<ChevronRight size={15} /></span></>}
      </Link>
    ),
    naechstes: next.length > 0 && (
      <div className="wg wg-wide wg-list">
        <small className="wg-label">Als Nächstes<Link to="/plan">Alle {open.length}</Link></small>
        {next.map((t) => <WidgetTask key={t.id} t={t} />)}
      </div>
    ),
    geschafft: (
      <Link to="/plan" className="wg">
        <small className="wg-label"><Check size={14} /> Geschafft</small>
        {done === 0
          ? <><b className="wg-txt">Los geht’s!</b><span className="wg-sub">{tasks.length} {tasks.length === 1 ? 'Schritt' : 'Schritte'} – du schaffst das</span></>
          : <><b className="wg-num">{done}<span className="wg-of">/{tasks.length}</span></b>
            <span className="wg-bar"><i style={{ width: `${tasks.length ? (done / tasks.length) * 100 : 0}%` }} /></span></>}
      </Link>
    ),
    frist: frist && (
      <Link to={`/projekt/${frist.p.id}`} className="wg">
        <small className="wg-label"><Hourglass size={14} /> Nächste Frist</small>
        <b className="wg-num">{kurz(frist.v.date).n}<span className="wg-of"> {kurz(frist.v.date).u}</span></b>
        <span className="wg-sub clamp">{frist.v.title}</span>
      </Link>
    ),
    projekte: (
      <div className="wg wg-wide wg-projects">
        <div className="wg-chips">
          {projects.map((p) => {
            const d = projectDays(p)
            return (
              <Link key={p.id} to={`/projekt/${p.id}`} className="wg-chip">
                <EventIcon type={p.type} size={15} /><span>{p.title}</span>{d !== undefined && d > 0 && <small>{d} T.</small>}
              </Link>
            )
          })}
          <button className="wg-chip add" onClick={() => openProject()} aria-label="Neues Lebensprojekt"><Plus size={15} /><span>Neu</span></button>
        </div>
        <div className="wg-tools">
          {(alleTools ? TOOLS : TOOLS.slice(0, 3)).map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to}><span className="sf-ico sm"><Icon size={16} /></span>{label}</Link>
          ))}
          {!alleTools && <button onClick={() => setAlleTools(true)}><span className="sf-ico sm"><LayoutGrid size={16} /></span>Mehr</button>}
        </div>
      </div>
    ),
    werkzeuge: null, // steckt jetzt in der Projekte-Karte
    dokumente: (
      <Link to="/dokumente" className="wg">
        <small className="wg-label"><FolderOpen size={14} /> Dokumente</small>
        <b className="wg-num">{documents.length}</b>
        <span className="wg-sub">gespeichert</span>
      </Link>
    ),
    ausgaben: (
      <Link to="/finanzen" className="wg">
        <small className="wg-label"><Wallet size={14} /> Ausgaben</small>
        <b className="wg-num sm">{euro(Math.round(spent / 100))}</b>
        <span className="wg-sub">{budget ? `von ${euro(Math.round(budget / 100))} Budget` : 'bisher ausgegeben'}</span>
      </Link>
    ),
    alltag: null,
    vertraege: (
      <Link to="/vertraege" className="wg">
        <small className="wg-label"><ScrollText size={14} /> Verträge</small>
        {vertraege.length
          ? <><b className="wg-num sm">{eur(Math.round(vertraege.reduce((n, v) => n + monatlich(v), 0)))}</b><span className="wg-sub">im Monat · {vertraege.length} {vertraege.length === 1 ? 'Vertrag' : 'Verträge'}</span></>
          : <><b className="wg-txt">Fristen im Blick</b><span className="wg-sub">Verträge eintragen</span></>}
      </Link>
    ),
    steuer: (
      <Link to="/steuer" className="wg">
        <small className="wg-label"><Receipt size={14} /> Steuer {jahr}</small>
        {belege.length
          ? <><b className="wg-num sm">{eur(belege.reduce((n, b) => n + b.betrag, 0))}</b><span className="wg-sub">{belege.length} {belege.length === 1 ? 'Beleg' : 'Belege'} gesammelt</span></>
          : <><b className="wg-txt">Belege sammeln</b><span className="wg-sub">Foto machen, fertig</span></>}
      </Link>
    ),
    papierkram: (
      <Link to={`/mitteilen/${paper.art}`} className="wg">
        <small className="wg-label"><FileSignature size={14} /> Papierkram</small>
        {paper.total
          ? <><b className="wg-num">{paper.done}<span className="wg-of">/{paper.total}</span></b><span className="wg-sub">Stellen informiert</span></>
          : <><b className="wg-num sm">Adresse</b><span className="wg-sub">überall ändern</span></>}
      </Link>
    ),
  }

  return (
    <div className="screen sf-home wg-home" {...(bearbeiten ? {} : wischen)}>
      {!bearbeiten && <PullRefresh />}
      <Kopf name={firstName} />
      <p className="wg-sum">{projektSatz}</p>
      <ScanKarte />
      <AnsichtSeg v={ansicht} set={(v) => { setBearbeiten(false); setAnsicht(v) }} />
      <AlltagHinweis />
      <BackOnTrack />

      <WidgetGrid ids={widgets} tiles={tiles} save={saveWidgets} edit={bearbeiten} setEdit={startBearbeiten} />

      <FirstSteps />

      {!bearbeiten && <button className="wg-edit" onClick={() => { startBearbeiten(true); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Kacheln anpassen</button>}
      {!bearbeiten && !tippGesehen && <p className="wg-edit-tipp">Tipp: Kachel lange drücken</p>}

      {!firstOpen && <ReminderPrompt onOpen={() => navigate('/einstellungen/erinnerungen')} />}
    </div>
  )
}

/** Dunkle Kachel oben: die wichtigste Aufgabe mit passendem Hauptknopf */
function WidgetFocus({ t }: { t: Task }) {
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
    <div className={`wg wg-wide wg-focus${on ? ' leaving' : ''}`}>
      <small className="wg-label">{t.due ? (dueText(t.due).charAt(0).toUpperCase() + dueText(t.due).slice(1)) : 'Ohne Frist'}</small>
      <button className="wg-check g-check" onClick={() => complete(t)} aria-label="Als erledigt markieren">{on && <Check size={14} strokeWidth={3} />}</button>
      <button className="wg-focus-txt" onClick={() => openTask(t)}>
        <b className="wg-title">{t.title}</b>
        {note && <span>{note}</span>}
      </button>
      <div className="wg-actions">
        {letter
          ? <button className="wg-btn" onClick={() => navigate(`/briefe/${letter.id}`)}><FileSignature size={16} /> Brief schreiben</button>
          : <button className="wg-btn" onClick={() => complete(t)}><Check size={16} strokeWidth={2.6} /> Erledigt</button>}
        {urgent
          ? <button className="wg-btn ghost" onClick={later}>Später</button>
          : <button className="wg-btn ghost" onClick={() => openTask(t)}>Details</button>}
      </div>
    </div>
  )
}

/** Zeile in der Kachel „Als Nächstes“ */
function WidgetTask({ t }: { t: Task }) {
  const { complete, leaving } = useComplete()
  const { openTask } = useSheets()
  const on = leaving === t.id
  const late = !!t.due && t.due < todayISO()
  const when = !t.due ? '' : late ? 'überfällig' : daysUntil(t.due) < 7 ? formatDate(t.due, { weekday: 'short' }).replace('.', '') : formatDate(t.due, { day: 'numeric', month: 'short' })
  return (
    <div className={`wg-row${on ? ' leaving' : ''}`}>
      <button className={`g-check${on ? ' on' : ''}`} onClick={() => complete(t)} aria-label="Als erledigt markieren">{on && <Check size={13} strokeWidth={3} />}</button>
      <button className="wg-row-txt" onClick={() => openTask(t)}>{t.title}</button>
      {when && <small className={late ? 'late' : ''}>{when}</small>}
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
    { done: projects.length > 0, title: 'Lebensprojekt anlegen', sub: 'Livoja erstellt dir den passenden Plan.', go: () => openProject() },
    { done: tasks.some((t) => t.status === 'erledigt'), title: 'Erste Aufgabe abhaken', sub: 'Tippe auf das Kästchen oder wische nach rechts.', go: () => navigate('/plan') },
    { done: documents.length > 0, title: 'Einen Brief erklären lassen', sub: 'Foto machen – Livoja erklärt ihn und findet Fristen.', go: () => navigate('/dokumente') },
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
        {steps.filter((x) => !x.done).map((x) => (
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






