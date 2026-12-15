import { AUFGABE_KEY, BEREICHE, bereichFuer, loadList, saveList, type AlltagAufgabe, type Bereich } from '../data/alltag'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Hand, MapPin, Languages, Volume2, Square, AlertTriangle, Camera, Check, ChevronRight, FileText, Loader2, RotateCcw, Send, Sparkles, Trash2 } from 'lucide-react'
import { Page } from './Screens'
import { takePendingDocs } from '../data/pendingDocs'
import { EmptyArt } from '../components/EmptyState'
import { KIND_LABEL, useStore, type SavedDocument } from '../data/store'
import { AiError, askAi, buildContext, prepareFile, type DocumentResult, type PlanResult } from '../data/ai'
import { addDays, dueText, formatDate, todayISO } from '../data/templates'
import { FREE, usePlan } from '../data/plan'
import { SPRACHEN, gespeicherteUebersetzung, kannVorlesen, loadSprache, saveSprache, uebersetzen, vorlesen, vorlesenStopp, type Sprache, type UebersetzterBrief } from '../data/sprache'

// ---------- kleine Bausteine ----------

/** Sehr einfache Darstellung von **fett** und „- “-Listen, ohne HTML einzuschleusen. */
function RichText({ text }: { text: string }) {
  const inline = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>)
  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (list.length) blocks.push(<ul key={blocks.length}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>)
    list = []
  }
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (/^[-•*]\s+/.test(line)) { list.push(line.replace(/^[-•*]\s+/, '')); continue }
    flush()
    if (line) blocks.push(<p key={blocks.length}>{inline(line.replace(/^#+\s*/, ''))}</p>)
  }
  flush()
  return <div className="rich">{blocks}</div>
}

function NotConfigured() {
  return (
    <div className="card ai-setup">
      <span className="task-icon tone-orange"><Sparkles size={24} /></span>
      <div>
        <h3>Die KI wird gerade eingerichtet</h3>
        <p className="muted">Der KI-Server ist für diese Version noch nicht verbunden. Sobald er läuft, funktioniert diese Funktion automatisch.</p>
      </div>
    </div>
  )
}

function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card error-box">
      <AlertTriangle size={20} />
      <p>{message}</p>
      {onRetry && <button className="link-btn" onClick={onRetry}><RotateCcw size={16} /> Nochmal</button>}
    </div>
  )
}

function Thinking({ label }: { label: string }) {
  return <div className="thinking"><Loader2 size={18} className="spin" /> {label}</div>
}

const PRIVACY = 'Deine Frage und die nötigen Angaben (z. B. Projekte und Aufgaben) werden zur Beantwortung an unseren KI-Anbieter Anthropic übermittelt.'

// ---------- 4. KI-Assistent ----------

interface Msg { role: 'user' | 'assistant'; text: string }
const CHAT_KEY = 'livo-chat-v1'
const loadChat = (): Msg[] => { try { return JSON.parse(localStorage.getItem(CHAT_KEY) ?? '[]') } catch { return [] } }

export function AssistantScreen() {
  const plan = usePlan()
  const { profile, projects, tasks } = useStore()
  const [params] = useSearchParams()
  const [msgs, setMsgs] = useState<Msg[]>(loadChat)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AiError | null>(null)
  const asked = useRef(false)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => { try { localStorage.setItem(CHAT_KEY, JSON.stringify(msgs.slice(-40))) } catch { /* egal */ } }, [msgs])
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs, busy])

  const send = async (q: string, history = msgs) => {
    const text = q.trim()
    if (!text || busy) return
    if (!plan.useKi()) return
    const next: Msg[] = [...history, { role: 'user', text }]
    setMsgs(next); setInput(''); setError(null); setBusy(true)
    try {
      await askAi(
        { action: 'chat', context: buildContext(profile, projects, tasks), messages: next },
        (full) => setMsgs([...next, { role: 'assistant', text: full }]),
      )
    } catch (e) {
      setError(e instanceof AiError ? e : new AiError('Etwas ist schiefgelaufen.'))
      setMsgs(next)
    } finally { setBusy(false) }
  }

  const retry = () => {
    const lastUser = [...msgs].reverse().find((m) => m.role === 'user')
    if (!lastUser) return
    const idx = msgs.lastIndexOf(lastUser)
    send(lastUser.text, msgs.slice(0, idx))
  }

  useEffect(() => {
    const q = params.get('q')
    if (q && !asked.current) { asked.current = true; send(q) }
  })

  const firstName = profile?.name.split(' ')[0] ?? ''
  const suggestions = [
    projects[0] ? `Was muss ich für ‚${projects[0].title}‘ als Nächstes tun?` : 'Wobei kannst du mir helfen?',
    'Welche Unterlagen brauche ich für die Ummeldung?',
    'Welche Fristen sollte ich auf keinen Fall verpassen?',
  ]
  const lastIsStreaming = busy && msgs[msgs.length - 1]?.role === 'assistant'

  return (
    <Page tab title="KI-Assistent" action={msgs.length > 0 ? (
      <button className="icon-btn head-action" onClick={() => { setMsgs([]); setError(null) }} aria-label="Neuer Chat"><RotateCcw size={18} /></button>
    ) : undefined}>
      <div className="chat">
        <div className="bubble assistant">
          <Sparkles size={16} className="bubble-icon" />
          Hallo {firstName}! Ich kenne deine Projekte und Aufgaben und helfe dir bei Fristen, Behördengängen und Unterlagen. Was möchtest du wissen?
        </div>
        {msgs.length === 0 && (
          <div className="suggestions">
            {suggestions.map((s) => <button key={s} className="suggestion" onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`bubble ${m.role}`}>
            {m.role === 'assistant' ? <RichText text={m.text} /> : m.text}
          </div>
        ))}
        {busy && !lastIsStreaming && <Thinking label="Livoja denkt nach …" />}
        {error && (error.notConfigured ? <NotConfigured /> : <ErrorBox message={error.message} onRetry={retry} />)}
        {msgs.length === 0 && <p className="privacy">{PRIVACY}</p>}
        <div ref={end} />
      </div>
      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(input) }}>
        <input id="chat-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Frag mich etwas …" enterKeyHint="send" />
        <button type="submit" aria-label="Senden" disabled={busy || !input.trim()}><Send size={20} /></button>
      </form>
    </Page>
  )
}

// ---------- 5. KI-Aufgabenliste für ein Projekt ----------

const SITUATION_HINT: Record<string, string> = {
  umzug: 'z. B. Umzug von Köln nach Stuttgart, Mietwohnung, mit Kind (5) und Auto, Arbeitgeber bleibt gleich',
  geburt: 'z. B. erstes Kind, verheiratet, beide angestellt, möchten beide Elternzeit nehmen',
  hochzeit: 'z. B. standesamtliche Trauung in Hamburg, ich möchte den Namen meines Partners annehmen',
  jobwechsel: 'z. B. Wechsel von Angestellter zu neuer Firma, 3 Monate Kündigungsfrist, Dienstwagen abgeben',
  trennung: 'z. B. nicht verheiratet, gemeinsame Mietwohnung, ein Kind (3), ich ziehe aus',
  sonstiges: 'Beschreibe kurz deine Situation',
}

export function AiPlanScreen() {
  const plan = usePlan()
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile, projects, tasks, addTasks } = useStore()
  const project = projects.find((p) => p.id === id)
  const [situation, setSituation] = useState('')
  const [busy, setBusy] = useState(false)
  const [found, setFound] = useState(0)
  const [error, setError] = useState<AiError | null>(null)
  const [result, setResult] = useState<PlanResult | null>(null)
  const [picked, setPicked] = useState<boolean[]>([])

  if (!project) return <Page title="KI-Aufgaben"><p className="muted">Projekt nicht gefunden.</p></Page>

  const run = async () => {
    if (!plan.require('ki-plan')) return
    setBusy(true); setError(null); setResult(null); setFound(0)
    try {
      const text = await askAi(
        { action: 'plan', context: buildContext(profile, projects, tasks), projectId: project.id, situation },
        (full) => setFound((full.match(/"title"/g) ?? []).length),
      )
      const plan = JSON.parse(text) as PlanResult
      setResult(plan)
      setPicked(plan.tasks.map(() => true))
    } catch (e) {
      setError(e instanceof AiError ? e : new AiError('Die Antwort der KI konnte nicht gelesen werden. Bitte nochmal versuchen.'))
    } finally { setBusy(false) }
  }

  const take = () => {
    if (!result) return
    addTasks(result.tasks.filter((_, i) => picked[i]).map((t) => ({
      projectId: project.id, title: t.title, note: t.note || undefined, kind: t.kind, due: t.due ?? undefined, status: 'offen' as const,
    })))
    navigate(`/projekt/${project.id}`, { replace: true })
  }
  const count = picked.filter(Boolean).length

  return (
    <Page title="KI-Aufgaben">
      <div className="card pad">
        <p className="muted">{project.title}{project.date ? ` · ${formatDate(project.date, { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}</p>
        <label className="field">Beschreibe deine Situation
          <textarea id="plan-situation" rows={4} value={situation} onChange={(e) => setSituation(e.target.value)} placeholder={SITUATION_HINT[project.type]} />
        </label>
        <p className="privacy">Je genauer du beschreibst, desto besser passt die Liste. Vorhandene Aufgaben werden nicht doppelt vorgeschlagen.</p>
        <button className="btn block" onClick={run} disabled={busy}>
          {busy ? <><Loader2 size={18} className="spin" /> {found ? `${found} Aufgaben gefunden …` : 'Livoja plant …'}</> : <><Sparkles size={18} /> {result ? 'Neu erstellen' : 'Aufgaben erstellen'}</>}
        </button>
      </div>

      {error && (error.notConfigured ? <NotConfigured /> : <ErrorBox message={error.message} onRetry={run} />)}

      {result && (
        <>
          {result.hinweis && <div className="card hint-box"><Sparkles size={18} /><p>{result.hinweis}</p></div>}
          <h2 className="section-title small">Vorschläge ({result.tasks.length})</h2>
          <div className="task-list">
            {result.tasks.map((t, i) => (
              <label key={i} className={`card row pick${picked[i] ? '' : ' off'}`}>
                <input type="checkbox" checked={picked[i]} onChange={(e) => setPicked(picked.map((p, j) => (j === i ? e.target.checked : p)))} />
                <div className="task-body">
                  <h4>{t.title}</h4>
                  <p>{dueText(t.due ?? undefined)} · {KIND_LABEL[t.kind]}</p>
                  {t.note && <p className="note">{t.note}</p>}
                </div>
              </label>
            ))}
          </div>
          <div className="sticky-cta">
            <button className="btn block big" onClick={take} disabled={!count}><Check size={20} /> {count} Aufgabe{count === 1 ? '' : 'n'} übernehmen</button>
          </div>
        </>
      )}
    </Page>
  )
}

// ---------- 6. Dokumente verstehen ----------

const URGENCY: Record<SavedDocument['dringlichkeit'], { label: string; cls: string }> = {
  hoch: { label: 'Dringend', cls: 'pill-ueberfaellig' },
  mittel: { label: 'Bald erledigen', cls: 'pill-offen' },
  niedrig: { label: 'Zur Info', cls: 'pill-erledigt' },
}

export function DocumentsScreen() {
  const plan = usePlan()
  const { documents, profile, projects, tasks, addDocument } = useStore()
  const navigate = useNavigate()
  const fileInput = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<Awaited<ReturnType<typeof prepareFile>>[]>([])
  const [hint, setHint] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AiError | null>(null)

  const pick = async (list: FileList | File[] | null) => {
    if (!list?.length) return []
    setError(null)
    let prepared: Awaited<ReturnType<typeof prepareFile>>[] = []
    try {
      prepared = await Promise.all([...list].slice(0, 5 - files.length).map(prepareFile))
      setFiles((f) => [...f, ...prepared])
    } catch (e) { setError(e instanceof AiError ? e : new AiError('Die Datei konnte nicht gelesen werden.')) }
    if (fileInput.current) fileInput.current.value = ''
    return prepared
  }

  // Über „+ → Aus einem Brief erstellen“ gekommen: sofort auswerten
  useEffect(() => {
    const pendingFiles = takePendingDocs()
    if (pendingFiles.length) pick(pendingFiles).then((p) => { if (p.length) analyse(p) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const analyse = async (list = files) => {
    if (!list.length) return
    const thisMonth = new Date().toISOString().slice(0, 7)
    if (documents.filter((d) => d.createdAt?.startsWith(thisMonth)).length >= FREE.documents && !plan.require('brief')) return
    setBusy(true); setError(null)
    try {
      const text = await askAi({
        action: 'document', context: buildContext(profile, projects, tasks),
        files: list.map(({ mediaType, data }) => ({ mediaType, data })), hint: hint.trim() || undefined,
      })
      const r = JSON.parse(text) as DocumentResult
      const doc = addDocument({ ...r, fileName: list.map((f) => f.name).join(', '), thumb: list.find((f) => f.thumb)?.thumb })
      setFiles([]); setHint('')
      navigate(`/dokumente/${doc.id}`)
    } catch (e) {
      setError(e instanceof AiError ? e : new AiError('Die Antwort der KI konnte nicht gelesen werden. Bitte nochmal versuchen.'))
    } finally { setBusy(false) }
  }

  return (
    <Page title="Dokumente">
      <div className="card pad doc-upload">
        {documents.length === 0 && files.length === 0 && <EmptyArt name="brief" size={120} />}
        <h3>Brief oder Vertrag verstehen</h3>
        <p className="muted">Fotografiere ein Schreiben oder lade eine PDF hoch. Livoja erklärt es in einfacher Sprache und findet alle Fristen.</p>
        <input ref={fileInput} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => pick(e.target.files)} />
        {files.length > 0 && (
          <div className="file-chips">
            {files.map((f, i) => (
              <div key={i} className="file-chip">
                {f.thumb ? <img src={f.thumb} alt="" /> : <FileText size={22} />}
                <span>{f.mediaType === 'application/pdf' ? f.name : `Seite ${i + 1}`}</span>
                <button onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label="Entfernen"><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
        )}
        {files.length < 5 && (
          <button className={`btn block ${files.length ? 'ghost' : ''}`} onClick={() => fileInput.current?.click()} disabled={busy}>
            <Camera size={18} /> {files.length ? 'Weitere Seite hinzufügen' : 'Foto aufnehmen oder Datei wählen'}
          </button>
        )}
        {files.length > 0 && (
          <>
            <label className="field">Deine Frage dazu <span className="opt">(optional)</span>
              <input id="doc-hint" value={hint} onChange={(e) => setHint(e.target.value)} placeholder="z. B. Muss ich darauf antworten?" />
            </label>
            <button className="btn block big" onClick={() => analyse()} disabled={busy}>
              {busy ? <><Loader2 size={18} className="spin" /> Livoja liest das Schreiben …</> : <><Sparkles size={18} /> Erklären lassen</>}
            </button>
          </>
        )}
        <p className="privacy">Das Schreiben wird zur Auswertung an unseren KI-Anbieter Anthropic übermittelt. In Livoja gespeichert werden nur die Erklärung und ein kleines Vorschaubild.</p>
      </div>

      {error && (error.notConfigured ? <NotConfigured /> : <ErrorBox message={error.message} onRetry={files.length ? () => analyse() : undefined} />)}

      {documents.length > 0 && <h2 className="section-title small">Deine Dokumente ({documents.length})</h2>}
      <div className="task-list">
        {documents.map((d) => (
          <button key={d.id} className="card task-card" onClick={() => navigate(`/dokumente/${d.id}`)}>
            {d.thumb ? <img className="doc-thumb" src={d.thumb} alt="" /> : <span className="task-icon tone-blue"><FileText size={24} /></span>}
            <div className="task-body">
              <h4>{d.titel}</h4>
              <p>{d.absender || 'Unbekannter Absender'} · {formatDate(d.createdAt.slice(0, 10), { day: 'numeric', month: 'short' })}</p>
            </div>
            <span className={`pill ${URGENCY[d.dringlichkeit].cls}`}>{URGENCY[d.dringlichkeit].label}</span>
            <ChevronRight className="chev" size={20} />
          </button>
        ))}
      </div>
    </Page>
  )
}

export function DocumentDetailScreen() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { documents, projects, tasks, addTasks, deleteDocument } = useStore()
  const doc = documents.find((d) => d.id === id)
  // Passendes Lebensprojekt vorauswählen (von der KI erkannt), sonst das erste
  // Alltägliches (Nebenkosten, Kfz-Steuer, Kita …) landet in „Mein Alltag“, sonst im passenden Lebensprojekt
  const alltagBereich = doc ? bereichFuer([doc.titel, doc.absender, doc.zusammenfassung, ...doc.fristen.map((f) => f.titel)].join(' ')) : undefined
  const passendesProjekt = projects.find((p) => p.type === doc?.lebensbereich && !p.ownerId)?.id ?? projects.find((p) => p.type === doc?.lebensbereich)?.id
  const [projectId, setProjectId] = useState(() => passendesProjekt ?? (alltagBereich ? `alltag:${alltagBereich}` : projects[0]?.id ?? ''))
  const [picked, setPicked] = useState<boolean[]>(() => (doc?.fristen ?? []).map(() => true))
  const [added, setAdded] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  // Briefe in deiner Sprache
  const [sprache, setSprache] = useState<Sprache>(() => loadSprache())
  const [uebersetzt, setUebersetzt] = useState<UebersetzterBrief | null>(() => (doc && sprache !== 'de' ? gespeicherteUebersetzung(doc.id, sprache) : null))
  const [uebLaedt, setUebLaedt] = useState(false)
  const [uebFehler, setUebFehler] = useState('')
  const [liest, setLiest] = useState(false)
  useEffect(() => () => vorlesenStopp(), [])
  useEffect(() => {
    if (!doc || sprache === 'de') { setUebersetzt(null); setUebFehler(''); return }
    const fertig = gespeicherteUebersetzung(doc.id, sprache)
    if (fertig) { setUebersetzt(fertig); return }
    let aktiv = true
    setUebLaedt(true); setUebFehler(''); setUebersetzt(null)
    uebersetzen(doc.id, sprache, doc)
      .then((u) => { if (aktiv) setUebersetzt(u) })
      .catch((e) => { if (aktiv) setUebFehler(e instanceof AiError ? e.message : 'Die Übersetzung hat nicht geklappt. Bitte versuche es noch einmal.') })
      .finally(() => { if (aktiv) setUebLaedt(false) })
    return () => { aktiv = false }
  }, [doc?.id, sprache]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!doc) return <Page title="Dokument"><p className="muted">Dieses Dokument gibt es nicht mehr.</p></Page>

  // Frist schon als Aufgabe vorhanden? (gleicher Titel)
  const exists = (titel: string) => tasks.some((t) => t.title === titel) || loadList<AlltagAufgabe>(AUFGABE_KEY).some((a) => a.title === titel && !a.done)
  const choosable = doc.fristen.map((f) => !exists(f.titel))
  const count = picked.filter((p, i) => p && choosable[i]).length

  const take = () => {
    if (projectId.startsWith('alltag:')) {
      const bereich = projectId.slice(7) as Bereich
      const neu: AlltagAufgabe[] = doc.fristen.filter((_, i) => picked[i] && choosable[i]).map((f) => ({
        id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), bereich, title: f.titel,
        note: [f.beschreibung, `Aus dem Brief: ${doc.titel}`].filter(Boolean).join(' – '), due: f.datum ?? addDays(todayISO(), 14),
      }))
      saveList(AUFGABE_KEY, [...loadList<AlltagAufgabe>(AUFGABE_KEY), ...neu])
      setAdded(true)
      return
    }
    addTasks(doc.fristen.filter((_, i) => picked[i] && choosable[i]).map((f) => ({
      projectId, title: f.titel, note: [f.beschreibung, `Aus: ${doc.titel}`].filter(Boolean).join(' – '),
      due: f.datum ?? undefined, kind: 'dokument' as const, status: 'offen' as const,
    })))
    setAdded(true)
  }

  // Angezeigte Texte: übersetzt, wenn eine andere Sprache gewählt ist
  const t = uebersetzt ?? doc
  const rtl = sprache === 'ar' && !!uebersetzt
  const fristText = (i: number) => uebersetzt?.fristen[i] ?? doc.fristen[i]
  const waehleSprache = (s: Sprache) => { vorlesenStopp(); setLiest(false); setSprache(s); saveSprache(s) }
  const lies = () => {
    if (liest) { vorlesenStopp(); setLiest(false); return }
    const teile = [t.titel, t.zusammenfassung, ...t.naechsteSchritte]
    setLiest(true)
    vorlesen(teile.join('. \n'), uebersetzt ? sprache : 'de', () => setLiest(false))
  }

  return (
    <Page title={doc.titel}>
      <div className="doc-sprache">
        <div className="doc-sprache-kopf"><Languages size={16} /> In deiner Sprache</div>
        <div className="doc-sprache-chips" role="radiogroup" aria-label="Sprache">
          {SPRACHEN.map((x) => (
            <button key={x.id} role="radio" aria-checked={sprache === x.id} className={`chip${sprache === x.id ? ' on' : ''}`} lang={x.id} onClick={() => waehleSprache(x.id)}>{x.label}</button>
          ))}
        </div>
        {uebLaedt && <p className="doc-sprache-info"><Loader2 size={15} className="spin" /> Wird übersetzt …</p>}
        {uebFehler && <p className="doc-sprache-info warn"><AlertTriangle size={15} /> {uebFehler}</p>}
      </div>

      <div className="card pad" dir={rtl ? 'rtl' : undefined} lang={uebersetzt ? sprache : 'de'}>
        <div className="doc-head">
          {doc.thumb && <img className="doc-thumb big" src={doc.thumb} alt="" />}
          <div>
            <p className="muted">{doc.absender || 'Unbekannter Absender'}</p>
            <span className={`pill ${URGENCY[doc.dringlichkeit].cls}`}>{URGENCY[doc.dringlichkeit].label}</span>
          </div>
        </div>
        {uebersetzt && <h3 className="doc-ueb-titel">{uebersetzt.titel}</h3>}
        {!uebersetzt && <h3>Worum geht es?</h3>}
        <p className="doc-summary">{t.zusammenfassung}</p>
        {kannVorlesen() && (
          <button className={`doc-vorlesen${liest ? ' an' : ''}`} onClick={lies}>
            {liest ? <><Square size={15} /> Stopp</> : <><Volume2 size={16} /> Vorlesen</>}
          </button>
        )}
        {doc.aktenzeichen && <p className="muted small doc-ref">Aktenzeichen / Nummer: <strong>{doc.aktenzeichen}</strong></p>}
      </div>

      {(doc.widerspruch || (doc.amt && doc.amt !== 'keins')) && (
        <div className="doc-actions">
          {doc.widerspruch && (
            <button className="card row calc-cta" onClick={() => {
              try { localStorage.setItem('livo-letter-widerspruch', JSON.stringify({ zeichen: doc.aktenzeichen ?? '', datum: doc.briefdatum ?? '', worum: doc.titel })) } catch { /* egal */ }
              navigate('/briefe/widerspruch')
            }}>
              <span className="set-icon tone-green"><Hand size={18} /></span>
              <div className="task-body"><h4>Widerspruch schreiben</h4><p>Musterbrief mit Aktenzeichen und Datum vorausgefüllt</p></div>
              <ChevronRight size={18} />
            </button>
          )}
          {doc.amt && doc.amt !== 'keins' && (
            <button className="card row calc-cta" onClick={() => navigate(`/kontakte?stelle=${doc.amt}`)}>
              <span className="set-icon tone-green"><MapPin size={18} /></span>
              <div className="task-body"><h4>Zuständige Stelle finden</h4><p>Adresse, Öffnungszeiten und Termin in deiner Nähe</p></div>
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      )}

      {doc.fristen.length > 0 && (
        <>
          <h2 className="section-title small">Fristen ({doc.fristen.length})</h2>
          <div className="task-list">
            {doc.fristen.map((f, i) => (
              <label key={i} className={`card row pick${!choosable[i] ? ' done' : picked[i] ? '' : ' off'}`}>
                <input type="checkbox" disabled={!choosable[i] || added} checked={choosable[i] ? picked[i] : true}
                  onChange={(e) => setPicked(picked.map((p, j) => (j === i ? e.target.checked : p)))} />
                <div className="task-body">
                  <h4>{f.titel}</h4>
                  <p>{f.datum ? dueText(f.datum) : 'Ohne festes Datum'}{!choosable[i] ? ' · schon in deinen Aufgaben' : ''}</p>
                  {uebersetzt && fristText(i).titel !== f.titel && <p className="note doc-ueb" dir={rtl ? 'rtl' : undefined} lang={sprache}>{fristText(i).titel}</p>}
                  {(uebersetzt ? fristText(i).beschreibung : f.beschreibung) && <p className="note" dir={rtl ? 'rtl' : undefined}>{uebersetzt ? fristText(i).beschreibung : f.beschreibung}</p>}
                </div>
              </label>
            ))}
          </div>
          {added ? (
            projectId.startsWith('alltag:')
              ? <button className="saved-note link" onClick={() => navigate(`/alltag/${projectId.slice(7)}`)}><Check size={16} /> In „Mein Alltag“ gespeichert – ansehen</button>
              : <p className="saved-note"><Check size={16} /> Als Aufgaben gespeichert</p>
          ) : count > 0 && (
            <div className="card pad">
              {projectId.startsWith('alltag:') && <p className="muted small">Livoja schlägt „Mein Alltag“ vor – das scheint ein alltäglicher Brief zu sein.</p>}
              <label className="field">Wohin gehört das?
                <select id="doc-project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                  <optgroup label="Lebensprojekte">
                    <option value="">Allgemein</option>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </optgroup>
                  <optgroup label="Mein Alltag">
                    {(Object.keys(BEREICHE) as Bereich[]).map((b) => <option key={b} value={`alltag:${b}`}>Mein Alltag – {BEREICHE[b].label}</option>)}
                  </optgroup>
                </select>
              </label>
              <button className="btn block" onClick={take}><Check size={18} /> {count} Frist{count === 1 ? '' : 'en'} als Aufgabe übernehmen</button>
            </div>
          )}
        </>
      )}

      {t.naechsteSchritte.length > 0 && (
        <>
          <h2 className="section-title small">Was du jetzt tun solltest</h2>
          <ol className="card pad steps" dir={rtl ? 'rtl' : undefined} lang={uebersetzt ? sprache : 'de'}>{t.naechsteSchritte.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </>
      )}

      {t.wichtigePunkte.length > 0 && (
        <>
          <h2 className="section-title small">Das Wichtigste im Detail</h2>
          <ul className="card pad points" dir={rtl ? 'rtl' : undefined} lang={uebersetzt ? sprache : 'de'}>{t.wichtigePunkte.map((s, i) => <li key={i}>{s}</li>)}</ul>
        </>
      )}

      <p className="privacy">KI-Erklärung ohne Gewähr. Bei rechtlichen oder finanziellen Folgen lass dich im Zweifel beraten.</p>

      <div className="card pad">
        {!confirmDelete ? (
          <button className="btn-danger-link" onClick={() => setConfirmDelete(true)}><Trash2 size={18} /> Dokument löschen</button>
        ) : (
          <div className="confirm">
            <p>„{doc.titel}“ wirklich löschen? Bereits übernommene Aufgaben bleiben erhalten.</p>
            <div className="confirm-row">
              <button className="btn ghost" onClick={() => setConfirmDelete(false)}>Abbrechen</button>
              <button className="btn danger" onClick={() => { deleteDocument(doc.id); navigate('/dokumente', { replace: true }) }}>Löschen</button>
            </div>
          </div>
        )}
      </div>
    </Page>
  )
}
