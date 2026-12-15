/** Freunde einladen: Code aus dem Link merken und nach der Anmeldung einlösen. */
const KEY = 'livo-einladung'

/** Beim Start: ?einladung=CODE aus der Adresse merken und aus der Adresszeile entfernen. */
export function einladungMerken() {
  try {
    const url = new URL(location.href)
    const code = url.searchParams.get('einladung')
    if (!code) return
    const sauber = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)
    if (sauber) localStorage.setItem(KEY, sauber)
    url.searchParams.delete('einladung')
    history.replaceState(null, '', url.pathname + url.search + url.hash)
  } catch { /* egal */ }
}

export function gemerkteEinladung(): string | null {
  try { return localStorage.getItem(KEY) } catch { return null }
}
export function einladungVergessen() {
  try { localStorage.removeItem(KEY) } catch { /* egal */ }
}

export function einladeLink(code?: string) {
  const basis = location.origin.includes('localhost') ? location.origin : 'https://livoja.app'
  return code ? `${basis}/?einladung=${code}` : basis
}
