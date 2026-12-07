import { expect, test } from '@playwright/test'
import { goHome, onboard, watchErrors } from './helpers'

test('Neuer Nutzer: Profil und Umzug anlegen, Plan wird erstellt', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await expect(page.locator('.sf-day')).toHaveText('Heute')
  await expect(page.locator('.sf-switch')).toContainText('Mein Umzug')
  await expect(page.locator('.sf-focus')).toBeVisible()
  await expect(page.locator('.sf-steps')).toBeVisible() // Erste Schritte
  expect(errors).toEqual([])
})

test('Daten bleiben nach dem Neuladen erhalten', async ({ page }) => {
  await onboard(page)
  await page.reload()
  await goHome(page)
  await expect(page.locator('.sf-switch')).toContainText('Mein Umzug')
})

test('Aufgabe abhaken: zählt in „Erste Schritte“ und erscheint unter Erledigt', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  const title = (await page.locator('.sf-focus-txt strong').first().textContent())!
  await page.locator('.sf-focus .g-check').first().click()
  await expect(page.locator('.sf-step.done')).toHaveCount(2)
  await page.locator('.lg-tab', { hasText: 'Plan' }).click()
  await page.locator('.seg button', { hasText: 'Erledigt' }).click()
  await expect(page.getByText(title).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('„Später“ schiebt die heutige Aufgabe auf morgen', async ({ page }) => {
  await onboard(page)
  await goHome(page)
  const focus = page.locator('.sf-focus').first()
  const title = await focus.locator('.sf-focus-txt strong').textContent()
  await focus.getByRole('button', { name: 'Später' }).click()
  await expect(page.getByText('Auf morgen verschoben')).toBeVisible()
  await page.locator('.sf-week-home button').nth(1).click() // Morgen
  await expect(page.locator('.sf-day')).toHaveText('Morgen')
  await expect(page.locator('.sf-focus-txt strong').first()).toHaveText(title!)
})

test('Wochenleiste: anderer Tag zeigt dessen Aufgaben', async ({ page }) => {
  await onboard(page)
  await goHome(page)
  await page.locator('.sf-week-home button').nth(3).click()
  await expect(page.locator('.sf-week-home button').nth(3)).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.sf-day')).not.toHaveText('Heute')
})

test('Plus im Projekt legt die Aufgabe in diesem Projekt an', async ({ page }) => {
  await onboard(page)
  await goHome(page)
  await page.locator('.sf-row', { hasText: 'Mein Umzug' }).first().click()
  await page.locator('.lg-fab').click()
  await expect(page.locator('#task-project option:checked')).toHaveText('Mein Umzug')
})

test('Finanzen: Budget festlegen zeigt danach den Ring', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.locator('.sf-row', { hasText: 'Finanzen' }).last().click()
  await expect(page.locator('.fin-start')).toBeVisible()
  await page.locator('.fin-start .btn').click()
  await page.locator('.fin-start .btn', { hasText: 'Budget festlegen' }).click()
  await page.fill('#budget-input', '3000')
  await page.keyboard.press('Enter')
  await expect(page.locator('.fin-ring')).toBeVisible()
  await expect(page.locator('.fin-big')).toContainText('3.000')
  expect(errors).toEqual([])
})

test('Darstellung: dunkler Modus und Hintergrund lassen sich ändern', async ({ page }) => {
  await onboard(page)
  await page.locator('.lg-tab', { hasText: 'Profil' }).click()
  await page.getByText('Darstellung').click()
  await page.getByRole('button', { name: 'Dunkel' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('radio', { name: /Pur/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-bg', 'pur')
})

test('Alle Hauptseiten öffnen ohne Fehler und ohne seitliches Scrollen', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  for (const tab of ['Heute', 'Plan', 'KI', 'Profil']) {
    await page.locator('.lg-tab', { hasText: tab }).click()
    await page.waitForTimeout(400)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `seitliches Scrollen auf „${tab}“`).toBeLessThanOrEqual(1)
  }
  for (const row of ['Musterbriefe', 'Finanzen', 'Rechner', 'Kontakte', 'Dokumente']) {
    await goHome(page)
    await page.locator('.sf-row', { hasText: row }).last().click()
    await expect(page.locator('h1').first()).toBeVisible()
  }
  expect(errors).toEqual([])
})

test('Oben unter der Uhrzeit wird nichts verschwommen', async ({ page }) => {
  await onboard(page)
  await goHome(page)
  const strip = await page.evaluate(() => {
    const cs = getComputedStyle(document.body, '::before')
    return { content: cs.content, backdrop: cs.backdropFilter, bg: cs.backgroundColor }
  })
  expect(strip.content).not.toBe('none')
  expect(strip.backdrop === '' || strip.backdrop === 'none').toBeTruthy()
  expect(strip.bg).not.toBe('rgba(0, 0, 0, 0)')
})

test('Geld-Radar zeigt eine Summe, wenn Fragen beantwortet sind', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.locator('.radar-card').click()
  for (const q of ['Hast du Kinder', 'Wohnst du zur Miete', 'Einkommen eher knapp']) {
    await page.getByRole('group', { name: new RegExp(q) }).getByText('Ja').click()
  }
  await expect(page.locator('.radar-sum')).toContainText('€')
  await goHome(page)
  await expect(page.locator('.radar-card')).toContainText('für dich gefunden')
  expect(errors).toEqual([])
})

test('Livo denkt voraus: Schritt in den Plan übernehmen', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.locator('.sf-list .sf-row', { hasText: 'Mein Umzug' }).click()
  const first = page.locator('.voraus-list li').first()
  await expect(first).toBeVisible()
  await first.locator('.voraus-add').click()
  await expect(first).toHaveClass(/planned/)
  await expect(page.locator('.sf-task, .task-title, h4', { hasText: 'Hausratversicherung' }).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Papierkram: neue Adresse wird in die Nachricht übernommen', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.locator('.sf-list .sf-row', { hasText: 'Mein Umzug' }).click()
  await page.getByText('Neue Adresse überall mitteilen').click()
  await page.fill('#mt-alt', 'Alte Straße 1\n12345 Altstadt')
  await page.fill('#mt-neu', 'Neue Straße 2\n54321 Neustadt')
  await page.locator('.paper-head').first().click()
  await expect(page.locator('.paper-preview')).toContainText('Neue Anschrift: Neue Straße 2, 54321 Neustadt')
  await page.getByText('Als informiert markieren').click()
  await expect(page.locator('.radar-sub')).toContainText('1 von 6')
  expect(errors).toEqual([])
})
