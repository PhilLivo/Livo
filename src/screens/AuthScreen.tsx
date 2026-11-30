import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Loader2, Lock, Mail } from 'lucide-react'
import { LogoMark } from '../components/Logo'
import { authErrorText, supabase } from '../data/cloud'
import { useStore } from '../data/store'

/** Anmeldung ohne Passwort: E-Mail eingeben → Code aus der Mail eintippen. */
export default function AuthScreen() {
  const { profile, tasks } = useStore()
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [wait, setWait] = useState(0)
  const hasLocalData = !!profile || tasks.length > 0

  useEffect(() => {
    if (!wait) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const sendCode = async () => {
    const mail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { setError('Bitte gib eine gültige E-Mail-Adresse ein.'); return }
    setBusy(true); setError('')
    const { error: err } = await supabase!.auth.signInWithOtp({ email: mail, options: { shouldCreateUser: true } })
    setBusy(false)
    if (err) { setError(authErrorText(err)); return }
    setEmail(mail); setStep('code'); setCode(''); setWait(60)
  }

  const verify = async () => {
    const token = code.replace(/\D/g, '')
    if (token.length < 6) { setError('Bitte gib den Code aus der E-Mail ein.'); return }
    setBusy(true); setError('')
    const { error: err } = await supabase!.auth.verifyOtp({ email, token, type: 'email' })
    setBusy(false)
    if (err) setError(authErrorText(err))
    // Bei Erfolg schaltet die App automatisch weiter.
  }

  return (
    <div className="onboarding auth">
      <div className="ob-head"><LogoMark size={56} /></div>

      {step === 'email' ? (
        <form className="ob-body" onSubmit={(e) => { e.preventDefault(); sendCode() }}>
          <h1>{hasLocalData ? 'Sichere deine Daten' : 'Willkommen bei Livo'}</h1>
          <p className="ob-lead">
            {hasLocalData
              ? 'Melde dich an, damit deine Projekte und Aufgaben sicher online gespeichert sind. Alles, was du schon eingetragen hast, wird übernommen.'
              : 'Dein Begleiter für Umzug, Geburt, Hochzeit, Jobwechsel und Trennung. Melde dich mit deiner E-Mail-Adresse an, ganz ohne Passwort.'}
          </p>
          <label>E-Mail-Adresse
            <input id="auth-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email}
              onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="name@beispiel.de" />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="btn block big" type="submit" disabled={busy}>
            {busy ? <Loader2 size={20} className="spin" /> : <Mail size={20} />} Code per E-Mail senden
          </button>
          <p className="ob-small"><Lock size={13} /> Deine Daten werden verschlüsselt übertragen und in der EU gespeichert.</p>
        </form>
      ) : (
        <form className="ob-body" onSubmit={(e) => { e.preventDefault(); verify() }}>
          <h1>Code eingeben</h1>
          <p className="ob-lead">Wir haben dir einen Code an <strong>{email}</strong> geschickt. Schau auch im Spam-Ordner nach.</p>
          <label>Code aus der E-Mail
            <input id="auth-code" className="code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code}
              onChange={(e) => { setCode(e.target.value.replace(/[^\d]/g, '')); setError('') }} placeholder="123456" autoFocus />
          </label>
          {error && <p className="form-error">{error}</p>}
          <button className="btn block big" type="submit" disabled={busy}>
            {busy ? <Loader2 size={20} className="spin" /> : <ArrowRight size={20} />} Anmelden
          </button>
          <div className="auth-links">
            <button type="button" className="link-btn" onClick={() => { setStep('email'); setError('') }}><ArrowLeft size={16} /> Andere E-Mail</button>
            <button type="button" className="link-btn" disabled={wait > 0 || busy} onClick={sendCode}>
              {wait > 0 ? `Neuer Code in ${wait} s` : 'Code erneut senden'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
