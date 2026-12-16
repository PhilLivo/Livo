import { useState } from 'react'
import { ArrowLeft, Check, Eye, EyeOff, KeyRound, Loader2, LogIn, Mail, ShieldCheck, UserPlus } from 'lucide-react'
import { LogoMark } from '../components/Logo'
import { authErrorText, sendPasswordReset, supabase, useCloud } from '../data/cloud'
import { useStore } from '../data/store'
import { LegalOverlay, type LegalPage } from './Legal'
import { gemerkteEinladung } from '../data/einladen'
import { Gift } from 'lucide-react'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
import { MIN_PASSWORD } from '../data/cloud'
import { Lightbulb } from 'lucide-react'
export { MIN_PASSWORD }

/** Anmeldung bzw. Registrierung mit E-Mail und Passwort. */
export default function AuthScreen({ startMode = 'signup' }: { startMode?: 'signup' | 'login' }) {
  const { profile, tasks } = useStore()
  const hasLocalData = !!profile || tasks.length > 0
  const { linkError } = useCloud()
  const [mode, setMode] = useState<'signup' | 'login'>(linkError ? 'login' : startMode)
  const [forgot, setForgot] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(linkError)
  const [info, setInfo] = useState('')

  const submit = async () => {
    const mail = email.trim().toLowerCase()
    if (!EMAIL_RE.test(mail)) { setError('Bitte gib eine gültige E-Mail-Adresse ein.'); return }
    if (password.length < MIN_PASSWORD) { setError(`Das Passwort muss mindestens ${MIN_PASSWORD} Zeichen lang sein.`); return }
    if (mode === 'signup' && !consent) { setError('Bitte stimme der Datenschutzerklärung zu.'); return }
    setBusy(true); setError(''); setInfo('')
    if (mode === 'signup') {
      const { data, error: err } = await supabase!.auth.signUp({ email: mail, password, options: { emailRedirectTo: `${location.origin}/` } }) // Link in der Mail führt zurück zu Livoja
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

  if (forgot) return (
    <div className="onboarding auth">
      <div className="ob-head"><LogoMark size={48} nurWeg /></div>
      <ForgotPassword initialEmail={email} onBack={(mail) => { setForgot(false); setEmail(mail); setError(''); setInfo('') }} />
    </div>
  )

  return (
    <div className="onboarding auth">
      <div className="ob-head"><LogoMark size={48} nurWeg /></div>

      <form className="ob-body" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <h1>{hasLocalData && mode === 'signup' ? 'Sichere deine Daten' : mode === 'signup' ? 'Willkommen bei Livoja' : 'Willkommen zurück'}</h1>
        <p className="ob-lead">
          {mode === 'login'
            ? 'Melde dich mit deiner E-Mail-Adresse und deinem Passwort an.'
            : hasLocalData
              ? 'Erstelle ein Konto, damit deine Projekte und Aufgaben sicher online gespeichert sind. Alles, was du schon eingetragen hast, wird übernommen.'
              : 'Fotografier deinen Papierkram – Livoja versteht ihn, merkt sich die Fristen und erinnert dich rechtzeitig. Mit einem Konto ist alles auf jedem Gerät sicher.'}
        </p>
        {mode === 'signup' && gemerkteEinladung() && <p className="ob-geschenk"><Gift size={16} /> Du wurdest eingeladen: 1 Monat Livoja Plus geschenkt</p>}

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
        {mode === 'login' && <button type="button" className="link-btn forgot-link" onClick={() => setForgot(true)}>Passwort vergessen?</button>}
        {mode === 'signup' && (
          <label className="consent">
            <input id="auth-consent" type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); setError('') }} />
            <span>Ich habe die <button type="button" className="inline-link" onClick={() => setLegal('datenschutz')}>Datenschutzerklärung</button> gelesen und willige ein, dass Livoja meine Angaben verarbeitet, auch sensible wie eine Schwangerschaft.</span>
          </label>
        )}
        {error && <p className="form-error">{error}</p>}
        {info && <p className="saved-note">{info}</p>}
        <button className="btn block big" type="submit" disabled={busy}>
          {busy ? <Loader2 size={20} className="spin" /> : mode === 'signup' ? <UserPlus size={20} /> : <LogIn size={20} />}
          {mode === 'signup' ? ' Konto erstellen' : ' Anmelden'}
        </button>
        <p className="ob-small ob-trust"><ShieldCheck size={15} /> Verschlüsselt · in der EU gespeichert</p>
        <p className="legal-links">
          <button type="button" className="legal-link" onClick={() => setLegal('datenschutz')}>Datenschutz</button>
          <button type="button" className="legal-link" onClick={() => setLegal('impressum')}>Impressum</button>
        </p>
      </form>
      {legal && <LegalOverlay page={legal} onClose={() => setLegal(null)} />}
    </div>
  )
}

/** E-Mail mit Link zum Zurücksetzen anfordern. */
function ForgotPassword({ initialEmail, onBack }: { initialEmail: string; onBack: (email: string) => void }) {
  const [email, setEmail] = useState(initialEmail)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const send = async () => {
    const mail = email.trim().toLowerCase()
    if (!EMAIL_RE.test(mail)) { setError('Bitte gib eine gültige E-Mail-Adresse ein.'); return }
    setBusy(true); setError('')
    try { await sendPasswordReset(mail); setSent(true) } catch (e) { setError(authErrorText(e)) } finally { setBusy(false) }
  }
  return (
    <form className="ob-body" onSubmit={(e) => { e.preventDefault(); send() }}>
      <button type="button" className="ob-back" onClick={() => onBack(email)}><ArrowLeft size={18} /> Zurück zur Anmeldung</button>
      <h1>Passwort vergessen?</h1>
      {sent ? (
        <>
          <p className="ob-lead">Wenn es für <strong>{email.trim()}</strong> ein Konto gibt, haben wir dir gerade eine E-Mail geschickt.</p>
          <div className="card pad reset-steps">
            <p><Mail size={18} /> Öffne die E-Mail „Passwort zurücksetzen“ und tippe auf den Link.</p>
            <p><KeyRound size={18} /> Leg dort ein neues Passwort fest.</p>
            <p><Check size={18} /> Danach kannst du dich überall mit dem neuen Passwort anmelden.</p>
          </div>
          <p className="ob-small">Keine Mail da? Schau im Spam-Ordner nach oder warte eine Minute.</p>
          <button type="button" className="btn ghost block" onClick={() => setSent(false)}>Erneut senden</button>
        </>
      ) : (
        <>
          <p className="ob-lead">Kein Problem. Gib deine E-Mail-Adresse ein, dann schicken wir dir einen Link, mit dem du ein neues Passwort festlegen kannst.</p>
          <label>E-Mail-Adresse
            <input id="reset-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email}
              onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="name@beispiel.de" />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="btn block big" type="submit" disabled={busy}>{busy ? <Loader2 size={20} className="spin" /> : <Mail size={20} />} Link senden</button>
        </>
      )}
    </form>
  )
}

/** Nach dem Link aus der Mail: neues Passwort festlegen. */
export function NewPasswordScreen() {
  const { finishRecovery, session } = useCloud()
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const standalone = typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone)').matches

  const save = async () => {
    if (password.length < MIN_PASSWORD) { setError(`Das Passwort muss mindestens ${MIN_PASSWORD} Zeichen lang sein.`); return }
    setBusy(true); setError('')
    const { error: err } = await supabase!.auth.updateUser({ password })
    setBusy(false)
    if (err) { setError(authErrorText(err)); return }
    setDone(true)
  }

  return (
    <div className="onboarding auth">
      <div className="ob-head"><LogoMark size={48} nurWeg /></div>
      {done ? (
        <section className="ob-body">
          <h1>Passwort geändert</h1>
          <p className="ob-lead">Dein neues Passwort ist gespeichert. Ab jetzt meldest du dich damit an.</p>
          {!standalone && <p className="hint-inline"><Lightbulb size={16} /> Hast du Livoja auf dem Home-Bildschirm? Dann öffne die App jetzt dort und melde dich mit dem neuen Passwort an.</p>}
          <button className="btn block big" onClick={finishRecovery}>Weiter zu Livoja</button>
        </section>
      ) : (
        <form className="ob-body" onSubmit={(e) => { e.preventDefault(); save() }}>
          <h1>Neues Passwort</h1>
          <p className="ob-lead">Leg ein neues Passwort für <strong>{session?.user.email}</strong> fest.</p>
          <label>{`Neues Passwort (mind. ${MIN_PASSWORD} Zeichen)`}
            <span className="pw-field">
              <input id="new-password" type={show ? 'text' : 'password'} autoComplete="new-password" value={password}
                onChange={(e) => { setPassword(e.target.value); setError('') }} autoFocus />
              <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Passwort verbergen' : 'Passwort anzeigen'}>
                {show ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </span>
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="btn block big" type="submit" disabled={busy}>{busy ? <Loader2 size={20} className="spin" /> : <KeyRound size={20} />} Passwort speichern</button>
        </form>
      )}
    </div>
  )
}
