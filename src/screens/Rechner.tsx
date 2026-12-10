import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Coins, Baby, Calculator, CalendarClock, Check, ChevronRight, ExternalLink, Info, Minus, Plus, Scale, Wallet } from 'lucide-react'
import { Page } from './Screens'
import { CountUp } from '../components/motion'
import { berechneElterngeld, ELTERNGELD, type ElterngeldInput } from '../data/elterngeld'
import { useStore } from '../data/store'
import { Lightbulb, Sparkles } from 'lucide-react'

const eur = (n: number, digits = 0) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n)

const RECHNER = [
  { to: '/leistungen', label: 'Geld, das dir zusteht', sub: 'Welche Leistungen kann ich beantragen?', icon: Coins, ready: true },
  { to: '/rechner/elterngeld', label: 'Elterngeld', sub: 'Wie viel bekomme ich?', icon: Baby, ready: true },
  { to: '', label: 'Fristen-Check', sub: 'Was ist wann fällig?', icon: CalendarClock, ready: false },
  { to: '', label: 'Steuerklassen nach der Hochzeit', sub: '3/5 oder 4/4?', icon: Wallet, ready: false },
  { to: '', label: 'Kindesunterhalt', sub: 'Düsseldorfer Tabelle', icon: Scale, ready: false },
]

export function RechnerScreen() {
  const bald = RECHNER.filter((r) => !r.ready)
  return (
    <Page title="Rechner">
      <p className="muted fam-intro">Schnelle Antworten auf die häufigsten Fragen rund um deine Lebensereignisse.</p>
      <div className="card set-group">
        {RECHNER.filter((r) => r.ready).map(({ to, label, sub, icon: Icon }) => (
          <Link key={label} to={to} className="set-row">
            <span className="set-icon tone-green"><Icon size={18} /></span>
            <span className="set-label">{label}<small className="set-sub">{sub}</small></span>
            <ChevronRight size={18} className="set-chev" />
          </Link>
        ))}
      </div>

      <Link to="/assistent" className="card pad rechner-ki">
        <span className="set-icon tone-green"><Sparkles size={18} /></span>
        <span><b>Deine Frage ist nicht dabei?</b><small>Frag die KI, z. B. „Wie viel Kindergeld bekomme ich?“ oder „Was kostet mein Umzug?“</small></span>
        <ChevronRight size={18} className="set-chev" />
      </Link>

      {bald.length > 0 && (
        <>
          <h2 className="section-title small">Bald in Livoja</h2>
          <div className="card set-group">
            {bald.map(({ label, sub, icon: Icon }) => (
              <div key={label} className="set-row soon">
                <span className="set-icon tone-green"><Icon size={18} /></span>
                <span className="set-label">{label}<small className="set-sub">{sub}</small></span>
                <span className="soon-pill">Bald</span>
              </div>
            ))}
          </div>
        </>
      )}
    </Page>
  )
}

const KEY = 'livo-elterngeld'
const START: ElterngeldInput = { nettoVor: 0, nettoNach: 0, mehrlinge: 1, geschwister: false, ueberGrenze: false }

export function ElterngeldScreen() {
  const { projects, tasks, addTask } = useStore()
  const [inp, setInp] = useState<ElterngeldInput>(() => { try { return { ...START, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return START } })
  const [teilzeit, setTeilzeit] = useState(inp.nettoNach > 0)
  const [added, setAdded] = useState(false)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(inp)) } catch { /* egal */ } }, [inp])

  const set = (p: Partial<ElterngeldInput>) => setInp({ ...inp, ...p })
  const num = (v: string) => Math.max(0, Number(v.replace(/\./g, '').replace(',', '.')) || 0)
  const r = berechneElterngeld({ ...inp, nettoNach: teilzeit ? inp.nettoNach : 0 })
  const hasInput = inp.nettoVor > 0 || inp.ueberGrenze

  const geburt = projects.find((p) => p.type === 'geburt' && !p.ownerId)
  const exists = geburt && tasks.some((t) => t.projectId === geburt.id && /elterngeld/i.test(t.title) && t.status !== 'erledigt')
  const addReminder = () => {
    if (!geburt) return
    let due: string | undefined
    if (geburt.date) { const d = new Date(geburt.date); d.setDate(d.getDate() + 42); due = d.toISOString().slice(0, 10) }
    addTask({ projectId: geburt.id, title: 'Elterngeld beantragen', kind: 'behoerde', status: 'offen', due,
      note: `Livoja-Schätzung: ca. ${eur(r.basis)} Basiselterngeld bzw. ${eur(r.plus)} ElterngeldPlus im Monat. Rückwirkend gibt es höchstens 3 Monate.` })
    setAdded(true)
  }

  return (
    <Page title="Elterngeld">
      <section className="card pad calc-form">
        <label className="field">Dein Netto-Einkommen pro Monat vor der Geburt
          <span className="euro-field">
            <input id="eg-vor" inputMode="decimal" placeholder="z. B. 2.400" value={inp.nettoVor ? String(inp.nettoVor) : ''} onChange={(e) => set({ nettoVor: num(e.target.value) })} />
            <span>€</span>
          </span>
          <small className="muted">Durchschnitt der letzten 12 Monate vor dem Mutterschutz. Ohne Einkommen gibt es den Mindestbetrag.</small>
        </label>

        <label className="calc-toggle">
          <input type="checkbox" checked={teilzeit} onChange={(e) => setTeilzeit(e.target.checked)} />
          <span>Ich arbeite nach der Geburt in Teilzeit</span>
        </label>
        {teilzeit && (
          <label className="field">Netto-Einkommen pro Monat nach der Geburt
            <span className="euro-field">
              <input id="eg-nach" inputMode="decimal" placeholder="z. B. 1.000" value={inp.nettoNach ? String(inp.nettoNach) : ''} onChange={(e) => set({ nettoNach: num(e.target.value) })} />
              <span>€</span>
            </span>
          </label>
        )}

        <div className="calc-line">
          <span>Anzahl Kinder bei dieser Geburt</span>
          <span className="stepper">
            <button type="button" aria-label="Weniger" onClick={() => set({ mehrlinge: Math.max(1, inp.mehrlinge - 1) })} disabled={inp.mehrlinge <= 1}><Minus size={16} /></button>
            <strong>{inp.mehrlinge}</strong>
            <button type="button" aria-label="Mehr" onClick={() => set({ mehrlinge: Math.min(4, inp.mehrlinge + 1) })}><Plus size={16} /></button>
          </span>
        </div>
        <label className="calc-toggle">
          <input type="checkbox" checked={inp.geschwister} onChange={(e) => set({ geschwister: e.target.checked })} />
          <span>Ein älteres Geschwisterkind unter 3 Jahren (oder zwei unter 6)<small className="muted">Geschwisterbonus +10 %</small></span>
        </label>
        <label className="calc-toggle">
          <input type="checkbox" checked={inp.ueberGrenze} onChange={(e) => set({ ueberGrenze: e.target.checked })} />
          <span>Unser zu versteuerndes Jahreseinkommen liegt über {eur(ELTERNGELD.grenze)}</span>
        </label>
      </section>

      {hasInput && (r.kein ? (
        <section className="card pad calc-result">
          <p className="calc-big">Kein Anspruch</p>
          <p className="muted">Über {eur(ELTERNGELD.grenze)} zu versteuerndem Einkommen im Jahr vor der Geburt gibt es kein Elterngeld.</p>
        </section>
      ) : (
        <section className="card pad calc-result">
          <p className="muted">Dein Elterngeld (Schätzung)</p>
          <p className="calc-big"><CountUp value={r.basis} format={(n) => eur(n)} /><span> im Monat</span></p>
          <p className="muted small">Basiselterngeld · {Math.round(r.quote * 100)} % deines Einkommens{r.mindest ? ' · Mindestbetrag' : ''}{r.hoechst ? ' · Höchstbetrag' : ''}</p>

          <div className="calc-compare">
            <div>
              <span className="calc-label">Basiselterngeld</span>
              <strong>{eur(r.basis)}</strong>
              <small>× 12 Monate = {eur(r.basisGesamt)}</small>
            </div>
            <div>
              <span className="calc-label">ElterngeldPlus</span>
              <strong>{eur(r.plus)}</strong>
              <small>× 24 Monate = {eur(r.plusGesamt)}</small>
            </div>
          </div>
          <p className="hint-inline"><Lightbulb size={16} /> {r.plusGesamt > r.basisGesamt
            ? 'Mit Teilzeit lohnt sich ElterngeldPlus: Du bekommst insgesamt mehr.'
            : 'ElterngeldPlus ist halb so hoch, läuft aber doppelt so lange. Gut, wenn du früh wieder in Teilzeit arbeitest.'}
          {' '}Nimmt der andere Elternteil mindestens 2 Monate, gibt es 2 Partnermonate dazu.</p>
        </section>
      ))}

      {hasInput && !r.kein && (
        <section className="card pad">
          <h3><Info size={18} /> Wichtig</h3>
          <p className="muted">Elterngeld gibt es rückwirkend nur für 3 Monate. Stell den Antrag am besten in den ersten Wochen nach der Geburt. Mutterschaftsgeld wird in den ersten 8 Wochen angerechnet.</p>
          {geburt && (added || exists
            ? <p className="saved-note"><Check size={16} /> Aufgabe „Elterngeld beantragen“ ist in „{geburt.title}“.</p>
            : <button className="btn block" onClick={addReminder}><CalendarClock size={18} /> Als Aufgabe in „{geburt.title}“ anlegen</button>)}
          <a className="btn ghost block" href="https://familienportal.de/familienportal/rechner-antraege/elterngeldrechner" target="_blank" rel="noreferrer">
            <ExternalLink size={18} /> Offizieller Elterngeldrechner
          </a>
        </section>
      )}

      <p className="privacy"><Calculator size={13} /> Vereinfachte Schätzung nach dem Bundeselterngeldgesetz. Die Elterngeldstelle rechnet mit pauschalen Abzügen, das Ergebnis kann daher abweichen. Deine Eingaben bleiben auf diesem Gerät.</p>
    </Page>
  )
}
