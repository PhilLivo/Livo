import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import App from './App'
import { StoreProvider } from './data/store'
import './styles.css'
import { startAutoUpdate } from './updater'
import { initTheme } from './theme'

initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MemoryRouter>
      <StoreProvider>
        <App />
      </StoreProvider>
    </MemoryRouter>
  </StrictMode>,
)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
}

startAutoUpdate()
