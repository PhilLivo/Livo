import type { ReactElement, ReactNode } from 'react'

/** Linien-Illustrationen für leere Bereiche (gleicher Stil wie die Willkommens-Bildschirme) */
const ART: Record<string, ReactElement> = {
  brief: (
    <g>
      <rect x="40" y="30" width="80" height="100" rx="10" />
      <path d="M56 54h36M56 68h48M56 82h42M56 96h28" opacity=".55" />
      <circle cx="118" cy="104" r="20" />
      <path d="m132 118 16 16" strokeWidth="7" />
      <path d="M140 34l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
    </g>
  ),
  kontakte: (
    <g>
      <rect x="28" y="40" width="104" height="80" rx="12" />
      <circle cx="62" cy="72" r="12" />
      <path d="M44 106c2-10 9-15 18-15s16 5 18 15" />
      <path d="M92 66h26M92 80h20" opacity=".55" />
      <path d="M140 92c6 0 10 4 10 10v10c-14 0-26-12-26-26h10c6 0 6 6 6 6z" />
    </g>
  ),
  finanzen: (
    <g>
      <path d="M30 58h88a12 12 0 0 1 12 12v46a12 12 0 0 1-12 12H42a12 12 0 0 1-12-12V58z" />
      <path d="M30 58l70-24 8 24" />
      <rect x="104" y="82" width="34" height="22" rx="8" />
      <circle cx="116" cy="93" r="3" />
      <circle cx="150" cy="44" r="12" opacity=".7" />
      <path d="M150 38v12M146 42h7a2.5 2.5 0 0 1 0 5h-6" opacity=".7" strokeWidth="3" />
    </g>
  ),
  aufgaben: (
    <g>
      <rect x="40" y="28" width="88" height="108" rx="12" />
      <path d="M68 24h32v14H68z" />
      <path d="m58 66 8 8 14-16" />
      <path d="m58 98 8 8 14-16" />
      <path d="M92 70h22M92 102h22" opacity=".55" />
      <path d="M140 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" opacity=".8" />
    </g>
  ),
}

export function EmptyArt({ name, size = 132 }: { name: keyof typeof ART | string; size?: number }) {
  return (
    <div className="empty-art" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 176 160" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">{ART[name] ?? ART.aufgaben}</svg>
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
