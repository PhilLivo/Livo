import { useRef, useState, type ReactElement } from 'react'
import { ArrowRight } from 'lucide-react'
import { LogoMark } from '../components/Logo'

const KEY = 'livo-intro-seen'
export const introSeen = () => { try { return localStorage.getItem(KEY) === '1' } catch { return true } }
const markSeen = () => { try { localStorage.setItem(KEY, '1') } catch { /* egal */ } }

/** Linien-Illustrationen im Fristo-Stil */
const ART: ReactElement[] = [
  // Fristen im Blick: Kalenderblatt mit Haken und Glocke
  <g key="a">
    <rect x="34" y="40" width="104" height="96" rx="16" />
    <path d="M34 66h104" />
    <path d="M60 30v20M112 30v20" />
    <path d="m58 98 12 12 22-24" strokeWidth="6" />
    <path d="M100 104h20M100 118h14" opacity=".55" />
    <path d="M150 34c8 0 14 6 14 14v12l6 8h-40l6-8V48c0-8 6-14 14-14z" />
    <path d="M144 72c1 4 3 6 6 6s5-2 6-6" />
    <path d="M24 150h124" opacity=".4" />
  </g>,
  // Behördenkram verstehen: Brief mit Lupe und Funken
  <g key="b">
    <rect x="30" y="34" width="96" height="116" rx="12" />
    <path d="M48 62h44M48 78h60M48 94h52M48 110h36" opacity=".55" />
    <circle cx="124" cy="112" r="24" />
    <path d="m141 129 20 20" strokeWidth="7" />
    <path d="M116 112h16M124 104v16" opacity=".8" />
    <path d="M150 40l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" />
  </g>,
  // Gemeinsam planen: zwei Personen unter einem Dach
  <g key="c">
    <path d="M24 86 96 34l72 52" />
    <circle cx="74" cy="92" r="14" />
    <circle cx="118" cy="92" r="14" />
    <path d="M48 146c0-17 12-28 26-28s26 11 26 28" />
    <path d="M92 146c0-17 12-28 26-28s26 11 26 28" />
    <path d="M96 64c-4-5-12-3-12 3 0 6 12 12 12 12s12-6 12-12c0-6-8-8-12-3z" />
  </g>,
]

const SLIDES = [
  { title: 'Alle Fristen im Blick', text: 'Umzug, Baby, Hochzeit, Jobwechsel und mehr: Fristo erstellt dir einen passenden Plan und erinnert dich rechtzeitig.' },
  { title: 'Behördenkram, einfach erklärt', text: 'Briefe verstehen, wissen was du mitbringen musst, fertige Musterbriefe und das zuständige Amt – alles an einem Ort.' },
  { title: 'Gemeinsam planen', text: 'Teile Projekte mit Partner:in oder Familie und frag den KI-Assistenten, wenn du nicht weiterweißt.' },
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
            <div className="intro-art">
              <svg viewBox="0 0 192 176" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ART[n]}</svg>
            </div>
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
