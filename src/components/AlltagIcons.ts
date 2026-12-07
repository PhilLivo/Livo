import { Car, HeartPulse, Home, IdCard, PiggyBank, ScrollText, type LucideIcon } from 'lucide-react'
import type { Bereichskarte } from '../data/alltag'

/** Symbole der Bereiche in „Mein Alltag“ */
export const KARTEN_ICON: Record<Bereichskarte, LucideIcon> = { ausweise: IdCard, vertraege: ScrollText, auto: Car, gesundheit: HeartPulse, wohnung: Home, geld: PiggyBank }
