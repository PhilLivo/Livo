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
