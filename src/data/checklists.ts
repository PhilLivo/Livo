/**
 * „Was muss ich mitbringen?“ – Unterlagen je Aufgabe (passend zum Titel).
 * Allgemeine Orientierung; die zuständige Stelle kann mehr verlangen.
 */
import { useEffect, useState } from 'react'
import { markSettingsChanged, SETTINGS_EVENT } from './settingsEvents'

const LISTS: [RegExp, string[]][] = [
  [/kfz ummeld/i, ['Personalausweis', 'Zulassungsbescheinigung Teil I (Fahrzeugschein)', 'Bei neuem Kennzeichen: alte Kennzeichen', 'Termin, falls die Stelle das verlangt']],
  [/wohnsitz|ummelden|neue adresse beim bürgeramt/i, ['Personalausweis oder Reisepass', 'Wohnungsgeberbestätigung vom Vermieter', 'Anmeldeformular (oft online ausfüllbar)', 'Ausweise der Kinder, falls sie mit umziehen']],
  [/halteverbot/i, ['Ort und Zeitraum für das Halteverbot', 'Kopie des Personalausweises', 'Gebühr (je nach Stadt)']],
  [/wohnungsübergabe|schlüsselübergabe/i, ['Alle Schlüssel', 'Übergabeprotokoll', 'Zählerstände (mit Fotos)', 'Neue Adresse bzw. Kontodaten']],
  [/geburt beim standesamt/i, ['Geburtsbescheinigung der Klinik oder Hebamme', 'Personalausweise der Eltern', 'Eheurkunde bzw. Geburtsurkunden der Eltern', 'Bei Unverheirateten: Vaterschaftsanerkennung und ggf. Sorgeerklärung']],
  [/kindergeld bei der familienkasse/i, ['Steuer-ID des Kindes (kommt per Post)', 'Steuer-IDs beider Eltern', 'Geburtsurkunde', 'Bankverbindung']],
  [/elterngeld beantragen/i, ['Geburtsurkunde (Ausfertigung für Elterngeld)', 'Gehaltsnachweise der letzten 12 Monate', 'Bescheinigung über Mutterschaftsgeld', 'Bestätigung der Elternzeit vom Arbeitgeber', 'Steuer-ID und Bankverbindung']],
  [/kind bei der krankenkasse/i, ['Geburtsurkunde', 'Versichertenkarte eines Elternteils', 'Antrag auf Familienversicherung']],
  [/mutterschaftsgeld/i, ['Ärztliche Bescheinigung über den Geburtstermin', 'Versichertenkarte', 'Bankverbindung']],
  [/vaterschaft/i, ['Personalausweise beider Eltern', 'Mutterpass bzw. Bescheinigung über den Geburtstermin', 'Geburtsurkunden der Eltern']],
  [/eheschließung beim standesamt|unterlagen für die eheschließung/i, ['Personalausweise oder Reisepässe', 'Beglaubigte Abschrift aus dem Geburtenregister', 'Ggf. erweiterte Meldebescheinigung', 'Bei früherer Ehe: Eheurkunde mit Scheidungsvermerk']],
  [/ausweis.*neuem namen|ausweis neu beantragen/i, ['Alter Ausweis bzw. Pass', 'Eheurkunde', 'Biometrisches Passfoto', 'Gebühr']],
  [/arbeitsuchend melden/i, ['Personalausweis', 'Kündigung oder Aufhebungsvertrag', 'Arbeitsvertrag', 'Lebenslauf']],
  [/tod beim standesamt/i, ['Totenschein (Todesbescheinigung)', 'Personalausweis der verstorbenen Person', 'Geburtsurkunde, bei Verheirateten Eheurkunde', 'Ausweis der anzeigenden Person']],
  [/erbschein/i, ['Sterbeurkunde', 'Personalausweis', 'Testament, falls vorhanden', 'Urkunden zur Verwandtschaft (z. B. Geburtsurkunden)']],
  [/erbe annehmen oder ausschlagen/i, ['Personalausweis', 'Sterbeurkunde', 'Termin beim Nachlassgericht oder Notar (für die Ausschlagung)']],
  [/rentenantrag/i, ['Personalausweis', 'Rentenversicherungsnummer', 'Steuer-ID', 'Bankverbindung', 'Nachweise für Lücken (Ausbildung, Kindererziehung)', 'Krankenversichertenkarte']],
  [/hinterbliebenenrente|sterbevierteljahr|vorschuss auf die hinterbliebenen/i, ['Sterbeurkunde', 'Eheurkunde', 'Rentenversicherungsnummer der verstorbenen Person', 'Eigene Steuer-ID und Bankverbindung']],
  [/bafög/i, ['Immatrikulationsbescheinigung', 'Einkommensnachweise der Eltern (Steuerbescheid vom vorletzten Jahr)', 'Nachweise über eigenes Vermögen', 'Mietvertrag, falls eigene Wohnung']],
  [/pflegegrad/i, ['Versichertenkarte der pflegebedürftigen Person', 'Pflegetagebuch', 'Arztberichte und Medikamentenliste', 'Vollmacht, wenn du den Antrag stellst']],
  [/begutachtung durch den medizinischen/i, ['Pflegetagebuch', 'Medikamentenliste', 'Arzt- und Klinikberichte', 'Hilfsmittel, die schon genutzt werden']],
  [/notartermin/i, ['Personalausweise aller Käufer', 'Steuer-IDs', 'Finanzierungszusage der Bank', 'Fragen zum Vertragsentwurf (notiert)']],
]

export function checklistFor(title: string): string[] | undefined {
  return LISTS.find(([re]) => re.test(title))?.[1]
}

const key = (taskId: string) => `livo-check-${taskId}`
export function loadChecks(taskId: string): string[] {
  try { return JSON.parse(localStorage.getItem(key(taskId)) || '[]') } catch { return [] }
}
export function saveChecks(taskId: string, done: string[]) {
  try { localStorage.setItem(key(taskId), JSON.stringify(done)) } catch { /* egal */ }
  markSettingsChanged()
}

/** Fortschritt der Unterlagen-Liste einer Aufgabe; aktualisiert sich beim Abhaken. */
export function useChecklistProgress(taskId: string, title: string): { done: number; total: number } | null {
  const items = checklistFor(title)
  const [, tick] = useState(0)
  useEffect(() => {
    const on = () => tick((n) => n + 1)
    window.addEventListener(SETTINGS_EVENT, on)
    return () => window.removeEventListener(SETTINGS_EVENT, on)
  }, [])
  if (!items) return null
  const done = loadChecks(taskId).filter((x) => items.includes(x)).length
  return { done, total: items.length }
}
