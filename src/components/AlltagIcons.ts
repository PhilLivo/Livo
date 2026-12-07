import { Baby, Briefcase, Car, HeartPulse, Home, IdCard, PawPrint, PiggyBank, ScrollText, type LucideIcon } from 'lucide-react'
import type { Bereichskarte } from '../data/alltag'

/** Symbole der Bereiche in „Mein Alltag“ */
export const KARTEN_ICON: Record<Bereichskarte, LucideIcon> = {
  ausweise: IdCard, vertraege: ScrollText, auto: Car, gesundheit: HeartPulse, wohnung: Home, geld: PiggyBank, kinder: Baby, haustier: PawPrint, arbeit: Briefcase,
}
