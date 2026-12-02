import { useEffect, useRef, useState } from 'react'
import { NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { CalendarDays, Home as HomeIcon, Plus, Sparkles, User } from 'lucide-react'
import Home, { ProjectsScreen } from './screens/Home'
import Onboarding from './screens/Onboarding'
import { CalendarScreen, PlanScreen, ProjectScreen } from './screens/Screens'
import { ProfileScreen, SettingsPage } from './screens/Settings'
import { AboScreen } from './screens/Abo'
import { PlanProvider } from './data/plan'
import { FamilyScreen } from './screens/Family'
import { ContactsScreen } from './screens/Contacts'
import { FinanceScreen, ProjectFinanceScreen } from './screens/Finance'
import { AiPlanScreen, AssistantScreen, DocumentDetailScreen, DocumentsScreen } from './screens/AiScreens'
import { SheetProvider, useSheets } from './components/Sheets'
import { useStore } from './data/store'
import { PushProvider } from './components/Reminders'
import { CloudProvider, cloudEnabled, useCloud } from './data/cloud'
import { ElterngeldScreen, RechnerScreen } from './screens/Rechner'
import { LetterScreen, LettersScreen } from './screens/Letters'
import { useSettingsSync } from './data/settings'
import { IntroScreen, introSeen } from './screens/Intro'
import AuthScreen, { NewPasswordScreen } from './screens/AuthScreen'
import { LogoMark } from './components/Logo'
import { disablePush, loadPushSettings } from './push'

const TABS = [
  { to: '/', label: 'Home', icon: HomeIcon, fill: true },
  { to: '/plan', label: 'Plan', icon: CalendarDays },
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
const TAB_PATHS = ['/', '/plan', '/assistent', '/profil']
function PageTransition({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation()
  const type = useNavigationType()
  const prev = useRef(pathname)
  const isTab = TAB_PATHS.includes(pathname) && TAB_PATHS.includes(prev.current)
  const cls = isTab ? 'page-fade' : type === 'POP' ? 'page-back' : 'page-forward'
  useEffect(() => { prev.current = pathname }, [pathname])
  return <div key={pathname} className={`page ${cls}`}>{children}</div>
}

function TabBar() {
  const { openTask } = useSheets()
  return (
    <nav className="tabbar">
      {TABS.map((tab) =>
        tab ? (
          <NavLink key={tab.to} to={tab.to} end className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
            {({ isActive }) => (
              <>
                <tab.icon size={30} strokeWidth={isActive ? 2.2 : 1.8} fill={isActive && tab.fill ? 'currentColor' : 'none'} />
                <span>{tab.label}</span>
              </>
            )}
          </NavLink>
        ) : (
          <button key="add" className="fab" onClick={() => openTask()} aria-label="Aufgabe hinzufügen">
            <Plus size={38} strokeWidth={2.4} />
          </button>
        ),
      )}
    </nav>
  )
}

/** Beim Abmelden Erinnerungen für dieses Gerät abbestellen, damit keine fremden Fristen ankommen. */
async function turnOffPush() {
  const settings = loadPushSettings()
  if (settings.enabled) await disablePush(settings).catch(() => {})
}

function Splash({ text }: { text?: string }) {
  return (
    <div className="app splash">
      <LogoMark size={72} />
      {text && <p className="muted">{text}</p>}
    </div>
  )
}

function Gate() {
  const { profile } = useStore()
  const cloud = useCloud()
  useSettingsSync(cloud.session?.user.id)
  const [intro, setIntro] = useState<'show' | 'signup' | 'login'>(() => (introSeen() || cloud.linkError ? 'signup' : 'show'))

  if (cloudEnabled) {
    if (!cloud.ready) return <Splash />
    if (!cloud.session) return <div className="app">{intro === 'show' ? <IntroScreen onDone={setIntro} /> : <AuthScreen key={intro} startMode={intro} />}</div>
    if (cloud.recovery) return <div className="app"><NewPasswordScreen /></div>
    if (!cloud.firstSyncDone) return <Splash text="Deine Daten werden geladen …" />
  }
  if (!profile) return <div className="app"><Onboarding skipWelcome={cloudEnabled} /></div>

  return (
    <PlanProvider>
    <SheetProvider>
      <PushProvider>
      <div className="app">
        <ScrollToTop />
        <main>
          <PageTransition>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/projekt/:id" element={<ProjectScreen />} />
            <Route path="/plan" element={<PlanScreen />} />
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
            <Route path="/briefe/:id" element={<LetterScreen />} />
            <Route path="/rechner/elterngeld" element={<ElterngeldScreen />} />
            <Route path="/einstellungen/abo" element={<AboScreen />} />
            <Route path="/einstellungen/:section" element={<SettingsPage />} />
            <Route path="*" element={<Home />} />
          </Routes>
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
