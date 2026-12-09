import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Camera, Check, ClipboardList, Trash2, X } from 'lucide-react'
import { setPendingDocs } from '../data/pendingDocs'
import { KIND_LABEL, LIFE_EVENTS, useStore, type LifeEventType, type Project, type Task, type TaskKind, type TaskStatus } from '../data/store'
import { templateFor, type Answers } from '../data/templates'
import { checklistFor, loadChecks, saveChecks } from '../data/checklists'
import { saveAnswers, SituationQuestions } from './Situation'
import { familyErrorText, useCloud } from '../data/cloud'
import { OfficeLink } from './OfficeLink'
import { LetterLink } from './LetterLink'
import { FREE, usePlan } from '../data/plan'
import { EventIcon } from './Icons'

type SheetState =
  | { type: 'task'; task?: Task; defaults?: Partial<Task> }
  | { type: 'project'; project?: Project; presetType?: LifeEventType }
  | null

interface Sheets {
  openTask: (task?: Task, defaults?: Partial<Task>) => void
  openProject: (project?: Project, type?: LifeEventType) => void
}

const SheetContext = createContext<Sheets | null>(null)
export const useSheets = () => useContext(SheetContext)!

export function SheetProvider({ children }: { children: ReactNode }) {
  const [sheet, setSheet] = useState<SheetState>(null)
  const close = () => setSheet(null)
  const { projects } = useStore()
  const plan = usePlan()
  return (
    <SheetContext.Provider value={{
      openTask: (task, defaults) => setSheet({ type: 'task', task, defaults }),
      openProject: (project, presetType) => {
        // Grenze der kostenlosen Version gleich beim Antippen zeigen, nicht erst nach dem Ausfüllen
        if (!project && projects.filter((x) => !x.ownerId).length >= FREE.projects && !plan.require('projekte')) return
        setSheet({ type: 'project', project, presetType })
      },
    }}>
      {children}
      {sheet?.type === 'task' && <TaskSheet task={sheet.task} defaults={sheet.defaults} onClose={close} />}
      {sheet?.type === 'project' && <ProjectSheet project={sheet.project} presetType={sheet.presetType} onClose={close} />}
    </SheetContext.Provider>
  )
}

function Sheet({ title, onClose, onSubmit, children }: { title: string; onClose: () => void; onSubmit: () => void; children: ReactNode }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <form className="sheet" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); onSubmit() }}>
        <div className="sheet-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen"><X /></button>
        </div>
        {children}
      </form>
    </div>
  )
}

/** Löschen mit Bestätigung direkt im Formular (kein Browser-Dialog). */
function DeleteButton({ label, confirmText, onConfirm }: { label: string; confirmText: string; onConfirm: () => void }) {
  const [ask, setAsk] = useState(false)
  if (!ask) return <button type="button" className="btn-danger-link" onClick={() => setAsk(true)}><Trash2 size={18} /> {label}</button>
  return (
    <div className="confirm">
      <p>{confirmText}</p>
      <div className="confirm-row">
        <button type="button" className="btn ghost" onClick={() => setAsk(false)}>Abbrechen</button>
        <button type="button" className="btn danger" onClick={onConfirm}>Löschen</button>
      </div>
    </div>
  )
}

function TaskSheet({ task, defaults, onClose }: { task?: Task; defaults?: Partial<Task>; onClose: () => void }) {
  const { projects, addTask, updateTask, deleteTask } = useStore()
  const navigate = useNavigate()
  const init = { ...defaults, ...task }
  const [title, setTitle] = useState(init.title ?? '')
  const [note, setNote] = useState(init.note ?? '')
  const [due, setDue] = useState(init.due ?? '')
  const [kind, setKind] = useState<TaskKind>(init.kind ?? 'termin')
  const [status, setStatus] = useState<TaskStatus>(init.status ?? 'offen')
  const [projectId, setProjectId] = useState(init.projectId ?? projects[0]?.id ?? '')
  const [assignee, setAssignee] = useState(init.assignee ?? '')
  const [error, setError] = useState('')
  const { participants } = useCloud()
  const project = projects.find((p) => p.id === projectId)
  const people = project ? participants(project) : []
  const showAssignee = people.length > 1

  const save = () => {
    if (!title.trim()) { setError('Bitte gib einen Titel ein.'); return }
    const who = showAssignee && people.some((p) => p.id === assignee) ? assignee : undefined
    const data = { title: title.trim(), note: note.trim() || undefined, due: due || undefined, kind, status, projectId, assignee: who }
    if (task) updateTask(task.id, data)
    else addTask(data)
    onClose()
  }

  return (
    <Sheet title={task ? 'Aufgabe bearbeiten' : 'Neue Aufgabe'} onClose={onClose} onSubmit={save}>
      {!task && (
        <label className="from-letter">
          <span className="from-letter-icon"><Camera size={20} /></span>
          <span className="grow"><strong>Aus einem Brief erstellen</strong><small>Foto machen – Livoja erkennt Fristen und legt die Aufgaben an</small></span>
          <input type="file" accept="image/*,application/pdf" multiple hidden
            onChange={(e) => { const f = [...(e.target.files ?? [])]; if (!f.length) return; setPendingDocs(f); onClose(); navigate('/dokumente') }} />
        </label>
      )}
      <label>Titel
        <GrowingTitle value={title} autoFocus={!task} onChange={(v) => { setTitle(v); setError('') }} />
      </label>
      {error && <p className="form-error">{error}</p>}
      <OfficeLink title={title} onGo={onClose} />
      <LetterLink title={title} type={project?.type} onGo={onClose} />
      {task && <Checklist taskId={task.id} title={title} />}
      <div className="two">
        <label>Frist<input id="task-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
        <label>Art
          <select id="task-kind" value={kind} onChange={(e) => setKind(e.target.value as TaskKind)}>
            {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <div className="two">
        <label>Status
          <select id="task-status" value={status} onChange={(e) => setStatus(e.target.value as TaskStatus)}>
            <option value="offen">Offen</option>
            <option value="geplant">Geplant</option>
            <option value="erledigt">Erledigt</option>
          </select>
        </label>
        <label>Lebensprojekt
          <select id="task-project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Allgemein</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </label>
      </div>
      {showAssignee && (
        <label>Wer kümmert sich?
          <select id="task-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Noch offen</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.isMe ? `Ich (${p.name})` : p.name}</option>)}
          </select>
        </label>
      )}
      <label>Notiz
        <textarea id="task-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Unterlagen, Ansprechpartner, Links …" />
      </label>
      <button className="btn block" type="submit">{task ? 'Änderungen speichern' : 'Aufgabe anlegen'}</button>
      {task && (
        <DeleteButton label="Aufgabe löschen" confirmText={`„${task.title}“ wirklich löschen?`}
          onConfirm={() => { deleteTask(task.id); onClose() }} />
      )}
    </Sheet>
  )
}

export function EventPicker({ value, onChange }: { value: LifeEventType; onChange: (t: LifeEventType) => void }) {
  return (
    <div className="event-grid">
      {(Object.keys(LIFE_EVENTS) as LifeEventType[]).map((t) => (
        <button type="button" key={t} className={`event-chip${value === t ? ' on' : ''}`} onClick={() => onChange(t)}>
          <span className="event-emoji"><EventIcon type={t} size={26} /></span>{LIFE_EVENTS[t].label}
        </button>
      ))}
    </div>
  )
}

function ProjectSheet({ project, presetType, onClose }: { project?: Project; presetType?: LifeEventType; onClose: () => void }) {
  const { projects, addProject, updateProject, deleteProject, tasks } = useStore()
  const navigate = useNavigate()
  const [type, setType] = useState<LifeEventType>(project?.type ?? presetType ?? 'umzug')
  const [title, setTitle] = useState(project?.title ?? '')
  const [date, setDate] = useState(project?.date ?? '')
  const [withTpl, setWithTpl] = useState(true)
  const [answers, setAnswers] = useState<Answers>({})
  const plan = usePlan()
  const tplCount = templateFor(type, answers).length
  const taskCount = project ? tasks.filter((t) => t.projectId === project.id).length : 0

  const save = () => {
    const data = { type, title: title.trim() || LIFE_EVENTS[type].defaultTitle, date: date || undefined }
    if (project) { updateProject(project.id, data); onClose(); return }
    if (projects.filter((x) => !x.ownerId).length >= FREE.projects && !plan.require('projekte')) { onClose(); return }
    const p = addProject(data, withTpl && tplCount > 0, answers)
    saveAnswers(p.id, answers)
    onClose()
    navigate(`/projekt/${p.id}`)
  }

  return (
    <Sheet title={project ? 'Projekt bearbeiten' : 'Neues Lebensprojekt'} onClose={onClose} onSubmit={save}>
      {!project && <EventPicker value={type} onChange={(t) => { setType(t); setAnswers({}) }} />}
      <label>Name
        <input id="project-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={LIFE_EVENTS[type].defaultTitle} />
      </label>
      <label>{LIFE_EVENTS[type].dateLabel}
        <input id="project-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      {!project && tplCount > 0 && (
        <label className="check-label">
          <input id="project-template" type="checkbox" checked={withTpl} onChange={(e) => setWithTpl(e.target.checked)} />
          <span>{tplCount} passende Aufgaben vorschlagen{date ? ', Fristen ab Stichtag berechnen' : ''}</span>
        </label>
      )}
      {!project && withTpl && <SituationQuestions type={type} value={answers} onChange={setAnswers} />}
      <button className="btn block" type="submit">{project ? 'Änderungen speichern' : 'Projekt anlegen'}</button>
      {project && project.ownerId && <LeaveButton project={project} onDone={() => { onClose(); navigate('/') }} />}
      {project && !project.ownerId && (
        <DeleteButton label="Projekt löschen"
          confirmText={`„${project.title}“ und ${taskCount} Aufgabe${taskCount === 1 ? '' : 'n'} wirklich löschen?`}
          onConfirm={() => { deleteProject(project.id); onClose(); navigate('/') }} />
      )}
    </Sheet>
  )
}

function LeaveButton({ project, onDone }: { project: Project; onDone: () => void }) {
  const { leaveProject } = useCloud()
  const [error, setError] = useState('')
  return (
    <>
      <DeleteButton label="Projekt verlassen" confirmText={`„${project.title}“ verlassen? Die Daten bleiben bei der Person, die es geteilt hat.`}
        onConfirm={async () => { try { await leaveProject(project); onDone() } catch (err) { setError(familyErrorText(err)) } }} />
      {error && <p className="form-error">{error}</p>}
    </>
  )
}

/** „Was muss ich mitbringen?“ zum Abhaken */
export function Checklist({ taskId, title }: { taskId: string; title: string }) {
  const items = checklistFor(title)
  const [done, setDone] = useState<string[]>(() => loadChecks(taskId))
  if (!items) return null
  const toggle = (it: string) => {
    const next = done.includes(it) ? done.filter((x) => x !== it) : [...done, it]
    setDone(next); saveChecks(taskId, next)
  }
  const count = items.filter((it) => done.includes(it)).length
  return (
    <div className="checklist">
      <p className="checklist-head"><ClipboardList size={16} /> Was muss ich mitbringen? <span>{count}/{items.length}</span></p>
      {items.map((it) => (
        <button type="button" key={it} className={`checklist-item${done.includes(it) ? ' done' : ''}`} onClick={() => toggle(it)} aria-pressed={done.includes(it)}>
          <span className="checklist-box">{done.includes(it) && <Check size={14} strokeWidth={3} />}</span>{it}
        </button>
      ))}
      <p className="checklist-note">Allgemeine Liste – die Stelle vor Ort kann mehr verlangen.</p>
    </div>
  )
}

/** Einzeiliger Titel, der bei langen Texten mitwächst (Enter speichert) */
function GrowingTitle({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight + 2}px`
  }, [value])
  return (
    <textarea ref={ref} id="task-title" className="grow-title" rows={1} autoFocus={autoFocus} value={value} placeholder="z. B. Kita-Platz anfragen"
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.form?.requestSubmit() } }} />
  )
}
