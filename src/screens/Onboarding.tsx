import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, ArrowLeft, ArrowRight, Coins, FileText, ListChecks, Lock } from 'lucide-react'
import { LogoMark } from '../components/Logo'
import { EventPicker } from '../components/Sheets'
import { Avatar } from '../components/ui'
import { LIFE_EVENTS, useStore, type LifeEventType, type Profile } from '../data/store'
import { QUESTIONS, templateFor, type Answers } from '../data/templates'
import { saveAnswers, SituationQuestions } from '../components/Situation'
import { FotoScan } from '../components/FotoScan'
import { setPendingDocs } from '../data/pendingDocs'
import { AUSWEIS_ARTEN, AUSWEIS_KEY, loadList, saveList, type Ausweis, type AusweisArt } from '../data/alltag'

/** Schritt beim Einrichten: Wann laufen die wichtigsten Ausweise ab? */
function AusweiseFragen({ value, onChange }: { value: Partial<Record<AusweisArt, string>>; onChange: (v: Partial<Record<AusweisArt, string>>) => void }) {
  const [arten, setArten] = useState<AusweisArt[]>(['personalausweis', 'reisepass', 'fuehrerschein'])
  return (
    <div className="ob-ausweise">
      {arten.map((art) => (
        <div key={art} className="ob-aw">
          <div className="ob-aw-top">
            <b>{AUSWEIS_ARTEN[art].label}</b>
            <FotoScan what="ausweis" klein onResult={(r) => {
              if (!r.ablauf) return
              // Erkannt wurde evtl. ein anderer Ausweis (z. B. Reisepass statt Personalausweis)
              const ziel = r.art === 'sonstiges' ? art : r.art
              if (!arten.includes(ziel)) setArten([...arten, ziel])
              onChange({ ...value, [ziel]: r.ablauf })
            }} />
          </div>
          <label className="ob-aw-datum">Gültig bis<input id={`ob-aw-${art}`} type="date" value={value[art] ?? ''} onChange={(e) => onChange({ ...value, [art]: e.target.value })} /></label>
        </div>
      ))}
    </div>
  )
}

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
  const [withProject, setWithProject] = useState(true)
  const [ausweise, setAusweise] = useState<Partial<Record<AusweisArt, string>>>({})
  const anzahlAusweise = Object.values(ausweise).filter(Boolean).length
  const count = templateFor(type, answers).length

  const finish = (withProject: boolean, ziel = '/') => {
    const neu: Ausweis[] = (Object.entries(ausweise) as [AusweisArt, string][]).filter(([, d]) => d)
      .map(([art, ablauf]) => ({ id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36) + art.slice(0, 2), art, ablauf }))
    if (neu.length) saveList(AUSWEIS_KEY, [...loadList<Ausweis>(AUSWEIS_KEY), ...neu])
    saveProfile({ ...profile, name: profile.name.trim(), city: profile.city?.trim() || undefined })
    if (withProject) {
      const p = addProject({ type, title: LIFE_EVENTS[type].defaultTitle, date: date || undefined }, true, answers)
      saveAnswers(p.id, answers)
      navigate('/', { state: { neu: p.id } })
    } else navigate(ziel)
  }

  return (
    <div className="onboarding">
      <div className="ob-head">
        {step === 0 || (step === 1 && skipWelcome)
          ? <LogoMark size={38} nurWeg />
          : <button type="button" className="ob-backbtn" onClick={() => setStep(step === 5 && !(withProject && QUESTIONS[type].length) ? 3 : step - 1)} aria-label="Zurück"><ArrowLeft size={20} /></button>}
        <div className="ob-steps" aria-label={`Schritt ${step + 1} von 6`}>{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={i <= step ? 'on' : ''} />)}</div>
      </div>

      {step === 0 && (
        <section className="ob-body ob-welcome">
          <div className="ob-preview" aria-hidden="true">
            <div className="obp-focus">
              <small>Erkannt: Brief · Familienkasse</small>
              <b>Widerspruch bis 3. Januar</b>
              <span className="obp-btn">Frist merken</span>
            </div>
            <div className="obp-row">
              <div className="obp-tile"><small>Briefe</small><b>12</b><span>erklärt</span></div>
              <div className="obp-tile"><small>Gespart</small><b>479 €</b><span>im Jahr</span></div>
            </div>
          </div>
          <h1>Willkommen bei Livoja</h1>
          <p className="ob-lead">Fotografier deinen Papierkram – Livoja versteht ihn, merkt sich die Fristen und erinnert dich rechtzeitig.</p>
          <ul className="ob-points">
            <li><span className="sf-ico sm"><Camera size={17} /></span><span><b>Foto machen, fertig</b><small>Briefe, Verträge und Ausweise – Livoja erkennt selbst, was es ist</small></span></li>
            <li><span className="sf-ico sm"><FileText size={17} /></span><span><b>Endlich verständlich</b><small>Was steht drin, was musst du tun, bis wann</small></span></li>
            <li><span className="sf-ico sm"><Coins size={17} /></span><span><b>Keine Frist mehr verpassen</b><small>Und Verträge rechtzeitig kündigen</small></span></li>
          </ul>
          <button className="btn block big" onClick={() => setStep(1)}>Profil erstellen <ArrowRight size={20} /></button>
          <p className="ob-small"><Lock size={13} /> Deine Daten bleiben vorerst nur auf diesem Gerät.</p>
        </section>
      )}

      {step === 1 && (
        <form className="ob-body" onSubmit={(e) => {
          e.preventDefault()
          if (!profile.name.trim()) { setError('Bitte gib deinen Namen ein.'); return }
          setStep(2)
        }}>
          <h1>Dein Profil</h1>
          <p className="ob-lead">Damit Livoja dich persönlich ansprechen kann.</p>
          <ProfileFields value={profile} onChange={(v) => { setProfile(v); setError('') }} />
          {error && <p className="form-error">{error}</p>}
          <button className="btn block big" type="submit">Weiter <ArrowRight size={20} /></button>
        </form>
      )}

      {step === 2 && (
        <section className="ob-body ob-brief">
          <h1>Fotografier deinen ersten Brief</h1>
          <p className="ob-lead">Nimm irgendeinen Brief vom Stapel – vom Amt, der Versicherung oder dem Vermieter. Livoja erklärt ihn in einfachen Worten und merkt sich die Fristen.</p>
          <label className="scan-karte gross ob-brief-cam">
            <span className="scan-cam"><Camera size={34} /></span>
            <span className="scan-txt"><b>Brief fotografieren</b><small>Mehrere Seiten? Einfach mehrere Fotos wählen.</small></span>
            <input type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => {
              const alle = [...(e.target.files ?? [])].slice(0, 4)
              e.target.value = ''
              if (!alle.length) return
              setPendingDocs(alle)
              finish(false, '/scannen')
            }} />
          </label>
          <ul className="ob-points">
            <li><span className="sf-ico sm"><FileText size={17} /></span><span><b>Was steht drin?</b><small>In 2–3 Sätzen, ohne Amtsdeutsch</small></span></li>
            <li><span className="sf-ico sm"><ListChecks size={17} /></span><span><b>Was musst du tun?</b><small>Mit fertigem Antwortbrief, wenn nötig</small></span></li>
            <li><span className="sf-ico sm"><Lock size={17} /></span><span><b>Bis wann?</b><small>Livoja erinnert dich rechtzeitig</small></span></li>
          </ul>
          <button type="button" className="link-btn center" onClick={() => setStep(3)}>Gerade keinen Brief zur Hand – weiter</button>
        </section>
      )}

      {step === 3 && (
        <form className="ob-body" onSubmit={(e) => { e.preventDefault(); setWithProject(true); setStep(QUESTIONS[type].length ? 4 : 5) }}>
          <h1>Was steht bei dir an, {profile.name.trim()}?</h1>
          <p className="ob-lead">Wähle dein erstes Lebensprojekt. Livoja schlägt dir passende Aufgaben vor, die du jederzeit ändern kannst.</p>
          <EventPicker value={type} onChange={(t) => { setType(t); setAnswers({}) }} />
          <label><span>{LIFE_EVENTS[type].dateLabel} <span className="opt">(optional, für Fristen)</span></span>
            <input id="ob-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <button className="btn block big" type="submit">
            Weiter <ArrowRight size={20} />
          </button>
          <button type="button" className="link-btn center" onClick={() => { setWithProject(false); setStep(5) }}>Überspringen, ich starte leer</button>
        </form>
      )}

      {step === 4 && (
        <form className="ob-body" onSubmit={(e) => { e.preventDefault(); setStep(5) }}>
          <h1>Kurz zu deiner Situation</h1>
          <p className="ob-lead">{LIFE_EVENTS[type].label}: Ein paar Fragen, damit Livoja nur Aufgaben vorschlägt, die wirklich zu dir passen.</p>
          <SituationQuestions type={type} value={answers} onChange={setAnswers} bare />
          <button className="btn block big" type="submit">Weiter mit {count} Aufgaben <ArrowRight size={20} /></button>
          <button type="button" className="link-btn center" onClick={() => { setAnswers({}); setStep(5) }}>Fragen überspringen</button>
        </form>
      )}

      {step === 5 && (
        <form className="ob-body" onSubmit={(e) => { e.preventDefault(); finish(withProject) }}>
          <h1>Wann laufen deine Ausweise ab?</h1>
          <p className="ob-lead">Livoja erinnert dich rechtzeitig – beim Reisepass schon 4 Monate vorher. Datum eintragen oder einfach fotografieren.</p>
          <AusweiseFragen value={ausweise} onChange={setAusweise} />
          <button className="btn block big" type="submit">
            {anzahlAusweise ? `Fertig – ${anzahlAusweise} ${anzahlAusweise === 1 ? 'Ausweis' : 'Ausweise'} merken` : 'Los geht’s'} <ArrowRight size={20} />
          </button>
          {anzahlAusweise === 0 && <p className="ob-small">Kein Problem – du kannst sie auch später eintragen.</p>}
          <p className="ob-small"><Lock size={13} /> Livoja speichert nur Art und Ablaufdatum. Fotos werden nur zum Auslesen genutzt, nicht gespeichert.</p>
        </form>
      )}
    </div>
  )
}
