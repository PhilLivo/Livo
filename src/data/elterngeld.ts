/**
 * Elterngeld nach BEEG (Stand 2026), vereinfachte Schätzung.
 * Grundlage ist das Netto-Einkommen; die Behörde rechnet mit pauschalen Abzügen,
 * daher kann das Ergebnis etwas abweichen.
 */
export interface ElterngeldInput {
  nettoVor: number      // € pro Monat vor der Geburt
  nettoNach: number     // € pro Monat nach der Geburt (Teilzeit), sonst 0
  mehrlinge: number     // 1 = ein Kind, 2 = Zwillinge, …
  geschwister: boolean  // Geschwisterbonus
  ueberGrenze: boolean  // zu versteuerndes Einkommen über 175.000 €
}

export interface ElterngeldResult {
  quote: number         // Ersatzrate, z. B. 0.65
  basis: number         // € pro Monat
  plus: number          // € pro Monat
  basisGesamt: number   // 12 Monate
  plusGesamt: number    // 24 Monate
  mindest: boolean      // nur Mindestbetrag
  hoechst: boolean      // Höchstbetrag erreicht
  kein: boolean         // kein Anspruch (Einkommensgrenze)
}

export const ELTERNGELD = { kappung: 2770, min: 300, max: 1800, grenze: 175000, monateBasis: 12, monatePlus: 24 }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Ersatzrate: 67 %, unter 1.000 € steigend bis 100 %, über 1.200 € fallend bis 65 %. */
export function ersatzrate(netto: number): number {
  if (netto < 1000) return Math.min(1, 0.67 + Math.floor((1000 - netto) / 2) * 0.001)
  if (netto <= 1200) return 0.67
  return Math.max(0.65, 0.67 - Math.floor((netto - 1200) / 2) * 0.001)
}

export function berechneElterngeld(i: ElterngeldInput): ElterngeldResult {
  const leer = { quote: 0, basis: 0, plus: 0, basisGesamt: 0, plusGesamt: 0, mindest: false, hoechst: false, kein: true }
  if (i.ueberGrenze) return leer

  const vor = clamp(i.nettoVor || 0, 0, ELTERNGELD.kappung)
  const nach = clamp(i.nettoNach || 0, 0, ELTERNGELD.kappung)
  const quote = ersatzrate(vor)

  const ohneTeilzeit = clamp(quote * vor, ELTERNGELD.min, ELTERNGELD.max)
  const roh = quote * Math.max(0, vor - nach)
  let basis = clamp(roh, ELTERNGELD.min, ELTERNGELD.max)
  let plus = clamp(Math.min(roh, ohneTeilzeit / 2), ELTERNGELD.min / 2, ELTERNGELD.max / 2)

  // Zuschläge
  if (i.geschwister) { basis += Math.max(75, basis * 0.1); plus += Math.max(37.5, plus * 0.1) }
  const extra = Math.max(0, (i.mehrlinge || 1) - 1)
  basis += extra * 300; plus += extra * 150

  basis = Math.round(basis * 100) / 100
  plus = Math.round(plus * 100) / 100
  return {
    quote, basis, plus,
    basisGesamt: Math.round(basis * ELTERNGELD.monateBasis),
    plusGesamt: Math.round(plus * ELTERNGELD.monatePlus),
    mindest: roh <= ELTERNGELD.min,
    hoechst: roh >= ELTERNGELD.max,
    kein: false,
  }
}
