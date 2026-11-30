export function LogoMark({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      {/* linkes Blatt */}
      <path d="M6 10c16 2 26 14 24 34-14-2-26-14-24-34z" style={{ fill: 'var(--text)' }} />
      {/* rechtes Blatt */}
      <path d="M58 12c-2 20-12 34-30 40 0-18 12-34 30-40z" style={{ fill: 'var(--text)', opacity: .75 }} />
      {/* Figur */}
      <circle cx="33" cy="9" r="5" style={{ fill: 'var(--text)' }} />
      <path d="M22 18c5 6 12 7 20 0" style={{ stroke: 'var(--text)' }} strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  )
}

export function Logo() {
  return (
    <div className="logo">
      <LogoMark />
      <div>
        <div className="logo-name">Livo</div>
        <div className="logo-tag">Dein Leben. Unser Plan.</div>
      </div>
    </div>
  )
}
