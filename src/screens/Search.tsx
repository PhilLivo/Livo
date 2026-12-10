import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookUser, Calculator, ChevronRight, Clock, Coins, FileSignature, FileText, FolderOpen, IdCard, ListChecks, Receipt, Search, Settings, Sparkles, X } from 'lucide-react'
import { Page } from './Screens'
import { useSheets } from '../components/Sheets'
import { useStore, LIFE_EVENTS, type LifeEventType } from '../data/store'
import { LETTERS } from '../data/letters'
import { LEISTUNGEN } from '../data/leistungen'
import { TEMPLATES } from '../data/templates'
import { BENEFITS } from '../data/finance'
import { checklistFor } from '../data/checklists'
import { dueText } from '../data/templates'
import { EventIcon } from '../components/Icons'

/** Für die Suche vereinheitlichen: klein, ohne Akzente, ß → ss */
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss')

/** Grober Wortstamm: „Konten“ und „Konto“ → „kont“ */
const stem = (w: string) => {
  if (w.length <= 4) return w
  for (const e of ['ern', 'en', 'er', 'es', 'e', 'n', 's', 'o']) if (w.endsWith(e) && w.length - e.length >= 4) return w.slice(0, -e.length)
  return w
}

/** Wörter, die Menschen suchen, die in Livoja aber anders heißen */
const SYNONYMS: Record<string, string[]> = {
  witwe: ['hinterbliebenen'], witwer: ['hinterbliebenen'], witwenrente: ['hinterbliebenen'],
  sorgerecht: ['sorge'], umgangsrecht: ['umgang'], scheidung: ['trennungsjahr', 'scheidung', 'anwalt'],
  krankenkasse: ['krankenversicherung', 'krankenkasse'],
  treppenlift: ['umbau'], pflegegeld: ['pflegegeld', 'pflegeleistung', 'pflegegrad'], pflegeheim: ['heim'],
  mutterschutz: ['mutterschutz', 'mutterschaft'], kinderarzt: ['kinderarzt', 'u-untersuchung'], vorsorge: ['u-untersuchung', 'vorsorge'],
  bestattung: ['bestattung', 'beisetzung', 'trauerfeier'], beerdigung: ['bestattung', 'beisetzung', 'trauerfeier'], erbe: ['erb', 'nachlass'],
  rentenbescheid: ['rentenauskunft', 'rente'], semesterticket: ['semesterbeitrag'], wg: ['wohnung', 'zimmer'],
  konto: ['konten', 'bank'], bank: ['bank', 'konten'], miete: ['miet', 'kaution', 'wohnung'], vermieter: ['miet', 'wohnung', 'kaution'],
  post: ['nachsendeauftrag'], adresse: ['adresse', 'ummeld', 'wohnsitz'], umzugsfirma: ['umzugsfirma', 'transporter'],
  geld: ['zuschuss', 'leistung', 'geld'], zuschuss: ['zuschuss', 'leistung'], antrag: ['beantragen', 'antrag'],
  arbeitslos: ['arbeitsuchend', 'agentur'], kundigung: ['kundig'], ausweis: ['ausweis', 'pass'],
}

/** Passt der Text zu allen Suchwörtern (Wortformen und Synonyme eingeschlossen)? */
function matcher(query: string) {
  const words = norm(query).split(/\s+/).filter((w) => w.length >= 2)
  return (...parts: (string | undefined)[]) => {
    const hay = norm(parts.filter(Boolean).join(' '))
    return words.length > 0 && words.every((w) => [w, stem(w), ...(SYNONYMS[w] ?? [])].some((v) => hay.includes(v)))
  }
}

const PLACES = [
  { label: 'Elterngeld-Rechner', to: '/rechner/elterngeld', words: 'elterngeld rechner geld baby' },
  { label: 'Rechner', to: '/rechner', words: 'rechner berechnen' },
  { label: 'Finanzen', to: '/finanzen', words: 'finanzen budget kosten geld zuschuss' },
  { label: 'Kontakte & Anlaufstellen', to: '/kontakte', words: 'kontakte amt behoerde buergeramt standesamt anlaufstellen' },
  { label: 'Mein Alltag', to: '/alltag', words: 'alltag wiederkehrend regelmaessig erinnerung jaehrlich' },
  { label: 'Auto', to: '/alltag/auto', words: 'auto tuev hauptuntersuchung reifen winterreifen sommerreifen kfz versicherung inspektion oelwechsel' },
  { label: 'Gesundheit', to: '/alltag/gesundheit', words: 'gesundheit zahnarzt bonusheft zahnreinigung check-up vorsorge hautkrebs impfung impfpass' },
  { label: 'Wohnung & Haushalt', to: '/alltag/wohnung', words: 'wohnung rauchmelder nebenkosten nebenkostenabrechnung zaehler zaehlerstand heizung entlueften' },
  { label: 'Geld & Steuer', to: '/alltag/geld', words: 'geld steuer steuererklaerung freistellungsauftrag rente renteninformation elster' },
  { label: 'Kinder', to: '/alltag/kinder', words: 'kinder kind u-untersuchung kinderarzt kindergeld kita gebuehren schulsachen impfung' },
  { label: 'Haustier', to: '/alltag/haustier', words: 'haustier hund katze tierarzt hundesteuer tierhaftpflicht zecken floh' },
  { label: 'Arbeit', to: '/alltag/arbeit', words: 'arbeit urlaub resturlaub gehaltsabrechnung weiterbildung bildungsurlaub vermoegenswirksame' },
  { label: 'Ausweise', to: '/ausweise', words: 'ausweis personalausweis reisepass pass fuehrerschein ablauf gueltig verlaengern' },
  { label: 'Verträge', to: '/vertraege', words: 'vertraege vertrag kuendigen kuendigung strom gas handy internet versicherung fitness kosten' },
  { label: 'Steuer-Belege', to: '/steuer', words: 'steuer belege beleg rechnung quittung handwerker steuererklaerung absetzen' },
  { label: 'Dokumente', to: '/dokumente', words: 'dokumente brief erklaeren foto' },
  { label: 'Familie & Teilen', to: '/familie', words: 'familie teilen partner einladen' },
  { label: 'Erinnerungen', to: '/einstellungen/erinnerungen', words: 'erinnerungen mitteilungen push' },
  { label: 'Darstellung', to: '/einstellungen/darstellung', words: 'darstellung farbe dunkel hell hintergrund' },
  { label: 'Livoja Abo', to: '/einstellungen/abo', words: 'abo plus familie code' },
  { label: 'Datenschutz', to: '/einstellungen/datenschutz', words: 'datenschutz privatsphaere' },
  { label: 'Feedback & Problem melden', to: '/einstellungen/feedback', words: 'feedback problem fehler hilfe' },
]

/** Was viele suchen – als Vorschläge, solange das Suchfeld leer ist */
const BELIEBT = ['Kündigung', 'Ummeldung', 'Elterngeld', 'Kindergeld', 'Reisepass', 'Steuererklärung', 'Wohngeld', 'Kita']
const SCHNELL = [
  { label: 'Ausweise', sub: 'Ablaufdaten im Blick', to: '/ausweise', icon: <IdCard size={18} /> },
  { label: 'Verträge', sub: 'Kosten und Kündigungsfristen', to: '/vertraege', icon: <FileSignature size={18} /> },
  { label: 'Musterbriefe', sub: 'Kündigung, Widerspruch, Antrag', to: '/briefe', icon: <FileText size={18} /> },
  { label: 'Rechner', sub: 'Elterngeld und mehr', to: '/rechner', icon: <Calculator size={18} /> },
  { label: 'Steuer-Belege', sub: 'Rechnungen sammeln', to: '/steuer', icon: <Receipt size={18} /> },
]
const ZULETZT_KEY = 'livo-suche-zuletzt'
function ladeZuletzt(): string[] {
  try { const v = JSON.parse(localStorage.getItem(ZULETZT_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 5) : [] } catch { return [] }
}
function merkeSuche(q: string) {
  try { localStorage.setItem(ZULETZT_KEY, JSON.stringify([q, ...ladeZuletzt().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 5))) } catch { /* egal */ }
}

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
  const [zuletzt, setZuletzt] = useState(ladeZuletzt)

  const groups = useMemo(() => {
    if (query.length < 2) return []
    const has = matcher(query)
    const projectTitle = (id: string) => projects.find((p) => p.id === id)?.title
    const out: { title: string; hits: Hit[] }[] = [
      { title: 'Aufgaben', hits: tasks.filter((t) => has(t.title, t.note, checklistFor(t.title)?.join(' '))).sort((a, b) => Number(a.status === 'erledigt') - Number(b.status === 'erledigt')).slice(0, 20).map((t) => ({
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
      { title: 'Geld, das dir zusteht', hits: [
        ...LEISTUNGEN.filter((l) => has(l.title, l.value, l.how)).map((l) => ({
          key: `l-${l.id}`, title: l.title, sub: l.value, icon: <Coins size={18} />, go: () => navigate('/leistungen') })),
        ...Object.values(BENEFITS).flat().filter((b) => has(b.title, b.value, b.how)).map((b) => ({
          key: `b-${b.id}`, title: b.title, sub: b.value, icon: <Coins size={18} />, go: () => navigate('/finanzen') })),
      ].filter((h, i, all) => all.findIndex((x) => x.title === h.title) === i).slice(0, 8) },
      { title: 'Vorschläge aus Livoja', hits: (Object.entries(TEMPLATES) as [LifeEventType, (typeof TEMPLATES)[LifeEventType]][])
        .flatMap(([type, list]) => list.map((t) => ({ type, t })))
        .filter(({ t }) => has(t.title, t.note, checklistFor(t.title)?.join(' ')) && !tasks.some((x) => x.title === t.title || x.title === t.was))
        .filter((x, i, all) => all.findIndex((y) => y.t.title === x.t.title) === i).slice(0, 8)
        .map(({ type, t }) => ({
          key: `t-${type}-${t.title}`, title: t.title, sub: `${LIFE_EVENTS[type].label} · als Aufgabe anlegen`, icon: <EventIcon type={type} />,
          go: () => openTask(undefined, { title: t.title, note: t.note, kind: t.kind, projectId: projects.find((p) => p.type === type && !p.ownerId)?.id ?? '' }) })) },
      { title: 'In Livoja', hits: PLACES.filter((p) => has(p.label, p.words)).map((p) => ({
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
      {query.length >= 2 && groups.length === 0 && (
        <div className="card pad search-ask">
          <p className="muted">Nichts gefunden für „{query}“.</p>
          <button className="btn" onClick={() => navigate(`/assistent?q=${encodeURIComponent(query)}`)}><Sparkles size={18} /> Frag die KI</button>
        </div>
      )}
      {query.length < 2 && (
        <div className="search-start">
          {zuletzt.length > 0 && (
            <section>
              <div className="search-head"><h2 className="section-title small">Zuletzt gesucht</h2>
                <button className="link-btn" onClick={() => { try { localStorage.removeItem(ZULETZT_KEY) } catch { /* egal */ } setZuletzt([]) }}>Löschen</button></div>
              <div className="search-chips">{zuletzt.map((z) => <button key={z} onClick={() => setQ(z)}><Clock size={14} /> {z}</button>)}</div>
            </section>
          )}
          <section>
            <h2 className="section-title small">Oft gesucht</h2>
            <div className="search-chips">{BELIEBT.map((b) => <button key={b} onClick={() => setQ(b)}>{b}</button>)}</div>
          </section>
          <section>
            <h2 className="section-title small">Schnell zu</h2>
            <div className="card set-group">
              {SCHNELL.map((p) => (
                <button key={p.to} className="set-row search-hit" onClick={() => navigate(p.to)}>
                  <span className="set-icon tone-green">{p.icon}</span>
                  <span className="set-label">{p.label}<small className="set-sub">{p.sub}</small></span>
                  <ChevronRight size={18} className="set-chev" />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="section-title small">{g.title} ({g.hits.length})</h2>
          <div className="card set-group">
            {g.hits.map((h) => (
              <button key={h.key} className="set-row search-hit" onClick={() => { merkeSuche(query); h.go() }}>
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
