import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/inter/latin-700.css'
import '@fontsource/inter/latin-800.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { StoreProvider } from './data/store'
import './styles.css'
import './sanft.css'
import { startAutoUpdate } from './updater'
import { initTheme } from './theme'
import PublicLegal from './screens/PublicLegal'

initTheme()

// Öffentliche Rechtstexte direkt über die Adresse erreichbar (ohne Anmeldung)
const legal = location.pathname.replace(/\/+$/, '').toLowerCase()
const publicPage = legal === '/datenschutz' ? 'datenschutz' : legal === '/impressum' ? 'impressum' : null

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {publicPage ? <PublicLegal page={publicPage} /> : (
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
