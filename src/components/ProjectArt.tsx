import type { ReactElement } from 'react'
import type { LifeEventType } from '../data/store'

/** Einheitliche Linien-Illustrationen in Mint je Lebensereignis */
const PATHS: Record<LifeEventType, ReactElement> = {
  umzug: (
    <>
      <path d="M10 34 32 16l22 18" />
      <path d="M15 30v20h34V30" />
      <path d="M27 50V38h10v12" />
      <path d="M41 22v-6h5v10" />
      <path d="M4 50h56" opacity=".5" />
    </>
  ),
  geburt: (
    <>
      <circle cx="32" cy="30" r="14" />
      <path d="M26 30h.01M38 30h.01" strokeWidth="3.4" />
      <path d="M27 36c3 3 7 3 10 0" />
      <path d="M32 16c-3-4 1-8 4-5" />
      <path d="M18 52c4-4 9-6 14-6s10 2 14 6" opacity=".5" />
    </>
  ),
  hochzeit: (
    <>
      <circle cx="25" cy="36" r="12" />
      <circle cx="39" cy="36" r="12" />
      <path d="m36 16 3-5 3 5-3 4z" />
      <path d="M12 54h40" opacity=".5" />
    </>
  ),
  jobwechsel: (
    <>
      <rect x="12" y="22" width="40" height="26" rx="5" />
      <path d="M25 22v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4" />
      <path d="M12 33h40" />
      <path d="M29 33v4h6v-4" />
      <path d="M44 10l6 0M47 7v6" opacity=".6" />
    </>
  ),
  trennung: (
    <>
      <path d="M24 46c-8-5-13-10-13-17a7 7 0 0 1 13-3" />
      <path d="M40 46c8-5 13-10 13-17a7 7 0 0 0-13-3" />
      <path d="M30 22l2 6-3 5 3 6" opacity=".6" />
      <path d="M14 54h36" opacity=".5" />
    </>
  ),
  hauskauf: (
    <>
      <circle cx="22" cy="30" r="9" />
      <path d="M31 30h24M47 30v7M53 30v5" />
      <circle cx="22" cy="30" r="3" opacity=".6" />
      <path d="M10 52h44" opacity=".5" />
    </>
  ),
  ausbildung: (
    <>
      <path d="M6 26 32 15l26 11-26 11z" />
      <path d="M17 31v10c0 4 7 7 15 7s15-3 15-7V31" />
      <path d="M54 28v12" opacity=".6" />
    </>
  ),
  rente: (
    <>
      <path d="M14 44a18 18 0 0 1 36 0" />
      <path d="M32 14v6M14 26l4 4M50 26l-4 4M8 44h48" />
      <path d="M16 52h32" opacity=".5" />
    </>
  ),
  pflege: (
    <>
      <path d="M32 46s-13-8-13-17a7 7 0 0 1 13-3 7 7 0 0 1 13 3c0 9-13 17-13 17z" />
      <path d="M8 44c6 0 10 6 16 6h16c6 0 10-6 16-6" opacity=".6" />
    </>
  ),
  todesfall: (
    <>
      <path d="M32 50V24" />
      <path d="M32 24c-5-3-6-9-3-13 3 2 4 6 3 13z" />
      <path d="M32 34c-6 0-10-4-11-9 5 0 9 3 11 9z" opacity=".75" />
      <path d="M32 40c6 0 10-4 11-9-5 0-9 3-11 9z" opacity=".75" />
      <path d="M18 54h28" opacity=".5" />
    </>
  ),
  sonstiges: (
    <>
      <path d="M32 12l4.5 11.5L48 28l-11.5 4.5L32 44l-4.5-11.5L16 28l11.5-4.5z" />
      <path d="M49 42v8M45 46h8" opacity=".6" />
      <path d="M14 46v6M11 49h6" opacity=".6" />
    </>
  ),
}

export function EventArt({ type, size }: { type: LifeEventType; size?: number }) {
  return (
    <span className="event-art" style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {PATHS[type]}
      </svg>
    </span>
  )
}
