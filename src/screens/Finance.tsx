import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, ChevronRight, ExternalLink, Loader2, Pencil, Plus, Sparkles, Trash2, Wallet, X } from 'lucide-react'
import { Page } from './Screens'
import { CountUp } from '../components/motion'
import { usePlan } from '../data/plan'
import { ProjectArt } from './Home'
import { EXPENSE_CATEGORIES, LIFE_EVENTS, useStore, type BenefitStatus, type Expense, type ExpenseCategory, type Project } from '../data/store'
import { BENEFITS, euro, euroInput, parseEuro, projectExpenses, totals } from '../data/finance'
import { AiError, askAi, buildContext, type CostsResult } from '../data/ai'
import { formatDate, todayISO } from '../data/templates'

// ---------- Bausteine ----------

function BudgetBar({ paid, planned, budget }: { paid: number; planned: number; budget?: number }) {
  const max = Math.max(budget ?? 0, paid + planned, 1)
  return (
    <div className="budget-bar" role="img" aria-label={`Bezahlt ${euro(paid)}, geplant ${euro(planned)}${budget != null ? `, Budget ${euro(budget)}` : ''}`}>
      <span className="bb-paid" style={{ width: `${(paid / max) * 100}%` }} />
      <span className="bb-planned" style={{ width: `${(planned / max) * 100}%` }} />
      {budget != null && budget < max && <span className="bb-limit" style={{ left: `${(budget / max) * 100}%` }} />}
    </div>
  )
}

function Figures({ t }: { t: ReturnType<typeof totals> }) {
  return (
    <div className="figures">
      <div><span><span className="dot paid" />Bezahlt</span><strong>{euro(t.paid)}</strong></div>
      <div><span><span className="dot planned" />Geplant</span><strong>{euro(t.planned)}</strong></div>
      <div className={t.over ? 'over' : ''}><span><span className="dot free" />{t.free == null ? 'Gesamt' : t.over ? 'Über Budget' : 'Noch frei'}</span>
        <strong>{t.free == null ? euro(t.total) : euro(Math.abs(t.free))}</strong></div>
    </div>
  )
}

// ---------- Übersicht ----------

export function FinanceScreen() {
  const { projects, expenses } = useStore()
  const all = totals(expenses, projects.some((p) => p.budget != null) ? projects.reduce((a, p) => a + (p.budget ?? 0), 0) : undefined)

  return (
    <Page title="Finanzen">
      <div className="card pad fin-hero">
        <p className="muted">Alle Lebensprojekte</p>
        <p className="fin-big"><CountUp value={all.total} format={(n) => euro(Math.round(n))} /></p>
        <p className="muted">{all.budget != null ? `von ${euro(all.budget)} Budget verplant` : 'Kosten insgesamt (bezahlt + geplant)'}</p>
        <BudgetBar paid={all.paid} planned={all.planned} budget={all.budget} />
        <Figures t={all} />
      </div>

      <h2 className="section-title small">Deine Lebensprojekte</h2>
      {projects.length === 0 && <p className="muted">Lege zuerst ein Lebensprojekt an, dann kannst du hier Budget und Kosten planen.</p>}
      <div className="task-list">
        {projects.map((p) => {
          const t = totals(projectExpenses(expenses, p), p.budget)
          const benefits = BENEFITS[p.type]
          const open = benefits.filter((b) => !p.benefits?.[b.id]).length
          return (
            <Link key={p.id} to={`/finanzen/${p.id}`} className="card fin-project">
              <ProjectArt project={p} />
              <div className="project-body">
                <h3>{p.title}</h3>
                <p>{p.budget != null ? `${euro(t.total)} von ${euro(p.budget)}` : t.total ? `${euro(t.total)} Kosten` : 'Noch kein Budget'}</p>
                <BudgetBar paid={t.paid} planned={t.planned} budget={p.budget} />
                {open > 0 && <span className="fin-hint">💶 {open} Möglichkeit{open === 1 ? '' : 'en'}, Geld zu bekommen</span>}
              </div>
              <ChevronRight className="chev" />
            </Link>
          )
        })}
      </div>
    </Page>
  )
}

// ---------- Projekt-Finanzen ----------

export function ProjectFinanceScreen() {
  const { id } = useParams()
  const { projects, expenses, updateProject, updateExpense } = useStore()
  const p = projects.find((x) => x.id === id)
  const [sheet, setSheet] = useState<Expense | 'new' | null>(null)
  const [editBudget, setEditBudget] = useState(false)
  if (!p) return <Page title="Finanzen"><p className="muted">Dieses Projekt gibt es nicht mehr.</p></Page>

  const list = projectExpenses(expenses, p)
  const t = totals(list, p.budget)
  const planned = list.filter((e) => e.status === 'geplant').sort((a, b) => (a.date ?? '9').localeCompare(b.date ?? '9'))
  const paid = list.filter((e) => e.status === 'bezahlt').sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))
  const byCat = Object.entries(list.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.category]: (acc[e.category] ?? 0) + e.amount }), {}))
    .sort((a, b) => b[1] - a[1])
  const maxCat = byCat[0]?.[1] ?? 1

  return (
    <Page title={`Finanzen: ${p.title}`}>
      <div className="card pad fin-hero">
        <div className="fin-hero-top">
          <div>
            <p className="muted">{LIFE_EVENTS[p.type].emoji} Budget</p>
            {editBudget ? <BudgetForm project={p} onDone={() => setEditBudget(false)} /> : (
              <p className="fin-big">{p.budget != null ? <CountUp value={p.budget} format={(n) => euro(Math.round(n / 100) * 100)} /> : <button className="link-btn" onClick={() => setEditBudget(true)}>Budget festlegen</button>}</p>
            )}
          </div>
          {!editBudget && p.budget != null && <button className="icon-btn head-action" onClick={() => setEditBudget(true)} aria-label="Budget ändern"><Pencil size={18} /></button>}
        </div>
        <BudgetBar paid={t.paid} planned={t.planned} budget={p.budget} />
        <Figures t={t} />
        {t.over && <p className="form-error">Die geplanten Kosten liegen {euro(t.total - (p.budget ?? 0))} über deinem Budget.</p>}
      </div>

      <div className="fin-actions">
        <button className="btn" onClick={() => setSheet('new')}><Plus size={18} /> Ausgabe</button>
        <button className="btn ghost" onClick={() => document.getElementById('ki-kosten')?.scrollIntoView({ behavior: 'smooth' })}><Sparkles size={18} /> Mit KI schätzen</button>
      </div>

      {byCat.length > 0 && (
        <>
          <h2 className="section-title small">Nach Kategorie</h2>
          <div className="card pad cats">
            {byCat.map(([cat, sum]) => (
              <div key={cat} className="cat-row">
                <span className="cat-label">{EXPENSE_CATEGORIES[cat as ExpenseCategory]?.emoji} {EXPENSE_CATEGORIES[cat as ExpenseCategory]?.label ?? cat}</span>
                <span className="cat-bar"><span style={{ width: `${(sum / maxCat) * 100}%` }} /></span>
                <span className="cat-sum">{euro(sum)}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {list.length === 0 && (
        <button className="card add-card spacer" onClick={() => setSheet('new')}>
          <span className="task-icon tone-green"><Wallet size={22} /></span>
          <div className="task-body"><h4>Erste Ausgabe erfassen</h4><p>z. B. Umzugsfirma, Kaution, Möbel …</p></div>
        </button>
      )}

      {planned.length > 0 && <h2 className="section-title small">Geplant ({euro(t.planned)})</h2>}
      <div className="task-list">{planned.map((e) => <ExpenseRow key={e.id} e={e} onOpen={() => setSheet(e)} onToggle={() => updateExpense(e.id, { status: 'bezahlt', date: e.date ?? todayISO() })} />)}</div>
      {paid.length > 0 && <h2 className="section-title small">Bezahlt ({euro(t.paid)})</h2>}
      <div className="task-list">{paid.map((e) => <ExpenseRow key={e.id} e={e} onOpen={() => setSheet(e)} onToggle={() => updateExpense(e.id, { status: 'geplant' })} />)}</div>

      <CostEstimate project={p} />
      <Benefits project={p} onStatus={(bid, st) => {
        const next = { ...(p.benefits ?? {}) }
        if (st) next[bid] = st; else delete next[bid]
        updateProject(p.id, { benefits: next })
      }} />

      {sheet && <ExpenseSheet project={p} expense={sheet === 'new' ? undefined : sheet} onClose={() => setSheet(null)} />}
    </Page>
  )
}

function BudgetForm({ project, onDone }: { project: Project; onDone: () => void }) {
  const { updateProject } = useStore()
  const [value, setValue] = useState(euroInput(project.budget))
  const [error, setError] = useState('')
  return (
    <form className="budget-form" onSubmit={(e) => {
      e.preventDefault()
      if (!value.trim()) { updateProject(project.id, { budget: undefined }); onDone(); return }
      const cents = parseEuro(value)
      if (cents == null) { setError('Bitte gib einen Betrag ein, z. B. 3.000 oder 2500,50.'); return }
      updateProject(project.id, { budget: cents }); onDone()
    }}>
      <span className="euro-input"><input id="budget-input" inputMode="decimal" autoFocus value={value} onChange={(e) => { setValue(e.target.value); setError('') }} placeholder="z. B. 3.000" /><span>€</span></span>
      <button className="btn" type="submit"><Check size={18} /></button>
      <button className="btn ghost" type="button" onClick={onDone} aria-label="Abbrechen"><X size={18} /></button>
      {error && <p className="form-error">{error}</p>}
    </form>
  )
}

function ExpenseRow({ e, onOpen, onToggle }: { e: Expense; onOpen: () => void; onToggle: () => void }) {
  const paid = e.status === 'bezahlt'
  return (
    <div className={`card row expense${paid ? ' paid' : ''}`}>
      <button className={`check${paid ? ' on' : ''}`} onClick={onToggle} aria-label={paid ? 'Als geplant markieren' : 'Als bezahlt markieren'}>
        {paid && <Check size={16} strokeWidth={3} />}
      </button>
      <button className="row-main" onClick={onOpen}>
        <span className="exp-emoji">{EXPENSE_CATEGORIES[e.category]?.emoji}</span>
        <div className="task-body">
          <h4>{e.title}</h4>
          <p>{EXPENSE_CATEGORIES[e.category]?.label}{e.date ? ` · ${paid ? '' : 'bis '}${formatDate(e.date)}` : ''}</p>
        </div>
        <strong className="exp-amount">{euro(e.amount)}</strong>
      </button>
    </div>
  )
}

function ExpenseSheet({ project, expense, onClose }: { project: Project; expense?: Expense; onClose: () => void }) {
  const { addExpense, updateExpense, deleteExpense } = useStore()
  const [title, setTitle] = useState(expense?.title ?? '')
  const [amount, setAmount] = useState(euroInput(expense?.amount))
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? (project.type === 'umzug' ? 'umzug' : project.type === 'geburt' ? 'kind' : project.type === 'hochzeit' ? 'feier' : 'sonstiges'))
  const [status, setStatus] = useState<Expense['status']>(expense?.status ?? 'geplant')
  const [date, setDate] = useState(expense?.date ?? '')
  const [note, setNote] = useState(expense?.note ?? '')
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)

  const save = () => {
    const cents = parseEuro(amount)
    if (!title.trim()) { setError('Bitte gib an, wofür das Geld ist.'); return }
    if (cents == null) { setError('Bitte gib einen Betrag ein, z. B. 850 oder 1.234,50.'); return }
    const data = { projectId: project.id, title: title.trim(), amount: cents, category, status, date: date || undefined, note: note.trim() || undefined }
    if (expense) updateExpense(expense.id, data); else addExpense(data)
    onClose()
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); save() }}>
        <div className="sheet-head">
          <h3>{expense ? 'Ausgabe bearbeiten' : 'Neue Ausgabe'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen"><X /></button>
        </div>
        <div className="seg">
          <button type="button" className={status === 'geplant' ? 'on' : ''} onClick={() => setStatus('geplant')}>Geplant</button>
          <button type="button" className={status === 'bezahlt' ? 'on' : ''} onClick={() => setStatus('bezahlt')}>Bezahlt</button>
        </div>
        <label>Wofür?
          <input id="exp-title" autoFocus={!expense} value={title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="z. B. Umzugsfirma" />
        </label>
        <div className="two">
          <label>Betrag
            <span className="euro-input"><input id="exp-amount" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setError('') }} placeholder="0" /><span>€</span></span>
          </label>
          <label>{status === 'bezahlt' ? 'Bezahlt am' : 'Fällig am'}
            <input id="exp-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <label>Kategorie
          <select id="exp-category" value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)}>
            {Object.entries(EXPENSE_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}
          </select>
        </label>
        <label>Notiz
          <textarea id="exp-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Angebot, Rechnungsnummer …" />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn block" type="submit">{expense ? 'Änderungen speichern' : 'Ausgabe speichern'}</button>
        {expense && (!confirm
          ? <button type="button" className="btn-danger-link" onClick={() => setConfirm(true)}><Trash2 size={18} /> Ausgabe löschen</button>
          : <div className="confirm"><p>„{expense.title}“ wirklich löschen?</p><div className="confirm-row">
              <button type="button" className="btn ghost" onClick={() => setConfirm(false)}>Abbrechen</button>
              <button type="button" className="btn danger" onClick={() => { deleteExpense(expense.id); onClose() }}>Löschen</button>
            </div></div>)}
      </form>
    </div>
  )
}

// ---------- KI-Kostenschätzung ----------

function CostEstimate({ project }: { project: Project }) {
  const plan = usePlan()
  const { profile, projects, tasks, expenses, addExpenses } = useStore()
  const [situation, setSituation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AiError | null>(null)
  const [result, setResult] = useState<CostsResult | null>(null)
  const [picked, setPicked] = useState<boolean[]>([])
  const [added, setAdded] = useState(0)

  const run = async () => {
    if (!plan.require('kosten')) return
    setBusy(true); setError(null); setResult(null); setAdded(0)
    try {
      const text = await askAi({
        action: 'costs', context: buildContext(profile, projects, tasks), projectId: project.id, situation,
        existing: projectExpenses(expenses, project).map((e) => e.title),
      })
      const r = JSON.parse(text) as CostsResult
      setResult(r); setPicked(r.items.map(() => true))
    } catch (e) {
      setError(e instanceof AiError ? e : new AiError('Die Antwort der KI konnte nicht gelesen werden. Bitte nochmal versuchen.'))
    } finally { setBusy(false) }
  }

  const take = () => {
    if (!result) return
    const list = result.items.filter((_, i) => picked[i]).map((it) => ({
      projectId: project.id, title: it.title, amount: Math.max(0, Math.round(it.amount_eur)) * 100, category: it.category,
      status: 'geplant' as const, note: it.note ? `KI-Schätzung: ${it.note}` : 'KI-Schätzung',
    }))
    addExpenses(list); setAdded(list.length); setResult(null)
  }
  const sum = result ? result.items.reduce((a, it, i) => a + (picked[i] ? it.amount_eur * 100 : 0), 0) : 0

  return (
    <section id="ki-kosten" className="card pad ki-costs">
      <h3><Sparkles size={18} /> Kosten mit KI schätzen</h3>
      <p className="muted">Beschreibe kurz deine Situation. Livo schätzt typische Kosten, die du als „geplant“ übernehmen kannst.</p>
      <label className="field">Deine Situation
        <textarea id="costs-situation" rows={3} value={situation} onChange={(e) => setSituation(e.target.value)}
          placeholder={project.type === 'umzug' ? 'z. B. 3-Zimmer-Wohnung, 2. Stock ohne Aufzug, 40 km, Umzugsfirma gewünscht' : 'Beschreibe kurz deine Situation'} />
      </label>
      <button className="btn block" onClick={run} disabled={busy}>
        {busy ? <><Loader2 size={18} className="spin" /> Livo rechnet …</> : <><Sparkles size={18} /> {result ? 'Neu schätzen' : 'Kosten schätzen'}</>}
      </button>
      {error && <p className="form-error">{error.notConfigured ? 'Die KI ist noch nicht eingerichtet.' : error.message}</p>}
      {added > 0 && <p className="saved-note"><Check size={16} /> {added} geschätzte Kosten als „geplant“ übernommen.</p>}
      {result && (
        <>
          {result.hinweis && <p className="hint-inline">💡 {result.hinweis}</p>}
          <div className="task-list">
            {result.items.map((it, i) => (
              <label key={i} className={`card row pick${picked[i] ? '' : ' off'}`}>
                <input type="checkbox" checked={picked[i]} onChange={(e) => setPicked(picked.map((x, j) => (j === i ? e.target.checked : x)))} />
                <div className="task-body">
                  <h4>{EXPENSE_CATEGORIES[it.category]?.emoji} {it.title}</h4>
                  {it.note && <p className="note">{it.note}</p>}
                </div>
                <strong className="exp-amount">{euro(it.amount_eur * 100)}</strong>
              </label>
            ))}
          </div>
          <button className="btn block" onClick={take} disabled={!picked.some(Boolean)}><Check size={18} /> {euro(sum)} als geplant übernehmen</button>
          <p className="privacy">Schätzung ohne Gewähr. Hol dir für große Posten echte Angebote.</p>
        </>
      )}
    </section>
  )
}

// ---------- Geld, das dir zusteht ----------

const STATUS_LABEL: Record<BenefitStatus, string> = { beantragt: 'Beantragt', erhalten: 'Erhalten ✓', 'nicht-relevant': 'Trifft nicht zu' }

function Benefits({ project, onStatus }: { project: Project; onStatus: (id: string, s: BenefitStatus | null) => void }) {
  const { tasks, addTask } = useStore()
  const list = BENEFITS[project.type]
  const [open, setOpen] = useState<string | null>(null)
  if (!list.length) return null
  return (
    <section className="benefits">
      <h2 className="section-title small">Geld, das dir zustehen kann</h2>
      <div className="task-list">
        {list.map((b) => {
          const st = project.benefits?.[b.id]
          const hasTask = tasks.some((t) => t.title === b.task.title && t.projectId === project.id)
          const expanded = open === b.id
          return (
            <div key={b.id} className={`card benefit${st === 'nicht-relevant' ? ' muted-card' : ''}`}>
              <button className="benefit-head" onClick={() => setOpen(expanded ? null : b.id)} aria-expanded={expanded}>
                <span className="benefit-icon">{st === 'erhalten' ? '✅' : st === 'beantragt' ? '⏳' : '💶'}</span>
                <div className="task-body"><h4>{b.title}</h4><p>{st ? STATUS_LABEL[st] : b.value}</p></div>
                <ChevronRight className={`chev${expanded ? ' rot' : ''}`} size={20} />
              </button>
              {expanded && (
                <div className="benefit-body">
                  <p><strong>Was:</strong> {b.value}</p>
                  <p><strong>So geht's:</strong> {b.how}</p>
                  {b.link && <a className="link-btn ext" href={b.link.url} target="_blank" rel="noreferrer">{b.link.label} <ExternalLink size={14} /></a>}
                  <div className="benefit-status">
                    {(['beantragt', 'erhalten', 'nicht-relevant'] as BenefitStatus[]).map((s) => (
                      <button key={s} className={`chip${st === s ? ' on' : ''}`} onClick={() => onStatus(b.id, st === s ? null : s)}>{STATUS_LABEL[s]}</button>
                    ))}
                  </div>
                  {hasTask ? <p className="saved-note"><Check size={16} /> Steht in deinen Aufgaben</p> : (
                    <button className="btn ghost block" onClick={() => addTask({ projectId: project.id, title: b.task.title, kind: b.task.kind, note: b.task.note ?? b.how, status: 'offen' })}>
                      <Plus size={18} /> Als Aufgabe anlegen
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <p className="privacy">Allgemeine Hinweise ohne Gewähr. Beträge und Regeln können sich ändern, im Zweifel bei der zuständigen Stelle oder einer Beratung nachfragen.</p>
    </section>
  )
}

/** Kleine Finanz-Karte für die Projektseite */
export function ProjectFinanceCard({ project }: { project: Project }) {
  const { expenses } = useStore()
  const t = totals(projectExpenses(expenses, project), project.budget)
  const open = BENEFITS[project.type].filter((b) => !project.benefits?.[b.id]).length
  return (
    <Link to={`/finanzen/${project.id}`} className="card fin-mini">
      <span className="task-icon tone-blue"><Wallet size={22} /></span>
      <div className="task-body">
        <h4>Finanzen</h4>
        <p>{project.budget != null ? `${euro(t.total)} von ${euro(project.budget)} verplant` : t.total ? `${euro(t.total)} Kosten erfasst` : 'Budget & Kosten planen'}{open ? ` · ${open} Zuschuss-Tipps` : ''}</p>
      </div>
      <ChevronRight className="chev" size={20} />
    </Link>
  )
}
