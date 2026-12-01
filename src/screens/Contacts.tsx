import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronRight, Clock, ExternalLink, Globe, Loader2, Mail, MapPin, Pencil, Phone, Plus, RefreshCw, Sparkles, Trash2, UserPlus, X } from 'lucide-react'
import { Page } from './Screens'
import { useStore, type Contact, type LifeEventType } from '../data/store'
import { AiError, askAi, buildContext } from '../data/ai'
import { cachedPlaces, mapsUrl, NATIONAL, OFFICES, officeForTask, parsePlaces, storePlaces, telUrl, type OfficeType, type Place, type PlacesResult } from '../data/contacts'
import { formatDate } from '../data/templates'
import { usePlan } from '../data/plan'

const CITY_KEY = 'livo-places-city'

export function ContactsScreen() {
  const { profile, projects, contacts = [] } = useStore()
  const [params] = useSearchParams()
  const events = new Set<LifeEventType>(projects.map((p) => p.type))
  const [city, setCity] = useState(() => { try { return localStorage.getItem(CITY_KEY) || profile?.city || '' } catch { return profile?.city ?? '' } })
  const [office, setOffice] = useState<OfficeType | null>(() => OFFICES.find((o) => o.id === params.get('stelle')) ?? null)
  const [sheet, setSheet] = useState<Partial<Contact> | null>(null)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => { try { localStorage.setItem(CITY_KEY, city) } catch { /* egal */ } }, [city])

  // Passende Stellen zuerst
  const offices = [...OFFICES].sort((a, b) => Number(b.events.some((e) => events.has(e))) - Number(a.events.some((e) => events.has(e))))
  const national = NATIONAL.filter((n) => showAll || n.events.includes('alle') || n.events.some((e) => e !== 'alle' && events.has(e)))

  return (
    <Page title="Kontakte & Anlaufstellen">
      {/* ---------- Örtlich ---------- */}
      <section className="card pad">
        <h3>Zuständige Stellen vor Ort</h3>
        <label className="field">Dein Wohnort
          <input id="places-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="z. B. Weilheim an der Teck" autoComplete="address-level2" />
        </label>
        <div className="office-chips">
          {offices.map((o) => (
            <button key={o.id} className={`chip${office?.id === o.id ? ' on' : ''}`} onClick={() => setOffice(office?.id === o.id ? null : o)}>{o.emoji} {o.label}</button>
          ))}
        </div>
        {office && (city.trim()
          ? <PlacesSearch key={`${city}|${office.id}`} city={city.trim()} office={office} onSave={(p) => setSheet(placeToContact(p, office))} />
          : <p className="form-error">Bitte gib zuerst deinen Wohnort ein.</p>)}
      </section>

      {/* ---------- Eigene Kontakte ---------- */}
      <div className="section-row-flex">
        <h2 className="section-title small">Meine Kontakte</h2>
        <button className="link-btn" onClick={() => setSheet({})}><Plus size={16} /> Hinzufügen</button>
      </div>
      {contacts.length === 0 ? (
        <button className="card add-card" onClick={() => setSheet({})}>
          <span className="task-icon tone-green"><UserPlus size={22} /></span>
          <div className="task-body"><h4>Kontakt speichern</h4><p>Vermieter, Hebamme, Umzugsfirma, Anwältin …</p></div>
        </button>
      ) : (
        <div className="task-list">
          {contacts.map((c) => <ContactCard key={c.id} c={c} onEdit={() => setSheet(c)} />)}
        </div>
      )}

      {/* ---------- Bundesweit ---------- */}
      <h2 className="section-title small">Bundesweite Anlaufstellen</h2>
      <div className="task-list">
        {national.map((n) => (
          <div key={n.id} className="card pad contact">
            <h4>{n.name}</h4>
            <p className="muted">{n.what}</p>
            <div className="contact-actions">
              {n.phone && <a className="chip" href={telUrl(n.phone)}><Phone size={14} /> {n.phone}</a>}
              <a className="chip" href={n.url} target="_blank" rel="noreferrer"><Globe size={14} /> Webseite</a>
            </div>
          </div>
        ))}
      </div>
      {!showAll && national.length < NATIONAL.length && <button className="more-link" onClick={() => setShowAll(true)}>Alle {NATIONAL.length} Anlaufstellen zeigen</button>}

      {sheet && <ContactSheet contact={sheet} onClose={() => setSheet(null)} />}
    </Page>
  )
}

function placeToContact(p: Place, o: OfficeType): Partial<Contact> {
  return {
    name: p.name, role: o.label, phone: p.telefon || undefined, email: p.email || undefined, address: p.adresse || undefined,
    note: [p.oeffnungszeiten && `Öffnungszeiten: ${p.oeffnungszeiten}`, p.termin_url && `Termin: ${p.termin_url}`, p.webseite].filter(Boolean).join('\n') || undefined,
  }
}

function PlacesSearch({ city, office, onSave }: { city: string; office: OfficeType; onSave: (p: Place) => void }) {
  const plan = usePlan()
  const { profile, projects, tasks } = useStore()
  const [result, setResult] = useState<PlacesResult | null>(() => cachedPlaces(city, office.id))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AiError | null>(null)

  const search = async () => {
    if (!plan.require('aemter')) return
    setBusy(true); setError(null)
    try {
      const text = await askAi({ action: 'places', context: buildContext(profile, projects, tasks), city, office: office.query })
      const r = { ...parsePlaces(text), gesuchtAm: new Date().toISOString() }
      setResult(r); storePlaces(city, office.id, r)
    } catch (e) {
      setError(e instanceof AiError ? e : new AiError('Die Antwort konnte nicht gelesen werden. Bitte nochmal versuchen.'))
    } finally { setBusy(false) }
  }

  const fallback = (
    <div className="places-fallback">
      <a className="btn ghost block" href={mapsUrl(`${office.label} ${city}`)} target="_blank" rel="noreferrer"><MapPin size={18} /> „{office.label} {city}“ auf der Karte</a>
      <a className="btn ghost block" href={telUrl('115')}><Phone size={18} /> Behördennummer 115 anrufen</a>
    </div>
  )

  return (
    <div className="places">
      {!result && !busy && (
        <button className="btn block" onClick={search}><Sparkles size={18} /> {office.label} in {city} suchen</button>
      )}
      {busy && <div className="thinking"><Loader2 size={18} className="spin" /> Livo sucht auf offiziellen Seiten … (bis zu 1 Minute)</div>}
      {error && (
        <>
          <p className="form-error">{error.notConfigured ? 'Die KI-Suche ist noch nicht eingerichtet. So findest du die Stelle trotzdem:' : error.message}</p>
          {fallback}
        </>
      )}
      {result && (
        <>
          {result.orte.length === 0 && <><p className="muted">Livo hat dazu nichts Verlässliches gefunden.</p>{fallback}</>}
          {result.orte.map((p, i) => (
            <div key={i} className="card pad place">
              <h4>{p.name}</h4>
              {p.adresse && <a className="place-line" href={mapsUrl(`${p.name} ${p.adresse}`)} target="_blank" rel="noreferrer"><MapPin size={15} /> {p.adresse}</a>}
              {p.oeffnungszeiten && <p className="place-line"><Clock size={15} /> {p.oeffnungszeiten}</p>}
              <div className="contact-actions">
                {p.termin_url && <a className="btn small" href={p.termin_url} target="_blank" rel="noreferrer">Termin buchen <ExternalLink size={14} /></a>}
                {p.telefon && <a className="chip" href={telUrl(p.telefon)}><Phone size={14} /> {p.telefon}</a>}
                {p.email && <a className="chip" href={`mailto:${p.email}`}><Mail size={14} /> E-Mail</a>}
                {p.webseite && <a className="chip" href={p.webseite} target="_blank" rel="noreferrer"><Globe size={14} /> Webseite</a>}
                <button className="chip" onClick={() => onSave(p)}><UserPlus size={14} /> Speichern</button>
              </div>
              {p.quelle && <a className="source" href={p.quelle} target="_blank" rel="noreferrer">Quelle: {new URL(p.quelle).hostname}</a>}
            </div>
          ))}
          {result.hinweis && <p className="hint-inline">💡 {result.hinweis}</p>}
          <div className="places-foot">
            <span>Gesucht am {formatDate(result.gesuchtAm.slice(0, 10), { day: 'numeric', month: 'long' })} · per KI, bitte vor dem Besuch prüfen</span>
            <button className="link-btn" onClick={search} disabled={busy}><RefreshCw size={14} /> Neu suchen</button>
          </div>
        </>
      )}
    </div>
  )
}

function ContactCard({ c, onEdit }: { c: Contact; onEdit: () => void }) {
  return (
    <div className="card pad contact">
      <div className="contact-head">
        <div className="grow"><h4>{c.name}</h4>{c.role && <p className="muted">{c.role}</p>}</div>
        <button className="icon-btn" onClick={onEdit} aria-label="Bearbeiten"><Pencil size={18} /></button>
      </div>
      {c.address && <a className="place-line" href={mapsUrl(c.address)} target="_blank" rel="noreferrer"><MapPin size={15} /> {c.address}</a>}
      {c.note && <p className="contact-note">{c.note}</p>}
      {(c.phone || c.email) && (
        <div className="contact-actions">
          {c.phone && <a className="chip" href={telUrl(c.phone)}><Phone size={14} /> {c.phone}</a>}
          {c.email && <a className="chip" href={`mailto:${c.email}`}><Mail size={14} /> {c.email}</a>}
        </div>
      )}
    </div>
  )
}

function ContactSheet({ contact, onClose }: { contact: Partial<Contact>; onClose: () => void }) {
  const { saveContact, deleteContact } = useStore()
  const [c, setC] = useState<Partial<Contact>>(contact)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const set = (k: keyof Contact) => (e: { target: { value: string } }) => { setC({ ...c, [k]: e.target.value }); setError('') }
  const existing = !!contact.id

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={(e) => {
        e.preventDefault()
        if (!c.name?.trim()) { setError('Bitte gib einen Namen ein.'); return }
        const clean = (v?: string) => v?.trim() || undefined
        saveContact({ id: c.id, name: c.name.trim(), role: clean(c.role), phone: clean(c.phone), email: clean(c.email), address: clean(c.address), note: clean(c.note) })
        onClose()
      }}>
        <div className="sheet-head">
          <h3>{existing ? 'Kontakt bearbeiten' : 'Neuer Kontakt'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen"><X /></button>
        </div>
        <label>Name<input id="contact-name" autoFocus={!existing && !c.name} value={c.name ?? ''} onChange={set('name')} placeholder="z. B. Frau Müller" /></label>
        <label>Wer ist das?<input id="contact-role" value={c.role ?? ''} onChange={set('role')} placeholder="Vermieterin, Hebamme, Umzugsfirma …" /></label>
        <div className="two">
          <label>Telefon<input id="contact-phone" type="tel" value={c.phone ?? ''} onChange={set('phone')} /></label>
          <label>E-Mail<input id="contact-email" type="email" autoCapitalize="none" value={c.email ?? ''} onChange={set('email')} /></label>
        </div>
        <label>Adresse<input id="contact-address" value={c.address ?? ''} onChange={set('address')} /></label>
        <label>Notiz<textarea id="contact-note" rows={3} value={c.note ?? ''} onChange={set('note')} /></label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn block" type="submit">Speichern</button>
        {existing && (!confirm
          ? <button type="button" className="btn-danger-link" onClick={() => setConfirm(true)}><Trash2 size={18} /> Kontakt löschen</button>
          : <div className="confirm"><p>„{contact.name}“ löschen?</p><div className="confirm-row">
              <button type="button" className="btn ghost" onClick={() => setConfirm(false)}>Abbrechen</button>
              <button type="button" className="btn danger" onClick={() => { deleteContact(contact.id!); onClose() }}>Löschen</button>
            </div></div>)}
      </form>
    </div>
  )
}

/** Knopf an Behörden-Aufgaben: führt direkt zur passenden Stelle vor Ort */
export function OfficeLink({ title, onGo }: { title: string; onGo?: () => void }) {
  const navigate = useNavigate()
  const office = officeForTask(title)
  if (!office) return null
  return (
    <button type="button" className="office-link" onClick={() => { onGo?.(); navigate(`/kontakte?stelle=${office.id}`) }}>
      {office.emoji} Zuständiges {office.label === 'Bürgeramt' ? 'Bürgeramt' : `Amt (${office.label})`} finden <ChevronRight size={16} />
    </button>
  )
}
