import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BadgeCheck, Check, ChevronRight, Coins, IdCard, Receipt, ScrollText, Shield, Sparkles, Timer, X, type LucideIcon } from 'lucide-react'
import { useStore } from '../data/store'
import { useAlltagVersion } from '../data/alltag'
import {
  bereiche, bisZiel, ERFOLG_TEXT, gesehen, heuteFuerDich, heuteUeberspringen, merkeGesehen, prozent, wocheMerken, wochenSerie,
  type Bereich, type BereichId,
} from '../data/fortschritt'
import { Page } from '../screens/Screens'

const ICON: Record<BereichId, { icon: LucideIcon; art: string }> = {
  fristen: { icon: Timer, art: 'koralle' },
  ausweise: { icon: IdCard, art: 'ausweis' },
  vertraege: { icon: ScrollText, art: 'vertrag' },
  versicherungen: { icon: Shield, art: 'brief' },
  geld: { icon: Coins, art: 'alltag' },
  steuer: { icon: Receipt, art: 'steuer' },
}

/** Fortschritts-Ring in der Akzentfarbe */
export function Ring({ p, size = 96, stroke = 10 }: { p: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <span className="fs-ring" style={{ width: size, height: size }} role="img" aria-label={`${p} Prozent`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} className="fs-ring-bg" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} className="fs-ring-fg" strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, p) / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <b style={{ fontSize: size * 0.25 }}>{p}<small>%</small></b>
    </span>
  )
}

export function useFortschritt() {
  const { tasks } = useStore()
  useAlltagVersion()
  const b = bereiche(tasks)
  return { b, p: prozent(b), serie: wochenSerie(tasks) }
}

function Punkte({ punkte }: { punkte: ('an' | 'aus' | 'jetzt')[] }) {
  return <span className="fs-punkte" aria-hidden="true">{punkte.map((x, i) => <i key={i} className={x} />)}</span>
}

function serieText(serie: ReturnType<typeof wochenSerie>) {
  if (!serie.n) return { t: 'Deine Wochen-Serie', s: 'Erledige diese Woche eine Sache – dann geht’s los' }
  return {
    t: `${serie.n} ${serie.n === 1 ? 'Woche' : 'Wochen'} in Folge`,
    s: serie.pausiert ? 'pausiert – erledige diese Woche etwas' : serie.punkte[6] === 'an' ? 'jede Woche etwas geschafft' : 'diese Woche noch offen',
  }
}

/** Kachel auf der Startseite: Ring, „Heute für dich“, Wochen-Serie */
export function FortschrittKachel() {
  const { b, p, serie } = useFortschritt()
  const navigate = useNavigate()
  const [, setN] = useState(0)
  const heute = heuteFuerDich(b)
  const ziel = bisZiel(b)
  const st = serieText(serie)
  return (
    <div className="wg wg-wide fs-karte">
      <Link to="/fortschritt" className="fs-kopf">
        <Ring p={p} size={50} stroke={6} />
        <span>
          <b>{p >= 100 ? 'Dein Papierkram ist komplett im Griff' : `Dein Papierkram ist zu ${p} % im Griff`}</b>
          <small>{ziel ? `Noch ${ziel.dinge} ${ziel.dinge === 1 ? 'Ding' : 'Dinge'} bis ${ziel.ziel} %` : 'Livoja passt jetzt auf alles auf'}</small>
        </span>
        <ChevronRight size={18} className="chev" />
      </Link>
      {heute && (
        <div className="fs-heute">
          <button className="fs-heute-go" onClick={() => navigate(heute.to)}>
            <span className={`fs-heute-ico art-${ICON[heute.bereich].art}`}>{(() => { const I = ICON[heute.bereich].icon; return <I size={18} /> })()}</span>
            <span className="fs-heute-txt"><b>{heute.titel}</b><small>Heute für dich · 1 Minute</small></span>
            <span className="fs-plus">+{heute.plus} %</span>
          </button>
          <button className="fs-heute-weg" aria-label="Heute nicht" onClick={() => { heuteUeberspringen(heute.id); setN((x) => x + 1) }}><X size={15} /></button>
        </div>
      )}
      {/* Die Serie erscheint erst, wenn es eine gibt – vorher wäre es nur eine leere Zeile */}
      {serie.n > 0 && (
        <Link to="/fortschritt" className="fs-serie">
          <span className="fs-blatt" aria-hidden="true">🌿</span>
          <span><b>{st.t}</b><small>{st.s}</small></span>
          <Punkte punkte={serie.punkte} />
        </Link>
      )}
    </div>
  )
}

function Zeile({ x }: { x: Bereich }) {
  const I = ICON[x.id].icon
  const fertig = x.wert >= 1
  const ziel = x.schritte[0]?.to ?? x.to
  return (
    <Link to={fertig ? x.to : ziel} className={`fs-zeile art-${ICON[x.id].art}`}>
      <span className="fs-zeile-ico"><I size={19} /></span>
      <span className="fs-zeile-txt">
        <b>{x.label}</b>
        <small>{x.text}</small>
        <span className="fs-bar"><i style={{ width: `${Math.round(x.wert * 100)}%` }} /></span>
      </span>
      {fertig ? <span className="fs-ok"><Check size={17} strokeWidth={3} /></span> : <span className="fs-add">{x.knopf}</span>}
    </Link>
  )
}

/** Seite „Dein Papierkram“: woraus sich die Prozent zusammensetzen */
export function FortschrittScreen() {
  const { b, p, serie } = useFortschritt()
  const st = serieText(serie)
  return (
    <Page title="Dein Papierkram">
      <div className="fs-gross">
        <Ring p={p} size={150} stroke={14} />
        <p>Je mehr Livoja kennt, desto besser kann es dich erinnern. Tipp einfach auf das, was noch fehlt.</p>
      </div>
      <div className="fs-liste">{b.map((x) => <Zeile key={x.id} x={x} />)}</div>
      <div className="sf-card fs-serie fs-serie-gross">
        <span className="fs-blatt" aria-hidden="true">🌿</span>
        <span><b>{st.t}</b><small>{st.s}</small></span>
        <Punkte punkte={serie.punkte} />
      </div>
      <p className="privacy">Mal eine Woche aussetzen? Kein Problem – die Serie pausiert nur. Erst nach zwei leeren Wochen fängt sie neu an.</p>
    </Page>
  )
}

const FARBEN = ['var(--sf-acc)', 'var(--art-vertrag)', 'var(--art-ausweis)', 'var(--art-steuer)', 'var(--art-brief)']

/** Kleines Erfolgs-Fenster, wenn der Ring gewachsen ist */
export function FortschrittErfolg() {
  const { b, p, serie } = useFortschritt()
  const [zeige, setZeige] = useState<{ von: number; nach: number; text: string } | null>(null)
  useEffect(() => {
    const alt = gesehen()
    // Große Sprünge kommen vom Abgleich mit dem Konto (neues Gerät) – dann nicht feiern
    if (alt && p > alt.p && p - alt.p <= 40) {
      const besser = b.find((x) => x.wert > (alt.werte[x.id] ?? 0))
      setZeige({ von: alt.p, nach: p, text: besser ? ERFOLG_TEXT[besser.id] : 'Livoja kann dich jetzt noch besser erinnern.' })
      wocheMerken()
    }
    merkeGesehen(b)
  }, [p]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!zeige) return null
  const zu = () => setZeige(null)
  return (
    <div className="sheet-backdrop fs-erfolg-back" onClick={zu}>
      <div className="fs-konfetti" aria-hidden="true">
        {Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${6 + ((i * 37) % 88)}%`, background: FARBEN[i % FARBEN.length], animationDelay: `${(i % 5) * 0.12}s`, ['--r' as string]: `${(i * 53) % 360}deg` }} />)}
      </div>
      <div className="fs-erfolg" role="dialog" aria-label="Geschafft" onClick={(e) => e.stopPropagation()}>
        <span className="fs-griff" />
        <Ring p={zeige.nach} size={120} stroke={12} />
        <h2>+{zeige.nach - zeige.von} % – stark! 🎉</h2>
        <p>{zeige.text}</p>
        {serie.n > 0 && <span className="fs-pille"><BadgeCheck size={16} /> Wochen-Serie: {serie.n} {serie.n === 1 ? 'Woche' : 'Wochen'}</span>}
        {zeige.nach >= 100 && <span className="fs-pille"><Sparkles size={16} /> Alles im Griff!</span>}
        <button className="sf-btn fs-weiter" onClick={zu}>Weiter</button>
      </div>
    </div>
  )
}
