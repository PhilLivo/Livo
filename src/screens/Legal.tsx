import { useState } from 'react'
import { Check, Loader2, Mail, Send, X } from 'lucide-react'
import { Page } from './Screens'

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
        <p className="muted small">Livo ist noch in der Testphase. Die vollständige Anschrift wird vor der Veröffentlichung ergänzt.</p>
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
        <p>Livo gibt allgemeine Hinweise und ersetzt keine Rechts-, Steuer- oder Finanzberatung. Inhalte, die von der KI erstellt werden, werden automatisch erzeugt und können Fehler enthalten. Fristen, Beträge und Zuständigkeiten bitte im Zweifel bei der zuständigen Stelle prüfen.</p>
      </section>
      <section className="card pad">
        <h3>Haftung für Links</h3>
        <p>Livo enthält Links zu Websites Dritter, z. B. Behörden. Für deren Inhalte sind ausschließlich die jeweiligen Anbieter verantwortlich. Werden mir Rechtsverstöße bekannt, entferne ich solche Links umgehend.</p>
      </section>
      <ContactForm />
    </div>
  )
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
      const body = new URLSearchParams({ 'form-name': 'kontakt', name: name.trim(), email: email.trim(), nachricht: text.trim(), 'bot-field': '' })
      const res = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() })
      if (!res.ok) throw new Error(String(res.status))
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

/** Vollbild-Ansicht für Seiten ohne Navigation (z. B. Anmeldung). */
export function ImpressumOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="legal-overlay" role="dialog" aria-label="Impressum">
      <div className="legal-overlay-head">
        <h2>Impressum</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Schließen"><X size={20} /></button>
      </div>
      <ImpressumContent />
    </div>
  )
}
