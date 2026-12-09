import { LogoMark } from '../components/Logo'
import { DatenschutzContent } from './Datenschutz'
import { ImpressumContent } from './Legal'

/** Öffentliche Seiten ohne Anmeldung: /datenschutz und /impressum (z. B. für Google Play) */
export default function PublicLegal({ page }: { page: 'datenschutz' | 'impressum' }) {
  const title = page === 'datenschutz' ? 'Datenschutzerklärung' : 'Impressum'
  document.title = `${title} – Livoja`
  return (
    <div className="public-legal">
      <header><LogoMark size={28} nurWeg /><strong>Livoja</strong></header>
      <h1>{title}</h1>
      {page === 'datenschutz' ? <DatenschutzContent /> : <ImpressumContent />}
      <p className="muted small public-legal-links">
        <a href="/datenschutz">Datenschutz</a> · <a href="/impressum">Impressum</a> · <a href="/">Zur App</a>
      </p>
    </div>
  )
}
