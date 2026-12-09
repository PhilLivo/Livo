import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, Check, ChevronRight, Copy, Mail, Printer, Share2 } from 'lucide-react'
import { Page } from './Screens'
import { LETTERS, type LetterTemplate, type LetterValues } from '../data/letters'
import { useStore } from '../data/store'
import { LetterIcon } from '../components/Icons'

const SENDER_KEY = 'livo-letter-sender'
const valuesKey = (id: string) => `livo-letter-${id}`
const read = <T,>(k: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? fallback } catch { return fallback } }
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* egal */ } }

export function LettersScreen() {
  const { projects } = useStore()
  const types = new Set(projects.map((p) => p.type))
  const fitting = LETTERS.filter((l) => l.events.some((e) => types.has(e) && e !== 'sonstiges'))
  const rest = LETTERS.filter((l) => !fitting.includes(l))
  const Row = ({ l }: { l: LetterTemplate }) => (
    <Link to={`/briefe/${l.id}`} className="set-row">
      <span className="set-icon tone-green"><LetterIcon id={l.id} /></span>
      <span className="set-label">{l.title}<small className="set-sub">{l.sub}</small></span>
      <ChevronRight size={18} className="set-chev" />
    </Link>
  )
  return (
    <Page title="Musterbriefe">
      <p className="muted fam-intro">Fertige Vorlagen mit deinen Angaben. Du kannst sie kopieren, teilen oder als PDF speichern.</p>
      <h2 className="section-title small">Livoja erledigt den Papierkram</h2>
      <div className="card set-group">
        <Link to="/mitteilen/adresse" className="set-row">
          <span className="set-icon tone-green"><Mail size={18} /></span>
          <span className="set-label">Neue Adresse überall mitteilen<small className="set-sub">Einmal eintippen – Nachrichten für Bank, Versicherungen, Arbeitgeber …</small></span>
          <ChevronRight size={18} className="set-chev" />
        </Link>
        <Link to="/mitteilen/name" className="set-row">
          <span className="set-icon tone-green"><Mail size={18} /></span>
          <span className="set-label">Neuen Namen überall mitteilen<small className="set-sub">Nach der Hochzeit – für alle Stellen auf einmal</small></span>
          <ChevronRight size={18} className="set-chev" />
        </Link>
      </div>
      {fitting.length > 0 && (
        <>
          <h2 className="section-title small">Passend zu deinen Projekten</h2>
          <div className="card set-group">{fitting.map((l) => <Row key={l.id} l={l} />)}</div>
        </>
      )}
      <h2 className="section-title small">{fitting.length ? 'Weitere Briefe' : 'Alle Briefe'}</h2>
      <div className="card set-group">{rest.map((l) => <Row key={l.id} l={l} />)}</div>
      <p className="privacy">Allgemeine Vorlagen ohne Gewähr, keine Rechtsberatung. Deine Angaben bleiben auf diesem Gerät.</p>
    </Page>
  )
}

/** Brief als Text zusammensetzen */
function compose(l: LetterTemplate, v: LetterValues, sender: { name: string; address: string }, recipient: string) {
  const { subject, body, attachment } = l.build(v)
  const refs = body.match(/^((?:[^\n]+: [^\n]+\n)+)\n?/)?.[1] ?? ''
  const text = body.slice(refs.length).replace(/^\n+/, '')
  const city = sender.address.split('\n').pop()?.replace(/^\d{5}\s*/, '').trim()
  const date = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
  return [
    [sender.name || '[Dein Name]', sender.address || '[Deine Adresse]'].join('\n'),
    recipient.trim() || '[Empfänger]',
    `${city ? city + ', ' : ''}${date}`,
    `${subject}${refs ? '\n' + refs.trimEnd() : ''}`,
    'Sehr geehrte Damen und Herren,',
    text,
    `Mit freundlichen Grüßen${l.signed ? '\n\n\n' : '\n\n'}${sender.name || '[Dein Name]'}`,
    attachment ? `Anlage: ${attachment}` : '',
  ].filter(Boolean).join('\n\n')
}

export function LetterScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useStore()
  const l = LETTERS.find((x) => x.id === id)
  const [sender, setSender] = useState(() => read(SENDER_KEY, { name: profile?.name ?? '', address: read<{ neu?: string }>('livo-mitteilen-adresse', {}).neu ?? '' }))
  const [recipient, setRecipient] = useState(() => read(valuesKey(id ?? '') + '-to', ''))
  const [values, setValues] = useState<LetterValues>(() => ({ ...(l?.defaults?.() ?? {}), ...read<LetterValues>(valuesKey(id ?? ''), {}) }))
  const [copied, setCopied] = useState(false)

  useEffect(() => { write(SENDER_KEY, sender) }, [sender])
  useEffect(() => { if (id) { write(valuesKey(id), values); write(valuesKey(id) + '-to', recipient) } }, [id, values, recipient])

  const text = useMemo(() => (l ? compose(l, values, sender, recipient) : ''), [l, values, sender, recipient])
  if (!l) return <Page title="Musterbrief"><p className="muted">Diesen Brief gibt es nicht.</p></Page>

  const set = (k: string, v: string) => setValues({ ...values, [k]: v })
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* egal */ }
  }
  const share = async () => { try { await navigator.share({ title: l.title, text }) } catch { /* abgebrochen */ } }

  return (
    <Page title={l.title}>
      {(l.hint || l.signed) && (
        <section className="card pad letter-hint">
          {l.signed && <p className="letter-signed"><AlertTriangle size={18} /> Ausdrucken und eigenhändig unterschreiben – per E-Mail ist dieser Brief nicht wirksam.</p>}
          {l.hint && <p className="muted">{l.hint}</p>}
        </section>
      )}

      <section className="card pad letter-form">
        <h3>Deine Angaben</h3>
        <label className="field">Dein Name<input id="letter-name" value={sender.name} onChange={(e) => setSender({ ...sender, name: e.target.value })} autoComplete="name" /></label>
        <label className="field">Deine Adresse
          <textarea id="letter-address" rows={2} value={sender.address} placeholder={'Musterstraße 1\n12345 Musterstadt'} onChange={(e) => setSender({ ...sender, address: e.target.value })} autoComplete="street-address" />
        </label>
        <label className="field">{l.recipientLabel}
          <textarea id="letter-to" rows={3} value={recipient} onChange={(e) => setRecipient(e.target.value)} />
        </label>
        {l.fields.map((f) => f.type === 'check' ? (
          <label key={f.id} className="calc-toggle">
            <input type="checkbox" checked={values[f.id] === '1'} onChange={(e) => set(f.id, e.target.checked ? '1' : '')} />
            <span>{f.label}</span>
          </label>
        ) : (
          <label key={f.id} className="field">{f.label}{f.optional && f.type !== 'date' && <span className="opt"> (optional)</span>}
            {f.type === 'textarea'
              ? <textarea id={`letter-${f.id}`} rows={4} value={values[f.id] ?? ''} placeholder={f.placeholder} onChange={(e) => set(f.id, e.target.value)} />
              : <input id={`letter-${f.id}`} type={f.type === 'date' ? 'date' : 'text'} value={values[f.id] ?? ''} placeholder={f.placeholder} onChange={(e) => set(f.id, e.target.value)} />}
          </label>
        ))}
      </section>

      <h2 className="section-title small">Vorschau</h2>
      <article className="letter-paper" aria-label="Vorschau des Briefs">{text}</article>

      <div className="letter-actions">
        <button className="btn" onClick={copy}>{copied ? <Check size={18} /> : <Copy size={18} />} {copied ? 'Kopiert' : 'Kopieren'}</button>
        {'share' in navigator && <button className="btn ghost" onClick={share}><Share2 size={18} /> Teilen</button>}
        <button className="btn ghost" onClick={() => window.print()}><Printer size={18} /> PDF / Drucken</button>
      </div>
      <button className="link-btn center" onClick={() => navigate('/briefe')}>Andere Vorlage wählen</button>
      <p className="privacy">Allgemeine Vorlage ohne Gewähr. Bitte prüfe den Text vor dem Versenden. Deine Angaben bleiben auf diesem Gerät.</p>
    </Page>
  )
}

