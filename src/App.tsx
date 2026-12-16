import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { NavLink, Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { Camera, FolderOpen, Home as HomeIcon, Sparkles, User } from 'lucide-react'
import { setPendingDocs } from './data/pendingDocs'
import { UnterlagenScreen } from './screens/Unterlagen'
import Home, { ProjectsScreen } from './screens/Home'
import { CalendarScreen, PlanScreen, ProjectScreen } from './screens/Screens'
import { PlanProvider, usePlan } from './data/plan'
import { einladungVergessen, gemerkteEinladung } from './data/einladen'
import { RueckblickScreen } from './screens/Rueckblick'
import { FortschrittScreen } from './components/Fortschritt'
import { showToast } from './components/Toast'
import { SheetProvider } from './components/Sheets'
import { useStore } from './data/store'
import { Avatar } from './components/ui'
import { PushProvider } from './components/Reminders'
import { CloudProvider, cloudEnabled, supabase, useCloud } from './data/cloud'
import { useSettingsSync } from './data/settings'
import { HomeSkeleton, PageSkeleton } from './components/Skeleton'
import { ToastHost } from './components/Toast'
import { disablePush, loadPushSettings } from './push'
import { halloAus, merkeStartbild } from './hallo'

// Größere Bereiche erst laden, wenn sie gebraucht werden (schnellerer Start)
const load = {
  abo: () => import('./screens/Abo'),
  family: () => import('./screens/Family'),
  contacts: () => import('./screens/Contacts'),
  finance: () => import('./screens/Finance'),
  ai: () => import('./screens/AiScreens'),
  rechner: () => import('./screens/Rechner'),
  letters: () => import('./screens/Letters'),
  settings: () => import('./screens/Settings'),
}
const ProfileScreen = lazy(() => load.settings().then((m) => ({ default: m.ProfileScreen })))
const SettingsPage = lazy(() => load.settings().then((m) => ({ default: m.SettingsPage })))
// Nur beim ersten Start bzw. ohne Anmeldung nötig
const Onboarding = lazy(() => import('./screens/Onboarding'))
const AuthScreen = lazy(() => import('./screens/AuthScreen'))
const NewPasswordScreen = lazy(() => import('./screens/AuthScreen').then((m) => ({ default: m.NewPasswordScreen })))
const IntroScreen = lazy(() => import('./screens/Intro').then((m) => ({ default: m.IntroScreen })))
const introSeen = () => { try { return localStorage.getItem('livo-intro-seen') === '1' } catch { return true } }
const AboScreen = lazy(() => load.abo().then((m) => ({ default: m.AboScreen })))
const FamilyScreen = lazy(() => load.family().then((m) => ({ default: m.FamilyScreen })))
const ContactsScreen = lazy(() => load.contacts().then((m) => ({ default: m.ContactsScreen })))
const FinanceScreen = lazy(() => load.finance().then((m) => ({ default: m.FinanceScreen })))
const ProjectFinanceScreen = lazy(() => load.finance().then((m) => ({ default: m.ProjectFinanceScreen })))
const AssistantScreen = lazy(() => load.ai().then((m) => ({ default: m.AssistantScreen })))
const AiPlanScreen = lazy(() => load.ai().then((m) => ({ default: m.AiPlanScreen })))
const DocumentsScreen = lazy(() => load.ai().then((m) => ({ default: m.DocumentsScreen })))
const DocumentDetailScreen = lazy(() => load.ai().then((m) => ({ default: m.DocumentDetailScreen })))
const RechnerScreen = lazy(() => load.rechner().then((m) => ({ default: m.RechnerScreen })))
const ElterngeldScreen = lazy(() => load.rechner().then((m) => ({ default: m.ElterngeldScreen })))
const LettersScreen = lazy(() => load.letters().then((m) => ({ default: m.LettersScreen })))
const LeistungenScreen = lazy(() => import('./screens/Leistungen').then((m) => ({ default: m.LeistungenScreen })))
const AusweiseScreen = lazy(() => import('./screens/Alltag').then((m) => ({ default: m.AusweiseScreen })))
const VertraegeScreen = lazy(() => import('./screens/Alltag').then((m) => ({ default: m.VertraegeScreen })))
const SteuerScreen = lazy(() => import('./screens/Alltag').then((m) => ({ default: m.SteuerScreen })))
const AlltagScreen = lazy(() => import('./screens/Alltag').then((m) => ({ default: m.AlltagScreen })))
const BereichScreen = lazy(() => import('./screens/Alltag').then((m) => ({ default: m.BereichScreen })))
const MitteilenScreen = lazy(() => import('./screens/Mitteilen').then((m) => ({ default: m.MitteilenScreen })))
const EinladenScreen = lazy(() => import('./screens/Einladen').then((m) => ({ default: m.EinladenScreen })))
const StartseiteScreen = lazy(() => import('./screens/Startseite').then((m) => ({ default: m.StartseiteScreen })))
const ScanScreen = lazy(() => import('./screens/Scannen').then((m) => ({ default: m.ScanScreen })))
const SearchScreen = lazy(() => import('./screens/Search').then((m) => ({ default: m.SearchScreen })))
const LetterScreen = lazy(() => load.letters().then((m) => ({ default: m.LetterScreen })))

/** Nach dem Start im Hintergrund vorladen: später sofort da und auch offline nutzbar */
function usePreload() {
  useEffect(() => {
    const run = () => Object.values(load).forEach((f) => f().catch(() => {}))
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number }
    const t = setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(run) : run()), 2500)
    return () => clearTimeout(t)
  }, [])
}

const TABS = [
  { to: '/', label: 'Heute', icon: HomeIcon, fill: true },
  { to: '/unterlagen', label: 'Unterlagen', icon: FolderOpen },
  null,
  { to: '/assistent', label: 'KI', icon: Sparkles, fill: true },
  { to: '/profil', label: 'Profil', icon: User, fill: true },
]

/** Bei jedem Seitenwechsel nach oben scrollen. */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

/** Sanfter Übergang zwischen Seiten: vorwärts von rechts, zurück von links, Reiter-Wechsel weich eingeblendet */
const TAB_PATHS = ['/', '/unterlagen', '/assistent', '/profil']
function PageTransition({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  const type = useNavigationType()
  const prev = useRef(pathname)
  const isTab = TAB_PATHS.includes(pathname) && TAB_PATHS.includes(prev.current)
  const cls = isTab ? 'page-fade' : type === 'POP' ? 'page-back' : 'page-forward'
  useEffect(() => { prev.current = pathname }, [pathname])
  return <div key={pathname} className={`page ${cls}`}>{children}</div>
}

/** Welcher Tab gehört zur aktuellen Seite? (Unterseiten zählen zu ihrem Bereich) */
function activeTab(path: string) {
  if (path.startsWith('/scannen')) return -1 // gehört zur Kamera in der Mitte
  if (['/plan', '/kalender', '/suche'].some((p) => path.startsWith(p))) return -1 // Fristen & Suche: eigener Bereich, kein Reiter markiert
  if (['/unterlagen', '/dokumente', '/vertraege', '/ausweise', '/steuer', '/alltag', '/projekte', '/briefe', '/finanzen', '/familie', '/rechner', '/kontakte'].some((p) => path.startsWith(p))) return 1
  if (path.startsWith('/assistent')) return 2
  if (path.startsWith('/profil') || path.startsWith('/einstellungen')) return 3
  return 0
}

/** Untere Leiste im Liquid-Glass-Stil: Glaskapsel mit gleitender Linse, Kamera in der Mitte */
function TabBar() {
  const { pathname } = useLocation()
  const tabs = TABS.filter((t): t is NonNullable<typeof t> => !!t)
  const current = activeTab(pathname)
  const { profile } = useStore()

  const column = current < 0 ? 2 : current < 2 ? current : current + 1 // Spalte 2 gehört der Kamera
  const tab = (i: number) => {
    const t = tabs[i]
    return (
      <NavLink key={t.to} to={t.to} end={t.to === '/'} className={`lg-tab${i === current ? ' active' : ''}`} aria-current={i === current ? 'page' : undefined}>
        {t.to === '/profil' && profile
          ? <span className="lg-tab-av"><Avatar profile={profile} size={26} /></span>
          : <t.icon size={24} strokeWidth={i === current ? 2.2 : 1.8} fill={i === current && t.fill ? 'currentColor' : 'none'} />}
        <span>{t.label}</span>
      </NavLink>
    )
  }
  const navigate = useNavigate()
  // Nur für Bildschirmfotos beim Entwickeln: mit gesetztem Schalter direkt zu einer Seite springen
  try { if (localStorage.getItem('livo-dev')) (window as unknown as { __go?: (p: string) => void }).__go = navigate } catch { /* egal */ }
  // Tipp auf eine Erinnerung: direkt zur passenden Seite (z. B. Ausweise)
  useEffect(() => {
    const gueltig = (u: unknown): u is string => typeof u === 'string' && u.startsWith('/') && !u.startsWith('//')
    const q = new URLSearchParams(location.search).get('ziel')
    if (gueltig(q)) {
      history.replaceState(null, '', location.pathname)
      navigate(q)
    }
    if (!('serviceWorker' in navigator)) return
    const onMsg = (e: MessageEvent) => { if (e.data?.type === 'livo-oeffnen' && gueltig(e.data.url)) navigate(e.data.url) }
    navigator.serviceWorker.addEventListener('message', onMsg)
    return () => navigator.serviceWorker.removeEventListener('message', onMsg)
  }, [navigate])
  // Kamera: Foto machen oder auswählen – die Seite „Fotografieren“ wertet es sofort aus
  const fab = (
    <label className={`lg-fab${current < 0 ? ' active' : ''}`} aria-label="Fotografieren">
      <Camera size={27} strokeWidth={2.2} />
      <input type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => {
        const alle = [...(e.target.files ?? [])].slice(0, 4)
        const f = alle[0]
        e.target.value = ''
        if (!f) return
        setPendingDocs(alle)
        if (pathname === '/scannen') window.dispatchEvent(new Event('livo-scan-neu'))
        else navigate('/scannen')
      }} />
    </label>
  )
  return (
    <div className="lg-dock">
      <nav className="lg-bar" aria-label="Hauptnavigation">
        <span className="lg-lens" style={{ transform: `translateX(${column * 100}%)`, opacity: current < 0 ? 0 : undefined }} aria-hidden="true" />
        {tab(0)}{tab(1)}
        {fab}
        {tab(2)}{tab(3)}
      </nav>
    </div>
  )
}

/** Wer über einen Einladungs-Link kam: nach der Anmeldung einmal einlösen (beide bekommen 1 Monat Plus). */
function EinladungEinloesen() {
  const cloud = useCloud()
  const plan = usePlan()
  const userId = cloud.session?.user.id
  useEffect(() => {
    const code = gemerkteEinladung()
    if (!code || !userId || !supabase) return
    supabase.rpc('redeem_invite', { p_code: code }).then(({ error }) => {
      if (!error) {
        einladungVergessen()
        plan.refresh()
        showToast('Geschenkt: 1 Monat Livoja Plus 🎁')
        return
      }
      // Funktion noch nicht eingerichtet: später nochmal versuchen. Sonst (ungültig, schon genutzt …) vergessen.
      if (/redeem_invite|schema cache|does not exist/i.test(error.message)) return
      einladungVergessen()
      if (/invite_too_old/.test(error.message)) showToast('Einladungen gelten nur für neue Konten')
    })
  }, [userId]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** Beim Abmelden Erinnerungen für dieses Gerät abbestellen, damit keine fremden Fristen ankommen. */
async function turnOffPush() {
  const settings = loadPushSettings()
  if (settings.enabled) await disablePush(settings).catch(() => {})
}

function Splash({ text }: { text?: string }) {
  return (
    <div className="app splash">
      {/* Kein Logo beim Start – nur das Profilbild (siehe index.html / hallo.ts) */}
      {text && <p className="muted">{text}</p>}
    </div>
  )
}

function Gate() {
  const { profile } = useStore()
  const cloud = useCloud()
  useSettingsSync(cloud.session?.user.id)
  usePreload()
  const [intro, setIntro] = useState<'show' | 'signup' | 'login'>(() => (introSeen() || cloud.linkError ? 'signup' : 'show'))

  // Persönlicher Start: Profilbild merken und Startbild ausblenden, sobald die App bereit ist
  const abgemeldet = cloudEnabled && cloud.ready && !cloud.session
  useEffect(() => {
    if (profile && !abgemeldet) merkeStartbild(profile)
    else if (abgemeldet || !cloudEnabled) merkeStartbild(null)
  }, [profile, abgemeldet])
  const bereit = !cloudEnabled || (cloud.ready && (!cloud.session || cloud.firstSyncDone))
  useEffect(() => { if (bereit) halloAus() }, [bereit])

  if (cloudEnabled) {
    if (!cloud.ready) return <Splash />
    if (!cloud.session) return <div className="app"><Suspense fallback={<Splash />}>{intro === 'show' ? <IntroScreen onDone={setIntro} /> : <AuthScreen key={intro} startMode={intro} />}</Suspense></div>
    if (cloud.recovery) return <div className="app"><Suspense fallback={<Splash />}><NewPasswordScreen /></Suspense></div>
    if (!cloud.firstSyncDone) return <div className="app"><HomeSkeleton /></div>
  }
  if (!profile) return <div className="app"><Suspense fallback={<Splash />}><Onboarding skipWelcome={cloudEnabled} /></Suspense></div>

  return (
    <PlanProvider>
    <SheetProvider>
      <PushProvider>
      <div className="app">
        <ScrollToTop />
        <ToastHost />
        <EinladungEinloesen />
        <main>
          <PageTransition>
          <Suspense fallback={<PageSkeleton />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/projekt/:id" element={<ProjectScreen />} />
            <Route path="/plan" element={<PlanScreen />} />
            <Route path="/unterlagen" element={<UnterlagenScreen />} />
            <Route path="/scannen" element={<ScanScreen />} />
            <Route path="/projekte" element={<ProjectsScreen />} />
            <Route path="/kalender" element={<CalendarScreen />} />
            <Route path="/assistent" element={<AssistantScreen />} />
            <Route path="/dokumente" element={<DocumentsScreen />} />
            <Route path="/dokumente/:id" element={<DocumentDetailScreen />} />
            <Route path="/ki-plan/:id" element={<AiPlanScreen />} />
            <Route path="/familie" element={<FamilyScreen />} />
            <Route path="/kontakte" element={<ContactsScreen />} />
            <Route path="/finanzen" element={<FinanceScreen />} />
            <Route path="/finanzen/:id" element={<ProjectFinanceScreen />} />
            <Route path="/profil" element={<ProfileScreen />} />
            <Route path="/rechner" element={<RechnerScreen />} />
            <Route path="/briefe" element={<LettersScreen />} />
            <Route path="/suche" element={<SearchScreen />} />
            <Route path="/leistungen" element={<LeistungenScreen />} />
            <Route path="/mitteilen/:art" element={<MitteilenScreen />} />
            <Route path="/alltag" element={<AlltagScreen />} />
            <Route path="/alltag/:bereich" element={<BereichScreen />} />
            <Route path="/ausweise" element={<AusweiseScreen />} />
            <Route path="/vertraege" element={<VertraegeScreen />} />
            <Route path="/steuer" element={<SteuerScreen />} />
            <Route path="/startseite" element={<StartseiteScreen />} />
            <Route path="/rueckblick" element={<RueckblickScreen />} />
            <Route path="/fortschritt" element={<FortschrittScreen />} />
            <Route path="/einladen" element={<EinladenScreen />} />
            <Route path="/briefe/:id" element={<LetterScreen />} />
            <Route path="/rechner/elterngeld" element={<ElterngeldScreen />} />
            <Route path="/einstellungen/abo" element={<AboScreen />} />
            <Route path="/einstellungen/:section" element={<SettingsPage />} />
            <Route path="*" element={<Home />} />
          </Routes>
          </Suspense>
          </PageTransition>
        </main>
        <TabBar />
      </div>
      </PushProvider>
    </SheetProvider>
    </PlanProvider>
  )
}

export default function App() {
  return <CloudProvider onSignedOut={turnOffPush}><Gate /></CloudProvider>
}
