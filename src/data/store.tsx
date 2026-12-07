import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { templateDue, templateFor, type Answers } from './templates'

export type LifeEventType = 'umzug' | 'geburt' | 'hochzeit' | 'jobwechsel' | 'trennung' | 'hauskauf' | 'ausbildung' | 'rente' | 'pflege' | 'todesfall' | 'sonstiges'
export type TaskStatus = 'offen' | 'geplant' | 'erledigt'
export type TaskKind = 'termin' | 'dokument' | 'vertrag' | 'behoerde'

export interface Profile {
  name: string
  city?: string
  photo?: string // data:-URL, verkleinert
  createdAt: string
  updatedAt?: string
}

export interface Project {
  id: string
  title: string
  type: LifeEventType
  date?: string // Stichtag (ISO yyyy-mm-dd)
  ownerId?: string // gesetzt, wenn das Projekt jemand anderem gehört und mit mir geteilt ist
  budget?: number // Budget in Cent
  benefits?: Record<string, BenefitStatus> // Status der Zuschüsse / Spartipps
  updatedAt?: string // für den Abgleich zwischen Geräten
}

export type BenefitStatus = 'beantragt' | 'erhalten' | 'nicht-relevant'

export type ExpenseCategory = 'wohnen' | 'umzug' | 'einrichtung' | 'gebuehren' | 'versicherung' | 'feier' | 'kind' | 'beratung' | 'sonstiges'

export interface Expense {
  id: string
  projectId: string
  title: string
  amount: number // in Cent
  category: ExpenseCategory
  status: 'geplant' | 'bezahlt'
  date?: string // yyyy-mm-dd
  note?: string
  updatedAt?: string
}

export interface Contact {
  id: string
  name: string
  role?: string // z. B. Vermieter, Hebamme, Umzugsfirma
  phone?: string
  email?: string
  address?: string
  note?: string
  updatedAt?: string
}

export const EXPENSE_CATEGORIES: Record<ExpenseCategory, { label: string; emoji: string }> = {
  wohnen: { label: 'Wohnen & Miete', emoji: '🏠' },
  umzug: { label: 'Umzug & Transport', emoji: '🚚' },
  einrichtung: { label: 'Möbel & Einrichtung', emoji: '🛋️' },
  gebuehren: { label: 'Gebühren & Ämter', emoji: '🏛️' },
  versicherung: { label: 'Versicherungen', emoji: '🛡️' },
  feier: { label: 'Feier & Geschenke', emoji: '🎉' },
  kind: { label: 'Baby & Kind', emoji: '🍼' },
  beratung: { label: 'Beratung & Anwalt', emoji: '⚖️' },
  sonstiges: { label: 'Sonstiges', emoji: '📦' },
}

export interface Task {
  id: string
  projectId: string
  title: string
  note?: string
  due?: string // ISO yyyy-mm-dd
  status: TaskStatus
  kind: TaskKind
  assignee?: string // Konto-ID der zuständigen Person
  updatedAt?: string
}

export const LIFE_EVENTS: Record<LifeEventType, { label: string; emoji: string; dateLabel: string; defaultTitle: string }> = {
  umzug: { label: 'Umzug', emoji: '🏠', dateLabel: 'Umzugsdatum', defaultTitle: 'Mein Umzug' },
  geburt: { label: 'Geburt', emoji: '👶', dateLabel: 'Errechneter Geburtstermin', defaultTitle: 'Unser Baby' },
  hochzeit: { label: 'Hochzeit', emoji: '💍', dateLabel: 'Hochzeitsdatum', defaultTitle: 'Unsere Hochzeit' },
  jobwechsel: { label: 'Jobwechsel', emoji: '💼', dateLabel: 'Start im neuen Job', defaultTitle: 'Mein Jobwechsel' },
  trennung: { label: 'Trennung', emoji: '🤝', dateLabel: 'Datum der Trennung', defaultTitle: 'Neuanfang' },
  hauskauf: { label: 'Hauskauf', emoji: '🔑', dateLabel: 'Notartermin', defaultTitle: 'Unser Zuhause' },
  ausbildung: { label: 'Studium', emoji: '🎓', dateLabel: 'Beginn von Studium oder Ausbildung', defaultTitle: 'Mein Studium' },
  rente: { label: 'Rente', emoji: '🌅', dateLabel: 'Gewünschter Rentenbeginn', defaultTitle: 'Mein Ruhestand' },
  pflege: { label: 'Pflege', emoji: '🤲', dateLabel: 'Pflege ab', defaultTitle: 'Pflege organisieren' },
  todesfall: { label: 'Todesfall', emoji: '🕊️', dateLabel: 'Todestag', defaultTitle: 'Abschied organisieren' },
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
  art?: string
  aktenzeichen?: string
  briefdatum?: string | null
  widerspruch?: boolean
  amt?: string
  lebensbereich?: string
  updatedAt?: string
}

export type SyncTable = 'projects' | 'tasks' | 'documents' | 'expenses' | 'contacts'
/** Merkt sich Gelöschtes, bis der Server es erfahren hat. */
export interface Tombstone { table: SyncTable; id: string; at: string }

export interface State {
  profile: Profile | null
  projects: Project[]
  tasks: Task[]
  documents: SavedDocument[]
  expenses: Expense[]
  contacts: Contact[]
  tombstones: Tombstone[]
  ownerId?: string // Konto, zu dem die Daten auf diesem Gerät gehören
}

interface Store extends State {
  saveProfile: (p: Omit<Profile, 'createdAt'>) => void
  addProject: (p: Omit<Project, 'id'>, withTemplate: boolean, answers?: Answers) => Project
  updateProject: (id: string, patch: Partial<Project>) => void
  deleteProject: (id: string) => void
  addExpense: (e: Omit<Expense, 'id'>) => void
  addExpenses: (list: Omit<Expense, 'id'>[]) => void
  updateExpense: (id: string, patch: Partial<Expense>) => void
  deleteExpense: (id: string) => void
  saveContact: (c: Omit<Contact, 'id'> & { id?: string }) => void
  deleteContact: (id: string) => void
  addTask: (t: Omit<Task, 'id'>) => void
  addTasks: (list: Omit<Task, 'id'>[]) => string[]
  addDocument: (d: Omit<SavedDocument, 'id' | 'createdAt'>) => SavedDocument
  deleteDocument: (id: string) => void
  updateTask: (id: string, patch: Partial<Task>) => void
  deleteTask: (id: string) => void
  toggleTask: (id: string) => void
  resetAll: () => void
  /** Für den Abgleich: aktueller Stand und Übernahme eines zusammengeführten Stands. */
  snapshot: () => State
  replaceState: (next: State) => void
  /** Zählt nur Änderungen durch die Person (nicht durch den Abgleich). */
  rev: number
}

const StoreContext = createContext<Store | null>(null)
const KEY = 'livo-state-v2'
export const EMPTY: State = { profile: null, projects: [], tasks: [], documents: [], expenses: [], contacts: [], tombstones: [] }

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...EMPTY, ...JSON.parse(raw) } as State
  } catch { /* Speicher nicht verfügbar */ }
  return EMPTY
}

const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-3)
const now = () => new Date().toISOString()
const tomb = (table: SyncTable, ids: string[]): Tombstone[] => { const at = now(); return ids.map((id) => ({ table, id, at })) }

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(load)
  const [rev, setRev] = useState(0)
  const mutate = (fn: (s: State) => State) => { setState(fn); setRev((r) => r + 1) }
  const ref = useRef(state)
  ref.current = state

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* z. B. Speicher voll */ }
  }, [state])

  const value = useMemo<Store>(() => ({
    ...state,
    saveProfile: (p) => mutate((s) => ({
      ...s, profile: { createdAt: s.profile?.createdAt ?? now(), ...p, updatedAt: now() },
    })),
    addProject: (p, withTemplate, answers) => {
      const t0 = now()
      const project: Project = { ...p, id: uid(), updatedAt: t0 }
      const tpl = withTemplate ? templateFor(p.type, answers) : []
      const tasks: Task[] = tpl.map((t) => ({
        id: uid(), projectId: project.id, title: t.title, note: t.note, kind: t.kind, status: 'offen', updatedAt: t0,
        due: templateDue(p.date, t.offset),
      }))
      mutate((s) => ({ ...s, projects: [...s.projects, project], tasks: [...s.tasks, ...tasks] }))
      return project
    },
    updateProject: (id, patch) => mutate((s) => ({
      ...s, projects: s.projects.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now() } : p)),
    })),
    deleteProject: (id) => mutate((s) => {
      const gone = s.tasks.filter((t) => t.projectId === id).map((t) => t.id)
      const goneExp = s.expenses.filter((e) => e.projectId === id).map((e) => e.id)
      return {
        ...s, projects: s.projects.filter((p) => p.id !== id), tasks: s.tasks.filter((t) => t.projectId !== id),
        expenses: s.expenses.filter((e) => e.projectId !== id),
        tombstones: [...s.tombstones, ...tomb('projects', [id]), ...tomb('tasks', gone), ...tomb('expenses', goneExp)],
      }
    }),
    addExpense: (e) => mutate((s) => ({ ...s, expenses: [...s.expenses, { ...e, id: uid(), updatedAt: now() }] })),
    addExpenses: (list) => mutate((s) => ({ ...s, expenses: [...s.expenses, ...list.map((e) => ({ ...e, id: uid(), updatedAt: now() }))] })),
    updateExpense: (id, patch) => mutate((s) => ({
      ...s, expenses: s.expenses.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: now() } : e)),
    })),
    saveContact: (c) => mutate((s) => {
      const list = s.contacts ?? []
      if (c.id && list.some((x) => x.id === c.id)) return { ...s, contacts: list.map((x) => (x.id === c.id ? { ...x, ...c, id: x.id, updatedAt: now() } : x)) }
      return { ...s, contacts: [...list, { ...c, id: uid(), updatedAt: now() }] }
    }),
    deleteContact: (id) => mutate((s) => ({
      ...s, contacts: (s.contacts ?? []).filter((c) => c.id !== id), tombstones: [...s.tombstones, ...tomb('contacts', [id])],
    })),
    deleteExpense: (id) => mutate((s) => ({
      ...s, expenses: s.expenses.filter((e) => e.id !== id), tombstones: [...s.tombstones, ...tomb('expenses', [id])],
    })),
    addTask: (t) => mutate((s) => ({ ...s, tasks: [...s.tasks, { ...t, id: uid(), updatedAt: now() }] })),
    addTasks: (list) => {
      const ids = list.map(() => uid())
      mutate((s) => ({ ...s, tasks: [...s.tasks, ...list.map((t, i) => ({ ...t, id: ids[i], updatedAt: now() }))] }))
      return ids
    },
    addDocument: (d) => {
      const doc: SavedDocument = { ...d, id: uid(), createdAt: now(), updatedAt: now() }
      mutate((s) => ({ ...s, documents: [doc, ...s.documents] }))
      return doc
    },
    deleteDocument: (id) => mutate((s) => ({
      ...s, documents: s.documents.filter((d) => d.id !== id), tombstones: [...s.tombstones, ...tomb('documents', [id])],
    })),
    updateTask: (id, patch) => mutate((s) => ({
      ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: now() } : t)),
    })),
    deleteTask: (id) => mutate((s) => ({
      ...s, tasks: s.tasks.filter((t) => t.id !== id), tombstones: [...s.tombstones, ...tomb('tasks', [id])],
    })),
    toggleTask: (id) => mutate((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, status: t.status === 'erledigt' ? 'offen' : 'erledigt', updatedAt: now() } : t)),
    })),
    resetAll: () => setState(EMPTY),
    snapshot: () => ref.current,
    replaceState: (next) => { ref.current = next; setState(next) },
    rev,
  }), [state, rev])

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore muss innerhalb von StoreProvider verwendet werden')
  return ctx
}
