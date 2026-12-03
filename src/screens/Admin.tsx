import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, Loader2, Plus, RefreshCw } from 'lucide-react'
import { Page } from './Screens'
import { supabase } from '../data/cloud'
import { usePlan } from '../data/plan'
import { LIFE_EVENTS, type LifeEventType } from '../data/store'
import { EventIcon } from '../components/Icons'

interface Stats {
  users: number; users_7d: number; users_30d: number; active_7d: number
  projects: number; projects_by_type: Record<string, number>
  tasks: number; tasks_done: number; documents: number
  ai_today: number; ai_month: number; plans: { plus: number; familie: number }; shared_projects: number
}
interface Code { code: string; tier: 'plus' | 'familie'; days: number | null; max_uses: number | null; uses: number; active: boolean; note: string | null; created_at: string }

const ERR: Record<string, string> = {
  forbidden: 'Nur für Admins.', code_exists: 'Diesen Code gibt es schon.', code_too_short: 'Der Code braucht mindestens 6 Zeichen.',
}
const errText = (e: unknown) => {
  const m = (e as { message?: string })?.message ?? ''
  const k = Object.keys(ERR).find((x) => m.includes(x))
  if (k) return ERR[k]
  if (/admin_|PGRST202|does not exist/.test(m)) return 'Bitte zuerst das Datenbank-Update 6 ausführen.'
  return 'Das hat nicht geklappt. Bitte versuche es noch einmal.'
}
const randomCode = () => {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  const g = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => abc[b % abc.length]).join('')
  return `TEST-${g(4)}-${g(4)}`
}
const num = (n: number) => n.toLocaleString('de-DE')

export function AdminScreen() {
  const plan = usePlan()
  const [stats, setStats] = useState<Stats | null>(null)
  const [codes, setCodes] = useState<Code[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!supabase) return
    setBusy(true); setError('')
    const [s, c] = await Promise.all([supabase.rpc('admin_stats'), supabase.rpc('admin_codes')])
    setBusy(false)
    if (s.error || c.error) { setError(errText(s.error ?? c.error)); return }
    setStats(s.data as Stats); setCodes((c.data as Code[]) ?? [])
  }, [])
  useEffect(() => { if (plan.isAdmin) load() }, [plan.isAdmin, load])

  if (!plan.isAdmin) return <Page title="Admin"><p className="muted">Dieser Bereich ist nur für Admins.</p></Page>

  const byType = Object.entries(stats?.projects_by_type ?? {}) as [LifeEventType, number][]
  const maxType = Math.max(1, ...byType.map(([, n]) => n))

  return (
    <Page title="Admin" action={<button className="icon-btn head-action" onClick={load} aria-label="Aktualisieren">{busy ? <Loader2 size={20} className="spin" /> : <RefreshCw size={20} />}</button>}>
      {error && <p className="form-error">{error}</p>}

      <h2 className="section-title small">Nutzer</h2>
      <div className="adm-grid">
        <Tile label="Nutzer gesamt" value={stats?.users} />
        <Tile label="Neu (7 Tage)" value={stats?.users_7d} />
        <Tile label="Neu (30 Tage)" value={stats?.users_30d} />
        <Tile label="Aktiv (7 Tage)" value={stats?.active_7d} />
      </div>

      <h2 className="section-title small">Nutzung</h2>
      <div className="adm-grid">
        <Tile label="Lebensprojekte" value={stats?.projects} />
        <Tile label="Aufgaben erledigt" value={stats?.tasks_done} sub={stats ? `von ${num(stats.tasks)}` : undefined} />
        <Tile label="Briefe erklärt" value={stats?.documents} />
        <Tile label="Geteilte Projekte" value={stats?.shared_projects} />
        <Tile label="KI-Anfragen heute" value={stats?.ai_today} />
        <Tile label="KI-Anfragen Monat" value={stats?.ai_month} />
        <Tile label="Plus" value={stats?.plans.plus} />
        <Tile label="Familie" value={stats?.plans.familie} />
      </div>

      {byType.length > 0 && (
        <>
          <h2 className="section-title small">Projekte nach Lebensereignis</h2>
          <div className="card pad adm-bars">
            {byType.map(([t, n]) => (
              <div key={t} className="adm-bar">
                <span className="adm-bar-label">{LIFE_EVENTS[t] && <EventIcon type={t} size={14} />} {LIFE_EVENTS[t]?.label ?? t}</span>
                <span className="adm-bar-track"><span style={{ width: `${(n / maxType) * 100}%` }} /></span>
                <strong>{n}</strong>
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="section-title small">Freischalt-Codes</h2>
      <NewCode onCreated={load} />
      <div className="task-list">
        {codes.map((c) => <CodeRow key={c.code} c={c} onChange={load} />)}
        {codes.length === 0 && !busy && <p className="muted">Noch keine Codes.</p>}
      </div>
      <p className="privacy">Die Statistik zeigt nur Zahlen, keine persönlichen Daten der Nutzer.</p>
    </Page>
  )
}

function Tile({ label, value, sub }: { label: string; value?: number; sub?: string }) {
  return (
    <div className="card adm-tile">
      <strong>{value === undefined ? '–' : num(value)}</strong>
      <span>{label}</span>
      {sub && <small>{sub}</small>}
    </div>
  )
}

function CodeRow({ c, onChange }: { c: Code; onChange: () => void }) {
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const toggle = async () => {
    setBusy(true); await supabase!.rpc('admin_set_code_active', { p_code: c.code, p_active: !c.active }); setBusy(false); onChange()
  }
  const copy = async () => { try { await navigator.clipboard.writeText(c.code); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* egal */ } }
  const usedUp = c.max_uses !== null && c.uses >= c.max_uses
  return (
    <div className={`card adm-code${c.active ? '' : ' off'}`}>
      <div className="adm-code-main">
        <button className="adm-code-text" onClick={copy} aria-label={`${c.code} kopieren`}>{c.code} {copied ? <Check size={14} /> : <Copy size={14} />}</button>
        <span className="muted small">
          {c.tier === 'familie' ? 'Familie' : 'Plus'} · {c.days ? `${c.days} Tage` : 'unbegrenzt'} · {c.uses}{c.max_uses !== null ? ` von ${c.max_uses}` : ''} eingelöst
          {c.note ? ` · ${c.note}` : ''}
        </span>
      </div>
      <button className={`adm-pill${c.active && !usedUp ? ' on' : ''}`} onClick={toggle} disabled={busy}>
        {!c.active ? 'Aus' : usedUp ? 'Verbraucht' : 'Aktiv'}
      </button>
    </div>
  )
}

function NewCode({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState(randomCode)
  const [tier, setTier] = useState<'plus' | 'familie'>('plus')
  const [days, setDays] = useState('30')
  const [uses, setUses] = useState('20')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!open) return <button className="btn ghost block" onClick={() => setOpen(true)}><Plus size={18} /> Neuen Code anlegen</button>

  const save = async () => {
    setBusy(true); setError('')
    const toInt = (v: string) => (v.trim() ? Math.max(1, parseInt(v, 10) || 1) : null)
    const { error: err } = await supabase!.rpc('admin_create_code', { p_code: code, p_tier: tier, p_days: toInt(days), p_max_uses: toInt(uses), p_note: note })
    setBusy(false)
    if (err) { setError(errText(err)); return }
    setOpen(false); setCode(randomCode()); setNote(''); onCreated()
  }
  return (
    <form className="card pad adm-new" onSubmit={(e) => { e.preventDefault(); save() }}>
      <label className="field">Code<input id="adm-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoCapitalize="characters" /></label>
      <div className="seg">
        <button type="button" className={tier === 'plus' ? 'on' : ''} onClick={() => setTier('plus')}>Plus</button>
        <button type="button" className={tier === 'familie' ? 'on' : ''} onClick={() => setTier('familie')}>Familie</button>
      </div>
      <div className="two">
        <label className="field">Tage (leer = unbegrenzt)<input id="adm-days" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))} /></label>
        <label className="field">Max. Einlösungen<input id="adm-uses" inputMode="numeric" value={uses} onChange={(e) => setUses(e.target.value.replace(/\D/g, ''))} /></label>
      </div>
      <label className="field">Notiz (optional)<input id="adm-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="z. B. Testgruppe Dezember" /></label>
      {error && <p className="form-error">{error}</p>}
      <div className="rem-actions">
        <button type="button" className="btn ghost" onClick={() => setOpen(false)}>Abbrechen</button>
        <button className="btn" disabled={busy}>{busy ? <Loader2 size={18} className="spin" /> : 'Anlegen'}</button>
      </div>
    </form>
  )
}
