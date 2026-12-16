import { expect, type Page } from '@playwright/test'

/** Fehler im Browser sammeln – jeder Test prüft am Ende, dass keine aufgetreten sind */
export function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  return errors
}

/** Neues Profil mit einem Umzug in 50 Tagen anlegen (wie ein neuer Nutzer) */
export async function onboard(page: Page, name = 'Test Person') {
  await page.goto('/')
  await page.getByText('Profil erstellen').click()
  await page.fill('#profile-name', name)
  await page.getByText('Weiter').click()
  // Schritt „Erster Brief“ überspringen
  await page.getByText('Gerade keinen Brief zur Hand – weiter').click()
  const in50 = new Date(Date.now() + 50 * 864e5).toISOString().slice(0, 10)
  await page.fill('#ob-date', in50)
  await page.click('button[type=submit]')
  await page.waitForTimeout(300)
  await page.click('button[type=submit]')
  // Schritt „Ausweise“ ohne Eintrag weiter
  await expect(page.getByText('Wann laufen deine Ausweise ab?')).toBeVisible()
  await page.click('button[type=submit]')
  // Hinweise ausblenden, damit sie die Tests nicht stören
  await page.evaluate(() => { for (const k of ['wischen', 'plan', 'projekt']) localStorage.setItem('livo-tip-' + k, '1') })
  await expect(page.locator('.lg-bar')).toBeVisible()
}

/** Zur Startseite „Heute“ */
export async function goHome(page: Page) {
  await page.locator('.lg-tab', { hasText: 'Heute' }).click()
  await expect(page.locator('.wg-hello')).toBeVisible()
}

/** Zum Plan (steckt jetzt im Reiter „Unterlagen“ → „Fristen & Aufgaben“) */
export async function goPlan(page: Page) {
  await page.locator('.lg-tab', { hasText: 'Unterlagen' }).click()
  await page.getByText('Fristen & Aufgaben').click()
  await expect(page.locator('h1', { hasText: 'Fristen' })).toBeVisible()
}

/** Startseite mit den früheren Kacheln (große Aufgabe oben, „Als Nächstes“) – für Tests dieser Kacheln */
export async function alteStartseite(page: Page) {
  await page.evaluate(() => {
    localStorage.setItem('livo-widgets', JSON.stringify(['aufgabe', 'naechstes', 'kennzahlen', 'projekte']))
    localStorage.setItem('livo-widgets-zeitstrahl', '1') // Umstellung auf den Zeitstrahl schon erledigt
    localStorage.setItem('livo-widgets-fortschritt', '1') // Fortschritts-Ring auch
  })
  await page.reload()
}

/** Direkt zu einer Seite springen (nutzt den Entwickler-Schalter der App) */
export async function gehe(page: Page, pfad: string) {
  await page.evaluate(() => localStorage.setItem('livo-dev', '1'))
  await page.reload()
  await expect(page.locator('.lg-bar')).toBeVisible()
  await page.evaluate((p) => (window as unknown as { __go: (p: string) => void }).__go(p), pfad)
}

/** Zu „Mein Alltag“ (Reiter „Unterlagen“ → „Mein Alltag“) */
export async function goAlltag(page: Page) {
  await page.locator('.lg-tab', { hasText: 'Unterlagen' }).click()
  await page.locator('a[href="/alltag"]').click()
  await expect(page.locator('h1', { hasText: 'Mein Alltag' })).toBeVisible()
}
