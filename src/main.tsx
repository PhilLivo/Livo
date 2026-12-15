import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/inter/latin-800.css'
import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { StoreProvider } from './data/store'
import './styles.css'
import './sanft.css'
import { startAutoUpdate } from './updater'
import { initTheme } from './theme'
import { halloAus } from './hallo'
import { einladungMerken } from './data/einladen'

initTheme()
einladungMerken()

// Rechtstexte nur laden, wenn jemand sie direkt aufruft (macht den normalen Start schneller)
const PublicLegal = lazy(() => import('./screens/PublicLegal'))

// Öffentliche Rechtstexte direkt über die Adresse erreichbar (ohne Anmeldung)
const legal = location.pathname.replace(/\/+$/, '').toLowerCase()
const publicPage = legal === '/datenschutz' ? 'datenschutz' : legal === '/impressum' ? 'impressum' : null

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {publicPage ? <Suspense fallback={null}><PublicLegal page={publicPage} /></Suspense> : (
      <MemoryRouter>
        <StoreProvider>
          <App />
        </StoreProvider>
      </MemoryRouter>
    )}
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
}

startAutoUpdate()

// Sicherheitsnetz: Startbild nie länger als 4 Sekunden zeigen
setTimeout(halloAus, 4000)
