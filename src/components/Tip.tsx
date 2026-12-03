import { useState, type ReactNode } from 'react'
import { Lightbulb, X } from 'lucide-react'

const key = (id: string) => `livo-tip-${id}`
const seen = (id: string) => { try { return localStorage.getItem(key(id)) === '1' } catch { return true } }

/** Einmaliger Tipp an passender Stelle (verschwindet nach „Verstanden“ für immer) */
export function Tip({ id, children, onClose }: { id: string; children: ReactNode; onClose?: () => void }) {
  const [hidden, setHidden] = useState(() => seen(id))
  if (hidden) return null
  const close = () => { try { localStorage.setItem(key(id), '1') } catch { /* egal */ } setHidden(true); onClose?.() }
  return (
    <div className="tip" role="note">
      <span className="tip-icon"><Lightbulb size={18} /></span>
      <p>{children}</p>
      <button className="tip-ok" onClick={close}>Verstanden</button>
      <button className="tip-x" onClick={close} aria-label="Tipp schließen"><X size={16} /></button>
    </div>
  )
}

export const tipSeen = seen
