import { AUSWEIS_KEY, BELEG_KEY, VERTRAG_KEY, loadList, AUFGABE_KEY } from '../data/alltag'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  BarChart3, Bell, Check, Crown, Palette, LayoutGrid, Pencil, ChevronRight, Download, Loader2, LogOut, ShieldCheck, Trash2,
  HardDrive, Plus, MessageCircle, Info, Lock, FileText, Sparkles, Gift,
} from 'lucide-react'
import { rueckblickJahr } from './Rueckblick'
import { AccountCard, Page, ThemeSettings } from './Screens'
import { ProfileFields } from './Onboarding'
import { ReminderSettings } from '../components/Reminders'
import { Avatar } from '../components/ui'
import { cloudEnabled, useCloud } from '../data/cloud'
import { useStore, type Profile } from '../data/store'
import { loadPushSettings } from '../push'
import { ACCENTS, loadAccent } from '../theme'
import { loadWidgets } from '../data/widgets'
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

/** „gerade eben“, „vor 5 Min.“, „um 14:20 Uhr“ */
function seit(d: Date) {
  const min = Math.round((Date.now() - d.getTime()) / 60000)
  if (min < 1) return 'gerade eben'
  if (min < 60) return `vor ${min} Min.`
  return `um ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`
}

const version = () => new Date(__BUILD_ID__).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

// ---------- Übersicht ----------

export function ProfileScreen() {
  const { profile } = useStore()
  const cloud = useCloud()
  const navigate = useNavigate()
  const [confirmOut, setConfirmOut] = useState(false)
  const plan = usePlan()
  const push = loadPushSettings()
  const syncProblem = cloud.status === 'error' || cloud.status === 'offline'
  const tier = plan.isAdmin ? 'Admin' : plan.tier === 'free' ? 'Free' : plan.tier === 'plus' ? 'Plus' : 'Familie'
  const leute = Object.entries(cloud.family.names ?? {}).filter(([id]) => id !== cloud.session?.user?.id)
  const since = profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString('de-DE', { month: 'short', year: 'numeric' }) : ''

  return (
    <div className="screen pf-page">
      <div className="pf-head">
        <Link to="/einstellungen/profil" className="pf-av" aria-label="Profil bearbeiten">
          <Avatar profile={profile} size={88} />
          <span className="pf-av-edit"><Pencil size={13} /></span>
        </Link>
        <h2 className="pf-name">{profile?.name}</h2>
        <p className="pf-sub">{[profile?.city, plan.tier === 'free' && !plan.isAdmin ? since && `Mitglied seit ${since}` : `Livoja ${tier}`].filter(Boolean).join(' · ')}</p>
      </div>

      {/* Sind meine Sachen sicher? */}
      {cloudEnabled && cloud.session && !syncProblem
        ? <Link to="/einstellungen/konto" className="pf-sicher"><ShieldCheck size={17} /> Alles in deinem Konto gesichert{cloud.lastSync ? ` · ${seit(cloud.lastSync)}` : ''}</Link>
        : <Link to={cloudEnabled && cloud.session ? '/einstellungen/konto' : '/einstellungen/daten'} className="pf-sicher warn"><HardDrive size={17} /> {syncProblem ? 'Gerade nicht gesichert – tippen' : 'Nur auf diesem Handy gespeichert – jetzt sichern'}</Link>}

      {cloudEnabled && (
        <section className="set-section">
          <h2 className="set-title">Familie</h2>
          <Link to="/familie" className="card pf-fam">
            <span className="pf-fam-av">
              <span className="pf-fam-p ich"><Avatar profile={profile} size={40} /></span>
              {leute.slice(0, 3).map(([id, name], i) => <span key={id} className={`pf-fam-p f${i}`}>{(name || '?').charAt(0).toUpperCase()}</span>)}
              <span className="pf-fam-p plus"><Plus size={18} /></span>
            </span>
            <span className="pf-fam-txt">
              <b>{leute.length ? `${leute.map(([, n]) => n.split(' ')[0]).slice(0, 2).join(' und ')}${leute.length > 2 ? ` und ${leute.length - 2} weitere` : ''} ${leute.length === 1 ? 'ist' : 'sind'} dabei` : 'Familie einladen'}</b>
              <small>{leute.length ? 'Fristen und Briefe geteilt' : 'Gemeinsam den Papierkram im Blick'}</small>
            </span>
            <ChevronRight size={18} className="set-chev" />
          </Link>
        </section>
      )}

      <Section title="App">
        <Row to="/rueckblick" icon={<Sparkles size={17} />} tone="x art-koralle" label={`Dein Jahr ${rueckblickJahr()}`} value="Rückblick" />
        <Row to="/einladen" icon={<Gift size={17} />} tone="x art-vertrag" label="Freunde einladen" value={cloudEnabled ? '1 Monat Plus' : ''} />
        {!cloudEnabled && <Row to="/einstellungen/erinnerungen" icon={<Bell size={17} />} tone="x art-brief" label="Erinnerungen" value={push.enabled ? `${push.times}× am Tag` : 'Aus'} />}
        {cloudEnabled && <Row to="/einstellungen/erinnerungen" icon={<Bell size={17} />} tone="x art-brief" label="Erinnerungen" value={push.enabled ? 'An' : 'Aus'} />}
        <Row to="/einstellungen/darstellung" icon={<Palette size={17} />} tone="x art-ausweis" label="Darstellung" value={ACCENTS.find((x) => x.id === loadAccent())?.label ?? ''} />
        <Row to="/startseite" icon={<LayoutGrid size={17} />} tone="x art-alltag" label="Startseite" value={`${loadWidgets().length} Kacheln`} />
      </Section>

      <Section title="Konto">
        <Row to="/einstellungen/abo" icon={<Crown size={17} />} tone="x art-koralle" label={plan.tier === 'free' && !plan.isAdmin ? 'Livoja Plus' : 'Abo'}
          value={plan.tier === 'free' && !plan.isAdmin ? 'Mehr freischalten' : plan.tier === 'plus' && (plan.source === 'test' || plan.source === 'einladung') ? `${tier} · noch ${plan.daysLeft} Tage` : tier} />
        {cloudEnabled && <Row to="/einstellungen/konto" icon={<ShieldCheck size={17} />} tone="x art-vertrag" label="Konto" value={syncProblem ? 'Nicht gespeichert' : ''} />}
        <Row to="/einstellungen/daten" icon={<Download size={17} />} tone="x art-projekt" label="Meine Daten" />
        {plan.isAdmin && <Row to="/einstellungen/admin" icon={<BarChart3 size={17} />} tone="x art-projekt" label="Admin" value="Statistik & Codes" />}
      </Section>

      <Section title="Hilfe">
        <Row to="/einstellungen/feedback" icon={<MessageCircle size={17} />} tone="x art-projekt" label="Feedback" />
        <Row to="/einstellungen/info" icon={<Info size={17} />} tone="x art-projekt" label="Über Livoja" />
        <Row to="/einstellungen/datenschutz" icon={<Lock size={17} />} tone="x art-projekt" label="Datenschutz" />
        <Row to="/einstellungen/impressum" icon={<FileText size={17} />} tone="x art-projekt" label="Impressum" />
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

      <p className="version-note">Livoja · Version vom {version()} Uhr</p>
    </div>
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
    case 'konto': return (
      <Page title="Konto">
        <AccountCard />
      </Page>
    )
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
    const data = { exportiertAm: new Date().toISOString(), app: 'Livoja', profil: profile, lebensprojekte: projects, aufgaben: tasks, ausgaben: expenses, dokumente: documents, ausweise: loadList(AUSWEIS_KEY), vertraege: loadList(VERTRAG_KEY), steuerBelege: loadList(BELEG_KEY), alltag: loadList(AUFGABE_KEY) }
    const file = new File([JSON.stringify(data, null, 2)], `livo-daten-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Meine Livoja-Daten' }); setMsg('Datei bereitgestellt.'); return }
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
          ? 'Verschlüsselt auf Servern in der EU (Supabase, Frankfurt) und zusätzlich auf diesem Gerät, damit Livoja auch offline funktioniert. KI-Anfragen gehen zur Beantwortung an Anthropic.'
          : 'Nur auf diesem Gerät. Wenn du die App oder die Website-Daten löschst, sind sie weg.'}</p>
      </div>

      {cloudEnabled ? (
        <div className="card pad">
          <h3>Konto löschen</h3>
          <p className="muted">Unter „Konto & Sicherheit“ kannst du dein Konto samt allen Daten endgültig löschen.</p>
          <Link to="/einstellungen/konto" className="btn ghost block">Zum Konto</Link>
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
    <Page title="Über Livoja">
      <div className="card pad info-card">
        <img src="./icon-192.png" alt="" className="info-logo" />
        <h3>Livoja – Dein Leben. Unser Plan.</h3>
        <p className="muted">Dein Begleiter für die großen Momente im Leben – vom Umzug über die Geburt bis zur Rente.</p>
        <p className="muted small">Version vom {version()} Uhr</p>
      </div>
      <div className="card pad">
        <h3>Hinweis</h3>
        <p className="muted">Livoja gibt allgemeine Hinweise und ersetzt keine Rechts-, Steuer- oder Finanzberatung. Fristen und Beträge können sich ändern. Im Zweifel bei der zuständigen Stelle nachfragen.</p>
      </div>
      <Link to="/einstellungen/feedback" className="btn block">Feedback geben</Link>
      <Link to="/einstellungen/datenschutz" className="btn ghost block">Datenschutz</Link>
      <Link to="/einstellungen/impressum" className="btn ghost block">Impressum & Kontakt</Link>
    </Page>
  )
}
