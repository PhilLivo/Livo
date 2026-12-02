import { useState } from 'react'
import { Eye, EyeOff, Loader2, Lock, LogIn, UserPlus } from 'lucide-react'
import { LogoMark } from '../components/Logo'
import { authErrorText, supabase } from '../data/cloud'
import { useStore } from '../data/store'
import { LegalOverlay, type LegalPage } from './Legal'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const MIN_PASSWORD = 8

/** Anmeldung bzw. Registrierung mit E-Mail und Passwort. */
export default function AuthScreen() {
  const { profile, tasks } = useStore()
  const hasLocalData = !!profile || tasks.length > 0
  const [mode, setMode] = useState<'signup' | 'login'>('signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')

  const submit = async () => {
    const mail = email.trim().toLowerCase()
    if (!EMAIL_RE.test(mail)) { setError('Bitte gib eine gültige E-Mail-Adresse ein.'); return }
    if (password.length < MIN_PASSWORD) { setError(`Das Passwort muss mindestens ${MIN_PASSWORD} Zeichen lang sein.`); return }
    if (mode === 'signup' && !consent) { setError('Bitte stimme der Datenschutzerklärung zu.'); return }
    setBusy(true); setError(''); setInfo('')
    if (mode === 'signup') {
      const { data, error: err } = await supabase!.auth.signUp({ email: mail, password })
      setBusy(false)
      if (err) { setError(authErrorText(err)); return }
      // Supabase meldet bei bereits vorhandener E-Mail (aus Datenschutzgründen) keinen Fehler, aber ein Konto ohne Identitäten
      if (data.user && data.user.identities?.length === 0) { setMode('login'); setError('Für diese E-Mail gibt es schon ein Konto. Bitte melde dich an.'); return }
      if (!data.session) setInfo('Fast geschafft: Bitte bestätige deine E-Mail-Adresse über den Link, den wir dir geschickt haben, und melde dich dann hier an.')
      // Mit Sitzung schaltet die App automatisch weiter.
    } else {
      const { error: err } = await supabase!.auth.signInWithPassword({ email: mail, password })
      setBusy(false)
      if (err) setError(authErrorText(err))
    }
  }

  const [legal, setLegal] = useState<LegalPage | null>(null)
  const [consent, setConsent] = useState(false)
  const switchMode = (m: 'signup' | 'login') => { setMode(m); setError(''); setInfo('') }

  return (
    <div className="onboarding auth">
      <div className="ob-head"><LogoMark size={56} /></div>

      <form className="ob-body" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <h1>{hasLocalData && mode === 'signup' ? 'Sichere deine Daten' : mode === 'signup' ? 'Willkommen bei Livo' : 'Willkommen zurück'}</h1>
        <p className="ob-lead">
          {mode === 'login'
            ? 'Melde dich mit deiner E-Mail-Adresse und deinem Passwort an.'
            : hasLocalData
              ? 'Erstelle ein Konto, damit deine Projekte und Aufgaben sicher online gespeichert sind. Alles, was du schon eingetragen hast, wird übernommen.'
              : 'Dein Begleiter für Umzug, Geburt, Hochzeit, Jobwechsel und Trennung. Erstelle ein Konto, damit deine Daten auf allen Geräten sicher sind.'}
        </p>

        <div className="seg">
          <button type="button" className={mode === 'signup' ? 'on' : ''} onClick={() => switchMode('signup')}>Konto erstellen</button>
          <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => switchMode('login')}>Anmelden</button>
        </div>

        <label>E-Mail-Adresse
          <input id="auth-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email}
            onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="name@beispiel.de" />
        </label>
        <label>{mode === 'signup' ? `Passwort (mind. ${MIN_PASSWORD} Zeichen)` : 'Passwort'}
          <span className="pw-field">
            <input id="auth-password" type={show ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password} onChange={(e) => { setPassword(e.target.value); setError('') }} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Passwort verbergen' : 'Passwort anzeigen'}>
              {show ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </span>
        </label>
        {mode === 'signup' && (
          <label className="consent">
            <input id="auth-consent" type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setError('') }} />
            <span>Ich habe die <button type="button" className="inline-link" onClick={() => setLegal('datenschutz')}>Datenschutzerklärung</button> gelesen und willige ein, dass Livo meine Angaben verarbeitet, auch sensible wie eine Schwangerschaft.</span>
          </label>
        )}
        {error && <p className="form-error">{error}</p>}
        {info && <p className="saved-note">{info}</p>}
        <button className="btn block big" type="submit" disabled={busy}>
          {busy ? <Loader2 size={20} className="spin" /> : mode === 'signup' ? <UserPlus size={20} /> : <LogIn size={20} />}
          {mode === 'signup' ? ' Konto erstellen' : ' Anmelden'}
        </button>
        <p className="ob-small"><Lock size={13} /> Deine Daten werden verschlüsselt übertragen und in der EU gespeichert.</p>
        <p className="legal-links">
          <button type="button" className="legal-link" onClick={() => setLegal('datenschutz')}>Datenschutz</button>
          <button type="button" className="legal-link" onClick={() => setLegal('impressum')}>Impressum</button>
        </p>
      </form>
      {legal && <LegalOverlay page={legal} onClose={() => setLegal(null)} />}
    </div>
  )
}
