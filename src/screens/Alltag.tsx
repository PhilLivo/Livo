import { useState, type ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import {
  ScrollText,
  Briefcase, Camera, Check, ChevronRight, Copy, Dumbbell, ExternalLink, FileSignature, Flame, Hammer, HandHeart, HeartPulse,
  IdCard, Plus, Receipt, Share2, Shield, Smartphone, Sparkles, Trash2, Truck, Tv, Wifi, Zap, type LucideIcon,
} from 'lucide-react'
import { Page } from './Screens'
import { KARTEN_ICON } from '../components/AlltagIcons'
import { AufgabeZeile, useErledigen } from '../components/AlltagParts'
import { useStore } from '../data/store'
import { addDays, formatDate, todayISO } from '../data/templates'
import { showToast } from '../components/Toast'
import {
  alleText, alltagKarten, AUFGABE_KEY, AUS_KEY, BEREICHE, FRAG_BEREICHE, isBereich, jahresKosten, saisonVorschlaege, verstehe, VORLAGEN, wannText, WIEDERHOLEN,
  type AlltagAufgabe, type Bereich, type Bereichskarte, type Vorlage,
  AUSWEIS_ARTEN, AUSWEIS_KEY, ausweisName, ausweisStatus, BELEG_ARTEN, BELEG_KEY, centToInput, eur, kuendigenBis, monatlich,
  parseEuro, useList, VERTRAG_ARTEN, VERTRAG_KEY, vertragStatus,
  type Ampel, type Ausweis, type AusweisArt, type Beleg, type BelegArt, type Vertrag, type VertragArt,
} from '../data/alltag'

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

/* ---------- Bausteine ---------- */
function Chips<T extends string>({ options, value, onChange, label }: { options: Record<T, string>; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="al-chips" role="radiogroup" aria-label={label}>
      {(Object.keys(options) as T[]).map((k) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{options[k]}</button>
      ))}
    </div>
  )
}

function Row({ icon: Icon, title, sub, right, ampel, onClick }: { icon: LucideIcon; title: string; sub: string; right?: ReactNode; ampel: Ampel; onClick: () => void }) {
  return (
    <button className={`al-row ${ampel}`} onClick={onClick}>
      <span className="sf-ico sm"><Icon size={17} /></span>
      <span className="al-row-txt"><b>{title}</b><small>{sub}</small></span>
      {right && <span className="al-row-right">{right}</span>}
      <ChevronRight size={17} className="chev" />
    </button>
  )
}

function Empty({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: ReactNode }) {
  return (
    <section className="sf-card al-empty">
      <span className="sf-ico"><Icon size={22} /></span>
      <h3>{title}</h3>
      <p>{text}</p>
      {children}
    </section>
  )
}

function FormButtons({ onCancel, onDelete }: { onCancel: () => void; onDelete?: () => void }) {
  return (
    <div className="al-form-btns">
      <button type="submit" className="btn">Speichern</button>
      <button type="button" className="btn ghost" onClick={onCancel}>Abbrechen</button>
      {onDelete && <button type="button" className="al-del" onClick={onDelete} aria-label="Löschen"><Trash2 size={18} /></button>}
    </div>
  )
}

/** Löschen mit „Rückgängig“ */
function useRemove<T extends { id: string }>(list: T[], save: (l: T[]) => boolean, what: string) {
  return (id: string) => {
    const before = list
    save(list.filter((x) => x.id !== id))
    showToast(`${what} gelöscht`, { label: 'Rückgängig', run: () => save(before) })
  }
}

/* ======================= Ausweise ======================= */
const AUSWEIS_LABELS = Object.fromEntries(Object.entries(AUSWEIS_ARTEN).map(([k, v]) => [k, v.label])) as Record<AusweisArt, string>

function AusweisForm({ start, onSave, onCancel, onDelete }: { start: Ausweis; onSave: (a: Ausweis) => void; onCancel: () => void; onDelete?: () => void }) {
  const [a, setA] = useState(start)
  const [err, setErr] = useState('')
  return (
    <form className="sf-card al-form" onSubmit={(e) => { e.preventDefault(); if (!a.ablauf) { setErr('Bitte das Ablaufdatum eintragen – es steht vorne oder hinten auf dem Ausweis.'); return } onSave(a) }}>
      <h3>{onDelete ? 'Ausweis bearbeiten' : 'Ausweis hinzufügen'}</h3>
      <Chips label="Art des Ausweises" options={AUSWEIS_LABELS} value={a.art} onChange={(art) => setA({ ...a, art })} />
      {a.art === 'sonstiges' && <label className="field">Bezeichnung<input value={a.titel ?? ''} onChange={(e) => setA({ ...a, titel: e.target.value })} placeholder="z. B. Schwerbehindertenausweis" /></label>}
      <label className="field">Gültig bis<input id="al-ablauf" type="date" value={a.ablauf} onChange={(e) => { setA({ ...a, ablauf: e.target.value }); setErr('') }} /></label>
      <label className="field"><span>Von wem? <span className="opt">(optional)</span></span><input value={a.wer ?? ''} onChange={(e) => setA({ ...a, wer: e.target.value })} placeholder="z. B. Mia – wenn du Ausweise der Familie einträgst" /></label>
      {err && <p className="form-error">{err}</p>}
      <FormButtons onCancel={onCancel} onDelete={onDelete} />
    </form>
  )
}

export function AusweiseScreen() {
  const [list, save] = useList<Ausweis>(AUSWEIS_KEY)
  const { profile } = useStore()
  const [edit, setEdit] = useState<Ausweis | null>(null)
  const remove = useRemove(list, save, 'Ausweis')
  const sorted = [...list].sort((a, b) => a.ablauf.localeCompare(b.ablauf))
  const urgent = sorted.find((a) => ausweisStatus(a).ampel !== 'ok')
  const neu = (art: AusweisArt = 'personalausweis'): Ausweis => ({ id: uid(), art, ablauf: '' })
  const put = (a: Ausweis) => { save(list.some((x) => x.id === a.id) ? list.map((x) => (x.id === a.id ? a : x)) : [...list, a]); setEdit(null); showToast('Gespeichert – Livo erinnert dich rechtzeitig') }
  const amtLink = (amt: string) => `https://www.google.com/search?q=${encodeURIComponent(`${amt} Termin ${profile?.city ?? ''}`.trim())}`

  return (
    <Page title="Ausweise" subtitle="Livo erinnert dich, bevor etwas abläuft.">
      {urgent && !edit && (
        <section className={`sf-card al-alert ${ausweisStatus(urgent).ampel}`}>
          <small>{ausweisStatus(urgent).ampel === 'weg' ? 'Abgelaufen' : 'Bald verlängern'}</small>
          <b>{ausweisName(urgent)}{urgent.wer ? ` (${urgent.wer})` : ''}</b>
          <p>{AUSWEIS_ARTEN[urgent.art].hint}</p>
          {AUSWEIS_ARTEN[urgent.art].amt && (
            <a className="btn al-alert-btn" href={amtLink(AUSWEIS_ARTEN[urgent.art].amt!)} target="_blank" rel="noreferrer">
              Termin beim {AUSWEIS_ARTEN[urgent.art].amt} finden <ExternalLink size={16} />
            </a>
          )}
        </section>
      )}

      {edit && <AusweisForm key={edit.id} start={edit} onSave={put} onCancel={() => setEdit(null)} onDelete={list.some((x) => x.id === edit.id) ? () => { remove(edit.id); setEdit(null) } : undefined} />}

      {!edit && (list.length ? (
        <>
          <div className="sf-card al-list">
            {sorted.map((a) => {
              const s = ausweisStatus(a)
              return <Row key={a.id} icon={IdCard} title={`${ausweisName(a)}${a.wer ? ` · ${a.wer}` : ''}`} sub={s.text} ampel={s.ampel} onClick={() => setEdit(a)} />
            })}
          </div>
          <button className="sf-btn soft al-add" onClick={() => setEdit(neu())}><Plus size={18} /> Ausweis hinzufügen</button>
        </>
      ) : (
        <Empty icon={IdCard} title="Nie wieder mit abgelaufenem Ausweis dastehen" text="Trag ein, bis wann deine Ausweise gültig sind. Livo meldet sich rechtzeitig – beim Reisepass sogar 4 Monate vorher.">
          <div className="al-quick">
            {(['personalausweis', 'reisepass', 'fuehrerschein', 'gesundheitskarte'] as AusweisArt[]).map((k) => (
              <button key={k} onClick={() => setEdit(neu(k))}><Plus size={15} /> {AUSWEIS_ARTEN[k].label}</button>
            ))}
          </div>
        </Empty>
      ))}
      <p className="privacy">Livo speichert nur Art und Ablaufdatum – keine Ausweisnummern.</p>
    </Page>
  )
}

/* ======================= Verträge ======================= */
const VERTRAG_ICON: Record<VertragArt, LucideIcon> = { strom: Zap, gas: Flame, internet: Wifi, handy: Smartphone, versicherung: Shield, fitness: Dumbbell, streaming: Tv, sonstiges: FileSignature }
const FRISTEN = [1, 2, 3, 6]

function VertragForm({ start, onSave, onCancel, onDelete }: { start: Vertrag; onSave: (v: Vertrag) => void; onCancel: () => void; onDelete?: () => void }) {
  const [v, setV] = useState(start)
  const [kosten, setKosten] = useState(centToInput(start.kosten))
  const [err, setErr] = useState('')
  return (
    <form className="sf-card al-form" onSubmit={(e) => {
      e.preventDefault()
      const k = parseEuro(kosten)
      if (kosten.trim() && k === undefined) { setErr('Bitte die Kosten als Zahl eingeben, z. B. 39,90'); return }
      onSave({ ...v, name: v.name.trim() || VERTRAG_ARTEN[v.art], kosten: k })
    }}>
      <h3>{onDelete ? 'Vertrag bearbeiten' : 'Vertrag hinzufügen'}</h3>
      <Chips label="Art des Vertrags" options={VERTRAG_ARTEN} value={v.art} onChange={(art) => setV({ ...v, art, name: !v.name || v.name === VERTRAG_ARTEN[v.art] ? VERTRAG_ARTEN[art] : v.name })} />
      <div className="al-2">
        <label className="field">Name<input id="al-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="z. B. Handyvertrag" /></label>
        <label className="field"><span>Anbieter <span className="opt">(optional)</span></span><input value={v.anbieter ?? ''} onChange={(e) => setV({ ...v, anbieter: e.target.value })} placeholder="z. B. Telekom" /></label>
      </div>
      <div className="al-2">
        <label className="field">Kosten in €<input id="al-kosten" inputMode="decimal" value={kosten} onChange={(e) => { setKosten(e.target.value); setErr('') }} placeholder="z. B. 39,90" /></label>
        <label className="field">pro
          <select value={v.turnus} onChange={(e) => setV({ ...v, turnus: e.target.value as Vertrag['turnus'] })}><option value="monat">Monat</option><option value="jahr">Jahr</option></select>
        </label>
      </div>
      <div className="al-2">
        <label className="field"><span>Läuft bis <span className="opt">(optional)</span></span><input id="al-ende" type="date" value={v.ende ?? ''} onChange={(e) => setV({ ...v, ende: e.target.value || undefined })} /></label>
        <label className="field">Kündigungsfrist
          <select value={v.frist} onChange={(e) => setV({ ...v, frist: Number(e.target.value) })}>{FRISTEN.map((f) => <option key={f} value={f}>{f} {f === 1 ? 'Monat' : 'Monate'}</option>)}</select>
        </label>
      </div>
      <label className="field"><span>Kunden- oder Vertragsnummer <span className="opt">(optional, für den Kündigungsbrief)</span></span><input value={v.nummer ?? ''} onChange={(e) => setV({ ...v, nummer: e.target.value })} /></label>
      <p className="al-help">„Läuft bis“ und die Frist stehen im Vertrag oder im Kundenkonto des Anbieters. Livo erinnert dich 2 Wochen vor dem letzten Kündigungstag.</p>
      {err && <p className="form-error">{err}</p>}
      <FormButtons onCancel={onCancel} onDelete={onDelete} />
    </form>
  )
}

export function VertraegeScreen() {
  const [list, save] = useList<Vertrag>(VERTRAG_KEY)
  const navigate = useNavigate()
  const [edit, setEdit] = useState<Vertrag | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const remove = useRemove(list, save, 'Vertrag')
  const aktiv = list.filter((v) => !v.gekuendigt)
  const monat = aktiv.reduce((s, v) => s + monatlich(v), 0)
  const sorted = [...list].sort((a, b) => Number(!!a.gekuendigt) - Number(!!b.gekuendigt) || (kuendigenBis(a) ?? '9').localeCompare(kuendigenBis(b) ?? '9'))
  const neu = (art: VertragArt = 'strom'): Vertrag => ({ id: uid(), art, name: VERTRAG_ARTEN[art], turnus: 'monat', frist: art === 'versicherung' ? 3 : 1 })
  const put = (v: Vertrag) => { save(list.some((x) => x.id === v.id) ? list.map((x) => (x.id === v.id ? v : x)) : [...list, v]); setEdit(null); showToast('Gespeichert') }

  const kuendigen = (v: Vertrag) => {
    try {
      const key = 'livo-letter-kuendigung-vertrag'
      localStorage.setItem(key, JSON.stringify({ vertrag: v.name, nummer: v.nummer ?? '', ende: v.ende ?? '' }))
      if (v.anbieter) localStorage.setItem(key + '-to', JSON.stringify(v.anbieter))
    } catch { /* egal */ }
    navigate('/briefe/kuendigung-vertrag')
  }

  return (
    <Page title="Verträge" subtitle="Alle Kosten und Kündigungsfristen auf einen Blick.">
      {aktiv.length > 0 && !edit && (
        <section className="sf-card al-sum">
          <small>Deine Verträge kosten</small>
          <b>{eur(Math.round(monat))}<span> im Monat</span></b>
          <p>{eur(Math.round(monat * 12))} im Jahr · {aktiv.length} {aktiv.length === 1 ? 'Vertrag' : 'Verträge'}</p>
        </section>
      )}

      {edit && <VertragForm key={edit.id} start={edit} onSave={put} onCancel={() => setEdit(null)} onDelete={list.some((x) => x.id === edit.id) ? () => { remove(edit.id); setEdit(null) } : undefined} />}

      {!edit && (list.length ? (
        <>
          <div className="sf-card al-list">
            {sorted.map((v) => {
              const s = vertragStatus(v)
              return (
                <div key={v.id} className={`al-item${open === v.id ? ' open' : ''}${v.gekuendigt ? ' done' : ''}`}>
                  <Row icon={VERTRAG_ICON[v.art]} title={v.name + (v.anbieter ? ` · ${v.anbieter}` : '')} sub={s.text} ampel={s.ampel}
                    right={v.kosten ? <>{eur(v.kosten)}<small>/{v.turnus === 'jahr' ? 'Jahr' : 'Mon.'}</small></> : undefined}
                    onClick={() => setOpen(open === v.id ? null : v.id)} />
                  {open === v.id && (
                    <div className="al-actions">
                      {!v.gekuendigt && <button className="sf-btn" onClick={() => kuendigen(v)}><FileSignature size={17} /> Kündigungsbrief</button>}
                      <button className="sf-btn soft" onClick={() => { save(list.map((x) => (x.id === v.id ? { ...x, gekuendigt: !x.gekuendigt } : x))); showToast(v.gekuendigt ? 'Wieder aktiv' : 'Als gekündigt markiert') }}>
                        <Check size={17} /> {v.gekuendigt ? 'Doch nicht gekündigt' : 'Ist gekündigt'}
                      </button>
                      <button className="sf-btn soft" onClick={() => setEdit(v)}>Bearbeiten</button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <button className="sf-btn soft al-add" onClick={() => setEdit(neu())}><Plus size={18} /> Vertrag hinzufügen</button>
          <p className="al-help center"><Sparkles size={14} /> Tipp: Strom, Gas und Internet jedes Jahr vergleichen – wer wechselt, spart oft über 100 €.</p>
        </>
      ) : (
        <Empty icon={FileSignature} title="Nie wieder eine Kündigungsfrist verpassen" text="Trag deine Verträge ein. Livo zeigt, was sie im Monat kosten, und erinnert dich rechtzeitig, wenn du kündigen oder wechseln kannst.">
          <div className="al-quick">
            {(['strom', 'internet', 'handy', 'versicherung', 'fitness', 'streaming'] as VertragArt[]).map((k) => (
              <button key={k} onClick={() => setEdit(neu(k))}><Plus size={15} /> {VERTRAG_ARTEN[k]}</button>
            ))}
          </div>
        </Empty>
      ))}
    </Page>
  )
}

/* ======================= Steuer-Belege ======================= */
const BELEG_ICON: Record<BelegArt, LucideIcon> = { handwerker: Hammer, haushalt: Sparkles, umzug: Truck, arbeit: Briefcase, gesundheit: HeartPulse, spende: HandHeart, sonstiges: Receipt }
const BELEG_LABELS = Object.fromEntries(Object.entries(BELEG_ARTEN).map(([k, v]) => [k, v.label])) as Record<BelegArt, string>

/** Foto verkleinern, damit viele Belege in den Speicher passen */
function shrink(file: File, max = 720): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      resolve(c.toDataURL('image/jpeg', 0.55))
    }
    img.onerror = reject
    img.src = URL.createObjectURL(file)
  })
}

function BelegForm({ start, onSave, onCancel, onDelete }: { start: Beleg; onSave: (b: Beleg) => void; onCancel: () => void; onDelete?: () => void }) {
  const [b, setB] = useState(start)
  const [betrag, setBetrag] = useState(start.betrag ? centToInput(start.betrag) : '')
  const [err, setErr] = useState('')
  return (
    <form className="sf-card al-form" onSubmit={(e) => {
      e.preventDefault()
      const n = parseEuro(betrag)
      if (n === undefined) { setErr('Bitte den Betrag eingeben, z. B. 249,00'); return }
      if (!b.titel.trim()) { setErr('Wofür war das? Z. B. „Rechnung Malerarbeiten“'); return }
      onSave({ ...b, titel: b.titel.trim(), betrag: n })
    }}>
      <h3>{onDelete ? 'Beleg bearbeiten' : 'Beleg hinzufügen'}</h3>
      <label className={`al-photo${b.foto ? ' has' : ''}`}>
        {b.foto ? <img src={b.foto} alt="Foto des Belegs" /> : <><Camera size={22} /><span>Foto vom Beleg <small>(optional)</small></span></>}
        <input type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          try { setB({ ...b, foto: await shrink(f) }) } catch { setErr('Das Foto konnte nicht geladen werden.') }
        }} />
      </label>
      {b.foto && <button type="button" className="link-btn" onClick={() => setB({ ...b, foto: undefined })}>Foto entfernen</button>}
      <label className="field">Wofür?<input id="al-titel" value={b.titel} onChange={(e) => { setB({ ...b, titel: e.target.value }); setErr('') }} placeholder="z. B. Rechnung Umzugsfirma" /></label>
      <div className="al-2">
        <label className="field">Betrag in €<input id="al-betrag" inputMode="decimal" value={betrag} onChange={(e) => { setBetrag(e.target.value); setErr('') }} placeholder="z. B. 249,00" /></label>
        <label className="field">Datum<input type="date" value={b.datum} onChange={(e) => setB({ ...b, datum: e.target.value || todayISO() })} /></label>
      </div>
      <Chips label="Art des Belegs" options={BELEG_LABELS} value={b.art} onChange={(art) => setB({ ...b, art })} />
      <p className="al-help">{BELEG_ARTEN[b.art].hint}</p>
      {err && <p className="form-error">{err}</p>}
      <FormButtons onCancel={onCancel} onDelete={onDelete} />
    </form>
  )
}

function steuerListe(jahr: number, belege: Beleg[]) {
  const groups = (Object.keys(BELEG_ARTEN) as BelegArt[]).map((art) => ({ art, items: belege.filter((b) => b.art === art) })).filter((g) => g.items.length)
  const lines = [`Belege für die Steuererklärung ${jahr}`, '']
  for (const g of groups) {
    lines.push(`${BELEG_ARTEN[g.art].label} – zusammen ${eur(g.items.reduce((s, b) => s + b.betrag, 0))}`)
    for (const b of g.items) lines.push(`  • ${formatDate(b.datum, { day: '2-digit', month: '2-digit', year: 'numeric' })}  ${b.titel}: ${eur(b.betrag)}`)
    lines.push('')
  }
  lines.push(`Gesamt: ${eur(belege.reduce((s, b) => s + b.betrag, 0))}`, '', 'Erstellt mit Livo')
  return lines.join('\n')
}

export function SteuerScreen() {
  const [list, save] = useList<Beleg>(BELEG_KEY)
  const [edit, setEdit] = useState<Beleg | null>(null)
  const [jahr, setJahr] = useState(new Date().getFullYear())
  const remove = useRemove(list, save, 'Beleg')
  const jahre = [new Date().getFullYear(), new Date().getFullYear() - 1]
  const belege = list.filter((b) => b.datum.startsWith(String(jahr))).sort((a, b) => b.datum.localeCompare(a.datum))
  const summe = belege.reduce((s, b) => s + b.betrag, 0)
  const proArt = (Object.keys(BELEG_ARTEN) as BelegArt[]).map((art) => ({ art, sum: belege.filter((b) => b.art === art).reduce((s, b) => s + b.betrag, 0) })).filter((x) => x.sum)
  const neu = (): Beleg => ({ id: uid(), datum: todayISO(), titel: '', betrag: 0, art: 'handwerker' })
  const put = (b: Beleg) => {
    const ok = save(list.some((x) => x.id === b.id) ? list.map((x) => (x.id === b.id ? b : x)) : [...list, b])
    if (!ok) { showToast('Der Speicher ist voll – bitte bei älteren Belegen das Foto entfernen.'); return }
    setEdit(null); setJahr(Number(b.datum.slice(0, 4)) || jahr); showToast('Beleg gespeichert')
  }
  const text = steuerListe(jahr, belege)
  const teilen = async () => {
    if (navigator.share) { try { await navigator.share({ title: `Steuer-Belege ${jahr}`, text }); return } catch { return } }
    try { await navigator.clipboard.writeText(text); showToast('Liste kopiert') } catch { /* egal */ }
  }

  return (
    <Page title="Steuer-Belege" subtitle="Übers Jahr sammeln, am Ende alles fertig für die Steuererklärung.">
      {!edit && (
        <>
          <div className="seg al-years">{jahre.map((j) => <button key={j} className={j === jahr ? 'on' : ''} onClick={() => setJahr(j)}>{j}</button>)}</div>
          <section className="sf-card al-sum">
            <small>Gesammelt für {jahr}</small>
            <b>{eur(summe)}</b>
            <p>{belege.length} {belege.length === 1 ? 'Beleg' : 'Belege'}{proArt.length ? ' · ' + proArt.map((x) => `${BELEG_ARTEN[x.art].label} ${eur(x.sum)}`).join(' · ') : ''}</p>
            {belege.length > 0 && (
              <div className="al-sum-btns">
                <button className="sf-btn soft" onClick={teilen}><Share2 size={17} /> Liste teilen</button>
                <button className="sf-btn soft" onClick={async () => { try { await navigator.clipboard.writeText(text); showToast('Liste kopiert') } catch { /* egal */ } }}><Copy size={17} /> Kopieren</button>
              </div>
            )}
          </section>
        </>
      )}

      {edit && <BelegForm key={edit.id} start={edit} onSave={put} onCancel={() => setEdit(null)} onDelete={list.some((x) => x.id === edit.id) ? () => { remove(edit.id); setEdit(null) } : undefined} />}

      {!edit && (belege.length ? (
        <>
          <button className="sf-btn al-add" onClick={() => setEdit(neu())}><Camera size={18} /> Beleg hinzufügen</button>
          <div className="sf-card al-list">
            {belege.map((b) => (
              <button key={b.id} className="al-row ok" onClick={() => setEdit(b)}>
                {b.foto ? <img className="al-thumb" src={b.foto} alt="" /> : <span className="sf-ico sm">{(() => { const I = BELEG_ICON[b.art]; return <I size={17} /> })()}</span>}
                <span className="al-row-txt"><b>{b.titel}</b><small>{formatDate(b.datum, { day: 'numeric', month: 'short' })} · {BELEG_ARTEN[b.art].label}</small></span>
                <span className="al-row-right">{eur(b.betrag)}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <Empty icon={Receipt} title={`Noch keine Belege für ${jahr}`} text="Handwerker, Umzugsfirma, Brille, Arbeitsmittel: Mach einfach ein Foto, sobald du eine Rechnung bekommst. Am Jahresende hast du alles beisammen.">
          <button className="sf-btn" onClick={() => setEdit(neu())}><Camera size={18} /> Ersten Beleg hinzufügen</button>
        </Empty>
      ))}
      <p className="privacy">Livo ersetzt keine Steuerberatung. Bewahre die Originalrechnungen auf.</p>
    </Page>
  )
}


/* ======================= Mein Alltag ======================= */

export function AlltagScreen() {
  const navigate = useNavigate()
  const [aufgaben, save] = useList<AlltagAufgabe>(AUFGABE_KEY)
  const [aus, saveAus] = useList<Bereich>(AUS_KEY)
  useList(AUSWEIS_KEY); useList(VERTRAG_KEY) // neu zeichnen, wenn sich etwas ändert
  const erledigen = useErledigen(aufgaben, save)
  const [gefragt, setGefragt] = useState(() => { try { return localStorage.getItem(AUS_KEY) !== null } catch { return true } })
  const [anpassen, setAnpassen] = useState(false)
  const [tipps, setTipps] = useState(false)
  const karten = alltagKarten()
  const order: Bereichskarte[] = ['auto', 'gesundheit', 'kinder', 'wohnung', 'geld', 'haustier', 'arbeit', 'ausweise', 'vertraege']
  karten.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  const bald = addDays(todayISO(), 60)
  const naechste = aufgaben.filter((a) => !a.done && a.due <= bald).sort((x, y) => x.due.localeCompare(y.due)).slice(0, 3)
  const dringend = karten.filter((k) => (k.id === 'ausweise' || k.id === 'vertraege') && k.ampel !== 'ok')
  const saison = saisonVorschlaege(aufgaben).slice(0, 3)
  const voll = karten.filter((k) => !k.leer || k.ampel !== 'ok')
  const leer = karten.filter((k) => !voll.includes(k))
  const monat = new Date().toLocaleDateString('de-DE', { month: 'long' })
  const add = (a: AlltagAufgabe) => { save([...aufgaben, a]); showToast(`In „${BEREICHE[a.bereich].label}“ eingetragen`) }

  return (
    <Page title="Mein Alltag" subtitle="Alles, was immer wieder ansteht – Livo denkt für dich mit.">
      {(!gefragt || anpassen) && <PasstZuDir aus={gefragt ? aus : FRAG_BEREICHE} onDone={(l) => { saveAus(l); setGefragt(true); setAnpassen(false) }} />}

      <SchnellEintrag onAdd={add} />

      {(naechste.length > 0 || dringend.length > 0) && (
        <>
          <p className="sf-sec">Als Nächstes</p>
          <div className="sf-card al-list">
            {dringend.map((k) => <Row key={k.id} icon={KARTEN_ICON[k.id]} title={k.label} sub={k.sub} ampel={k.ampel} onClick={() => navigate(k.to)} />)}
            {naechste.map((a) => <AufgabeZeile key={a.id} a={a} onCheck={() => erledigen(a)} onOpen={() => navigate(`/alltag/${a.bereich}?a=${a.id}`)} sub={BEREICHE[a.bereich].label + (a.alle ? ` · ${alleText(a.alle)}` : '')} />)}
          </div>
        </>
      )}

      {saison.length > 0 && !tipps && (
        <button className="sf-card al-tipps" onClick={() => setTipps(true)}>
          <Sparkles size={17} /><span>{saison.length} {saison.length === 1 ? 'Tipp' : 'Tipps'} für {monat}</span><ChevronRight size={17} className="chev" />
        </button>
      )}
      {saison.length > 0 && tipps && (
        <>
          <p className="sf-sec">Passend zum {monat}<button onClick={() => setTipps(false)}>Ausblenden</button></p>
          <div className="sf-card al-list">
            {saison.map(({ b, v }) => (
              <button key={v.id} className="al-row al-sugg" onClick={() => add({ id: uid(), bereich: b, title: v.title, due: v.datum(), alle: v.alle, vorlage: v.id, kosten: v.kosten })}>
                <span className="al-sugg-plus"><Plus size={16} /></span>
                <span className="al-row-txt"><b>{v.title}</b><small>{BEREICHE[b].label} · {wannText(v.datum())}{v.alle ? ` · ${alleText(v.alle)}` : ''}</small></span>
              </button>
            ))}
          </div>
        </>
      )}

      <p className="sf-sec">Bereiche{gefragt && !anpassen && <button onClick={() => setAnpassen(true)}>Anpassen</button>}</p>
      {voll.length > 0 && (
        <div className="sf-card al-list al-areas">
          {voll.map((k) => <Row key={k.id} icon={KARTEN_ICON[k.id]} title={k.label} sub={k.sub} ampel={k.ampel} onClick={() => navigate(k.to)} />)}
        </div>
      )}
      {leer.length > 0 && (
        <>
          {voll.length > 0 && <p className="al-weitere">Weitere Bereiche</p>}
          <div className="al-areas-leer">
            {leer.map((k) => {
              const Icon = KARTEN_ICON[k.id]
              return <button key={k.id} onClick={() => navigate(k.to)}><Icon size={16} /> {k.label}</button>
            })}
          </div>
        </>
      )}
      <p className="al-help center"><Sparkles size={14} /> Livo erinnert dich eine Woche vorher – wenn Erinnerungen eingeschaltet sind.</p>
    </Page>
  )
}

/** Beim ersten Öffnen: Welche Bereiche passen? */
function PasstZuDir({ aus, onDone }: { aus: Bereich[]; onDone: (aus: Bereich[]) => void }) {
  const [an, setAn] = useState<Set<Bereich>>(() => new Set(FRAG_BEREICHE.filter((b) => !aus.includes(b))))
  const toggle = (b: Bereich) => { const n = new Set(an); if (n.has(b)) n.delete(b); else n.add(b); setAn(n) }
  return (
    <section className="sf-card al-form al-fit">
      <h3>Was gehört zu deinem Alltag?</h3>
      <p className="al-help">Dann zeigt Livo nur, was zu dir passt. Gesundheit, Wohnung und Geld sind immer dabei.</p>
      <div className="al-chips">
        {FRAG_BEREICHE.map((b) => {
          const Icon = KARTEN_ICON[b]
          return <button key={b} type="button" role="checkbox" aria-checked={an.has(b)} className={an.has(b) ? 'on' : ''} onClick={() => toggle(b)}><Icon size={15} /> {b === 'auto' ? 'Ich habe ein Auto' : b === 'kinder' ? 'Ich habe Kinder' : b === 'haustier' ? 'Ich habe ein Haustier' : 'Ich bin angestellt'}</button>
        })}
      </div>
      <button className="btn" onClick={() => onDone(FRAG_BEREICHE.filter((b) => !an.has(b)))}>Fertig</button>
    </section>
  )
}

/** Satz eintippen – Livo erkennt Bereich, Datum und Wiederholung */
function SchnellEintrag({ onAdd }: { onAdd: (a: AlltagAufgabe) => void }) {
  const [text, setText] = useState('')
  const [bereich, setBereich] = useState<Bereich | null>(null)
  const v = verstehe(text)
  const b = bereich ?? v?.bereich
  const submit = () => {
    if (!v || !b) return
    const vorlage = VORLAGEN[b].find((x) => x.id === v.vorlage)
    onAdd({ id: uid(), bereich: b, title: v.title, due: v.due, alle: v.alle, vorlage: vorlage ? v.vorlage : undefined, kosten: vorlage?.kosten })
    setText(''); setBereich(null)
  }
  const labels = Object.fromEntries(Object.entries(BEREICHE).map(([k, x]) => [k, x.label])) as Record<Bereich, string>
  return (
    <form className="sf-card al-quickadd" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <div className="al-quickadd-row">
        <Sparkles size={18} />
        <input id="al-satz" value={text} onChange={(e) => { setText(e.target.value); setBereich(null) }} placeholder="z. B. „TÜV läuft im März ab“" enterKeyHint="done" autoComplete="off" />
      </div>
      {v && b && (
        <div className="al-quickadd-preview">
          <p><b>{v.title}</b><br /><small>{v.sicher ? formatDate(v.due, { day: 'numeric', month: 'long', year: 'numeric' }) : `${formatDate(v.due, { day: 'numeric', month: 'long', year: 'numeric' })} (anpassbar)`}{v.alle ? ` · ${alleText(v.alle)}` : ''}</small></p>
          <Chips label="Bereich" options={labels} value={b} onChange={setBereich} />
          <button type="submit" className="btn"><Plus size={17} /> Eintragen</button>
        </div>
      )}
    </form>
  )
}

function AufgabeForm({ start, frage, onSave, onCancel, onDelete }: { start: AlltagAufgabe; frage?: string; onSave: (a: AlltagAufgabe) => void; onCancel: () => void; onDelete?: () => void }) {
  const [a, setA] = useState(start)
  const [kosten, setKosten] = useState(centToInput(start.kosten))
  const [err, setErr] = useState('')
  const [mehr, setMehr] = useState(!!onDelete && !!(start.wer || start.kosten || start.foto || start.note))
  return (
    <form className="sf-card al-form" onSubmit={(e) => {
      e.preventDefault()
      if (!a.title.trim()) { setErr('Bitte kurz eintragen, worum es geht.'); return }
      if (!a.due) { setErr('Bitte ein Datum eintragen – ungefähr reicht.'); return }
      const k = parseEuro(kosten)
      if (kosten.trim() && k === undefined) { setErr('Bitte die Kosten als Zahl eingeben, z. B. 89,90'); return }
      onSave({ ...a, title: a.title.trim(), note: a.note?.trim() || undefined, wer: a.wer?.trim() || undefined, kosten: k })
    }}>
      <h3>{onDelete ? 'Bearbeiten' : start.vorlage ? start.title : 'Eigene Aufgabe'}</h3>
      {(!start.vorlage || onDelete) && <label className="field">Was steht an?<input id="al-titel" value={a.title} onChange={(e) => { setA({ ...a, title: e.target.value }); setErr('') }} placeholder="z. B. Kita-Gebühren prüfen" /></label>}
      {frage && <p className="al-help">{frage}</p>}
      <label className="field">{a.alle ? 'Nächstes Mal fällig' : 'Fällig am'}<input id="al-due" type="date" value={a.due} onChange={(e) => { setA({ ...a, due: e.target.value }); setErr('') }} /></label>
      <span className="field">Wiederholen</span>
      <Chips label="Wiederholen" options={WIEDERHOLEN} value={String(a.alle ?? 0)} onChange={(v) => setA({ ...a, alle: Number(v) || undefined, done: undefined })} />
      {!mehr && <button type="button" className="al-mehr" onClick={() => setMehr(true)}><Plus size={15} /> Mehr Details <small>Wer kümmert sich, Kosten, Foto, Notiz</small></button>}
      {mehr && (
        <>
      <div className="al-2">
        <label className="field"><span>Wer kümmert sich? <span className="opt">(optional)</span></span><input id="al-wer" value={a.wer ?? ''} onChange={(e) => setA({ ...a, wer: e.target.value })} placeholder="z. B. Phil" /></label>
        <label className="field"><span>Kosten pro Mal <span className="opt">(optional)</span></span><input id="al-kosten" inputMode="decimal" value={kosten} onChange={(e) => { setKosten(e.target.value); setErr('') }} placeholder="z. B. 155" /></label>
      </div>
      <label className={`al-photo${a.foto ? ' has' : ''}`}>
        {a.foto ? <img src={a.foto} alt="Foto zur Aufgabe" /> : <><Camera size={22} /><span>Foto <small>(optional, z. B. Bonusheft, TÜV-Bericht)</small></span></>}
        <input type="file" accept="image/*" hidden onChange={async (e) => {
          const f = e.target.files?.[0]
          if (!f) return
          try { setA({ ...a, foto: await shrink(f) }) } catch { setErr('Das Foto konnte nicht geladen werden.') }
        }} />
      </label>
      {a.foto && <button type="button" className="link-btn" onClick={() => setA({ ...a, foto: undefined })}>Foto entfernen</button>}
      <label className="field"><span>Notiz <span className="opt">(optional)</span></span><textarea rows={3} value={a.note ?? ''} onChange={(e) => setA({ ...a, note: e.target.value })} /></label>
        </>
      )}
      {err && <p className="form-error">{err}</p>}
      <FormButtons onCancel={onCancel} onDelete={onDelete} />
    </form>
  )
}

/** „So geht’s“ – erst zwei Zeilen, auf Wunsch alles */
function Anleitung({ text }: { text: string }) {
  const [ganz, setGanz] = useState(false)
  return (
    <div className={`al-how${ganz ? ' ganz' : ''}`}>
      <p><b>So geht’s:</b> {text}</p>
      {!ganz && <button onClick={() => setGanz(true)}>Mehr lesen</button>}
    </div>
  )
}

export function BereichScreen() {
  const { bereich } = useParams()
  const navigate = useNavigate()
  const [list, save] = useList<AlltagAufgabe>(AUFGABE_KEY)
  const [edit, setEdit] = useState<{ a: AlltagAufgabe; frage?: string } | null>(null)
  const [open, setOpen] = useState<string | null>(() => new URLSearchParams(location.search).get('a'))
  const [zeigeErledigt, setZeigeErledigt] = useState(false)
  const [bild, setBild] = useState<string | null>(null)
  const erledigen = useErledigen(list, save)
  const remove = useRemove(list, save, 'Aufgabe')
  if (!isBereich(bereich)) return <Navigate to="/alltag" replace />
  const b: Bereich = bereich
  const Icon = KARTEN_ICON[b]

  const mine = list.filter((a) => a.bereich === b)
  const offen = mine.filter((a) => !a.done).sort((x, y) => x.due.localeCompare(y.due))
  const erledigt = mine.filter((a) => a.done).sort((x, y) => y.done!.localeCompare(x.done!))
  const fehlt = VORLAGEN[b].filter((v) => !mine.some((a) => a.vorlage === v.id && !a.done))
  const kostenJahr = jahresKosten(list, b)
  const ausVorlage = (v: Vorlage) => setEdit({ a: { id: uid(), bereich: b, title: v.title, due: v.datum(), alle: v.alle, vorlage: v.id, kosten: v.kosten }, frage: v.frage })
  const anleitung = (a: AlltagAufgabe) => VORLAGEN[b].find((v) => v.id === a.vorlage)?.note
  const put = (a: AlltagAufgabe) => {
    const neu = !list.some((x) => x.id === a.id)
    if (!save(neu ? [...list, a] : list.map((x) => (x.id === a.id ? a : x)))) { showToast('Der Speicher ist voll – bitte ein Foto entfernen'); return }
    setEdit(null)
    showToast(neu ? 'Hinzugefügt – Livo erinnert dich rechtzeitig' : 'Gespeichert')
  }
  const fragKi = (a: AlltagAufgabe) => navigate(`/assistent?q=${encodeURIComponent(`Wie gehe ich vor bei: ${a.title}? Bitte Schritt für Schritt, mit Kosten und was ich brauche.`)}`)

  return (
    <Page title={BEREICHE[b].label} icon={<span className="sf-ico"><Icon size={20} /></span>}>
      {bild && <button className="al-lightbox" onClick={() => setBild(null)} aria-label="Foto schließen"><img src={bild} alt="" /></button>}
      {edit && <AufgabeForm key={edit.a.id} start={edit.a} frage={edit.frage} onSave={put} onCancel={() => setEdit(null)} onDelete={list.some((x) => x.id === edit.a.id) ? () => { remove(edit.a.id); setEdit(null) } : undefined} />}

      {!edit && (
        <>
          {kostenJahr > 0 && (
            <section className="sf-card al-sum">
              <small>{BEREICHE[b].label} kostet dich etwa</small>
              <b>{eur(Math.round(kostenJahr / 100) * 100)}<span> im Jahr</span></b>
              <p>Grob geschätzt aus den Kosten deiner wiederkehrenden Aufgaben. Unter „Ändern“ kannst du sie anpassen.</p>
            </section>
          )}
          {offen.length > 0 ? (
            <div className="sf-card al-list">
              {offen.map((a) => (
                <div key={a.id} className="al-item">
                  <AufgabeZeile a={a} open={open === a.id} onCheck={() => erledigen(a)} onOpen={() => setOpen(open === a.id ? null : a.id)} />
                  {open === a.id && (
                    <div className="al-more">
                      {anleitung(a) && <Anleitung text={anleitung(a)!} />}
                      {a.note && <p className="al-note">{a.note}</p>}
                      {(a.kosten || a.foto) && (
                        <div className="al-extra">
                          {a.foto && <button className="al-foto" onClick={() => setBild(a.foto!)} aria-label="Foto ansehen"><img src={a.foto} alt="" /></button>}
                          {a.kosten ? <span>Kosten: {eur(a.kosten)}{a.alle ? ` · ${alleText(a.alle)}` : ''}</span> : null}
                        </div>
                      )}
                      <div className="al-actions al-actions-sm">
                        <button className="sf-btn" onClick={() => erledigen(a)}><Check size={15} /> Erledigt</button>
                        <button className="sf-btn soft" onClick={() => fragKi(a)}><Sparkles size={15} /> KI fragen</button>
                        <button className="sf-btn soft" onClick={() => setEdit({ a })}>Ändern</button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <Empty icon={Icon} title={`${BEREICHE[b].label}: alles im Blick`} text="Tippe unten auf alles, woran Livo dich erinnern soll. Wiederkehrendes legt Livo nach dem Abhaken automatisch neu an." />
          )}

          {fehlt.length > 0 && (
            <>
              <p className="sf-sec">{offen.length ? 'Fehlt noch?' : 'Vorschläge'}</p>
              <div className="sf-card al-list">
                {fehlt.map((v) => (
                  <button key={v.id} className="al-row al-sugg" onClick={() => ausVorlage(v)}>
                    <span className="al-sugg-plus"><Plus size={16} /></span>
                    <span className="al-row-txt"><b>{v.title}</b><small>{alleText(v.alle) || 'einmalig'}</small></span>
                  </button>
                ))}
              </div>
            </>
          )}
          <button className="sf-btn soft al-add" onClick={() => setEdit({ a: { id: uid(), bereich: b, title: '', due: '' } })}><Plus size={18} /> Eigene Aufgabe</button>

          {b === 'geld' && (
            <div className="sf-card al-list">
              <Row icon={Receipt} title="Steuer-Belege" sub="Rechnungen fürs Finanzamt sammeln" ampel="ok" onClick={() => navigate('/steuer')} />
              <Row icon={ScrollText} title="Verträge" sub="Kosten und Kündigungsfristen" ampel="ok" onClick={() => navigate('/vertraege')} />
            </div>
          )}

          {erledigt.length > 0 && (
            <>
              <button className="al-toggle" onClick={() => setZeigeErledigt(!zeigeErledigt)}>{zeigeErledigt ? 'Erledigte ausblenden' : `Erledigt (${erledigt.length})`}</button>
              {zeigeErledigt && (
                <div className="sf-card al-list">
                  {erledigt.slice(0, 20).map((a) => (
                    <div key={a.id} className="al-item done-row">
                      <AufgabeZeile a={a} onCheck={() => save(list.map((x) => (x.id === a.id ? { ...x, done: undefined } : x)))} onOpen={() => save(list.map((x) => (x.id === a.id ? { ...x, done: undefined } : x)))} />
                      <button className="al-undo" onClick={() => remove(a.id)} aria-label="Löschen"><Trash2 size={16} /></button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </Page>
  )
}
