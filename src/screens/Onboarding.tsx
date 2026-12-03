import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, ArrowLeft, ArrowRight } from 'lucide-react'
import { LogoMark } from '../components/Logo'
import { EventPicker } from '../components/Sheets'
import { Avatar } from '../components/ui'
import { LIFE_EVENTS, useStore, type LifeEventType, type Profile } from '../data/store'
import { QUESTIONS, templateFor, type Answers } from '../data/templates'
import { saveAnswers, SituationQuestions } from '../components/Situation'

/** Verkleinert ein Foto auf 256 px, damit es in den lokalen Speicher passt. */
function resizePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const size = 256
      const c = document.createElement('canvas')
      c.width = c.height = size
      const s = Math.min(img.width, img.height)
      c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size)
      URL.revokeObjectURL(img.src)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = reject
    img.src = URL.createObjectURL(file)
  })
}

export function ProfileFields({ value, onChange }: {
  value: Omit<Profile, 'createdAt'>
  onChange: (v: Omit<Profile, 'createdAt'>) => void
}) {
  const [photoError, setPhotoError] = useState('')
  return (
    <div className="profile-fields">
      <label className="photo-pick">
        <Avatar profile={value} size={96} />
        <span className="photo-badge"><Camera size={18} /></span>
        <input type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          try { onChange({ ...value, photo: await resizePhoto(f) }); setPhotoError('') }
          catch { setPhotoError('Das Foto konnte nicht geladen werden.') }
        }} />
      </label>
      {photoError && <p className="form-error">{photoError}</p>}
      {value.photo && (
        <button type="button" className="link-btn" onClick={() => onChange({ ...value, photo: undefined })}>Foto entfernen</button>
      )}
      <label>Wie heißt du?
        <input id="profile-name" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} placeholder="Vorname" autoComplete="given-name" />
      </label>
      <label><span>Wo wohnst du? <span className="opt">(optional)</span></span>
        <input id="profile-city" value={value.city ?? ''} onChange={(e) => onChange({ ...value, city: e.target.value })} placeholder="z. B. Stuttgart" autoComplete="address-level2" />
      </label>
    </div>
  )
}

export default function Onboarding({ skipWelcome = false }: { skipWelcome?: boolean }) {
  const { saveProfile, addProject } = useStore()
  const navigate = useNavigate()
  const [step, setStep] = useState(skipWelcome ? 1 : 0)
  useEffect(() => { window.scrollTo(0, 0) }, [step])
  const [profile, setProfile] = useState<Omit<Profile, 'createdAt'>>({ name: '' })
  const [error, setError] = useState('')
  const [type, setType] = useState<LifeEventType>('umzug')
  const [date, setDate] = useState('')
  const [answers, setAnswers] = useState<Answers>({})
  const count = templateFor(type, answers).length

  const finish = (withProject: boolean) => {
    saveProfile({ ...profile, name: profile.name.trim(), city: profile.city?.trim() || undefined })
    if (withProject) {
      const p = addProject({ type, title: LIFE_EVENTS[type].defaultTitle, date: date || undefined }, true, answers)
      saveAnswers(p.id, answers)
      navigate(`/projekt/${p.id}`)
    } else navigate('/')
  }

  return (
    <div className="onboarding">
      <div className="ob-head">
        <LogoMark size={56} />
        <div className="ob-steps">{[0, 1, 2, 3].map((i) => <span key={i} className={i <= step ? 'on' : ''} />)}</div>
      </div>

      {step === 0 && (
        <section className="ob-body">
          <h1>Willkommen bei Livo</h1>
          <p className="ob-lead">Dein Begleiter für die großen Momente im Leben – vom Umzug über die Geburt bis zur Rente. Wir planen jeden Schritt mit dir, mit Fristen, Erinnerungen und Hilfe bei Behördenkram.</p>
          <button className="btn block big" onClick={() => setStep(1)}>Profil erstellen <ArrowRight size={20} /></button>
          <p className="ob-small">Deine Daten bleiben vorerst nur auf diesem Gerät gespeichert.</p>
        </section>
      )}

      {step === 1 && (
        <form className="ob-body" onSubmit={(e) => {
          e.preventDefault()
          if (!profile.name.trim()) { setError('Bitte gib deinen Namen ein.'); return }
          setStep(2)
        }}>
          <h1>Dein Profil</h1>
          <p className="ob-lead">Damit Livo dich persönlich ansprechen kann.</p>
          <ProfileFields value={profile} onChange={(v) => { setProfile(v); setError('') }} />
          {error && <p className="form-error">{error}</p>}
          <button className="btn block big" type="submit">Weiter <ArrowRight size={20} /></button>
        </form>
      )}

      {step === 2 && (
        <form className="ob-body" onSubmit={(e) => { e.preventDefault(); if (QUESTIONS[type].length) setStep(3); else finish(true) }}>
          <h1>Was steht bei dir an, {profile.name.trim()}?</h1>
          <p className="ob-lead">Wähle dein erstes Lebensprojekt. Livo schlägt dir passende Aufgaben vor, die du jederzeit ändern kannst.</p>
          <EventPicker value={type} onChange={(t) => { setType(t); setAnswers({}) }} />
          <label><span>{LIFE_EVENTS[type].dateLabel} <span className="opt">(optional, für Fristen)</span></span>
            <input id="ob-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <button className="btn block big" type="submit">
            {QUESTIONS[type].length ? 'Weiter' : 'Projekt anlegen'} <ArrowRight size={20} />
          </button>
          <button type="button" className="link-btn center" onClick={() => finish(false)}>Überspringen, ich starte leer</button>
        </form>
      )}

      {step === 3 && (
        <form className="ob-body" onSubmit={(e) => { e.preventDefault(); finish(true) }}>
          <button type="button" className="ob-back" onClick={() => setStep(2)}><ArrowLeft size={18} /> Zurück</button>
          <h1>Kurz zu deiner Situation</h1>
          <p className="ob-lead">{LIFE_EVENTS[type].label}: Ein paar Fragen, damit Livo nur Aufgaben vorschlägt, die wirklich zu dir passen.</p>
          <SituationQuestions type={type} value={answers} onChange={setAnswers} bare />
          <button className="btn block big" type="submit">Los geht’s mit {count} Aufgaben <ArrowRight size={20} /></button>
          <button type="button" className="link-btn center" onClick={() => { setAnswers({}); finish(true) }}>Fragen überspringen</button>
        </form>
      )}
    </div>
  )
}
