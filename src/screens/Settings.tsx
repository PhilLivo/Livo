import { useLook } from '../components/useLook'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  BarChart3, Bell, Check, Crown, ChevronRight, Download, FileText, Info, Loader2, MessageSquareHeart, Shield, LogOut, Moon, Pencil, ShieldCheck, Trash2, UserRound, Users,
} from 'lucide-react'
import { AccountCard, Page, ThemeSettings } from './Screens'
import { ProfileFields } from './Onboarding'
import { ReminderSettings } from '../components/Reminders'
import { Avatar } from '../components/ui'
import { cloudEnabled, useCloud } from '../data/cloud'
import { useStore, type Profile } from '../data/store'
import { loadPushSettings } from '../push'
import { loadTheme } from '../theme'
import { usePlan } from '../data/plan'
import { DatenschutzScreen, FeedbackScreen, ImpressumScreen } from './Legal'
import { AdminScreen } from './Admin'

// ---------- Bausteine einer Einstellungsliste ----------

function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="set-section">
      {title && <h2 className="set-title">{title}</h2>}
      <div className="card set-group">{children}</div>
    </section>
  )
}

function Row({ to, onClick, icon, tone = 'green', label, value, danger }: {
  to?: string; onClick?: () => void; icon: ReactNode; tone?: string; label: string; value?: string; danger?: boolean
}) {
  const inner = (
    <>
      <span className={`set-icon tone-${danger ? 'danger' : tone}`}>{icon}</span>
      <span className={`set-label${danger ? ' danger' : ''}`}>{label}</span>
      {value && <span className="set-value">{value}</span>}
      {!danger && <ChevronRight size={18} className="set-chev" />}
    </>
  )
  return to ? <Link to={to} className="set-row">{inner}</Link> : <button className="set-row" onClick={onClick}>{inner}</button>
}

const THEME_LABEL = { auto: 'Automatisch', light: 'Hell', dark: 'Dunkel' }
const version = () => new Date(__BUILD_ID__).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

// ---------- Übersicht ----------

export function ProfileScreen() {
  const { profile, tasks, projects } = useStore()
  const cloud = useCloud()
  const navigate = useNavigate()
  const [confirmOut, setConfirmOut] = useState(false)
  const done = tasks.filter((t) => t.status === 'erledigt').length
  const plan = usePlan()
  const push = loadPushSettings()
  const sharedCount = cloud.family.members.length
  const syncProblem = cloud.status === 'error' || cloud.status === 'offline'
  const sanft = useLook() === 'sanft'

  return (
    <Page title="Profil">
      {sanft ? (
        <>
          <Link to="/einstellungen/profil" className="card sf-profile">
            <Avatar profile={profile} size={60} />
            <span className="sf-profile-txt">
              <strong>{profile?.name}</strong>
              <small>{[profile?.city, cloud.session?.user.email].filter(Boolean).join(' · ') || 'Profil, Wohnort und Foto'}</small>
            </span>
            <ChevronRight size={18} className="chev" />
          </Link>
          <div className="card sf-stats">
            <div><b>{projects.length}</b><small>{projects.length === 1 ? 'Projekt' : 'Projekte'}</small></div>
            <div><b>{tasks.length - done}</b><small>offen</small></div>
            <div><b>{done}</b><small>erledigt</small></div>
          </div>
        </>
      ) : <>
      <Link to="/einstellungen/profil" className="card pad profile">
        <Avatar profile={profile} size={72} />
        <div className="grow">
          <h3>{profile?.name}</h3>
          <p className="muted">{profile?.city || 'Kein Wohnort angegeben'}</p>
          {cloud.session && <p className="muted small">{cloud.session.user.email}</p>}
        </div>
        <span className="icon-btn"><Pencil size={20} /></span>
      </Link>

      <div className="stats">
        <div className="card stat"><strong>{projects.length}</strong><span>{projects.length === 1 ? 'Projekt' : 'Projekte'}</span></div>
        <div className="card stat"><strong>{tasks.length - done}</strong><span>Offen</span></div>
        <div className="card stat"><strong>{done}</strong><span>Erledigt</span></div>
      </div>
      </>}

      <Section title="Abo">
        <Row to="/einstellungen/abo" icon={<Crown size={18} />} label="Livo Abo"
          value={plan.isAdmin ? 'Admin' : plan.tier === 'free' ? 'Free' : plan.tier === 'plus' ? (plan.source === 'test' ? `Plus · ${plan.daysLeft} T.` : 'Plus') : 'Familie'} />
      </Section>

      {plan.isAdmin && (
        <Section title="Admin">
          <Row to="/einstellungen/admin" icon={<BarChart3 size={18} />} tone="blue" label="Statistik & Codes" />
        </Section>
      )}

      <Section title="Konto">
        <Row to="/einstellungen/profil" icon={<UserRound size={18} />} label="Profil bearbeiten" />
        {cloudEnabled && <Row to="/einstellungen/konto" icon={<ShieldCheck size={18} />} tone="blue" label="Konto & Sicherheit"
          value={syncProblem ? 'Nicht gespeichert' : 'Gespeichert'} />}
        {cloudEnabled && <Row to="/familie" icon={<Users size={18} />} tone="orange" label="Familie & Teilen" value={sharedCount ? `${sharedCount} verbunden` : undefined} />}
      </Section>

      <Section title="App">
        <Row to="/einstellungen/erinnerungen" icon={<Bell size={18} />} tone="orange" label="Erinnerungen" value={push.enabled ? `${push.times}× am Tag` : 'Aus'} />
        <Row to="/einstellungen/darstellung" icon={<Moon size={18} />} tone="blue" label="Darstellung" value={THEME_LABEL[loadTheme()]} />
      </Section>

      <Section title="Daten & Info">
        <Row to="/einstellungen/daten" icon={<Download size={18} />} label="Meine Daten" />
        <Row to="/einstellungen/info" icon={<Info size={18} />} tone="blue" label="Über Livo" value={version().slice(0, 10)} />
        <Row to="/einstellungen/feedback" icon={<MessageSquareHeart size={18} />} label="Feedback & Problem melden" />
        <Row to="/einstellungen/datenschutz" icon={<Shield size={18} />} tone="blue" label="Datenschutz" />
        <Row to="/einstellungen/impressum" icon={<FileText size={18} />} tone="blue" label="Impressum" />
      </Section>

      {cloudEnabled && cloud.session && (
        <Section>
          {!confirmOut
            ? <Row onClick={() => setConfirmOut(true)} icon={<LogOut size={18} />} label="Abmelden" danger />
            : (
              <div className="confirm set-confirm">
                <p>Wirklich abmelden? Deine Daten bleiben sicher in der Cloud.</p>
                <div className="confirm-row">
                  <button className="btn ghost" onClick={() => setConfirmOut(false)}>Abbrechen</button>
                  <button className="btn danger" onClick={async () => { await cloud.signOut(); navigate('/') }}>Abmelden</button>
                </div>
              </div>
            )}
          <DeleteAccountRow />
        </Section>
      )}

      <p className="version-note">Livo · Version vom {version()} Uhr</p>
    </Page>
  )
}

/** Konto endgültig löschen – direkt in den Einstellungen, mit klarer Rückfrage */
function DeleteAccountRow() {
  const { deleteAccount } = useCloud()
  const [step, setStep] = useState<0 | 1>(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (step === 0) return <Row onClick={() => setStep(1)} icon={<Trash2 size={18} />} label="Konto löschen" danger />
  return (
    <div className="confirm set-confirm">
      <p><strong>Konto wirklich löschen?</strong> Dein Konto und <strong>alle</strong> Daten – Profil, Projekte, Aufgaben, Dokumente, Finanzen und Kontakte – werden endgültig gelöscht. Das kann nicht rückgängig gemacht werden.</p>
      <p className="muted small">Tipp: Unter „Meine Daten“ kannst du vorher alles herunterladen.</p>
      <div className="confirm-row">
        <button className="btn ghost" onClick={() => { setStep(0); setError('') }} disabled={busy}>Abbrechen</button>
        <button className="btn danger" disabled={busy} onClick={async () => {
          setBusy(true); setError('')
          try { await deleteAccount() } catch { setError('Das Konto konnte nicht gelöscht werden. Bitte prüfe deine Internetverbindung.'); setBusy(false) }
        }}>{busy ? <Loader2 size={18} className="spin" /> : <Trash2 size={18} />} Endgültig löschen</button>
      </div>
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}

// ---------- Unterseiten ----------

export function SettingsPage() {
  const { section } = useParams()
  switch (section) {
    case 'profil': return <EditProfile />
    case 'konto': return <Page title="Konto & Sicherheit"><AccountCard /></Page>
    case 'erinnerungen': return <Page title="Erinnerungen"><ReminderSettings /></Page>
    case 'darstellung': return <Page title="Darstellung"><ThemeSettings /></Page>
    case 'daten': return <DataPage />
    case 'info': return <InfoPage />
    case 'impressum': return <ImpressumScreen />
    case 'datenschutz': return <DatenschutzScreen />
    case 'feedback': return <FeedbackPage />
    case 'admin': return <AdminScreen />
    default: return <Page title="Einstellungen"><p className="muted">Diese Seite gibt es nicht.</p></Page>
  }
}

function FeedbackPage() {
  const cloud = useCloud()
  return <FeedbackScreen email={cloud.session?.user.email} version={version()} />
}

function EditProfile() {
  const { profile, saveProfile } = useStore()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Omit<Profile, 'createdAt'>>({ name: profile?.name ?? '', city: profile?.city, photo: profile?.photo })
  const [error, setError] = useState('')
  return (
    <Page title="Profil bearbeiten">
      <form className="card pad" onSubmit={(e) => {
        e.preventDefault()
        if (!draft.name.trim()) { setError('Bitte gib deinen Namen ein.'); return }
        saveProfile({ ...draft, name: draft.name.trim(), city: draft.city?.trim() || undefined })
        navigate(-1)
      }}>
        <ProfileFields value={draft} onChange={(v) => { setDraft(v); setError('') }} />
        {error && <p className="form-error">{error}</p>}
        <button className="btn block" type="submit"><Check size={18} /> Speichern</button>
      </form>
    </Page>
  )
}

function DataPage() {
  const store = useStore()
  const { profile, projects, tasks, documents, expenses, resetAll } = store
  const [msg, setMsg] = useState('')
  const [confirm, setConfirm] = useState(false)

  const download = async () => {
    const data = { exportiertAm: new Date().toISOString(), app: 'Livo', profil: profile, lebensprojekte: projects, aufgaben: tasks, ausgaben: expenses, dokumente: documents }
    const file = new File([JSON.stringify(data, null, 2)], `livo-daten-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Meine Livo-Daten' }); setMsg('Datei bereitgestellt.'); return }
    } catch { /* abgebrochen → Download versuchen */ }
    const url = URL.createObjectURL(file)
    const a = document.createElement('a'); a.href = url; a.download = file.name; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
    setMsg('Download gestartet.')
  }

  return (
    <Page title="Meine Daten">
      <div className="card pad">
        <h3>Daten herunterladen</h3>
        <p className="muted">Alle deine Einträge als Datei: Profil, {projects.length} Projekte, {tasks.length} Aufgaben, {expenses.length} Ausgaben und {documents.length} Dokumente.</p>
        <button className="btn block" onClick={download}><Download size={18} /> Herunterladen</button>
        {msg && <p className="saved-note"><Check size={16} /> {msg}</p>}
      </div>

      <div className="card pad">
        <h3>Wo liegen meine Daten?</h3>
        <p className="muted">{cloudEnabled
          ? 'Verschlüsselt auf Servern in der EU (Supabase, Frankfurt) und zusätzlich auf diesem Gerät, damit Livo auch offline funktioniert. KI-Anfragen gehen zur Beantwortung an Anthropic.'
          : 'Nur auf diesem Gerät. Wenn du die App oder die Website-Daten löschst, sind sie weg.'}</p>
      </div>

      {cloudEnabled ? (
        <div className="card pad">
          <h3>Konto löschen</h3>
          <p className="muted">Unter „Konto & Sicherheit“ kannst du dein Konto samt allen Daten endgültig löschen.</p>
          <Link to="/einstellungen/konto" className="btn ghost block">Zu Konto & Sicherheit</Link>
        </div>
      ) : (
        <div className="card pad">
          <h3>Alle Daten löschen</h3>
          {!confirm ? <button className="btn-danger-link" onClick={() => setConfirm(true)}><Trash2 size={18} /> Alles löschen und neu starten</button> : (
            <div className="confirm">
              <p>Profil, {projects.length} Projekte und {tasks.length} Aufgaben endgültig löschen?</p>
              <div className="confirm-row">
                <button className="btn ghost" onClick={() => setConfirm(false)}>Abbrechen</button>
                <button className="btn danger" onClick={resetAll}>Alles löschen</button>
              </div>
            </div>
          )}
        </div>
      )}
    </Page>
  )
}

function InfoPage() {
  return (
    <Page title="Über Livo">
      <div className="card pad info-card">
        <img src="./icon-192.png" alt="" className="info-logo" />
        <h3>Livo – Dein Leben. Unser Plan.</h3>
        <p className="muted">Dein Begleiter für die großen Momente im Leben – vom Umzug über die Geburt bis zur Rente.</p>
        <p className="muted small">Version vom {version()} Uhr</p>
      </div>
      <div className="card pad">
        <h3>Hinweis</h3>
        <p className="muted">Livo gibt allgemeine Hinweise und ersetzt keine Rechts-, Steuer- oder Finanzberatung. Fristen und Beträge können sich ändern. Im Zweifel bei der zuständigen Stelle nachfragen.</p>
      </div>
      <Link to="/einstellungen/feedback" className="btn block">Feedback geben</Link>
      <Link to="/einstellungen/datenschutz" className="btn ghost block">Datenschutz</Link>
      <Link to="/einstellungen/impressum" className="btn ghost block">Impressum & Kontakt</Link>
    </Page>
  )
}
