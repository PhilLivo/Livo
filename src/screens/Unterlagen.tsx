/** Reiter „Unterlagen“: die Ordner, die sich beim Fotografieren von selbst füllen – und alles Weitere unter „Mehr“. */
import { Link } from 'react-router-dom'
import {
  Calculator, Camera, ChevronRight, Contact, FileSignature, FileText, FolderKanban, Hourglass, IdCard, Receipt, Repeat, ScrollText, Users, Wallet, type LucideIcon,
} from 'lucide-react'
import { Page } from './Screens'
import { useStore } from '../data/store'
import { daysUntil, todayISO } from '../data/templates'
import {
  AUSWEIS_KEY, ausweisStatus, BELEG_KEY, demnaechst, eur, loadList, monatlich, useAlltagVersion, VERTRAG_KEY,
  type Ausweis, type Beleg, type Vertrag,
} from '../data/alltag'

function Zeile({ to, icon: Icon, titel, sub, pill, warn }: { to: string; icon: LucideIcon; titel: string; sub: string; pill?: string; warn?: boolean }) {
  return (
    <Link to={to} className="set-row ul-row">
      <span className="set-icon tone-green"><Icon size={18} /></span>
      <span className="set-label">{titel}<small className="set-sub">{sub}</small></span>
      {pill && <span className={`ul-pill${warn ? ' warn' : ''}`}>{pill}</span>}
      <ChevronRight size={18} className="set-chev" />
    </Link>
  )
}

export function UnterlagenScreen() {
  const { tasks, documents, projects } = useStore()
  useAlltagVersion()
  const heute = todayISO()
  const offen = tasks.filter((t) => t.status !== 'erledigt' && t.due)
  const termine = demnaechst()
  const dieseWoche = offen.filter((t) => daysUntil(t.due!) <= 7).length + termine.filter((t) => daysUntil(t.date) <= 7).length
  const ueberfaellig = offen.some((t) => t.due! < heute)
  const vertraege = loadList<Vertrag>(VERTRAG_KEY).filter((v) => !v.gekuendigt)
  const ausweise = loadList<Ausweis>(AUSWEIS_KEY)
  const ausweisBald = ausweise.filter((a) => ausweisStatus(a).ampel !== 'ok').length
  const belege = loadList<Beleg>(BELEG_KEY).filter((b) => b.datum.startsWith(String(new Date().getFullYear())))

  return (
    <Page tab title="Unterlagen" subtitle="Füllt sich von selbst, wenn du etwas fotografierst.">
      <Link to="/scannen" className="scan-karte klein">
        <span className="scan-cam"><Camera size={22} /></span>
        <span className="scan-txt"><b>Fotografieren</b><small>Brief, Vertrag oder Ausweis</small></span>
      </Link>

      <h2 className="section-title small">Deine Ordner</h2>
      <div className="card set-group">
        <Zeile to="/plan" icon={Hourglass} titel="Fristen & Aufgaben"
          sub={dieseWoche ? `${dieseWoche} in den nächsten 7 Tagen` : offen.length + termine.length ? 'Diese Woche nichts Dringendes' : 'Noch keine Fristen'}
          pill={dieseWoche ? String(dieseWoche) : undefined} warn={ueberfaellig || dieseWoche > 0} />
        <Zeile to="/dokumente" icon={FileText} titel="Briefe"
          sub={documents.length ? `${documents.length} erklärt · zuletzt ${documents[0]?.absender || documents[0]?.titel}` : 'Foto machen – Livoja erklärt ihn'}
          pill={documents.length ? String(documents.length) : undefined} />
        <Zeile to="/vertraege" icon={ScrollText} titel="Verträge"
          sub={vertraege.length ? `${vertraege.length} ${vertraege.length === 1 ? 'Vertrag' : 'Verträge'} · ${eur(Math.round(vertraege.reduce((n, v) => n + monatlich(v), 0)))} im Monat` : 'Kosten und Kündigungsfristen im Blick'}
          pill={vertraege.length ? String(vertraege.length) : undefined} />
        <Zeile to="/ausweise" icon={IdCard} titel="Ausweise"
          sub={ausweise.length ? (ausweisBald ? `${ausweisBald} ${ausweisBald === 1 ? 'läuft' : 'laufen'} bald ab` : `${ausweise.length} ${ausweise.length === 1 ? 'Ausweis' : 'Ausweise'} · alle gültig`) : 'Livoja erinnert, bevor etwas abläuft'}
          pill={ausweise.length ? (ausweisBald ? '!' : '✓') : undefined} warn={ausweisBald > 0} />
      </div>

      <h2 className="section-title small">Mehr</h2>
      <div className="card set-group">
        <Zeile to="/projekte" icon={FolderKanban} titel="Lebensprojekte" sub={projects.length ? `${projects.length} ${projects.length === 1 ? 'Projekt' : 'Projekte'} · Umzug, Geburt, Hochzeit …` : 'Umzug, Geburt, Hochzeit – mit fertigem Plan'} />
        <Zeile to="/alltag" icon={Repeat} titel="Mein Alltag" sub="TÜV, Zahnarzt, Rauchmelder – kommt immer wieder" />
        <Zeile to="/steuer" icon={Receipt} titel="Steuer-Belege" sub={belege.length ? `${belege.length} gesammelt · ${eur(belege.reduce((n, b) => n + b.betrag, 0))}` : 'Für die Steuererklärung sammeln'} />
        <Zeile to="/briefe" icon={FileSignature} titel="Musterbriefe" sub="Kündigung, Widerspruch, Antrag" />
        <Zeile to="/finanzen" icon={Wallet} titel="Finanzen" sub="Budget und Kosten deiner Projekte" />
        <Zeile to="/familie" icon={Users} titel="Familie" sub="Mit Partner:in gemeinsam planen" />
        <Zeile to="/rechner" icon={Calculator} titel="Rechner" sub="Elterngeld und Geld, das dir zusteht" />
        <Zeile to="/kontakte" icon={Contact} titel="Kontakte & Ämter" sub="Wichtige Ansprechpartner" />
      </div>
    </Page>
  )
}
