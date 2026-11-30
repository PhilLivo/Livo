import { useEffect } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { BarChart3, CalendarDays, Home as HomeIcon, Plus, User } from 'lucide-react'
import Home from './screens/Home'
import Onboarding from './screens/Onboarding'
import { CalendarScreen, FamilyScreen, FinanceScreen, PlanScreen, ProfileScreen, ProjectScreen } from './screens/Screens'
import { AiPlanScreen, AssistantScreen, DocumentDetailScreen, DocumentsScreen } from './screens/AiScreens'
import { SheetProvider, useSheets } from './components/Sheets'
import { useStore } from './data/store'
import { PushProvider } from './components/Reminders'

const TABS = [
  { to: '/', label: 'Home', icon: HomeIcon, fill: true },
  { to: '/kalender', label: 'Kalender', icon: CalendarDays },
  null,
  { to: '/finanzen', label: 'Finanzen', icon: BarChart3 },
  { to: '/profil', label: 'Profil', icon: User, fill: true },
]

/** Bei jedem Seitenwechsel nach oben scrollen. */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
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

export default function App() {
  const { profile } = useStore()

  if (!profile) return <div className="app"><Onboarding /></div>

  return (
    <SheetProvider>
      <PushProvider>
      <div className="app">
        <ScrollToTop />
        <main>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/projekt/:id" element={<ProjectScreen />} />
            <Route path="/plan" element={<PlanScreen />} />
            <Route path="/kalender" element={<CalendarScreen />} />
            <Route path="/assistent" element={<AssistantScreen />} />
            <Route path="/dokumente" element={<DocumentsScreen />} />
            <Route path="/dokumente/:id" element={<DocumentDetailScreen />} />
            <Route path="/ki-plan/:id" element={<AiPlanScreen />} />
            <Route path="/familie" element={<FamilyScreen />} />
            <Route path="/finanzen" element={<FinanceScreen />} />
            <Route path="/profil" element={<ProfileScreen />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
        <TabBar />
      </div>
      </PushProvider>
    </SheetProvider>
  )
}
