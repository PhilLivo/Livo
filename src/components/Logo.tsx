export function LogoMark({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="lg-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{ stopColor: 'var(--logo1)' }} /><stop offset="1" style={{ stopColor: 'var(--logo2)' }} /></linearGradient>
        <linearGradient id="lg-b" x1="1" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--logo3)' }} /><stop offset="1" style={{ stopColor: 'var(--logo4)' }} /></linearGradient>
      </defs>
      {/* linkes Blatt */}
      <path d="M6 10c16 2 26 14 24 34-14-2-26-14-24-34z" fill="url(#lg-a)" />
      {/* rechtes Blatt */}
      <path d="M58 12c-2 20-12 34-30 40 0-18 12-34 30-40z" fill="url(#lg-b)" />
      {/* Figur */}
      <circle cx="33" cy="9" r="5" style={{ fill: 'var(--logo3)' }} />
      <path d="M22 18c5 6 12 7 20 0" style={{ stroke: 'var(--logo3)' }} strokeWidth="5" strokeLinecap="round" fill="none" />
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
