import { useState } from 'react'
import { Bug, Check, Heart, Lightbulb, Loader2, Mail, Send, X } from 'lucide-react'
import { Page } from './Screens'
import { DatenschutzContent } from './Datenschutz'

/** Anbieterangaben nach § 5 DDG – hier zentral pflegen. */
export const ANBIETER = {
  name: 'Phil Steinkirchner',
  email: 'Phil.steinkirchner@gmail.com',
}

export function ImpressumContent() {
  return (
    <div className="legal">
      <section className="card pad">
        <h3>Angaben gemäß § 5 DDG</h3>
        <p>{ANBIETER.name}</p>
        <p className="muted small">Fristo ist noch in der Testphase. Die vollständige Anschrift wird vor der Veröffentlichung ergänzt.</p>
      </section>
      <section className="card pad">
        <h3>Kontakt</h3>
        <p>E-Mail: <a href={`mailto:${ANBIETER.email}`}>{ANBIETER.email}</a><br />
          Kontaktformular: siehe unten</p>
      </section>
      <section className="card pad">
        <h3>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h3>
        <p>{ANBIETER.name}</p>
      </section>
      <section className="card pad">
        <h3>Verbraucherstreitbeilegung</h3>
        <p>Ich bin nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
      </section>
      <section className="card pad">
        <h3>Haftung für Inhalte</h3>
        <p>Fristo gibt allgemeine Hinweise und ersetzt keine Rechts-, Steuer- oder Finanzberatung. Inhalte, die von der KI erstellt werden, werden automatisch erzeugt und können Fehler enthalten. Fristen, Beträge und Zuständigkeiten bitte im Zweifel bei der zuständigen Stelle prüfen.</p>
      </section>
      <section className="card pad">
        <h3>Haftung für Links</h3>
        <p>Fristo enthält Links zu Websites Dritter, z. B. Behörden. Für deren Inhalte sind ausschließlich die jeweiligen Anbieter verantwortlich. Werden mir Rechtsverstöße bekannt, entferne ich solche Links umgehend.</p>
      </section>
      <ContactForm />
    </div>
  )
}

/** Schickt ein Formular an Netlify Forms (Felder müssen in index.html angemeldet sein). */
export async function sendForm(name: string, fields: Record<string, string>) {
  const body = new URLSearchParams({ 'form-name': name, ...fields, 'bot-field': '' })
  const res = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() })
  if (!res.ok) throw new Error(String(res.status))
}

/** Kontaktformular als zweiter schneller Kontaktweg – läuft über Netlify Forms. */
export function ContactForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [text, setText] = useState('')
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'error'>('idle')
  const [error, setError] = useState('')

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Bitte gib deine E-Mail-Adresse an, damit ich antworten kann.'); return }
    if (text.trim().length < 5) { setError('Bitte schreib eine kurze Nachricht.'); return }
    setState('busy'); setError('')
    try {
      await sendForm('kontakt', { name: name.trim(), email: email.trim(), nachricht: text.trim() })
      setState('ok'); setName(''); setEmail(''); setText('')
    } catch {
      setState('error')
      setError(`Senden hat nicht geklappt. Schreib mir gern direkt an ${ANBIETER.email}.`)
    }
  }

  return (
    <form className="card pad contact-form" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <h3><Mail size={18} /> Kontaktformular</h3>
      {state === 'ok' ? (
        <p className="saved-note"><Check size={16} /> Danke! Deine Nachricht ist angekommen. Ich melde mich so schnell wie möglich.</p>
      ) : (
        <>
          <label>Name (optional)<input id="kontakt-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
          <label>E-Mail-Adresse<input id="kontakt-email" type="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} autoComplete="email" /></label>
          <label>Nachricht<textarea id="kontakt-text" rows={4} value={text} onChange={(e) => { setText(e.target.value); setError('') }} /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="btn block" disabled={state === 'busy'}>{state === 'busy' ? <Loader2 size={18} className="spin" /> : <Send size={18} />} Nachricht senden</button>
          <p className="privacy">Deine Angaben werden nur zur Beantwortung deiner Anfrage verwendet und über unseren Hoster Netlify übermittelt.</p>
        </>
      )}
    </form>
  )
}

export function ImpressumScreen() {
  return <Page title="Impressum"><ImpressumContent /></Page>
}

export function DatenschutzScreen() {
  return <Page title="Datenschutz"><DatenschutzContent /></Page>
}

export type LegalPage = 'impressum' | 'datenschutz'

/** Vollbild-Ansicht für Seiten ohne Navigation (z. B. Anmeldung). */
export function LegalOverlay({ page, onClose }: { page: LegalPage; onClose: () => void }) {
  const title = page === 'impressum' ? 'Impressum' : 'Datenschutz'
  return (
    <div className="legal-overlay" role="dialog" aria-label={title}>
      <div className="legal-overlay-head">
        <h2>{title}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Schließen"><X size={20} /></button>
      </div>
      {page === 'impressum' ? <ImpressumContent /> : <DatenschutzContent />}
    </div>
  )
}

// ---------- Feedback ----------
const KINDS = [
  { id: 'problem', label: 'Problem', icon: Bug, placeholder: 'Was ist passiert? Was hast du vorher gemacht?' },
  { id: 'idee', label: 'Idee', icon: Lightbulb, placeholder: 'Was würde dir in Fristo helfen?' },
  { id: 'lob', label: 'Lob', icon: Heart, placeholder: 'Was gefällt dir an Fristo?' },
] as const

export function FeedbackScreen({ email: accountEmail, version }: { email?: string; version: string }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]['id']>('problem')
  const [text, setText] = useState('')
  const [email, setEmail] = useState(accountEmail ?? '')
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'error'>('idle')
  const [error, setError] = useState('')
  const current = KINDS.find((k) => k.id === kind)!
  const device = `${navigator.userAgent.match(/iPhone|iPad|Android|Macintosh|Windows/)?.[0] ?? 'Unbekannt'} · ${window.innerWidth}×${window.innerHeight}${matchMedia('(display-mode: standalone)').matches ? ' · Home-Bildschirm' : ' · Browser'}`

  const submit = async () => {
    if (text.trim().length < 5) { setError('Bitte schreib kurz, worum es geht.'); return }
    setState('busy'); setError('')
    try {
      await sendForm('feedback', { art: current.label, nachricht: text.trim(), email: email.trim(), version, geraet: device })
      setState('ok'); setText('')
    } catch {
      setState('error'); setError(`Senden hat nicht geklappt. Schreib mir gern direkt an ${ANBIETER.email}.`)
    }
  }

  return (
    <Page title="Feedback">
      {state === 'ok' ? (
        <section className="card pad feedback-done">
          <span className="task-icon tone-green"><Check size={22} /></span>
          <h3>Danke für dein Feedback!</h3>
          <p className="muted">Jede Nachricht hilft, Fristo besser zu machen.{email ? ' Wenn nötig, melde ich mich bei dir.' : ''}</p>
          <button className="btn ghost block" onClick={() => setState('idle')}>Noch etwas senden</button>
        </section>
      ) : (
        <form className="card pad contact-form" onSubmit={(e) => { e.preventDefault(); submit() }}>
          <div className="seg seg3 feedback-kinds">
            {KINDS.map((k) => (
              <button type="button" key={k.id} className={kind === k.id ? 'on' : ''} onClick={() => setKind(k.id)}><k.icon size={16} /> {k.label}</button>
            ))}
          </div>
          <label>Deine Nachricht<textarea id="feedback-text" rows={6} value={text} placeholder={current.placeholder} onChange={(e) => { setText(e.target.value); setError('') }} /></label>
          <label>E-Mail für Rückfragen (optional)<input id="feedback-email" type="email" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          {error && <p className="form-error">{error}</p>}
          <button className="btn block" disabled={state === 'busy'}>{state === 'busy' ? <Loader2 size={18} className="spin" /> : <Send size={18} />} Senden</button>
          <p className="privacy">Mitgeschickt werden App-Version ({version}) und Gerätetyp ({device}), damit ich Probleme nachvollziehen kann.</p>
        </form>
      )}
    </Page>
  )
}
