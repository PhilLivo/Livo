import { expect, test } from '@playwright/test'
import { alteStartseite, gehe, goHome, goPlan, onboard, watchErrors } from './helpers'

test('Neuer Nutzer: Profil und Umzug anlegen, Plan wird erstellt', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await expect(page.locator('.wg-hello')).toContainText('Test')
  await expect(page.locator('.wg-chip', { hasText: 'Mein Umzug' })).toBeVisible()
  await expect(page.locator('.scan-karte')).toBeVisible()
  await expect(page.locator('.wg-fristen .wg-row').first()).toBeVisible()
  await expect(page.locator('.wg-kz')).toContainText('Tage')
  await expect(page.locator('.sf-steps')).toBeVisible() // Erste Schritte
  expect(errors).toEqual([])
})

test('Daten bleiben nach dem Neuladen erhalten', async ({ page }) => {
  await onboard(page)
  await page.reload()
  await goHome(page)
  await expect(page.locator('.wg-chip', { hasText: 'Mein Umzug' })).toBeVisible()
})

test('Aufgabe abhaken: zählt in „Erste Schritte“ und erscheint unter Erledigt', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await alteStartseite(page)
  await goHome(page)
  const title = (await page.locator('.wg-focus .wg-title').textContent())!
  await page.locator('.wg-focus .wg-check').click()
  await expect(page.locator('.sf-steps-n')).toHaveText('2 von 4')
  await expect(page.locator('.sf-step')).toHaveCount(2)
  await goPlan(page)
  await page.locator('.plan-tabs button', { hasText: 'Erledigt' }).click()
  await expect(page.getByText(title).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('„Später“ schiebt die heutige Aufgabe auf morgen', async ({ page }) => {
  await onboard(page)
  await alteStartseite(page)
  await goHome(page)
  const focus = page.locator('.wg-focus')
  const title = await focus.locator('.wg-title').textContent()
  await focus.getByRole('button', { name: 'Später' }).click()
  await expect(page.getByText('Auf morgen verschoben')).toBeVisible()
  await expect(focus.locator('.wg-title')).toHaveText(title!)
  await expect(focus.locator('.wg-label')).toContainText('Morgen')
})

test('Startseite: „Bald fällig“ zeigt höchstens 4 Fristen – auch Ausweise und Verträge', async ({ page }) => {
  await onboard(page)
  await page.evaluate(() => {
    const morgen = new Date(Date.now() + 864e5).toISOString().slice(0, 10)
    localStorage.setItem('livo-ausweise', JSON.stringify([{ id: 'a1', art: 'reisepass', ablauf: morgen }]))
  })
  await page.reload()
  await goHome(page)
  await expect(page.locator('.wg-fristen .wg-row').first()).toBeVisible()
  expect(await page.locator('.wg-fristen .wg-row').count()).toBeLessThanOrEqual(4)
  await expect(page.locator('.wg-fristen')).toContainText('Reisepass')
})

test('Plus oben im Projekt legt die Aufgabe in diesem Projekt an', async ({ page }) => {
  await onboard(page)
  await goHome(page)
  await page.locator('.wg-chip', { hasText: 'Mein Umzug' }).click()
  await page.getByRole('button', { name: 'Aufgabe hinzufügen' }).click()
  await expect(page.locator('#task-project option:checked')).toHaveText('Mein Umzug')
})

test('Finanzen: Budget festlegen zeigt danach den Ring', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.locator('.wg-tools a', { hasText: 'Finanzen' }).click()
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
  for (const tab of ['Heute', 'Unterlagen', 'KI', 'Profil']) {
    await page.locator('.lg-tab', { hasText: tab }).click()
    await page.waitForTimeout(400)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `seitliches Scrollen auf „${tab}“`).toBeLessThanOrEqual(1)
  }
  for (const tool of ['Scannen', 'Briefe', 'Finanzen', 'Rechner', 'Kontakte', 'Familie', 'Verträge', 'Suche']) {
    await goHome(page)
    // Werkzeuge zeigen erst 3 – „Mehr“ klappt den Rest auf
    if (await page.locator('.wg-tools button', { hasText: 'Mehr' }).count()) await page.locator('.wg-tools button', { hasText: 'Mehr' }).click()
    await page.locator('.wg-tools a', { hasText: tool }).click()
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
  await page.locator('.wg-kz a', { hasText: 'Geld-Radar' }).click()
  for (const q of ['Hast du Kinder', 'Wohnst du zur Miete', 'Einkommen eher knapp']) {
    await page.getByRole('group', { name: new RegExp(q) }).getByText('Ja').click()
  }
  await expect(page.locator('.radar-sum')).toContainText('€')
  await goHome(page)
  await expect(page.locator('.wg-kz a', { hasText: 'Geld-Radar' })).toContainText('€')
  expect(errors).toEqual([])
})

test('Livoja denkt voraus: Schritt in den Plan übernehmen', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.locator('.wg-chip', { hasText: 'Mein Umzug' }).click()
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
  await page.locator('.wg-chip', { hasText: 'Mein Umzug' }).click()
  await page.getByText('Neue Adresse überall mitteilen').click()
  await page.fill('#mt-alt', 'Alte Straße 1\n12345 Altstadt')
  await page.fill('#mt-neu', 'Neue Straße 2\n54321 Neustadt')
  await page.locator('.paper-head').first().click()
  await expect(page.locator('.paper-preview')).toContainText('Neue Anschrift: Neue Straße 2, 54321 Neustadt')
  await page.getByText('Als informiert markieren').click()
  await expect(page.locator('.radar-sub')).toContainText('1 von 6')
  expect(errors).toEqual([])
})

test('Startseite anpassen: lange drücken, Kacheln entfernen, hinzufügen und verschieben', async ({ page }) => {
  const errors = watchErrors(page)
  await page.emulateMedia({ reducedMotion: 'reduce' }) // ohne Wackeln, damit die Knöpfe stillstehen
  await onboard(page)
  await goHome(page)
  // Lange auf eine Kachel drücken öffnet den Bearbeiten-Modus (und nicht die Kachel)
  const kz = page.locator('.wg-slot[data-id=kennzahlen]')
  await kz.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const box = (await kz.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down(); await page.waitForTimeout(700); await page.mouse.up()
  await expect(page.locator('.wg-grid.editing')).toBeVisible()
  await expect(page.locator('.wg-hello')).toBeVisible()
  // Die Kennzahlen-Leiste hat jeder: sie lässt sich nicht entfernen
  await expect(page.getByRole('button', { name: /Kennzahlen.* entfernen/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Bald fällig entfernen' }).click()
  await page.getByRole('button', { name: 'Ausgaben hinzufügen' }).click()
  // Ausgaben nach vorne ziehen: steht dann weit oben
  await page.locator('.wg-slot[data-id=ausgaben]').scrollIntoViewIfNeeded()
  const von = (await page.locator('.wg-slot[data-id=ausgaben]').boundingBox())!
  const nach = (await page.locator('.wg-slot[data-id=projekte]').boundingBox())!
  await page.mouse.move(von.x + 30, von.y + 30)
  await page.mouse.down(); await page.waitForTimeout(350) // kurz halten, dann ziehen
  await page.mouse.move(nach.x + 40, nach.y + 20, { steps: 8 })
  await page.mouse.up()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.locator('.wg-grid.editing')).toHaveCount(0)
  await expect(page.locator('.wg-slot[data-id=fristen]')).toHaveCount(0)
  const order = await page.locator('.wg-slot').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id))
  // Ausgaben stand ganz am Ende und liegt jetzt weit vorne
  expect(order.indexOf('ausgaben')).toBeLessThan(order.length - 1)
  await page.reload()
  await goHome(page)
  await expect(page.locator('.wg', { hasText: 'Ausgaben' })).toBeVisible()
  // „Wie am Anfang“ stellt die ursprünglichen Kacheln wieder her
  await page.getByText('Kacheln anpassen').click()
  await page.getByRole('button', { name: 'Wie am Anfang' }).click()
  await expect(page.locator('.wg-slot[data-id=ausgaben]')).toHaveCount(0)
  await expect(page.locator('.wg-slot[data-id=kennzahlen]')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Wie am Anfang' })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Ausweise: Ablaufdatum eintragen, Warnung und Kachel „Mein Alltag“', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.getByRole('tab', { name: /Alltag/ }).click()
  await page.locator('.hs-grid .al-tile', { hasText: 'Ausweise' }).click()
  await page.getByRole('button', { name: 'Reisepass' }).click()
  const in40 = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10)
  await page.fill('#al-ablauf', in40)
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.al-alert')).toContainText('Reisepass')
  await expect(page.locator('.al-row.bald')).toContainText('Läuft in 40 Tagen ab')
  await goHome(page)
  // Die Startseite merkt sich die Ansicht „Alltag“
  await expect(page.locator('.hs-termine')).toContainText('Reisepass läuft ab')
  await expect(page.locator('.hs-grid .al-tile', { hasText: 'Ausweise' }).locator('.al-badge')).toHaveText('!')
  await page.getByRole('tab', { name: /Lebensprojekte/ }).click()
  await expect(page.locator('.hs-alltag')).toHaveCount(0)
  await expect(page.locator('.wg-grid')).toBeVisible()
  expect(errors).toEqual([])
})

test('Mein Alltag: Vorschlag anlegen, abhaken und es kommt wieder', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.getByRole('tab', { name: /Alltag/ }).click()
  // Erste Frage direkt auf der Startseite: was passt? Nur Auto – Kinder, Haustier, Arbeit werden ausgeblendet
  await page.getByRole('checkbox', { name: /Auto/ }).click()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.locator('.hs-grid .al-tile', { hasText: 'Haustier' })).toHaveCount(0)
  await expect(page.locator('.hs-grid .al-tile.leer', { hasText: 'Auto' })).toHaveCount(1)
  // Schnelleintrag im Alltag (früher über das „+“ unten)
  await gehe(page, '/alltag?neu=1')
  await expect(page.locator('h1', { hasText: 'Mein Alltag' })).toBeVisible()
  await expect(page.locator('#al-satz')).toBeFocused()
  await page.fill('#al-satz', 'TÜV läuft im März ab')
  await expect(page.locator('.al-quickadd-preview')).toContainText('TÜV / Hauptuntersuchung')
  await expect(page.locator('.al-quickadd-preview')).toContainText('alle 2 Jahre')
  await page.getByRole('button', { name: 'Eintragen', exact: true }).click()
  await expect(page.locator('.al-termine')).toContainText('TÜV')
  await goHome(page)
  await expect(page.locator('.hs-grid .al-tile', { hasText: 'Auto' }).locator('.al-badge')).toHaveText('1')
  await page.locator('.hs-grid .al-tile', { hasText: 'Gesundheit' }).click()
  await page.locator('.al-sugg', { hasText: 'Zahnarzt-Kontrolle' }).click()
  const in5 = new Date(Date.now() + 5 * 864e5)
  await page.fill('#al-due', in5.toISOString().slice(0, 10))
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.al-task')).toContainText('halbjährlich')
  await page.locator('.al-task .g-check').click()
  // halbjährlich: der nächste Termin liegt 6 Monate später, die Aufgabe bleibt offen
  await expect(page.locator('.toast, [role=status]').first()).toContainText('nächster Termin')
  const due = await page.evaluate(() => JSON.parse(localStorage.getItem('livo-alltag-aufgaben') ?? '[]').find((a: { vorlage?: string }) => a.vorlage === 'zahnarzt'))
  const expected = new Date(in5); expected.setMonth(expected.getMonth() + 6)
  expect(due.due.slice(0, 7)).toBe(expected.toISOString().slice(0, 7))
  expect(due.done).toBeUndefined()
  await goHome(page)
  await expect(page.locator('.hs-alltag')).toContainText('Zahnarzt-Kontrolle')
  await expect(page.locator('.hs-grid .al-tile', { hasText: 'Gesundheit' }).locator('.al-badge')).toHaveText('1')
  expect(errors).toEqual([])
})

test('Mein Alltag: heute Fälliges erscheint oben auf der Startseite und im Plan', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await page.evaluate(() => {
    const d = new Date(); const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    localStorage.setItem('livo-alltag-aufgaben', JSON.stringify([{ id: 'x1', bereich: 'wohnung', title: 'Rauchmelder testen', due: iso, alle: 12, vorlage: 'rauchmelder' }]))
    // Projekt-Aufgaben ohne Datum heute, damit die Alltags-Aufgabe die dringendste ist
    const st = JSON.parse(localStorage.getItem('livo-state-v2') ?? 'null')
    if (st) { st.tasks = st.tasks.map((t: { due?: string }) => ({ ...t, due: t.due && t.due <= iso ? undefined : t.due })); localStorage.setItem('livo-state-v2', JSON.stringify(st)) }
  })
  await alteStartseite(page)
  await goHome(page)
  // Lebensprojekte zeigen keinen Alltag – nur einen kleinen Hinweis und einen Punkt am Umschalter
  await expect(page.locator('.wg-focus')).not.toContainText('Rauchmelder testen')
  await expect(page.locator('.home-seg-dot')).toBeVisible()
  await expect(page.locator('.al-hinweis')).toContainText('Rauchmelder testen')
  await page.locator('.al-hinweis').click()
  await expect(page.getByRole('tab', { name: /Alltag/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.wg-focus')).toContainText('Rauchmelder testen')
  await page.locator('.wg-focus .wg-btn', { hasText: 'Erledigt' }).click()
  await expect(page.locator('.toast')).toContainText('nächster Termin')
  await expect(page.locator('.wg-focus')).toHaveCount(0)
  await expect(page.locator('.hs-fokus')).toContainText('in 36')
  // Plan merkt sich die Ansicht: dort steht jetzt nur der Alltag
  await goPlan(page)
  await expect(page.getByRole('tab', { name: /Alltag/ })).toHaveAttribute('aria-selected', 'true')
  await expect(page.locator('.al-planliste')).toContainText('Rauchmelder testen')
  await page.getByRole('tab', { name: /Lebensprojekte/ }).click()
  await expect(page.locator('.al-planliste')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Verträge: Kosten pro Monat und Kündigungsbrief vorausgefüllt', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.getByRole('tab', { name: /Alltag/ }).click()
  await page.locator('.hs-grid .al-tile', { hasText: 'Verträge' }).click()
  await page.getByRole('button', { name: 'Handy' }).click()
  await page.fill('#al-name', 'Handyvertrag')
  await page.getByPlaceholder('z. B. Telekom').fill('Telekom')
  await page.fill('#al-kosten', '39,90')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.al-sum')).toContainText('39,90 €')
  await page.locator('.al-row', { hasText: 'Handyvertrag' }).click()
  await page.getByRole('button', { name: 'Kündigungsbrief' }).click()
  await expect(page.locator('#letter-vertrag')).toHaveValue('Handyvertrag')
  await expect(page.locator('#letter-to')).toHaveValue('Telekom')
  expect(errors).toEqual([])
})

test('Steuer-Belege: Beleg sammeln und Summe sehen', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.getByRole('tab', { name: /Alltag/ }).click()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await page.locator('.hs-grid .al-tile', { hasText: 'Geld' }).click()
  await page.locator('.al-row', { hasText: 'Steuer-Belege' }).click()
  await page.getByRole('button', { name: 'Ersten Beleg hinzufügen' }).click()
  await page.fill('#al-titel', 'Rechnung Maler')
  await page.fill('#al-betrag', '1.250,50')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.al-sum')).toContainText('1.250,50 €')
  await expect(page.locator('.al-row')).toContainText('Rechnung Maler')
  expect(errors).toEqual([])
})

test('Leer starten und danach erstes Projekt anlegen stürzt nicht ab', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/')
  await page.getByText('Profil erstellen').click()
  await page.fill('#profile-name', 'Leer')
  await page.getByText('Weiter').click()
  await page.getByText('Überspringen, ich starte leer').click()
  // Neuer Schritt: Ausweise – Reisepass eintragen
  await page.fill('#ob-aw-reisepass', '2031-05-20')
  await page.getByText('Fertig – 1 Ausweis merken').click()
  await expect(page.locator('.lg-bar')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('livo-ausweise') ?? '[]')[0]?.ablauf)).toBe('2031-05-20')
  // Ohne Projekt: gleich der Alltag, ohne Umschalter
  await expect(page.locator('.hs-alltag')).toBeVisible()
  await expect(page.locator('.home-seg')).toHaveCount(0)
  await page.locator('.sf-chips button').first().click()
  await page.locator('.sheet button[type=submit]').click()
  await page.waitForTimeout(400)
  await page.locator('.lg-tab', { hasText: 'Heute' }).click()
  await expect(page.locator('.wg-hello')).toBeVisible()
  await expect(page.locator('.home-seg')).toBeVisible()
  expect(errors).toEqual([])
})

test('Suche findet die Seiten Ausweise, Verträge und Steuer-Belege', async ({ page }) => {
  await onboard(page)
  await goPlan(page)
  await page.getByLabel('Suchen').click()
  await page.fill('#search', 'Reisepass')
  await page.getByText('Ausweise', { exact: true }).click()
  await expect(page.locator('h1')).toHaveText('Ausweise')
})

test('Alte Einzel-Kacheln werden zur Kennzahlen-Leiste zusammengefasst', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await page.evaluate(() => localStorage.setItem('livo-widgets', JSON.stringify(['aufgabe', 'countdown', 'geld', 'naechstes', 'geschafft'])))
  await page.reload()
  await goHome(page)
  const order = await page.locator('.wg-slot').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id))
  expect(order).toEqual(['aufgabe', 'kennzahlen', 'naechstes'])
  await expect(page.locator('.wg-kz')).toBeVisible()
  // Auch wer alle drei früher entfernt hatte, bekommt die Leiste (unter der wichtigsten Aufgabe)
  await page.evaluate(() => localStorage.setItem('livo-widgets', JSON.stringify(['aufgabe', 'naechstes', 'projekte'])))
  await page.reload()
  await goHome(page)
  const order2 = await page.locator('.wg-slot').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id))
  expect(order2).toEqual(['aufgabe', 'kennzahlen', 'naechstes', 'projekte'])
  expect(errors).toEqual([])
})

test('Tipp auf eine Erinnerung öffnet direkt die passende Seite', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  // App wird von der Mitteilung neu gestartet
  await page.goto('/?ziel=%2Fausweise')
  await expect(page.getByRole('heading', { name: /Ausweise/ }).first()).toBeVisible()
  expect(new URL(page.url()).search).toBe('')
  // App war schon offen: der Service Worker schickt eine Nachricht
  await page.evaluate(() => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'livo-oeffnen', url: '/vertraege' } })))
  await expect(page.getByRole('heading', { name: /Verträge/ }).first()).toBeVisible()
  // fremde Ziele werden ignoriert
  await page.goto('/?ziel=https%3A%2F%2Fevil.example')
  await expect(page.locator('.wg-hello')).toBeVisible()
  expect(errors).toEqual([])
})

test('Ausweis und Vertrag per Foto ausfüllen', async ({ page }) => {
  const errors = watchErrors(page)
  // KI-Antwort simulieren (NDJSON wie der echte Server)
  await page.route('**/api/ai', async (route) => {
    const body = route.request().postDataJSON() as { action: string; what: string }
    const antwort = body.what === 'ausweis'
      ? { art: 'reisepass', titel: '', ablauf: '2030-08-31', hinweis: '' }
      : { art: 'handy', name: 'Handyvertrag', anbieter: 'Telekom', kosten_eur: 39.95, turnus: 'monat', ende: '2027-09-30', frist_monate: 3, nummer: 'K-123', hinweis: '' }
    await route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: JSON.stringify({ t: 'delta', text: JSON.stringify(antwort) }) + '\n' + JSON.stringify({ t: 'done' }) + '\n' })
  })
  await onboard(page)
  const bild = { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') }

  await goHome(page)
  await page.getByRole('tab', { name: /Alltag/ }).click()
  await page.locator('.hs-grid .al-tile', { hasText: 'Ausweise' }).click()
  await page.getByRole('button', { name: 'Personalausweis' }).click()
  await page.locator('.fs-btn input[type=file]').setInputFiles(bild)
  await expect(page.locator('#al-ablauf')).toHaveValue('2030-08-31')
  await page.locator('.al-form button[type=submit]').click()
  await expect(page.locator('.al-list')).toContainText('Reisepass')

  await goHome(page)
  await page.getByRole('tab', { name: /Alltag/ }).click()
  await page.locator('.hs-grid .al-tile', { hasText: 'Verträge' }).click()
  await page.getByRole('button', { name: 'Strom' }).click()
  await page.locator('.fs-btn input[type=file]').setInputFiles(bild)
  await expect(page.locator('#al-kosten')).toHaveValue('39,95')
  await expect(page.locator('#al-ende')).toHaveValue('2027-09-30')
  await page.locator('.al-form button[type=submit]').click()
  await expect(page.locator('.al-list')).toContainText('Telekom')
  expect(errors).toEqual([])
})

test('Suche zeigt Vorschläge und merkt sich die letzte Suche', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goPlan(page)
  await page.getByLabel('Suchen').click()
  await expect(page.getByText('Oft gesucht')).toBeVisible()
  await page.locator('.search-chips button', { hasText: 'Kündigung' }).click()
  await expect(page.locator('#search')).toHaveValue('Kündigung')
  await page.locator('.search-hit').first().click()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('livo-suche-zuletzt') ?? '[]'))).toEqual(['Kündigung'])
  expect(errors).toEqual([])
})

test('Kamera unten: Brief und Vertrag werden automatisch erkannt und abgelegt', async ({ page }) => {
  const errors = watchErrors(page)
  const in10 = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10)
  let antwort: unknown = null
  await page.route('**/api/ai', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: JSON.stringify({ t: 'delta', text: JSON.stringify(antwort) }) + '\n' + JSON.stringify({ t: 'done' }) + '\n' })
  })
  await onboard(page)
  const bild = { name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') }

  // 1) Brief: wird erklärt, Frist landet automatisch bei den Fristen
  antwort = { art: 'brief', ausweis: null, vertrag: null, brief: {
    titel: 'Bescheid über Kindergeld', absender: 'Familienkasse', zusammenfassung: 'Du bekommst Kindergeld.', wichtigePunkte: [],
    fristen: [{ titel: 'Widerspruch Kindergeld einlegen', datum: in10, beschreibung: 'Ein Monat ab Erhalt' }], naechsteSchritte: [],
    dringlichkeit: 'mittel', art: 'bescheid', aktenzeichen: '', briefdatum: null, widerspruch: true, amt: 'keins', lebensbereich: 'keiner' } }
  await page.locator('.lg-fab input[type=file]').setInputFiles(bild)
  await expect(page.locator('h1', { hasText: 'Bescheid über Kindergeld' })).toBeVisible()
  await expect(page.getByText('schon in deinen Aufgaben')).toBeVisible()
  await goHome(page)
  await expect(page.locator('.wg-fristen')).toContainText('Widerspruch Kindergeld einlegen')

  // 2) Vertrag: Formular zum Prüfen, dann bei den Verträgen
  antwort = { art: 'vertrag', ausweis: null, brief: null, vertrag: {
    art: 'handy', name: 'Handyvertrag', anbieter: 'Telekom', kosten_eur: 39.95, turnus: 'monat', ende: '2027-09-30', frist_monate: 3, nummer: '', hinweis: '' } }
  await page.locator('.scan-karte input[type=file]').setInputFiles(bild)
  await expect(page.locator('h1', { hasText: 'Vertrag erkannt' })).toBeVisible()
  await expect(page.locator('#al-kosten')).toHaveValue('39,95')
  await page.locator('.al-form button[type=submit]').click()
  await expect(page.locator('h1', { hasText: 'Verträge' })).toBeVisible()
  await expect(page.locator('.al-list')).toContainText('Telekom')
  expect(errors).toEqual([])
})
