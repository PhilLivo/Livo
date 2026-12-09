/** App-Zeichen: Frist-Ring – ein Countdown-Ring mit goldenem Stichtag und Haken in der Mitte */
const GOLD = '#f2a93b'
const NAVY = '#1b2340'

function Ring({ fg }: { fg: string }) {
  return (
    <>
      <circle cx="50" cy="50" r="29" fill="none" stroke={fg} strokeOpacity=".22" strokeWidth="8" />
      <path d="M50 21 A29 29 0 1 1 22.4 59" fill="none" stroke={fg} strokeWidth="8" strokeLinecap="round" />
      <circle cx="22.4" cy="59" r="8.5" fill={GOLD} />
      <path d="M38 50 L46.5 58.5 L62 42" fill="none" stroke={fg} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </>
  )
}

export function LogoMark({ size = 48, nurWeg = false }: { size?: number; nurWeg?: boolean }) {
  // nurWeg: nur das Zeichen ohne blaues Quadrat (Farbe = Schriftfarbe)
  if (nurWeg) return (
    <svg width={size} height={size} viewBox="12 12 76 76" aria-hidden="true" className="logo-mark logo-weg">
      <Ring fg="currentColor" />
    </svg>
  )
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="logo-mark">
      <rect width="100" height="100" rx="22.5" fill={NAVY} />
      <Ring fg="#fff" />
    </svg>
  )
}

export function Logo() {
  return (
    <div className="logo">
      <LogoMark />
      <div>
        <div className="logo-name">Livoja</div>
        <div className="logo-tag">Dein Leben. Unser Plan.</div>
      </div>
    </div>
  )
}
