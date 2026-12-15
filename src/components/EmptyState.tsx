import type { ReactNode } from 'react'
import { BookUser, FileSearch, ListChecks, Wallet, type LucideIcon } from 'lucide-react'

/** Symbole für leere Bereiche: ruhiges Kästchen im neuen Stil, mit goldenem Punkt wie im Logo */
const ICON: Record<string, LucideIcon> = { brief: FileSearch, kontakte: BookUser, finanzen: Wallet, aufgaben: ListChecks }
const ART: Record<string, string> = { brief: 'brief', kontakte: 'ausweis', finanzen: 'steuer', aufgaben: 'koralle' }

export function EmptyArt({ name, size = 132 }: { name: string; size?: number }) {
  const Icon = ICON[name] ?? ListChecks
  const box = size >= 100 ? 58 : Math.round(size * 0.5)
  return (
    <div className={`empty-art art-${ART[name] ?? 'koralle'}`} style={{ width: box, height: box }} aria-hidden="true">
      <Icon size={Math.round(box * 0.46)} strokeWidth={1.8} />
      <i className="empty-dot" />
    </div>
  )
}

/** Einladender leerer Zustand: Illustration, Titel, kurzer Text, Knopf */
export function EmptyState({ art, title, text, action, onAction, children }: {
  art: string; title: string; text: string; action?: string; onAction?: () => void; children?: ReactNode
}) {
  return (
    <div className="card empty-state">
      <EmptyArt name={art} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action && onAction && <button className="btn" onClick={onAction}>{action}</button>}
      {children}
    </div>
  )
}
