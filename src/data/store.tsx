import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { addDays, TEMPLATES } from './templates'

export type LifeEventType = 'umzug' | 'geburt' | 'hochzeit' | 'jobwechsel' | 'trennung' | 'sonstiges'
export type TaskStatus = 'offen' | 'geplant' | 'erledigt'
export type TaskKind = 'termin' | 'dokument' | 'vertrag' | 'behoerde'

export interface Profile {
  name: string
  city?: string
  photo?: string // data:-URL, verkleinert
  createdAt: string
}

export interface Project {
  id: string
  title: string
  type: LifeEventType
  date?: string // Stichtag (ISO yyyy-mm-dd)
}

export interface Task {
  id: string
  projectId: string
  title: string
  note?: string
  due?: string // ISO yyyy-mm-dd
  status: TaskStatus
  kind: TaskKind
}

export const LIFE_EVENTS: Record<LifeEventType, { label: string; emoji: string; dateLabel: string; defaultTitle: string }> = {
  umzug: { label: 'Umzug', emoji: '🏠', dateLabel: 'Umzugsdatum', defaultTitle: 'Mein Umzug' },
  geburt: { label: 'Geburt', emoji: '👶', dateLabel: 'Errechneter Geburtstermin', defaultTitle: 'Unser Baby' },
  hochzeit: { label: 'Hochzeit', emoji: '💍', dateLabel: 'Hochzeitsdatum', defaultTitle: 'Unsere Hochzeit' },
  jobwechsel: { label: 'Jobwechsel', emoji: '💼', dateLabel: 'Start im neuen Job', defaultTitle: 'Mein Jobwechsel' },
  trennung: { label: 'Trennung', emoji: '🤝', dateLabel: 'Datum der Trennung', defaultTitle: 'Neuanfang' },
  sonstiges: { label: 'Sonstiges', emoji: '✨', dateLabel: 'Stichtag', defaultTitle: 'Mein Projekt' },
}

export const KIND_LABEL: Record<TaskKind, string> = {
  termin: 'Termin', dokument: 'Dokument', vertrag: 'Vertrag', behoerde: 'Behörde',
}

export interface SavedDocument {
  id: string
  createdAt: string
  fileName: string
  thumb?: string // kleines Vorschaubild (data:-URL), nur bei Fotos
  titel: string
  absender: string
  zusammenfassung: string
  wichtigePunkte: string[]
  fristen: { titel: string; datum: string | null; beschreibung: string }[]
  naechsteSchritte: string[]
  dringlichkeit: 'hoch' | 'mittel' | 'niedrig'
}

interface State { profile: Profile | null; projects: Project[]; tasks: Task[]; documents: SavedDocument[] }

interface Store extends State {
  saveProfile: (p: Omit<Profile, 'createdAt'>) => void
  addProject: (p: Omit<Project, 'id'>, withTemplate: boolean) => Project
  updateProject: (id: string, patch: Partial<Project>) => void
  deleteProject: (id: string) => void
  addTask: (t: Omit<Task, 'id'>) => void
  addTasks: (list: Omit<Task, 'id'>[]) => void
  addDocument: (d: Omit<SavedDocument, 'id' | 'createdAt'>) => SavedDocument
  deleteDocument: (id: string) => void
  updateTask: (id: string, patch: Partial<Task>) => void
  deleteTask: (id: string) => void
  toggleTask: (id: string) => void
  resetAll: () => void
}

const StoreContext = createContext<Store | null>(null)
const KEY = 'livo-state-v2'
const EMPTY: State = { profile: null, projects: [], tasks: [], documents: [] }

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...EMPTY, ...JSON.parse(raw) }
  } catch { /* Speicher nicht verfügbar */ }
  return EMPTY
}

const uid = () => Math.random().toString(36).slice(2, 10)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(load)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* z. B. Speicher voll */ }
  }, [state])

  const value = useMemo<Store>(() => ({
    ...state,
    saveProfile: (p) => setState((s) => ({
      ...s, profile: { createdAt: s.profile?.createdAt ?? new Date().toISOString(), ...p },
    })),
    addProject: (p, withTemplate) => {
      const project: Project = { ...p, id: uid() }
      const tpl = withTemplate ? TEMPLATES[p.type] : []
      const tasks: Task[] = tpl.map((t) => ({
        id: uid(), projectId: project.id, title: t.title, note: t.note, kind: t.kind, status: 'offen',
        due: p.date && t.offset !== undefined ? addDays(p.date, t.offset) : undefined,
      }))
      setState((s) => ({ ...s, projects: [...s.projects, project], tasks: [...s.tasks, ...tasks] }))
      return project
    },
    updateProject: (id, patch) => setState((s) => ({
      ...s, projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    })),
    deleteProject: (id) => setState((s) => ({
      ...s, projects: s.projects.filter((p) => p.id !== id), tasks: s.tasks.filter((t) => t.projectId !== id),
    })),
    addTask: (t) => setState((s) => ({ ...s, tasks: [...s.tasks, { ...t, id: uid() }] })),
    addTasks: (list) => setState((s) => ({ ...s, tasks: [...s.tasks, ...list.map((t) => ({ ...t, id: uid() }))] })),
    addDocument: (d) => {
      const doc: SavedDocument = { ...d, id: uid(), createdAt: new Date().toISOString() }
      setState((s) => ({ ...s, documents: [doc, ...s.documents] }))
      return doc
    },
    deleteDocument: (id) => setState((s) => ({ ...s, documents: s.documents.filter((d) => d.id !== id) })),
    updateTask: (id, patch) => setState((s) => ({
      ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    })),
    deleteTask: (id) => setState((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) })),
    toggleTask: (id) => setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, status: t.status === 'erledigt' ? 'offen' : 'erledigt' } : t)),
    })),
    resetAll: () => setState(EMPTY),
  }), [state])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore muss innerhalb von StoreProvider verwendet werden')
  return ctx
}
