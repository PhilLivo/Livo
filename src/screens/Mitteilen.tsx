import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Check, ChevronDown, Copy, Mail, Plus, Share2 } from 'lucide-react'
import { Page } from './Screens'
import { useStore } from '../data/store'
import { fmtDate } from '../data/letters'
import { showToast } from '../components/Toast'

/**
 * „Fristo erledigt den Papierkram“: neue Adresse (oder neuen Namen) einmal eintippen,
 * Fristo schreibt für jede Stelle eine fertige Nachricht.
 */
type Art = 'adresse' | 'name'

interface Stelle { id: string; label: string; nummer: string; hint?: string; only?: Art }

const STELLEN: Stelle[] = [
  { id: 'bank', label: 'Bank oder Sparkasse', nummer: 'Kontonummer oder IBAN', hint: 'Viele Banken ändern die Adresse auch direkt im Online-Banking.' },
  { id: 'arbeitgeber', label: 'Arbeitgeber', nummer: 'Personalnummer' },
  { id: 'krankenkasse', label: 'Krankenkasse', nummer: 'Versichertennummer' },
  { id: 'haftpflicht', label: 'Haftpflicht- und Hausratversicherung', nummer: 'Versicherungsnummer' },
  { id: 'kfz', label: 'Kfz-Versicherung', nummer: 'Versicherungsnummer' },
  { id: 'versicherung', label: 'Weitere Versicherungen (Leben, Berufsunfähigkeit)', nummer: 'Versicherungsnummer' },
  { id: 'strom', label: 'Strom- und Gasanbieter', nummer: 'Kundennummer', only: 'name' },
  { id: 'handy', label: 'Handy- und Internetanbieter', nummer: 'Kundennummer' },
  { id: 'rundfunk', label: 'Rundfunkbeitrag (Beitragsservice)', nummer: 'Beitragsnummer', hint: 'Geht auch online auf rundfunkbeitrag.de.' },
  { id: 'rente', label: 'Deutsche Rentenversicherung', nummer: 'Versicherungsnummer' },
  { id: 'familienkasse', label: 'Familienkasse (Kindergeld)', nummer: 'Kindergeldnummer' },
  { id: 'abos', label: 'Zeitungen, Streaming und Abos', nummer: 'Kundennummer' },
  { id: 'verein', label: 'Verein oder Fitnessstudio', nummer: 'Mitgliedsnummer' },
]

interface State {
  name: string; alt: string; neu: string; ab: string; geburt: string
  picked: string[]; done: string[]; extra: string[]
  info: Record<string, { wer?: string; nummer?: string; mail?: string }>
}

const KEY = (art: Art) => `livo-mitteilen-${art}`
const SENDER_KEY = 'livo-letter-sender'
const read = <T,>(k: string, fallback: T): T => { try { return { ...fallback, ...JSON.parse(localStorage.getItem(k) ?? 'null') } } catch { return fallback } }
const DEFAULT_PICK = ['bank', 'arbeitgeber', 'krankenkasse', 'haftpflicht', 'handy', 'rundfunk']

function message(art: Art, s: State, st: Stelle) {
  const i = s.info[st.id] ?? {}
  const nr = i.nummer?.trim() ? `${st.nummer}: ${i.nummer.trim()}\n` : ''
  const gb = s.geburt ? `Geburtsdatum: ${fmtDate(s.geburt)}\n` : ''
  const name = art === 'name' ? s.neu.trim() || '[Neuer Name]' : s.name.trim() || '[Dein Name]'
  if (art === 'adresse') {
    const subject = `Adressänderung${i.nummer?.trim() ? ` – ${st.nummer} ${i.nummer.trim()}` : ''}`
    const body = `Sehr geehrte Damen und Herren,

ich bin umgezogen. Bitte ändern Sie ${st.id === 'arbeitgeber' ? 'meine Anschrift in der Personalakte und für die Lohnabrechnung' : 'meine Anschrift in Ihren Unterlagen'}${s.ab ? ` ab dem ${fmtDate(s.ab)}` : ''}.

${nr}Name: ${name}
${gb}Bisherige Anschrift: ${oneLine(s.alt) || '[Alte Adresse]'}
Neue Anschrift: ${oneLine(s.neu) || '[Neue Adresse]'}

Bitte bestätigen Sie mir die Änderung kurz.

Mit freundlichen Grüßen
${name}`
    return { subject, body }
  }
  const subject = `Namensänderung${i.nummer?.trim() ? ` – ${st.nummer} ${i.nummer.trim()}` : ''}`
  const body = `Sehr geehrte Damen und Herren,

durch meine Eheschließung${s.ab ? ` am ${fmtDate(s.ab)}` : ''} hat sich mein Name geändert. Bitte ändern Sie ihn in Ihren Unterlagen.

${nr}Bisheriger Name: ${s.alt.trim() || '[Bisheriger Name]'}
Neuer Name: ${name}
${gb}
Eine Kopie der Eheurkunde lege ich bei. Bitte bestätigen Sie mir die Änderung kurz.

Mit freundlichen Grüßen
${name}`
  return { subject, body }
}
const oneLine = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean).join(', ')

export function MitteilenScreen() {
  const art: Art = useParams().art === 'name' ? 'name' : 'adresse'
  const { profile } = useStore()
  const [s, setS] = useState<State>(() => {
    const sender = read(SENDER_KEY, { name: profile?.name ?? '', address: '' })
    return read<State>(KEY(art), {
      name: sender.name || profile?.name || '', alt: art === 'adresse' ? sender.address : sender.name || profile?.name || '', neu: '', ab: '', geburt: '',
      picked: DEFAULT_PICK, done: [], extra: [], info: {},
    })
  })
  const [open, setOpen] = useState<string | null>(null)
  const [newExtra, setNewExtra] = useState('')
  useEffect(() => { try { localStorage.setItem(KEY(art), JSON.stringify(s)) } catch { /* egal */ } }, [art, s])

  const stellen = useMemo(() => [
    ...STELLEN.filter((x) => !x.only || x.only === art),
    ...s.extra.map((label, i) => ({ id: `extra-${i}`, label, nummer: 'Kunden- oder Vertragsnummer' } as Stelle)),
  ], [art, s.extra])
  const picked = stellen.filter((x) => s.picked.includes(x.id))
  const done = picked.filter((x) => s.done.includes(x.id)).length
  const ready = s.neu.trim().length > 2

  const set = (patch: Partial<State>) => setS({ ...s, ...patch })
  const toggle = (list: 'picked' | 'done', id: string) => set({ [list]: s[list].includes(id) ? s[list].filter((x) => x !== id) : [...s[list], id] })
  const setInfo = (id: string, patch: { wer?: string; nummer?: string; mail?: string }) => set({ info: { ...s.info, [id]: { ...s.info[id], ...patch } } })
  const markSent = (id: string) => { if (!s.done.includes(id)) set({ done: [...s.done, id] }) }

  const copy = async (st: Stelle) => {
    const { subject, body } = message(art, s, st)
    try { await navigator.clipboard.writeText(`${subject}\n\n${body}`); showToast('Text kopiert') } catch { /* egal */ }
  }
  const mail = (st: Stelle) => {
    const { subject, body } = message(art, s, st)
    window.location.href = `mailto:${encodeURIComponent(s.info[st.id]?.mail ?? '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  }
  const share = async (st: Stelle) => {
    const { subject, body } = message(art, s, st)
    try { await navigator.share({ title: subject, text: body }) } catch { /* abgebrochen */ }
  }

  const title = art === 'adresse' ? 'Neue Adresse mitteilen' : 'Neuen Namen mitteilen'
  return (
    <Page title={title}>
      <section className="card radar-hero paper-hero">
        <span className="radar-eyebrow"><Mail size={16} /> Fristo erledigt den Papierkram</span>
        <p className="radar-lead">{art === 'adresse' ? 'Neue Adresse einmal eintippen – Fristo schreibt die Nachrichten an alle Stellen.' : 'Neuen Namen einmal eintippen – Fristo schreibt die Nachrichten an alle Stellen.'}</p>
        {picked.length > 0 && ready && (
          <>
            <div className="sf-steps-bar paper-bar"><i style={{ width: `${(done / picked.length) * 100}%` }} /></div>
            <p className="radar-sub">{done === picked.length ? `Geschafft – alle ${picked.length} Stellen informiert.` : `${done} von ${picked.length} Stellen informiert`}</p>
          </>
        )}
      </section>

      <section className="card pad letter-form">
        <h3>1. Deine Angaben</h3>
        {art === 'adresse' ? (
          <>
            <label className="field">Dein Name<input id="mt-name" value={s.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" /></label>
            <label className="field">Alte Adresse<textarea id="mt-alt" rows={2} value={s.alt} placeholder={'Alte Straße 1\n12345 Altstadt'} onChange={(e) => set({ alt: e.target.value })} /></label>
            <label className="field">Neue Adresse<textarea id="mt-neu" rows={2} value={s.neu} placeholder={'Neue Straße 2\n54321 Neustadt'} onChange={(e) => set({ neu: e.target.value })} autoComplete="street-address" /></label>
            <label className="field">Gültig ab<input id="mt-ab" type="date" value={s.ab} onChange={(e) => set({ ab: e.target.value })} /></label>
          </>
        ) : (
          <>
            <label className="field">Bisheriger Name<input id="mt-alt" value={s.alt} onChange={(e) => set({ alt: e.target.value })} /></label>
            <label className="field">Neuer Name<input id="mt-neu" value={s.neu} onChange={(e) => set({ neu: e.target.value })} /></label>
            <label className="field">Datum der Hochzeit<input id="mt-ab" type="date" value={s.ab} onChange={(e) => set({ ab: e.target.value })} /></label>
          </>
        )}
        <label className="field">Geburtsdatum <span className="opt">(optional – hilft bei der Zuordnung)</span><input id="mt-geburt" type="date" value={s.geburt} onChange={(e) => set({ geburt: e.target.value })} /></label>
      </section>

      <h2 className="section-title small">2. Wen möchtest du informieren?</h2>
      <div className="card paper-pick">
        {stellen.map((st) => (
          <label key={st.id} className="paper-pick-row">
            <input type="checkbox" checked={s.picked.includes(st.id)} onChange={() => toggle('picked', st.id)} />
            <span>{st.label}</span>
          </label>
        ))}
        <form className="paper-extra" onSubmit={(e) => { e.preventDefault(); if (newExtra.trim()) { const id = `extra-${s.extra.length}`; set({ extra: [...s.extra, newExtra.trim()], picked: [...s.picked, id] }); setNewExtra('') } }}>
          <input value={newExtra} onChange={(e) => setNewExtra(e.target.value)} placeholder="Weitere Stelle, z. B. Zahnarzt" aria-label="Weitere Stelle" />
          <button className="icon-btn" aria-label="Hinzufügen" disabled={!newExtra.trim()}><Plus size={18} /></button>
        </form>
      </div>

      {picked.length > 0 && <h2 className="section-title small">3. Nachrichten verschicken</h2>}
      {!ready && picked.length > 0 && <p className="muted paper-wait">Trag oben {art === 'adresse' ? 'deine neue Adresse' : 'deinen neuen Namen'} ein – dann sind die Nachrichten fertig.</p>}
      {ready && (
        <div className="paper-list">
          {picked.map((st) => {
            const sent = s.done.includes(st.id)
            const isOpen = open === st.id
            return (
              <section key={st.id} className={`card paper-item${sent ? ' sent' : ''}`}>
                <button className="paper-head" onClick={() => setOpen(isOpen ? null : st.id)} aria-expanded={isOpen}>
                  <span className={`g-check${sent ? ' on' : ''}`}>{sent && <Check size={14} strokeWidth={3} />}</span>
                  <span className="paper-title"><b>{s.info[st.id]?.wer?.trim() || st.label}</b><small>{sent ? 'Informiert' : 'Nachricht ist fertig'}</small></span>
                  <ChevronDown size={18} className={`paper-chev${isOpen ? ' open' : ''}`} />
                </button>
                {isOpen && (
                  <div className="paper-body">
                    {st.hint && <p className="muted paper-hint">{st.hint}</p>}
                    <div className="paper-fields">
                      <label className="field">Name der Firma <span className="opt">(optional)</span><input value={s.info[st.id]?.wer ?? ''} placeholder={st.label} onChange={(e) => setInfo(st.id, { wer: e.target.value })} /></label>
                      <label className="field">{st.nummer} <span className="opt">(optional)</span><input value={s.info[st.id]?.nummer ?? ''} onChange={(e) => setInfo(st.id, { nummer: e.target.value })} /></label>
                      <label className="field">E-Mail-Adresse <span className="opt">(optional)</span><input type="email" inputMode="email" value={s.info[st.id]?.mail ?? ''} onChange={(e) => setInfo(st.id, { mail: e.target.value })} /></label>
                    </div>
                    <article className="letter-paper paper-preview">{(() => { const m = message(art, s, st); return `Betreff: ${m.subject}\n\n${m.body}` })()}</article>
                    <div className="letter-actions">
                      <button className="btn" onClick={() => { mail(st); markSent(st.id) }}><Mail size={18} /> Per E-Mail</button>
                      <button className="btn ghost" onClick={() => copy(st)}><Copy size={18} /> Kopieren</button>
                      {'share' in navigator && <button className="btn ghost" onClick={() => share(st)}><Share2 size={18} /> Teilen</button>}
                    </div>
                    <button className="link-btn center" onClick={() => toggle('done', st.id)}>{sent ? 'Doch noch nicht informiert' : 'Als informiert markieren'}</button>
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}

      {art === 'adresse' && (
        <section className="card pad letter-hint">
          <p className="muted"><b>Wichtig:</b> Beim Bürgeramt musst du dich innerhalb von 2 Wochen persönlich ummelden. Das Finanzamt bekommt die neue Adresse dann automatisch. Für die Post lohnt sich ein Nachsendeauftrag.</p>
        </section>
      )}
      {art === 'name' && (
        <section className="card pad letter-hint">
          <p className="muted"><b>Wichtig:</b> Zuerst Personalausweis und Reisepass beim Bürgeramt neu beantragen. Banken verlangen meist den neuen Ausweis oder die Eheurkunde.</p>
        </section>
      )}
      <p className="privacy">Allgemeine Vorlagen ohne Gewähr. Bitte prüfe den Text vor dem Versenden. Deine Angaben bleiben auf diesem Gerät.</p>
    </Page>
  )
}
