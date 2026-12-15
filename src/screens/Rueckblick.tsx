/** „Dein Jahr mit Livoja“: Jahresrückblick mit den eigenen Zahlen – als Bild zum Teilen. */
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, FileText, FolderHeart, IdCard, PiggyBank, Receipt, Share2, ShieldCheck, Sparkles, X } from 'lucide-react'
import { Page } from './Screens'
import { useStore, type SavedDocument, type Task, type Project } from '../data/store'
import { AUFGABE_KEY, AUSWEIS_KEY, BELEG_KEY, VERTRAG_KEY, eur, loadList, monatlich, type AlltagAufgabe, type Beleg, type Vertrag } from '../data/alltag'
import { todayISO } from '../data/templates'
import { showToast } from '../components/Toast'

/** Welches Jahr blicken wir zurück? Im Januar noch auf das Vorjahr. */
export function rueckblickJahr(d = new Date()) {
  return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear()
}

/** Hinweis auf der Startseite nur im Dezember und Januar */
export function rueckblickSaison(d = new Date()) {
  return d.getMonth() === 11 || d.getMonth() === 0
}

const BANNER_KEY = 'livo-rueckblick-weg'
export function rueckblickBannerWeg(jahr: number) {
  try { return localStorage.getItem(BANNER_KEY) === String(jahr) } catch { return false }
}
export function rueckblickBannerWegklicken(jahr: number) {
  try { localStorage.setItem(BANNER_KEY, String(jahr)) } catch { /* egal */ }
}

interface Zahl { id: string; icon: typeof FileText; art: string; wert: string; text: string; teilen: string }

export function jahresZahlen(jahr: number, documents: SavedDocument[], tasks: Task[], projects: Project[]): Zahl[] {
  const j = String(jahr)
  const imJahr = (iso?: string | null) => !!iso && iso.startsWith(j)
  const briefe = documents.filter((d) => imJahr(d.createdAt)).length
  const erledigt = tasks.filter((t) => t.status === 'erledigt' && (imJahr(t.updatedAt) || (!t.updatedAt && imJahr(t.due)))).length
    + loadList<AlltagAufgabe>(AUFGABE_KEY).filter((a) => imJahr(a.done)).length
  const heute = todayISO()
  const verpasst = tasks.filter((t) => t.status !== 'erledigt' && t.due && t.due < heute && imJahr(t.due)).length
  const mitFrist = tasks.filter((t) => t.due && imJahr(t.due) && t.due < heute).length
  const gespart = Math.round(loadList<Vertrag>(VERTRAG_KEY).filter((v) => v.gekuendigt).reduce((n, v) => n + monatlich(v) * 12, 0))
  const belege = loadList<Beleg>(BELEG_KEY).filter((b) => imJahr(b.datum))
  const belegSumme = belege.reduce((n, b) => n + b.betrag, 0)
  const ausweise = loadList<unknown>(AUSWEIS_KEY).length
  const eigene = projects.filter((p) => !p.ownerId)

  const zahlen: Zahl[] = []
  if (briefe) zahlen.push({ id: 'briefe', icon: FileText, art: 'brief', wert: String(briefe), text: briefe === 1 ? 'Brief verstanden – ohne Amtsdeutsch' : 'Briefe verstanden – ohne Amtsdeutsch', teilen: `${briefe} ${briefe === 1 ? 'Brief' : 'Briefe'} verstanden` })
  if (erledigt) zahlen.push({ id: 'erledigt', icon: CalendarCheck, art: 'koralle', wert: String(erledigt), text: erledigt === 1 ? 'Aufgabe erledigt' : 'Aufgaben erledigt', teilen: `${erledigt} ${erledigt === 1 ? 'Aufgabe' : 'Aufgaben'} erledigt` })
  if (mitFrist && !verpasst) zahlen.push({ id: 'fristen', icon: ShieldCheck, art: 'vertrag', wert: '0', text: 'Fristen verpasst. Kein einziges Mal.', teilen: 'Keine Frist verpasst' })
  const gespartEuro = eur(Math.round(gespart / 100) * 100).replace(/,00/, '')
  if (gespart > 0) zahlen.push({ id: 'gespart', icon: PiggyBank, art: 'steuer', wert: gespartEuro, text: 'im Jahr gespart durch gekündigte Verträge', teilen: `${gespartEuro} im Jahr gespart` })
  if (belege.length) zahlen.push({ id: 'belege', icon: Receipt, art: 'steuer', wert: String(belege.length), text: `Steuerbelege gesammelt · zusammen ${eur(belegSumme)}`, teilen: `${belege.length} Steuerbelege gesammelt` })
  if (eigene.length) zahlen.push({ id: 'projekte', icon: FolderHeart, art: 'alltag', wert: String(eigene.length), text: eigene.length === 1 ? `Lebensprojekt: ${eigene[0].title}` : `Lebensprojekte: ${eigene.slice(0, 3).map((p) => p.title).join(', ')}`, teilen: `${eigene.length} ${eigene.length === 1 ? 'Lebensprojekt' : 'Lebensprojekte'} geplant` })
  if (ausweise) zahlen.push({ id: 'ausweise', icon: IdCard, art: 'ausweis', wert: String(ausweise), text: ausweise === 1 ? 'Ausweis im Blick' : 'Ausweise im Blick – keiner läuft unbemerkt ab', teilen: `${ausweise} Ausweise im Blick` })
  return zahlen
}

// ---------- Bild zum Teilen (1080 × 1920, wie eine Story) ----------

function farbe(name: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || '#e0643c'
}

async function bildMalen(jahr: number, name: string, zahlen: Zahl[]): Promise<Blob> {
  const W = 1080, H = 1920
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!
  const akzent = farbe('--sf-acc')
  // Himmel
  const bg = g.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#f6c9b4'); bg.addColorStop(0.28, '#f3dde6'); bg.addColorStop(0.6, '#f7f1ec'); bg.addColorStop(1, '#f7f6f3')
  g.fillStyle = bg; g.fillRect(0, 0, W, H)
  const sonne = g.createRadialGradient(W * 0.85, 120, 10, W * 0.85, 120, 520)
  sonne.addColorStop(0, 'rgba(255,214,140,.55)'); sonne.addColorStop(1, 'rgba(255,214,140,0)')
  g.fillStyle = sonne; g.fillRect(0, 0, W, H)

  const font = (w: number, s: number) => `${w} ${s}px Inter, -apple-system, "Segoe UI", system-ui, sans-serif`
  g.fillStyle = '#1b1c1f'
  g.font = font(600, 40); g.fillText(name ? `${name}s Jahr` : 'Mein Jahr', 90, 210)
  g.font = font(800, 150); g.fillText(String(jahr), 84, 360)
  g.font = font(600, 46); g.fillStyle = akzent; g.fillText('mit Livoja', 90, 430)

  const box = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath()
  }
  const liste = zahlen.slice(0, 5)
  let y = 540
  for (const z of liste) {
    g.fillStyle = 'rgba(255,255,255,.88)'; box(80, y, W - 160, 220, 44); g.fill()
    g.fillStyle = akzent; g.font = font(800, 96); g.fillText(z.wert, 130, y + 128)
    g.fillStyle = '#55575d'; g.font = font(500, 40)
    const rest = z.teilen.replace(z.wert, '').trim()
    g.fillText(rest.length > 34 ? rest.slice(0, 33) + '…' : rest, 130, y + 186)
    y += 250
  }
  g.fillStyle = '#1b1c1f'; g.font = font(700, 44); g.fillText('Papierkram? Hab ich im Griff.', 90, H - 180)
  g.fillStyle = '#6b6d73'; g.font = font(500, 38); g.fillText('livoja.app', 90, H - 115)
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild'))), 'image/png'))
}

export function RueckblickScreen() {
  const { profile, documents, tasks, projects } = useStore()
  const jahr = rueckblickJahr()
  const zahlen = useMemo(() => jahresZahlen(jahr, documents, tasks, projects), [jahr, documents, tasks, projects])
  const [teilt, setTeilt] = useState(false)
  const vorname = profile?.name?.trim().split(/\s+/)[0] ?? ''

  const teilen = async () => {
    setTeilt(true)
    try {
      const blob = await bildMalen(jahr, vorname, zahlen)
      const datei = new File([blob], `livoja-${jahr}.png`, { type: 'image/png' })
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
      if (nav.canShare?.({ files: [datei] })) {
        await nav.share({ files: [datei], text: `Mein Jahr ${jahr} mit Livoja – livoja.app` })
      } else {
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = datei.name; a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 4000)
        showToast('Bild gespeichert')
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) showToast('Teilen hat nicht geklappt')
    } finally { setTeilt(false) }
  }

  return (
    <Page title={`Dein Jahr ${jahr}`}>
      <div className="rb-hero">
        <span className="rb-hero-ico"><Sparkles size={22} /></span>
        <p>{vorname ? `${vorname}, das` : 'Das'} hast du {jahr} mit Livoja geschafft:</p>
      </div>

      {zahlen.length === 0 ? (
        <div className="card pad rb-leer">
          <h3>Dein Jahr fängt gerade erst an</h3>
          <p className="muted">Fotografier deinen ersten Brief oder hak eine Aufgabe ab – dann füllt sich dein Rückblick ganz von selbst.</p>
          <Link to="/scannen" className="btn block">Ersten Brief fotografieren</Link>
        </div>
      ) : (
        <>
          <div className="rb-liste">
            {zahlen.map((z, i) => (
              <div key={z.id} className={`rb-karte art-${z.art}`} style={{ animationDelay: `${i * 90}ms` }}>
                <span className="rb-ico"><z.icon size={20} /></span>
                <b className={`rb-wert${z.wert.length > 4 ? ' lang' : ''}`}>{z.wert}</b>
                <p className="rb-text">{z.text}</p>
              </div>
            ))}
          </div>
          <button className="btn block big rb-teilen" onClick={teilen} disabled={teilt}><Share2 size={18} /> {teilt ? 'Bild wird erstellt …' : 'Als Bild teilen'}</button>
          <p className="muted small rb-hinweis">Im Bild stehen nur diese Zahlen und dein Vorname – keine Briefe, keine Beträge aus Dokumenten.</p>
        </>
      )}
    </Page>
  )
}

/** Kleiner Hinweis auf der Startseite (Dezember/Januar) */
export function RueckblickBanner() {
  const jahr = rueckblickJahr()
  const [weg, setWeg] = useState(() => rueckblickBannerWeg(jahr))
  if (!rueckblickSaison() || weg) return null
  return (
    <div className="rb-banner">
      <Link to="/rueckblick" className="rb-banner-link">
        <span className="rb-banner-ico"><Sparkles size={18} /></span>
        <span><b>Dein Jahr {jahr} mit Livoja</b><small>Schau, was du alles geschafft hast</small></span>
      </Link>
      <button className="rb-banner-x" aria-label="Ausblenden" onClick={() => { rueckblickBannerWegklicken(jahr); setWeg(true) }}><X size={16} /></button>
    </div>
  )
}
