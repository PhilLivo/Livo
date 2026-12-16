import { LogoMark } from '../components/Logo'
import { euro, geldRadar, readAntworten } from '../data/leistungen'
import { vorausFor } from '../data/voraus'
import { Fragment, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Coins, Baby, Briefcase, ChevronRight, CalendarDays, FileText, Gem, Handshake, Home, FolderOpen, Users, FileSignature, Landmark, Plus, Sparkle, Wallet, Check, KeyRound, GraduationCap, Sunset, HeartHandshake, Flower2 } from 'lucide-react'
import { ReminderPrompt, usePushEnabled } from '../components/Reminders'
import { AssigneeChip } from '../components/People'
import { useCloud } from '../data/cloud'
import { useSheets } from '../components/Sheets'
import { Bar, StatusPill } from '../components/ui'
import { LIFE_EVENTS, useStore, type LifeEventType, type Project, type SavedDocument, type Task, type TaskKind } from '../data/store'
import { EventArt } from '../components/ProjectArt'
import { useComplete } from '../components/motion'
import { Page } from './Screens'
import { BackOnTrack } from '../components/BackOnTrack'
import { PullRefresh } from '../components/PullRefresh'
import { addDays, daysUntil, dueText, formatDate, todayISO } from '../data/templates'
import { Hourglass, Receipt, ScrollText, Mail, IdCard, ListChecks } from 'lucide-react'
import { aufgabeErledigen, AUFGABE_KEY, BELEG_KEY, demnaechst, eur, loadList, monatlich, saveList, useAlltagVersion, verstehe, VERTRAG_KEY, type AlltagAufgabe, type Beleg, type Vertrag } from '../data/alltag'
import { PiggyBank, Camera, Bell, X, Clock, Repeat } from 'lucide-react'
import { useWidgets, type WidgetId } from '../data/widgets'
import { WidgetGrid } from '../components/WidgetGrid'
import { showToast } from '../components/Toast'
import { letterForTask } from '../data/letters'
import { EventIcon } from '../components/Icons'
import { FortschrittErfolg, FortschrittKachel } from '../components/Fortschritt'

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

/** Wann? „heute“, „morgen“, „Mi“, „18. Dez.“ */
function wann(iso: string) {
  const t = daysUntil(iso)
  if (t < 0) return 'überfällig'
  if (t === 0) return 'heute'
  if (t === 1) return 'morgen'
  if (t < 7) return formatDate(iso, { weekday: 'short' }).replace('.', '')
  return formatDate(iso, t > 300 ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' })
}

/** Aus welchem Brief kommt eine Frist? (steht als „Aus: …“ in der Notiz) */
function briefZu(note: string | undefined, docs: SavedDocument[]) {
  const titel = note?.match(/Aus(?: dem Brief)?: (.+)$/)?.[1]?.trim()
  return titel ? docs.find((d) => d.titel === titel) : undefined
}

/** „aus dem Brief von Familienkasse · 3. Dez.“ */
const herkunft = (b: SavedDocument) =>
  `aus dem Brief${b.absender ? ` von ${b.absender}` : ''} · ${formatDate((b.briefdatum || b.createdAt).slice(0, 10), { day: 'numeric', month: 'short' })}`

/** Art eines Eintrags – jede Art hat überall ihre eigene Farbe (Brief blau, Vertrag grün, …) */
type Art = 'brief' | 'vertrag' | 'ausweis' | 'alltag' | 'projekt'
const ART_ICON: Record<Art, typeof FileText> = { brief: Mail, vertrag: FileSignature, ausweis: IdCard, alltag: Home, projekt: ListChecks }
function ArtIcon({ art }: { art: Art }) {
  const I = ART_ICON[art]
  return <span className={`zs-ico art-${art}`} aria-hidden="true"><I size={17} /></span>
}

/** Wochenleiste: die nächsten 7 Tage, Punkt in der Farbe dessen, was an dem Tag dran ist */
function Woche({ tage, tag, waehle }: { tage: Map<string, Art>; tag: string; waehle: (iso: string) => void }) {
  const heute = todayISO()
  return (
    <div className="zs-woche" role="tablist" aria-label="Die nächsten 7 Tage – tippe auf einen Tag">
      {Array.from({ length: 7 }, (_, n) => {
        const iso = addDays(heute, n)
        const d = new Date(`${iso}T12:00:00`)
        const art = tage.get(iso)
        return (
          <button key={iso} type="button" role="tab" aria-selected={iso === tag} className={`${iso === tag ? 'on' : ''}${n === 0 && iso !== tag ? ' heute' : ''}`}
            onClick={() => waehle(iso)} aria-label={d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}>
            <small>{d.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')}</small>
            <b>{d.getDate()}</b>
            <i className={art ? `dot art-${art}` : ''} />
          </button>
        )
      })}
    </div>
  )
}

/** Startseite als Zeitstrahl: Heute · Diese Woche · Später – jede Frist mit ihrer Herkunft */
function Zeitstrahl({ tasks }: { tasks: Task[] }) {
  const { projects, documents } = useStore()
  const { openTask } = useSheets()
  const { complete, leaving } = useComplete()
  const navigate = useNavigate()
  const heute = todayISO()
  const wocheBis = addDays(heute, 6)
  const [tag, setTag] = useState(heute) // in der Wochenleiste gewählter Tag
  type Eintrag = { key: string; date: string; ueber: boolean; title: string; sub: string; art: Art; brief?: SavedDocument; task?: Task; notiz?: AlltagAufgabe; go: () => void }
  const liste: Eintrag[] = [
    ...tasks.filter((t) => t.status !== 'erledigt' && t.due).map((t): Eintrag => {
      const brief = briefZu(t.note, documents)
      const p = projects.find((x) => x.id === t.projectId)
      return {
        key: t.id, date: t.due! < heute ? heute : t.due!, ueber: t.due! < heute, title: t.title, brief, task: t, art: brief ? 'brief' : 'projekt',
        sub: brief ? herkunft(brief) : (t.due! < heute ? 'überfällig' : p?.title ?? 'Aufgabe'),
        go: () => openTask(t),
      }
    }),
    ...demnaechst().map((d): Eintrag => {
      const titel = d.aufgabe?.note?.match(/Aus dem Brief: (.+)$/)?.[1]
      const brief = titel ? documents.find((x) => x.titel === titel) : undefined
      const art: Art = brief ? 'brief' : d.art === 'ausweis' || d.art === 'vertrag' ? d.art : 'alltag'
      return { key: d.key, date: d.date < heute ? heute : d.date, ueber: d.date < heute, title: d.title, sub: brief ? herkunft(brief) : d.sub ?? '', brief, art, notiz: d.aufgabe?.notiz ? d.aufgabe : undefined, go: () => navigate(d.to) }
    }),
  ].sort((a, b) => a.date.localeCompare(b.date))

  const heuteListe = liste.filter((e) => e.date <= heute)
  const held = heuteListe[0]
  const gruppen = [
    { name: 'Heute', list: heuteListe.slice(1) },
    { name: 'Diese Woche', list: liste.filter((e) => e.date > heute && e.date <= wocheBis) },
    { name: 'Später', list: liste.filter((e) => e.date > wocheBis).slice(0, 3) },
  ]
  const spaeter = liste.filter((e) => e.date > wocheBis).length
  // Leere „Diese Woche“/„Später“ weglassen – „Nichts geplant“ sagt nichts. „Heute“ bleibt (ohne Held: „Heute ist nichts dran“)
  const sichtbar = gruppen.filter((g) => (g.name === 'Heute' ? !held || g.list.length : g.list.length))
  const notizVor = sichtbar.find((g) => g.name !== 'Heute')?.name
  const tage = new Map<string, Art>()
  for (const e of liste) if (!tage.has(e.date)) tage.set(e.date, e.art)

  /** Eine Zeile im Zeitstrahl – Notizen mit Haken, alles andere als Knopf */
  const zeile = (e: Eintrag, jetzt: boolean) => e.notiz ? (
    <div key={e.key} className={`zs-item zs-notiz${jetzt ? ' jetzt' : ''}`}>
      <button className="zs-notiz-txt" onClick={e.go}>
        <ArtIcon art={e.art} />
        <span className="zs-txt"><b>{e.title}</b>{e.sub && <small>{e.ueber ? 'Von dir notiert · von gestern' : e.sub}</small>}</span>
      </button>
      {jetzt
        ? <button className="g-check" onClick={() => notizErledigt(e.notiz!)} aria-label="Als erledigt markieren" />
        : <span className={`zs-wann art-${e.art}`}>{wann(e.date)}</span>}
    </div>
  ) : (
    <button key={e.key} className={`zs-item${jetzt ? ' jetzt' : ''}`} onClick={e.go}>
      <ArtIcon art={e.art} />
      <span className="zs-txt"><b>{e.title}</b>{e.sub && <small>{e.sub}</small>}</span>
      <span className={`zs-wann art-${e.art}`}>{wann(e.date)}</span>
    </button>
  )

  // Anderer Tag gewählt: nur zeigen, was an diesem Tag dran ist
  if (tag !== heute) {
    const amTag = liste.filter((e) => e.date === tag)
    const name = tag === addDays(heute, 1) ? 'Morgen' : formatDate(tag, { weekday: 'long' })
    return (
      <div className="wg wg-wide wg-fristen zs">
        <Woche tage={tage} tag={tag} waehle={setTag} />
        <section className="zs-gruppe zs-tag">
          <p className="zs-titel">{name}, {formatDate(tag, { day: 'numeric', month: 'long' })}<button type="button" onClick={() => setTag(heute)}>Zurück zu heute</button></p>
          {amTag.length
            ? <div className="zs-liste">{amTag.map((e) => zeile(e, true))}</div>
            : <p className="zs-ruhig">An diesem Tag ist nichts dran. 🌿</p>}
        </section>
        <Notieren key={tag} fuer={tag} />
      </div>
    )
  }

  return (
    <div className="wg wg-wide wg-fristen zs">
      <Woche tage={tage} tag={tag} waehle={setTag} />
      {liste.length === 0 && <p className="wg-leer">Keine Fristen in Sicht. Fotografier einen Brief oder Vertrag – Livoja findet die Fristen für dich.</p>}
      {liste.length === 0 && <Notieren />}
      {held && (
        <div className={`zs-held${held.task && leaving === held.task.id ? ' leaving' : ''}`}>
          <small className="zs-held-label">{held.ueber ? 'Überfällig' : 'Heute dran'}</small>
          <button className="zs-item zs-held-main" onClick={held.go}>
            <ArtIcon art={held.art} />
            <span className="zs-txt"><b>{held.title}</b>{held.sub && <small>{held.sub}</small>}</span>
          </button>
          <div className="zs-held-btns">
            {held.brief
              ? <button className="zs-btn" onClick={() => navigate(`/dokumente/${held.brief!.id}`)}>Brief öffnen</button>
              : <button className="zs-btn" onClick={held.go}>Ansehen</button>}
            {held.task && <button className="zs-btn soft" onClick={() => complete(held.task!)}><Check size={15} strokeWidth={2.6} /> Erledigt</button>}
            {held.notiz && <button className="zs-btn soft" onClick={() => notizErledigt(held.notiz!)}><Check size={15} strokeWidth={2.6} /> Erledigt</button>}
          </div>
        </div>
      )}
      {liste.length > 0 && sichtbar.map((g) => (
        <Fragment key={g.name}>
        {g.name === notizVor && <Notieren />}
        <section className="zs-gruppe">
          <p className="zs-titel">{g.name === 'Heute' && held ? 'Auch heute' : g.name}{g.name === 'Später' && spaeter > 3 && <Link to="/plan">Alle {spaeter}</Link>}</p>
          {g.list.length === 0
            ? <p className="zs-ruhig">{g.name === 'Heute' ? 'Heute ist nichts dran. 🌿' : 'Nichts geplant.'}</p>
            : (
              <div className="zs-liste">{g.list.map((e) => zeile(e, g.name === 'Heute'))}</div>
            )}
        </section>
        </Fragment>
      ))}
      {liste.length > 0 && !notizVor && <Notieren />}
    </div>
  )
}

/** Notiz abhaken (mit Rückgängig) */
function notizErledigt(n: AlltagAufgabe) {
  const alt = loadList<AlltagAufgabe>(AUFGABE_KEY)
  saveList(AUFGABE_KEY, alt.map((a) => (a.id === n.id ? aufgabeErledigen(a) : a)))
  showToast('Erledigt ✓', { label: 'Rückgängig', run: () => saveList(AUFGABE_KEY, alt) })
}

/** Uhrzeit aus dem Satz: „um 14 Uhr“, „14:30“, „um 9.15“ */
function uhrAusText(text: string): string | undefined {
  const m = text.match(/(?:^|\s)(?:um\s+)?([01]?\d|2[0-3])(?:[:.]([0-5]\d))?\s*uhr\b/i) ?? text.match(/(?:^|\s)(?:um\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(?=\s|$)/)
  return m ? `${m[1].padStart(2, '0')}:${m[2] ?? '00'}` : undefined
}
const ohneUhr = (t: string) => t.replace(/(^|\s)(um\s+)?([01]?\d|2[0-3])([:.][0-5]\d)?\s*uhr\b/gi, ' ').replace(/(^|\s)(um\s+)?([01]?\d|2[0-3])[:.][0-5]\d(?=\s|$)/g, ' ').replace(/\s{2,}/g, ' ').trim()

/** Dezent im Zeitstrahl: „+ Notieren“ – ein Satz reicht. Datum und Uhrzeit per Knopf oder im Satz („bis Freitag“, „um 14 Uhr“) */
function Notieren({ fuer }: { fuer?: string }) {
  const [offen, setOffen] = useState(false)
  const [text, setText] = useState('')
  const [tag, setTag] = useState<string | null>(fuer ?? null) // selbst gewählt; sonst aus dem Satz oder heute
  const [uhr, setUhr] = useState<string | null>(null)
  const [wdh, setWdh] = useState<number | null>(null) // 0 = einmal, 1 = jeden Monat, 12 = jedes Jahr; null = aus dem Satz
  const heute = todayISO()
  const morgen = addDays(heute, 1)
  const roh = ohneUhr(text)
  const v = roh.trim().length >= 2 ? verstehe(roh, true) : null
  const due = tag ?? (v?.sicher ? v.due : heute)
  const zeit = uhr ?? uhrAusText(text) ?? ''
  const titel = v?.title ?? roh.trim()
  const alle = wdh ?? v?.alle ?? 0
  const wdhText = alle === 12 ? 'Jedes Jahr' : alle === 1 ? 'Jeden Monat' : alle ? (alle % 12 === 0 ? `Alle ${alle / 12} Jahre` : `Alle ${alle} Monate`) : ''
  const wannText = due === heute ? 'Heute' : due === morgen ? 'Morgen' : formatDate(due, { weekday: 'short', day: 'numeric', month: 'short' })
  const zu = () => { setText(''); setTag(fuer ?? null); setUhr(null); setWdh(null); setOffen(false) }
  const speichern = () => {
    if (titel.length < 2) return
    const neu: AlltagAufgabe = { id: crypto.randomUUID?.() ?? String(Date.now()), bereich: v?.bereich ?? 'wohnung', title: titel, due, notiz: true, ...(zeit ? { uhr: zeit } : {}), ...(alle ? { alle } : {}) }
    saveList(AUFGABE_KEY, [...loadList<AlltagAufgabe>(AUFGABE_KEY), neu])
    zu()
    showToast(zeit ? `Notiert – Erinnerung ${due === heute ? 'heute' : due === morgen ? 'morgen' : `am ${formatDate(due, { day: 'numeric', month: 'short' })}`} um ${zeit} Uhr` : due === heute ? 'Notiert – steht unter „Heute“' : `Notiert für ${wannText}`)
  }
  if (!offen) return <button className="zs-notieren" onClick={() => setOffen(true)}><Plus size={15} strokeWidth={2.4} /> Notieren</button>
  return (
    <form className="zs-notieren-form" onSubmit={(e) => { e.preventDefault(); speichern() }}>
      <div className="zs-notieren-feld">
        <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Was steht an?" enterKeyHint="done" autoComplete="off" aria-label="Notieren" />
        <button type="submit" className="zs-notieren-ok" disabled={titel.length < 2} aria-label="Speichern"><Check size={17} strokeWidth={2.8} /></button>
      </div>
      <div className="zs-notieren-wahl">
        <button type="button" className={due === heute ? 'on' : ''} onClick={() => setTag(heute)}>Heute</button>
        <button type="button" className={due === morgen ? 'on' : ''} onClick={() => setTag(morgen)}>Morgen</button>
        <label className={due !== heute && due !== morgen ? 'on' : ''}>
          <CalendarDays size={14} /> {due !== heute && due !== morgen ? wannText : 'Datum'}
          <input type="date" value={due} min={heute} onChange={(e) => e.target.value && setTag(e.target.value)} aria-label="Datum wählen" />
        </label>
        <label className={zeit ? 'on' : ''}>
          <Clock size={14} /> {zeit ? zeit : 'Uhrzeit'}
          <input type="time" value={zeit} onChange={(e) => setUhr(e.target.value)} aria-label="Uhrzeit wählen" />
          {zeit && <button type="button" className="zs-notieren-x" onClick={(e) => { e.preventDefault(); setUhr('') }} aria-label="Uhrzeit entfernen"><X size={12} strokeWidth={2.6} /></button>}
        </label>
        <button type="button" className={alle ? 'on' : ''} onClick={() => setWdh(alle === 0 ? 1 : alle === 1 ? 12 : 0)} aria-label="Wiederholen">
          <Repeat size={14} /> {wdhText || 'Wiederholen'}
        </button>
      </div>
      <small>{zeit ? `${due === heute ? 'Heute' : due === morgen ? 'Morgen' : `Am ${wannText}`} um ${zeit} Uhr – Livoja erinnert dich eine Stunde vorher.${alle ? ` ${wdhText} wieder.` : ''}` : alle ? `${wdhText} wieder – Livoja erinnert dich morgens um 9 Uhr.` : 'Kommt in die Erinnerung um 9 Uhr. Mit Uhrzeit erinnert Livoja dich eine Stunde vorher.'}</small>
      <button type="button" className="zs-notieren-abbruch" onClick={zu}>Abbrechen</button>
    </form>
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

/** Startseite „Widgets“: Kachel-Raster mit großen Zahlen, die wichtigste Aufgabe oben */
function SanftHome() {
  const { profile, projects, tasks, documents, expenses } = useStore()
  const { openProject } = useSheets()
  const navigate = useNavigate()
  const [widgets, saveWidgets] = useWidgets()
  const [bearbeiten, setBearbeiten] = useState(false)
  const [tippGesehen, setTippGesehen] = useState(() => { try { return !!localStorage.getItem('livo-kachel-tipp') } catch { return true } })
  const startBearbeiten = (b: boolean) => { setBearbeiten(b); if (b && !tippGesehen) { setTippGesehen(true); try { localStorage.setItem('livo-kachel-tipp', '1') } catch { /* egal */ } } }
  useAlltagVersion() // vor jedem frühen return, sonst stürzt die Seite beim ersten Projekt ab
  const free = AREAS.filter(({ type }) => type !== 'sonstiges' && !projects.some((p) => p.type === type)).slice(0, 3)
  const firstName = profile?.name.split(' ')[0] ?? ''
  const firstOpen = useFirstSteps().open

  const today = todayISO()
  const open = tasks.filter((t) => t.status !== 'erledigt').sort(byUrgency)
  const focus = open.find((t) => t.due && t.due <= today) ?? open[0]
  const next = open.filter((t) => t !== focus).slice(0, 3)
  const done = tasks.filter((t) => t.status === 'erledigt').length

  const countdown = projects.filter((p) => (projectDays(p) ?? -1) >= 0).sort((x, y) => x.date!.localeCompare(y.date!))[0]
  const cp: Project | undefined = countdown ?? focusProject(projects, tasks) ?? projects[0]
  const cpTasks = cp ? tasks.filter((t) => t.projectId === cp.id) : []
  const cpDone = cpTasks.filter((t) => t.status === 'erledigt').length
  const cpOpen = cpTasks.length - cpDone
  // Ein Satz für alles: Aufgaben und Alltag (Verträge, Ausweise, Wiederkehrendes) zusammen
  const alltagFaellig = demnaechst().filter((d) => d.date <= today).length
  const faellig = open.filter((t) => t.due && t.due <= today).length + alltagFaellig
  const tage = countdown ? projectDays(countdown) : undefined
  const satz = <>
    {faellig ? <>Heute {faellig === 1 ? 'ist' : 'sind'} <b>{faellig} {faellig === 1 ? 'Sache' : 'Sachen'}</b> dran.</> : <>Heute ist <b>nichts fällig</b>.</>}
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
    fortschritt: firstOpen ? <ErsteSchritteKachel /> : <FortschrittKachel />,
    fristen: <Zeitstrahl tasks={tasks} />,
    aufgabe: focus ? <WidgetFocus key={focus.id} t={focus} /> : (
      <div className="wg wg-wide wg-focus">
        <small className="wg-label">Alles erledigt</small>
        <b className="wg-title">Stark – nichts mehr offen!</b>
        <div className="wg-actions"><button className="wg-btn" onClick={() => openProject()}><Plus size={16} /> Neues Projekt</button></div>
      </div>
    ),
    kennzahlen: (
      <div className="wg wg-wide wg-kz">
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
    countdown: cp && (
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
    projekte: projects.length ? (
      <div className="wg wg-wide wg-projects">
        <small className="wg-label">Lebensprojekte</small>
        <div className="wg-chips">
          {projects.map((p) => (
            <Link key={p.id} to={`/projekt/${p.id}`} className="wg-chip">
              <EventIcon type={p.type} size={15} /><span>{p.title}</span>
            </Link>
          ))}
          <button className="wg-chip add" onClick={() => openProject()} aria-label="Neues Lebensprojekt"><Plus size={15} /><span>Neu</span></button>
        </div>
      </div>
    ) : (
      <section className="wg wg-wide sf-card hs-gross">
        <b>Steht etwas Großes an?</b>
        <span>Umzug, Hochzeit, Baby … Livoja macht dir einen Plan mit allen Schritten.</span>
        <div className="sf-chips">
          {free.map(({ type }) => <button key={type} onClick={() => openProject(undefined, type)}><Plus size={14} /> {LIFE_EVENTS[type].label}</button>)}
          <button onClick={() => openProject(undefined)}><Plus size={14} /> Weitere</button>
        </div>
      </section>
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
    <div className="screen sf-home wg-home">
      {!bearbeiten && <PullRefresh />}
      <Kopf name={firstName} />
      <p className="wg-sum">{satz}</p>
      <BackOnTrack />

      <WidgetGrid ids={widgets} tiles={tiles} save={saveWidgets} edit={bearbeiten} setEdit={startBearbeiten} />

      {/* Wer die Fortschritts-Kachel entfernt hat, sieht die ersten Schritte wie früher als Liste */}
      {!widgets.includes('fortschritt') && <FirstSteps />}

      {!bearbeiten && <button className="wg-edit" onClick={() => { startBearbeiten(true); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Kacheln anpassen</button>}

      {!firstOpen && <ReminderPrompt onOpen={() => navigate('/einstellungen/erinnerungen')} />}
      {!bearbeiten && <FortschrittErfolg />}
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
  const when = t.due ? wann(t.due) : ''
  return (
    <div className={`wg-row${on ? ' leaving' : ''}`}>
      <button className={`g-check${on ? ' on' : ''}`} onClick={() => complete(t)} aria-label="Als erledigt markieren">{on && <Check size={13} strokeWidth={3} />}</button>
      <button className="wg-row-txt" onClick={() => openTask(t)}>{t.title}</button>
      {when && <small className={late ? 'late' : t.due && daysUntil(t.due) <= 1 ? 'bald' : ''}>{when}</small>}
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
    { done: documents.length > 0, title: 'Einen Brief erklären lassen', sub: 'Foto machen – Livoja erklärt ihn und findet Fristen.', go: () => navigate('/scannen') },
    { done: push, title: 'Erinnerungen einschalten', sub: 'Damit du keine Frist verpasst.', go: () => navigate('/einstellungen/erinnerungen') },
  ]
  const n = steps.filter((x) => x.done).length
  const close = () => { setHidden(true); try { localStorage.setItem(FIRST_KEY, 'aus') } catch { /* egal */ } }
  return { steps, n, open: !hidden && n < steps.length, close }
}

const SCHRITT_ICON = [FolderOpen, Check, Camera, Bell]

/** Schmale Karte oben für neue Nutzer: wie weit die Einrichtung ist und genau ein nächster Schritt */
function ErsteSchritteKachel() {
  const { steps, n, open, close } = useFirstSteps()
  const i = steps.findIndex((x) => !x.done)
  const next = steps[i]
  // Ausgeblendet oder alles erledigt: gleich den Fortschritts-Ring zeigen
  if (!open || !next) return <FortschrittKachel />
  const Icon = SCHRITT_ICON[i] ?? Check
  return (
    <div className="wg wg-wide fs-karte fs-schritte">
      <div className="fs-kopf">
        <span className="fs-ring fs-schritte-ring" style={{ ['--p' as string]: `${(n / steps.length) * 100}%` }} role="img" aria-label={`${n} von ${steps.length} erledigt`}><i>{n}/{steps.length}</i></span>
        <span><b>Erste Schritte</b><small>Noch {steps.length - n} {steps.length - n === 1 ? 'kleines Ding' : 'kleine Dinge'}, dann ist alles eingerichtet</small></span>
        <button className="fs-schritte-weg" onClick={close} aria-label="Erste Schritte ausblenden"><X size={16} /></button>
      </div>
      <div className="fs-heute">
        <button className="fs-heute-go" onClick={next.go}>
          <span className="fs-heute-ico fs-heute-akzent"><Icon size={17} /></span>
          <span className="fs-heute-txt"><b>{next.title}</b><small>Als Nächstes · {next.sub}</small></span>
          <ChevronRight size={18} className="chev" />
        </button>
      </div>
    </div>
  )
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






