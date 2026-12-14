/** Reiter „Unterlagen“: Ordner wie im echten Regal – sie füllen sich von selbst, wenn du etwas fotografierst. */
import { Link } from 'react-router-dom'
import { ChevronRight, ShieldCheck, HardDrive, Hourglass, Search } from 'lucide-react'
import { cloudEnabled, useCloud } from '../data/cloud'
import { Page } from './Screens'
import { useStore } from '../data/store'
import { daysUntil, formatDate, todayISO } from '../data/templates'
import {
  AUSWEIS_KEY, ausweisStatus, BELEG_KEY, demnaechst, eur, loadList, monatlich, useAlltagVersion, VERTRAG_KEY,
  type Ausweis, type Beleg, type Vertrag,
} from '../data/alltag'

/** Kleiner Papierstapel – bei Briefen mit den echten Vorschaubildern */
function Stapel({ bilder = [], art }: { bilder?: string[]; art?: 'karte' }) {
  return (
    <span className={`ul-stapel${art ? ` ${art}` : ''}`} aria-hidden="true">
      {[0, 1, 2].map((n) => (
        <span key={n} className="ul-blatt">
          {bilder[2 - n] ? <img src={bilder[2 - n]} alt="" /> : <><i /><i /><i className={n === 2 ? 'hl' : ''} /><i /></>}
        </span>
      ))}
    </span>
  )
}

function Ordner({ to, titel, sub, pill, ton, children }: { to: string; titel: string; sub: string; pill?: string; ton?: 'warn' | 'ok'; children: React.ReactNode }) {
  return (
    <Link to={to} className="ul-row ul-ordner">
      {children}
      {pill && <span className={`ul-pill${ton ? ` ${ton}` : ''}`}>{pill}</span>}
      <b>{titel}</b>
      <small>{sub}</small>
    </Link>
  )
}

const MEHR: { to: string; label: string }[] = [
  { to: '/projekte', label: 'Lebensprojekte' },
  { to: '/alltag', label: 'Mein Alltag' },
  { to: '/briefe', label: 'Musterbriefe' },
  { to: '/finanzen', label: 'Finanzen' },
  { to: '/familie', label: 'Familie' },
  { to: '/rechner', label: 'Rechner' },
  { to: '/kontakte', label: 'Kontakte & Ämter' },
]

export function UnterlagenScreen() {
  const { tasks, documents } = useStore()
  const { session, lastSync } = useCloud()
  useAlltagVersion()
  const heute = todayISO()
  const offen = tasks.filter((t) => t.status !== 'erledigt' && t.due)
  const termine = demnaechst()
  const dieseWoche = offen.filter((t) => daysUntil(t.due!) <= 7).length + termine.filter((t) => daysUntil(t.date) <= 7).length
  const vertraege = loadList<Vertrag>(VERTRAG_KEY).filter((v) => !v.gekuendigt)
  const ausweise = loadList<Ausweis>(AUSWEIS_KEY)
  const ausweisBald = ausweise.filter((a) => ausweisStatus(a).ampel !== 'ok')
  const jahr = String(new Date().getFullYear())
  const belege = loadList<Beleg>(BELEG_KEY).filter((b) => b.datum.startsWith(jahr))
  const briefFristen = documents.filter((d) => d.fristen.some((f) => f.datum && f.datum >= heute)).length

  return (
    <Page tab title="Unterlagen">
      <Link to="/suche" className="ul-suche"><Search size={18} /> Suche, z. B. „Mietvertrag“</Link>

      <Link to="/plan" className="ul-row ul-fristen">
        <span className="sf-ico sm"><Hourglass size={17} /></span>
        <span className="ul-fristen-txt"><b>Fristen & Aufgaben</b>
          <small>{dieseWoche ? `${dieseWoche} in den nächsten 7 Tagen` : offen.length + termine.length ? 'Diese Woche nichts Dringendes' : 'Noch keine Fristen'}</small></span>
        {dieseWoche > 0 && <span className="ul-pill warn">{dieseWoche}</span>}
        <ChevronRight size={18} className="set-chev" />
      </Link>

      <div className="ul-ordner-grid">
        <Ordner to="/dokumente" titel="Briefe" sub={documents.length ? `${documents.length} ${documents.length === 1 ? 'Brief' : 'Briefe'}` : 'Foto machen'}
          pill={briefFristen ? `${briefFristen} ${briefFristen === 1 ? 'Frist' : 'Fristen'}` : undefined} ton="warn">
          <Stapel bilder={documents.slice(0, 3).map((d) => d.thumb).filter((x): x is string => !!x)} />
        </Ordner>
        <Ordner to="/vertraege" titel="Verträge" sub={vertraege.length ? `${vertraege.length} ${vertraege.length === 1 ? 'Vertrag' : 'Verträge'}` : 'Kosten im Blick'}
          pill={vertraege.length ? `${Math.round(vertraege.reduce((n, v) => n + monatlich(v), 0) / 100)} €/Mon.` : undefined}>
          <Stapel />
        </Ordner>
        <Ordner to="/ausweise" titel="Ausweise" sub={ausweise.length ? `${ausweise.length} ${ausweise.length === 1 ? 'Ausweis' : 'Ausweise'}` : 'Ablauf merken'}
          pill={ausweisBald.length ? formatDate(ausweisBald[0].ablauf, { month: 'long' }) : ausweise.length ? 'gültig' : undefined} ton={ausweisBald.length ? 'warn' : 'ok'}>
          <Stapel art="karte" />
        </Ordner>
        <Ordner to="/steuer" titel="Steuer" sub={belege.length ? `${belege.length} ${belege.length === 1 ? 'Beleg' : 'Belege'} ${jahr}` : 'Belege sammeln'}
          pill={belege.length ? eur(belege.reduce((n, b) => n + b.betrag, 0)) : undefined} ton="ok">
          <Stapel />
        </Ordner>
      </div>

      <h2 className="section-title small">Mehr</h2>
      <div className="ul-mehr">
        {MEHR.map((m) => <Link key={m.to} to={m.to} className="ul-row ul-chip">{m.label}</Link>)}
      </div>

      {/* Sind meine Unterlagen sicher? */}
      {cloudEnabled && session
        ? <p className="ul-sicher"><ShieldCheck size={15} /> Alles in deinem Konto gesichert{lastSync ? ` · zuletzt ${lastSync.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr` : ''}</p>
        : <Link to="/einstellungen/daten" className="ul-sicher warn"><HardDrive size={15} /> Nur auf diesem Handy gespeichert – jetzt sichern<ChevronRight size={15} /></Link>}
    </Page>
  )
}
