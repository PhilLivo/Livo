import { expect, test } from '@playwright/test'
import { alteStartseite, gehe, goAlltag, goHome, goPlan, onboard, watchErrors } from './helpers'

test('Neuer Nutzer: Profil und Umzug anlegen, Plan wird erstellt', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await expect(page.locator('.wg-hello')).toContainText('Test')
  await expect(page.locator('.wg-chip', { hasText: 'Mein Umzug' })).toBeVisible()
  await expect(page.locator('.scan-karte')).toHaveCount(0) // keine große Foto-Karte – die Kamera ist unten
  await expect(page.locator('.wg-fristen .zs-item').first()).toBeVisible()
  await expect(page.locator('.wg-kz')).toContainText('Geld-Radar')
  // Erste Schritte: schmale Karte oben mit genau einem nächsten Schritt
  await expect(page.locator('.fs-schritte')).toContainText('1/4')
  await expect(page.locator('.fs-schritte .fs-heute')).toHaveCount(1)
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

test('Startseite: Zeitstrahl mit Heute, Diese Woche, Später – auch Ausweise', async ({ page }) => {
  await onboard(page)
  await page.evaluate(() => {
    const morgen = new Date(Date.now() + 864e5).toISOString().slice(0, 10)
    localStorage.setItem('livo-ausweise', JSON.stringify([{ id: 'a1', art: 'reisepass', ablauf: morgen }]))
    localStorage.removeItem('livo-fortschritt-gesehen') // kein Erfolgs-Fenster in diesem Test
  })
  await page.reload()
  await goHome(page)
  await expect(page.locator('.zs-woche > button')).toHaveCount(7)
  // Heute: entweder die Karte „Heute dran“ oder „Heute ist nichts dran“
  await expect(page.locator('.zs-held, .zs-titel:text-is("Heute")').first()).toBeVisible()
  const woche = page.locator('.zs-gruppe', { has: page.locator('.zs-titel', { hasText: 'Diese Woche' }) })
  await expect(woche).toBeVisible()
  // Später zeigt höchstens 3
  const spaeter = page.locator('.zs-gruppe', { has: page.locator('.zs-titel', { hasText: 'Später' }) }).locator('.zs-item')
  expect(await spaeter.count()).toBeLessThanOrEqual(3)
  // Reisepass läuft morgen ab → diese Woche, mit Hinweis was zu tun ist – lila wie alle Ausweise
  await expect(woche).toContainText('Reisepass')
  await expect(woche).toContainText('Bürgeramt')
  await expect(woche.locator('.zs-item', { hasText: 'Reisepass' }).locator('.zs-ico.art-ausweis')).toBeVisible()
})

test('Plus oben im Projekt legt die Aufgabe in diesem Projekt an', async ({ page }) => {
  await onboard(page)
  await goHome(page)
  await page.locator('.wg-chip', { hasText: 'Mein Umzug' }).click()
  await page.getByRole('button', { name: 'Aufgabe hinzufügen' }).click()
  await expect(page.locator('#task-project option:checked')).toHaveText('Mein Umzug')
})

test('Verschlankt: ausgeblendete Bereiche tauchen nirgends mehr auf', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await expect(page.locator('.rb-banner')).toHaveCount(0)
  await expect(page.locator('.fs-serie')).toHaveCount(0)
  await page.locator('.lg-tab', { hasText: 'Unterlagen' }).click()
  for (const weg of ['/finanzen', '/familie', '/rechner', '/kontakte', '/alltag', '/briefe']) await expect(page.locator(`a[href="${weg}"]`)).toHaveCount(0)
  await expect(page.locator('.ul-row[href="/leistungen"]')).toBeVisible()
  await page.locator('.lg-tab', { hasText: 'Profil' }).click()
  await expect(page.locator('a[href="/rueckblick"]')).toHaveCount(0)
  await expect(page.locator('a[href="/familie"]')).toHaveCount(0)
  await page.locator('a[href="/einstellungen/abo"]').click()
  await expect(page.locator('.abo-plan')).toHaveCount(1)
  await expect(page.locator('.abo-table')).not.toContainText('Familie')
  expect(errors).toEqual([])
})

test('Darstellung: dunkler Modus und Hintergrund lassen sich ändern', async ({ page }) => {
  await onboard(page)
  await page.locator('.lg-tab', { hasText: 'Profil' }).click()
  await page.getByText('Darstellung').click()
  await page.getByRole('button', { name: 'Dunkel' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  // Neu: Koralle und Himmel sind der Start
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'koralle')
  await expect(page.locator('html')).toHaveAttribute('data-bg', 'himmel')
  await expect(page.locator('html')).toHaveAttribute('data-tageszeit', /morgen|mittag|abend|nacht/)
  // Es gibt nur noch den Himmel – keine Auswahl mehr
  await expect(page.getByRole('radio', { name: /Pur/ })).toHaveCount(0)
  // Andere Farbe: auch das frühere Orange (z. B. Alltag) färbt sich mit
  await page.getByRole('radio', { name: /Nachtblau/ }).click()
  const farben = await page.evaluate(() => { const c = getComputedStyle(document.documentElement); return [c.getPropertyValue('--sf-acc').trim(), c.getPropertyValue('--sf-gold').trim()] })
  expect(farben[1]).toBe(farben[0])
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
  // Alle Ordner und Werkzeuge stecken im Reiter „Unterlagen“
  for (const to of ['/plan', '/dokumente', '/vertraege', '/ausweise', '/projekte', '/leistungen', '/steuer']) {
    await page.locator('.lg-tab', { hasText: 'Unterlagen' }).click()
    await page.locator(`.ul-row[href="${to}"]`).click()
    await expect(page.locator('h1').first()).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `seitliches Scrollen auf ${to}`).toBeLessThanOrEqual(1)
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
  // Fragen kommen einzeln: bei Kindern, Miete und knappem Einkommen „Ja“, sonst „Nein“
  await expect(page.locator('.gz-frage')).toBeVisible()
  for (let i = 0; i < 12 && await page.locator('.gz-frage').count(); i++) {
    const frage = (await page.locator('.gz-frage h2').textContent()) ?? ''
    await page.locator(/Hast du Kinder|Wohnst du zur Miete|Einkommen eher knapp/.test(frage) ? '.gz-ja' : '.gz-nein').click()
    await expect(page.locator('.gz-frage h2')).not.toHaveText(frage).catch(() => {})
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
  // Der Zeitstrahl ist das Herz der Startseite: auch er bleibt immer
  await expect(page.getByRole('button', { name: /Zeitstrahl.* entfernen/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Verträge hinzufügen' }).click()
  // Verträge nach vorne ziehen: steht dann weit oben
  await page.locator('.wg-slot[data-id=vertraege]').scrollIntoViewIfNeeded()
  const von = (await page.locator('.wg-slot[data-id=vertraege]').boundingBox())!
  const nach = (await page.locator('.wg-slot[data-id=projekte]').boundingBox())!
  await page.mouse.move(von.x + 30, von.y + 30)
  await page.mouse.down(); await page.waitForTimeout(350) // kurz halten, dann ziehen
  await page.mouse.move(nach.x + 40, nach.y + 20, { steps: 8 })
  await page.mouse.up()
  await page.getByRole('button', { name: 'Fertig' }).click()
  await expect(page.locator('.wg-grid.editing')).toHaveCount(0)
  await expect(page.locator('.wg-slot[data-id=fristen]')).toHaveCount(1)
  const order = await page.locator('.wg-slot').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id))
  // Verträge stand ganz am Ende und liegt jetzt weit vorne
  expect(order.indexOf('vertraege')).toBeLessThan(order.length - 1)
  await page.reload()
  await goHome(page)
  await expect(page.locator('.wg-slot[data-id=vertraege]')).toBeVisible()
  // „Wie am Anfang“ stellt die ursprünglichen Kacheln wieder her
  await page.getByText('Kacheln anpassen').click()
  await page.getByRole('button', { name: 'Wie am Anfang' }).click()
  await expect(page.locator('.wg-slot[data-id=vertraege]')).toHaveCount(0)
  await expect(page.locator('.wg-slot[data-id=kennzahlen]')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Wie am Anfang' })).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Ausweise: Ablaufdatum eintragen, Warnung und Kachel „Mein Alltag“', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goAlltag(page)
  await page.locator('.hs-grid .al-tile', { hasText: 'Ausweise' }).click()
  await page.getByRole('button', { name: 'Reisepass' }).click()
  const in40 = new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10)
  await page.fill('#al-ablauf', in40)
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.locator('.al-alert')).toContainText('Reisepass')
  await expect(page.locator('.al-row.bald')).toContainText('Läuft in 40 Tagen ab')
  // Startseite: steht in „Bald fällig“ – einen Umschalter gibt es nicht mehr
  await goHome(page)
  await expect(page.locator('.home-seg')).toHaveCount(0)
  await goAlltag(page)
  await expect(page.locator('.hs-grid .al-tile', { hasText: 'Ausweise' }).locator('.al-badge')).toHaveText('!')
  expect(errors).toEqual([])
})

test('Mein Alltag: Vorschlag anlegen, abhaken und es kommt wieder', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goAlltag(page)
  // Erste Frage auf „Mein Alltag“: was passt? Nur Auto – Kinder, Haustier, Arbeit werden ausgeblendet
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
  await goAlltag(page)
  await expect(page.locator('.hs-grid .al-tile', { hasText: 'Gesundheit' }).locator('.al-badge')).toHaveText('1')
  expect(errors).toEqual([])
})

test('Mein Alltag: heute Fälliges steht einmal auf der Startseite und im Plan', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await page.evaluate(() => {
    const d = new Date(); const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    localStorage.setItem('livo-alltag-aufgaben', JSON.stringify([{ id: 'x1', bereich: 'wohnung', title: 'Rauchmelder testen', due: iso, alle: 12, vorlage: 'rauchmelder' }]))
  })
  await page.reload()
  await goHome(page)
  // Nur noch an einer Stelle: in „Bald fällig“ – kein extra Hinweis, kein Umschalter
  await expect(page.locator('.wg-fristen')).toContainText('Rauchmelder testen')
  await expect(page.getByText('Rauchmelder testen')).toHaveCount(1)
  await expect(page.locator('.al-hinweis')).toHaveCount(0)
  await expect(page.locator('.home-seg')).toHaveCount(0)
  await expect(page.locator('.wg-sum')).toContainText('dran')
  // Fristen & Aufgaben: alles auf einer Seite, ohne Umschalter
  await goPlan(page)
  await expect(page.locator('.home-seg')).toHaveCount(0)
  await expect(page.locator('.al-planliste')).toContainText('Rauchmelder testen')
  await expect(page.getByText('Umzugsfirma', { exact: false }).first()).toBeVisible()
  expect(errors).toEqual([])
})

test('Verträge: Kosten pro Monat und Kündigungsbrief vorausgefüllt', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goAlltag(page)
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
  await goAlltag(page)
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
  await expect(page.getByRole('heading', { name: 'Fotografier deinen ersten Brief' })).toBeVisible()
  await page.getByText('Gerade keinen Brief zur Hand – weiter').click()
  await page.getByText('Überspringen, ich starte leer').click()
  // Neuer Schritt: Ausweise – Reisepass eintragen
  await page.fill('#ob-aw-reisepass', '2031-05-20')
  await page.getByText('Fertig – 1 Ausweis merken').click()
  await expect(page.locator('.lg-bar')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('livo-ausweise') ?? '[]')[0]?.ablauf)).toBe('2031-05-20')
  // Ohne Projekt: dieselbe Startseite, nur mit „Steht etwas Großes an?“
  await expect(page.locator('.wg-fristen')).toBeVisible()
  await expect(page.locator('.hs-gross')).toBeVisible()
  await expect(page.locator('.home-seg')).toHaveCount(0)
  await page.locator('.hs-gross .sf-chips button').first().click()
  await page.locator('.sheet button[type=submit]').click()
  await page.waitForTimeout(400)
  await page.locator('.lg-tab', { hasText: 'Heute' }).click()
  await expect(page.locator('.wg-hello')).toBeVisible()
  await expect(page.locator('.wg-projects .wg-chip').first()).toBeVisible()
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

test('Alte Kacheln: Kennzahlen-Leiste und Zeitstrahl kommen bei allen an', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await page.evaluate(() => localStorage.setItem('livo-widgets', JSON.stringify(['aufgabe', 'countdown', 'geld', 'naechstes', 'geschafft'])))
  await page.reload()
  await goHome(page)
  const order = await page.locator('.wg-slot').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id))
  // Beim ersten Start nach dem Update: Fortschritt und Zeitstrahl oben, doppelte Kacheln fallen weg
  expect(order).toEqual(['fortschritt', 'fristen', 'kennzahlen'])
  await expect(page.locator('.wg-kz')).toBeVisible()
  // Später selbst gewählte Kacheln bleiben – Zeitstrahl immer oben, Kennzahlen unter der wichtigsten Aufgabe
  await page.evaluate(() => localStorage.setItem('livo-widgets', JSON.stringify(['aufgabe', 'naechstes', 'projekte'])))
  await page.reload()
  await goHome(page)
  const order2 = await page.locator('.wg-slot').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.id))
  expect(order2).toEqual(['fristen', 'aufgabe', 'kennzahlen', 'naechstes', 'projekte'])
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

  await goAlltag(page)
  await page.locator('.hs-grid .al-tile', { hasText: 'Ausweise' }).click()
  await page.getByRole('button', { name: 'Personalausweis' }).click()
  await page.locator('.fs-btn input[type=file]').setInputFiles(bild)
  await expect(page.locator('#al-ablauf')).toHaveValue('2030-08-31')
  await page.locator('.al-form button[type=submit]').click()
  await expect(page.locator('.al-list')).toContainText('Reisepass')

  await goAlltag(page)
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
  // Erst zeigen, was Livoja verstanden hat: Was ist das? Was tun? Bis wann?
  await expect(page.locator('h1', { hasText: 'Bescheid über Kindergeld' })).toBeVisible()
  await expect(page.locator('.sc-q')).toHaveCount(3)
  await expect(page.locator('.sc-q.warn')).toContainText('Widerspruch Kindergeld einlegen')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('livo-state-v2') ?? '{}').documents?.length ?? 0)).toBe(0)
  await page.getByRole('button', { name: 'Frist merken' }).click()
  await expect(page.getByText('schon in deinen Aufgaben')).toBeVisible()
  await goHome(page)
  // Zeitstrahl zeigt, aus welchem Brief die Frist kommt
  const zeile = page.locator('.zs-item', { hasText: 'Widerspruch Kindergeld einlegen' })
  await expect(zeile).toContainText('aus dem Brief von Familienkasse')

  // 2) Vertrag: Formular zum Prüfen, dann bei den Verträgen
  antwort = { art: 'vertrag', ausweis: null, brief: null, vertrag: {
    art: 'handy', name: 'Handyvertrag', anbieter: 'Telekom', kosten_eur: 39.95, turnus: 'monat', ende: '2027-09-30', frist_monate: 3, nummer: '', hinweis: '' } }
  await page.locator('.lg-fab input[type=file]').setInputFiles(bild)
  await expect(page.locator('h1', { hasText: 'Vertrag erkannt' })).toBeVisible()
  await expect(page.locator('#al-kosten')).toHaveValue('39,95')
  await page.locator('.al-form button[type=submit]').click()
  await expect(page.locator('h1', { hasText: 'Verträge' })).toBeVisible()
  await expect(page.locator('.al-list')).toContainText('Telekom')
  expect(errors).toEqual([])
})

test('Neuer Start: erster Brief gleich beim Einrichten fotografieren – auch mit 2 Seiten', async ({ page }) => {
  const errors = watchErrors(page)
  let seiten = 0
  await page.route('**/api/ai', async (route) => {
    seiten = (route.request().postDataJSON() as { files: unknown[] }).files.length
    const antwort = { art: 'brief', ausweis: null, vertrag: null, brief: {
      titel: 'Nebenkostenabrechnung', absender: 'Hausverwaltung', zusammenfassung: 'Du bekommst 84 € zurück.', wichtigePunkte: [],
      fristen: [], naechsteSchritte: [], dringlichkeit: 'niedrig', art: 'rechnung', aktenzeichen: '', briefdatum: null, widerspruch: false, amt: 'keins', lebensbereich: 'keiner' } }
    await route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: JSON.stringify({ t: 'delta', text: JSON.stringify(antwort) }) + '\n' + JSON.stringify({ t: 'done' }) + '\n' })
  })
  await page.goto('/')
  await page.getByText('Profil erstellen').click()
  await page.fill('#profile-name', 'Neu')
  await page.getByText('Weiter').click()
  await expect(page.getByRole('heading', { name: 'Fotografier deinen ersten Brief' })).toBeVisible()
  const bild = { mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') }
  await page.locator('.ob-brief-cam input[type=file]').setInputFiles([{ ...bild, name: 's1.png' }, { ...bild, name: 's2.png' }])
  await expect(page.locator('h1', { hasText: 'Nebenkostenabrechnung' })).toBeVisible()
  expect(seiten).toBe(2)
  await expect(page.getByText('2 Seiten')).toBeVisible()
  await expect(page.locator('.sc-q').nth(2)).toContainText('Keine Frist gefunden')
  await page.getByRole('button', { name: 'Ablegen' }).click()
  await expect(page.locator('h1', { hasText: 'Nebenkostenabrechnung' })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('livo-state-v2') ?? '{}').documents?.length)).toBe(1)
  expect(errors).toEqual([])
})

test('Alte Standardfarbe Nachtblau wird einmalig auf Koralle umgestellt, Hintergrund ist immer Himmel', async ({ page }) => {
  await onboard(page)
  await page.evaluate(() => {
    localStorage.setItem('livo-accent', 'nachtblau'); localStorage.setItem('livo-hintergrund', 'meer'); localStorage.removeItem('livo-farben-v2')
  })
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'koralle')
  await expect(page.locator('html')).toHaveAttribute('data-bg', 'himmel')
  // Wer danach bewusst Nachtblau wählt, behält es
  await page.evaluate(() => localStorage.setItem('livo-accent', 'nachtblau'))
  await page.reload()
  await expect(page.locator('html')).not.toHaveAttribute('data-accent', /./)
})

test('Brief in deiner Sprache: Übersetzung wird angezeigt und gemerkt', async ({ page }) => {
  let anfragen = 0
  await page.route('**/api/ai', async (route) => {
    anfragen++
    const body = route.request().postDataJSON() as { action: string; lang: string }
    expect(body.action).toBe('translate')
    expect(body.lang).toBe('tr')
    const antwort = { titel: 'Çocuk parası kararı', zusammenfassung: 'Çocuk parası alıyorsunuz.', wichtigePunkte: ['Ayda 255 €'], fristen: [{ titel: 'İtiraz et (Widerspruch)', beschreibung: 'Bir ay içinde' }], naechsteSchritte: ['Kararı saklayın.'] }
    await route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: JSON.stringify({ t: 'delta', text: JSON.stringify(antwort) }) + '\n' + JSON.stringify({ t: 'done' }) + '\n' })
  })
  await onboard(page)
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('livo-state-v2') ?? '{}')
    s.documents = [{ id: 'd1', createdAt: new Date().toISOString(), fileName: 'a.png', titel: 'Bescheid über Kindergeld', absender: 'Familienkasse', zusammenfassung: 'Du bekommst Kindergeld.',
      wichtigePunkte: ['255 € im Monat'], fristen: [{ titel: 'Widerspruch einlegen', datum: null, beschreibung: 'Ein Monat ab Erhalt' }], naechsteSchritte: ['Bescheid aufheben.'], dringlichkeit: 'mittel' }]
    localStorage.setItem('livo-state-v2', JSON.stringify(s))
  })
  await gehe(page, '/dokumente/d1')
  await expect(page.locator('.doc-summary')).toHaveText('Du bekommst Kindergeld.')
  await page.locator('.doc-sprache-chips .chip', { hasText: 'Türkçe' }).click()
  await expect(page.locator('.doc-summary')).toHaveText('Çocuk parası alıyorsunuz.')
  await expect(page.locator('.steps')).toContainText('Kararı saklayın.')
  // Frist-Titel bleibt deutsch (für die Aufgabe), die Übersetzung steht darunter
  await expect(page.locator('.pick h4')).toHaveText('Widerspruch einlegen')
  await expect(page.locator('.pick .doc-ueb')).toHaveText('İtiraz et (Widerspruch)')
  // gemerkt: beim nächsten Öffnen keine neue Anfrage, Sprache bleibt gewählt
  await page.reload(); await gehe(page, '/dokumente/d1')
  await expect(page.locator('.doc-summary')).toHaveText('Çocuk parası alıyorsunuz.')
  expect(anfragen).toBe(1)
  await page.locator('.doc-sprache-chips .chip', { hasText: 'Deutsch' }).click()
  await expect(page.locator('.doc-summary')).toHaveText('Du bekommst Kindergeld.')
})

test('Dein Jahr (nur noch direkt erreichbar) und Freunde einladen', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await gehe(page, '/rueckblick')
  await expect(page.locator('h1', { hasText: 'Dein Jahr' })).toBeVisible()
  await expect(page.locator('.rb-karte').first()).toBeVisible() // Lebensprojekt zählt
  await expect(page.getByRole('button', { name: 'Als Bild teilen' })).toBeVisible()
  await gehe(page, '/profil')
  await page.locator('a[href="/einladen"]').click()
  await expect(page.locator('h1', { hasText: 'Freunde einladen' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Einladung teilen' })).toBeVisible()
  expect(errors).toEqual([])
})

test('Geld, das dir zusteht: Fragen einzeln mit Fortschritt, dann Ergebnis', async ({ page }) => {
  await onboard(page)
  await gehe(page, '/leistungen')
  await expect(page.locator('.gz-zahl')).toHaveText(/Frage 1 von 9/)
  await page.locator('.gz-ja').click() // Kinder: ja → „alleinerziehend“ kommt dazu
  await expect(page.locator('.gz-zahl')).toHaveText(/Frage 2 von 10/)
  await expect(page.locator('.gz-live')).toContainText('€')
  await page.locator('.gz-zurueck').click()
  await expect(page.locator('.gz-ja')).toHaveClass(/on/)
  for (let i = 0; i < 10; i++) {
    if (await page.locator('.gz-frage').count() === 0) break
    await page.locator('.gz-nein').click()
  }
  await expect(page.locator('.radar-hero, .money-head').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Antworten ändern' })).toBeVisible()
  await page.reload(); await gehe(page, '/leistungen')
  await expect(page.locator('.gz-frage')).toHaveCount(0) // schon beantwortet: gleich das Ergebnis
})

test('Fortschritt: Ring, Heute für dich, Detailseite und Erfolg', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  // Neue Nutzer sehen erst „Erste Schritte“ – das × blendet sie aus, dann kommt der Ring
  await goHome(page)
  await page.locator('.fs-schritte-weg').click()
  await expect(page.locator('.fs-schritte')).toHaveCount(0)
  const karte = page.locator('.fs-karte')
  await expect(karte).toContainText('im Griff')
  await expect(karte.locator('.fs-heute')).toBeVisible()
  // „Heute nicht“ zeigt einen anderen Vorschlag
  const erst = await karte.locator('.fs-heute-txt b').textContent()
  await karte.locator('.fs-heute-weg').click()
  await expect(karte.locator('.fs-heute-txt b')).not.toHaveText(erst!)
  // Detailseite mit allen Bereichen
  await karte.locator('.fs-kopf').click()
  await expect(page.locator('.fs-zeile')).toHaveCount(6)
  // Über den Link öffnet sich direkt das Formular
  await page.locator('.fs-zeile', { hasText: 'Ausweise' }).click()
  await expect(page.getByText('Ausweis hinzufügen').or(page.locator('form')).first()).toBeVisible()
  // Etwas eintragen → zurück auf der Startseite gibt es ein kleines Erfolgs-Fenster
  await page.evaluate(() => localStorage.setItem('livo-belege', JSON.stringify([{ id: 'b', datum: new Date().toISOString().slice(0, 10), titel: 'Brille', betrag: 9900, art: 'gesundheit' }])))
  await goHome(page)
  await expect(page.locator('.fs-erfolg')).toContainText('stark')
  await page.locator('.fs-weiter').click()
  await expect(page.locator('.fs-erfolg')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('Notieren im Zeitstrahl: ohne Datum für heute, abhaken, mit „bis Freitag“', async ({ page }) => {
  const errors = watchErrors(page)
  await onboard(page)
  await goHome(page)
  await page.locator('.zs-notieren').click()
  await page.locator('.zs-notieren-feld input').fill('Krankenkasse anrufen')
  await expect(page.locator('.zs-notieren-wahl .on')).toHaveText('Heute')
  await page.keyboard.press('Enter')
  const notiz = page.locator('.zs-notiz', { hasText: 'Krankenkasse anrufen' })
  await expect(notiz).toContainText('Von dir notiert')
  // Abhaken – verschwindet
  await notiz.locator('.g-check').click()
  await expect(notiz).toHaveCount(0)
  // Mit Wochentag: landet nicht unter heute
  await page.locator('.zs-notieren').click()
  await page.locator('.zs-notieren-feld input').fill('Kita-Formular abgeben bis Freitag')
  await expect(page.locator('.zs-notieren-wahl label.on').first()).toContainText('Fr')
  await page.keyboard.press('Enter')
  await expect(page.locator('.zs-item', { hasText: 'Kita-Formular abgeben' }).first()).toBeVisible()
  await expect(page.locator('.zs-item', { hasText: 'bis Freitag' })).toHaveCount(0)
  // Mit Uhrzeit (im Satz) und „Morgen“ per Knopf
  await page.locator('.zs-notieren').click()
  await page.locator('.zs-notieren-feld input').fill('Arzt anrufen um 14:30')
  await page.locator('.zs-notieren-wahl button', { hasText: 'Morgen' }).click()
  await expect(page.locator('.zs-notieren-form small')).toContainText('Morgen um 14:30 Uhr – Livoja erinnert dich eine Stunde vorher')
  await page.locator('.zs-notieren-ok').click()
  await expect(page.locator('.zs-item', { hasText: 'Arzt anrufen' }).first()).toContainText('14:30 Uhr')
  // Wiederholen (früher „Mein Alltag“): jedes Jahr – nach dem Abhaken kommt es nächstes Jahr wieder
  await page.locator('.zs-notieren').click()
  await page.locator('.zs-notieren-feld input').fill('Zahnreinigung')
  await page.getByRole('button', { name: 'Wiederholen' }).click()
  await expect(page.getByRole('button', { name: 'Wiederholen' })).toContainText('Jeden Monat')
  await page.getByRole('button', { name: 'Wiederholen' }).click()
  await expect(page.locator('.zs-notieren-form small')).toContainText('Jedes Jahr wieder')
  await page.locator('.zs-notieren-ok').click()
  const zahn = page.locator('.zs-notiz', { hasText: 'Zahnreinigung' })
  await expect(zahn).toContainText('jedes Jahr')
  await zahn.locator('.g-check').click()
  await expect(zahn).toHaveCount(0)
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('livo-alltag-aufgaben') ?? '[]').find((a: { title: string }) => a.title === 'Zahnreinigung'))
  expect(gespeichert.alle).toBe(12)
  expect(gespeichert.due > new Date().toISOString().slice(0, 10)).toBe(true)
  // Wochenleiste: Tag antippen zeigt, was an diesem Tag dran ist
  await page.locator('.zs-woche > button').nth(1).click()
  await expect(page.locator('.zs-tag .zs-titel')).toContainText('Morgen')
  await expect(page.locator('.zs-tag .zs-item', { hasText: 'Arzt anrufen' })).toBeVisible()
  await page.locator('.zs-woche > button').nth(5).click()
  await expect(page.locator('.zs-tag .zs-item', { hasText: 'Arzt anrufen' })).toHaveCount(0)
  // Für diesen Tag notieren: das Datum ist schon gewählt
  await page.locator('.zs-notieren').click()
  await page.locator('.zs-notieren-feld input').fill('Geschenk kaufen')
  await page.locator('.zs-notieren-ok').click()
  await expect(page.locator('.zs-tag .zs-item', { hasText: 'Geschenk kaufen' })).toBeVisible()
  await page.getByRole('button', { name: 'Zurück zu heute' }).click()
  await expect(page.locator('.zs-tag')).toHaveCount(0)
  await expect(page.locator('.zs-held, .zs-gruppe').first()).toBeVisible()
  expect(errors).toEqual([])
})
