import { useRef, useState, type ReactElement } from 'react'
import { ArrowRight, Clock, FileSignature, IdCard, Mail, Receipt } from 'lucide-react'
import { LogoMark } from '../components/Logo'

const KEY = 'livo-intro-seen'
export const introSeen = () => { try { return localStorage.getItem(KEY) === '1' } catch { return true } }
const markSeen = () => { try { localStorage.setItem(KEY, '1') } catch { /* egal */ } }

/** Kleine Bilder im Stil der App: echte Karten in den Farben der App */
const ART: ReactElement[] = [
  // 1) Brief fotografieren → Livoja erklärt ihn
  <div key="a" className="ia ia-brief" aria-hidden="true">
    <div className="ia-papier"><i /><i /><i /><i className="hl" /><i /><i /></div>
    <div className="ia-karte ia-k1"><span className="ia-ico art-brief"><Mail size={15} /></span><span><small>Was ist das?</small><b>Bescheid Kindergeld</b></span></div>
    <div className="ia-karte ia-k2"><span className="ia-ico ia-acc"><Clock size={15} /></span><span><small>Bis wann?</small><b>Widerspruch bis 30. Dez.</b></span></div>
  </div>,
  // 2) Fristen im Blick: Wochenleiste + „Heute dran“
  <div key="b" className="ia ia-woche" aria-hidden="true">
    <div className="ia-tage">{['Mo', 'Di', 'Mi', 'Do', 'Fr'].map((t, n) => <span key={t} className={n === 0 ? 'on' : ''}>{t}<b>{14 + n}</b><i className={n === 2 ? 'art-vertrag' : n === 4 ? 'art-ausweis' : ''} /></span>)}</div>
    <div className="ia-held"><small>Heute dran</small><b>Alte Wohnung kündigen</b><span className="ia-btns"><em>Ansehen</em><em className="soft">Erledigt</em></span></div>
  </div>,
  // 3) Alles sortiert – auch für die Familie
  <div key="c" className="ia ia-ordner" aria-hidden="true">
    <span className="ia-o art-brief"><Mail size={16} /><b>Briefe</b></span>
    <span className="ia-o art-vertrag"><FileSignature size={16} /><b>Verträge</b></span>
    <span className="ia-o art-ausweis"><IdCard size={16} /><b>Ausweise</b></span>
    <span className="ia-o art-steuer"><Receipt size={16} /><b>Steuer</b></span>
  </div>,
]

const SLIDES = [
  { title: 'Fotografier deinen Papierkram', text: 'Brief, Vertrag oder Ausweis: Livoja erkennt, was es ist, und erklärt dir in einfachen Worten, was zu tun ist.' },
  { title: 'Keine Frist mehr verpassen', text: 'Livoja merkt sich jede Frist und erinnert dich rechtzeitig. Was heute dran ist, siehst du sofort.' },
  { title: 'Alles an einem Ort', text: 'Briefe, Verträge, Ausweise und Steuer – ordentlich sortiert und sicher gespeichert. Auf Wunsch gemeinsam mit deiner Familie.' },
]

/** Willkommens-Bildschirme vor der Anmeldung (zum Wischen) */
export function IntroScreen({ onDone }: { onDone: (mode: 'signup' | 'login') => void }) {
  const [i, setI] = useState(0)
  const track = useRef<HTMLDivElement>(null)
  const go = (n: number) => track.current?.scrollTo({ left: n * track.current.clientWidth, behavior: 'smooth' })
  const finish = (mode: 'signup' | 'login') => { markSeen(); onDone(mode) }
  const last = i === SLIDES.length - 1

  return (
    <div className="intro">
      <div className="intro-top">
        <LogoMark size={34} nurWeg />
        {!last && <button className="link-btn" onClick={() => finish('signup')}>Überspringen</button>}
      </div>
      <div className="intro-track" ref={track} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {SLIDES.map((s, n) => (
          <section key={s.title} className="intro-slide" aria-hidden={n !== i}>
            <div className="intro-art">{ART[n]}</div>
            <h1>{s.title}</h1>
            <p>{s.text}</p>
          </section>
        ))}
      </div>
      <div className="intro-dots" role="tablist" aria-label="Seiten">
        {SLIDES.map((s, n) => <button key={s.title} role="tab" aria-selected={n === i} aria-label={`Seite ${n + 1}`} className={n === i ? 'on' : ''} onClick={() => go(n)} />)}
      </div>
      <div className="intro-actions">
        {last
          ? <button className="btn block big" onClick={() => finish('signup')}>Konto erstellen <ArrowRight size={20} /></button>
          : <button className="btn block big" onClick={() => go(i + 1)}>Weiter <ArrowRight size={20} /></button>}
        <button className="link-btn center" onClick={() => finish('login')}>Ich habe schon ein Konto</button>
      </div>
    </div>
  )
}
