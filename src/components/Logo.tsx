import { useId } from 'react'
/** Livo-Zeichen: Haus mit Keimling auf tannengrünem Grund (wie das App-Icon) */
export function LogoMark({ size = 48 }: { size?: number }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#174a33" /><stop offset="1" stopColor="#071c12" /></linearGradient>
        <radialGradient id={`${id}h`} cx=".3" cy="0" r="1"><stop offset="0" stopColor="#fff" stopOpacity=".12" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="100" height="100" rx="22.4" fill={`url(#${id}g)`} />
      <rect width="100" height="100" rx="22.4" fill={`url(#${id}h)`} />
      <path d="M22 50 L50 26 L78 50 V76 A4 4 0 0 1 74 80 H26 A4 4 0 0 1 22 76 Z" fill="none" stroke="#fff" strokeWidth="6.5" strokeLinejoin="round" />
      <path d="M50 74 C50 64 50 58 50 54" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M50 62 C40 62 35 55 35 46 C44 46 50 53 50 62Z" fill="#fff" />
      <path d="M50 58 C50 49 57 43 66 43 C66 52 59 58 50 58Z" fill="#fff" opacity=".9" />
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
