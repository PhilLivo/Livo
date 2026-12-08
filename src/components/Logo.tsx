/** Livo-Zeichen: ein Lebensweg vom Start zum goldenen Ziel, auf Nachtblau (wie das App-Icon) */
export function LogoMark({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="logo-mark">
      <rect width="100" height="100" rx="22.5" fill="#1b2340" />
      <path d="M27 74 C27 50 73 56 73 32" fill="none" stroke="#fff" strokeWidth="7.5" strokeLinecap="round" />
      <circle cx="27" cy="74" r="6.5" fill="#fff" />
      <circle cx="73" cy="29" r="11" fill="#f2a93b" />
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
