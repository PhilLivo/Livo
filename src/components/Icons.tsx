/**
 * Einheitliche Linien-Symbole statt Emojis (sehen auf jedem Gerät gleich aus und wirken ruhiger).
 */
import {
  Baby, Briefcase, Car, Coins, FileX, Flower2, Gem, GraduationCap, Hand, Handshake, HeartHandshake, Home, KeyRound,
  Landmark, Mail, Package, PartyPopper, Receipt, Scale, School, Shield, Sofa, Sparkles, Sunset, TrafficCone, Truck, Users,
  type LucideIcon,
} from 'lucide-react'
import type { ExpenseCategory, LifeEventType } from '../data/store'

export const EVENT_ICON: Record<LifeEventType, LucideIcon> = {
  umzug: Home, geburt: Baby, hochzeit: Gem, jobwechsel: Briefcase, trennung: Handshake, hauskauf: KeyRound,
  ausbildung: GraduationCap, rente: Sunset, pflege: HeartHandshake, todesfall: Flower2, sonstiges: Sparkles,
}
export const CATEGORY_ICON: Record<ExpenseCategory, LucideIcon> = {
  wohnen: Home, umzug: Truck, einrichtung: Sofa, gebuehren: Landmark, versicherung: Shield,
  feier: PartyPopper, kind: Baby, beratung: Scale, sonstiges: Package,
}
const OFFICE_ICON: Record<string, LucideIcon> = {
  buergeramt: Landmark, standesamt: Gem, zulassung: Car, jugendamt: Users, elterngeld: Baby, kita: School, wohngeld: Home,
  finanzamt: Receipt, jobcenter: Briefcase, nachlass: Scale, pflege: HeartHandshake, rente: Sunset, bafoeg: GraduationCap, verkehr: TrafficCone,
}
const LETTER_ICON: Record<string, LucideIcon> = {
  'kuendigung-miete': Home, 'kuendigung-vertrag': FileX, adresse: Mail, name: Gem, 'kuendigung-arbeit': Briefcase,
  elternzeit: Baby, widerspruch: Hand, pflegegrad: HeartHandshake, 'kuendigung-tod': Flower2,
}

type P = { size?: number; className?: string }
export const EventIcon = ({ type, size = 18, className }: P & { type: LifeEventType }) => { const I = EVENT_ICON[type] ?? Sparkles; return <I size={size} className={className} aria-hidden="true" /> }
export const CategoryIcon = ({ cat, size = 18, className }: P & { cat: ExpenseCategory }) => { const I = CATEGORY_ICON[cat] ?? Package; return <I size={size} className={className} aria-hidden="true" /> }
export const OfficeIcon = ({ id, size = 16, className }: P & { id: string }) => { const I = OFFICE_ICON[id] ?? Landmark; return <I size={size} className={className} aria-hidden="true" /> }
export const LetterIcon = ({ id, size = 18, className }: P & { id: string }) => { const I = LETTER_ICON[id] ?? Mail; return <I size={size} className={className} aria-hidden="true" /> }
export { Coins }
